import type {
  BatchName,
  DailyLabActivityReport,
  DailyLabBatchSummary,
  DailyLabRunEntry,
  DailyQuestionStatus,
  Experiment,
  ExperimentEvaluationRecord,
  LabAttendanceSheet,
  LabSession,
  Subject,
  SupportedLanguage,
  User,
} from '../src/types/index.ts';
import {
  getAllUsersSanitized,
  getDailyLabActivityReportById,
  getDailyLabActivityReportsByStudentDate,
  getDailyLabActivityReportsFiltered,
  getExperimentEvaluations,
  getExperiments,
  getLabAttendanceSheets,
  getLabSessionById,
  getLabSessions,
  getStudentExecutionLogs,
  getStudentLabSessions,
  getSubjects,
  getSubmissions,
  getUserAuthEventsForDate,
  upsertDailyLabActivityReport,
} from './db.ts';
import { roundTo2 } from './evalMath.ts';

export function todayIsoDate(): string {
  return new Date().toISOString().split('T')[0];
}

export function makeDailyReportId(params: {
  labDate: string;
  semesterNumber: number;
  batch: BatchName | string;
  subjectId: string;
  labSessionId: string;
  studentId: string;
}): string {
  return `${params.labDate}::${params.semesterNumber}::${params.batch}::${params.subjectId}::${params.labSessionId}::${params.studentId}`;
}

export function isTeacherReportAccessEnabled(user: User | undefined | null): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  if (user.role !== 'teacher') return false;
  return user.canAccessDailyReports !== false;
}

export function isUserAuthorizedForCohortSubject(
  user: User | undefined | null,
  cohort: { semesterNumber?: number; batch?: string; subjectId?: string }
): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  if (user.role !== 'teacher') return false;
  if (user.canAccessDailyReports === false) return false;

  const assigned = user.assignedBatches || [];
  if (assigned.length === 0) return false;

  return assigned.some((ab) => {
    const semOk = cohort.semesterNumber === undefined || ab.semester === cohort.semesterNumber;
    const batchOk = !cohort.batch || cohort.batch === 'all' || ab.batch === cohort.batch;
    const subOk = !cohort.subjectId || cohort.subjectId === 'all' || ab.subjectId === cohort.subjectId;
    return semOk && batchOk && subOk;
  });
}

function computePerformanceStatus(params: {
  finalMarks: number | null;
  maxMarks: number;
  resultStatus: DailyLabActivityReport['resultStatus'];
  attendanceStatus: DailyLabActivityReport['attendanceStatus'];
  hasActivity: boolean;
}): DailyLabActivityReport['performanceStatus'] {
  if (
    params.attendanceStatus === 'Regular Absent' ||
    (params.resultStatus === 'Absent Zero' && params.finalMarks === 0)
  ) {
    return 'Absent';
  }
  if (params.finalMarks === null || params.resultStatus === 'Pending' || params.resultStatus === 'Not Recorded') {
    return params.hasActivity ? 'Not Evaluated' : 'Not Evaluated';
  }
  const pct = (params.finalMarks / Math.max(1, params.maxMarks)) * 100;
  if (pct >= 85) return 'Excellent';
  if (pct >= 70) return 'Good';
  if (pct >= 50) return 'Average';
  return 'Needs Improvement';
}

function resolveQuestionsProgress(params: {
  subjectId: string;
  labSession: LabSession | null;
  allExperiments: Experiment[];
  evals: ExperimentEvaluationRecord[];
  executionHistory: DailyLabRunEntry[];
  writtenExperimentIds: string[];
}): { completedQuestions: DailyQuestionStatus[]; pendingQuestions: DailyQuestionStatus[] } {
  const subjectExps = params.allExperiments
    .filter((e) => e.subjectId === params.subjectId)
    .sort((a, b) => a.experimentNumber - b.experimentNumber);

  const targetExps =
    subjectExps.length > 0
      ? subjectExps
      : params.labSession
      ? params.allExperiments.filter((e) => e.id === params.labSession!.experimentId)
      : [];

  const completedQuestions: DailyQuestionStatus[] = [];
  const pendingQuestions: DailyQuestionStatus[] = [];

  for (const exp of targetExps) {
    const runsForExp = params.executionHistory.filter((r) => r.experimentId === exp.id);
    const firstCorrect = runsForExp.find((r) => r.isCorrectOutput)?.runNumber ?? null;
    const ev = params.evals.find((e) => e.experimentId === exp.id);
    const hasAccepted =
      runsForExp.some((r) => r.status === 'Accepted' && r.isCorrectOutput) ||
      Boolean(
        ev?.conductionReport &&
          ev.conductionReport.testCasesPassed > 0 &&
          ev.conductionReport.testCasesPassed === ev.conductionReport.testCasesExecuted
      );

    if (hasAccepted) {
      completedQuestions.push({
        experimentId: exp.id,
        experimentNumber: exp.experimentNumber,
        experimentTitle: exp.title,
        status: 'Completed',
        bestScore: ev?.finalMarks ?? ev?.executionMarks,
        runAttempts: runsForExp.length,
        firstCorrectRunNumber: firstCorrect,
      });
    } else {
      const inProgress =
        runsForExp.length > 0 || params.writtenExperimentIds.includes(exp.id);
      pendingQuestions.push({
        experimentId: exp.id,
        experimentNumber: exp.experimentNumber,
        experimentTitle: exp.title,
        status: inProgress ? 'In Progress' : 'Pending',
        bestScore: ev?.finalMarks ?? undefined,
        runAttempts: runsForExp.length,
        firstCorrectRunNumber: firstCorrect,
      });
    }
  }

  return { completedQuestions, pendingQuestions };
}

function hydrateReportWithMarksAndQuestions(
  base: DailyLabActivityReport,
  labSession: LabSession | null
): DailyLabActivityReport {
  const allExperiments = getExperiments();
  const studentEvals = getExperimentEvaluations().filter(
    (e) => e.studentId === base.studentId
  );

  // Pick primary evaluation matching session experiment (or highest/latest for subject)
  const primaryExpId = labSession?.experimentId;
  const matchedEval =
    (primaryExpId ? studentEvals.find((e) => e.experimentId === primaryExpId) : undefined) ||
    studentEvals.find((e) => {
      const exp = allExperiments.find((ex) => ex.id === e.experimentId);
      return exp?.subjectId === base.subjectId && (!e.labSessionId || e.labSessionId === base.labSessionId);
    });

  // Attendance for this date / session / student
  const sheets = getLabAttendanceSheets().filter(
    (sh) =>
      sh.semesterNumber === base.semesterNumber &&
      sh.batch === base.batch &&
      (sh.date === base.labDate || sh.labSessionId === base.labSessionId)
  );
  const sheetEntry = sheets[0]?.entries.find((en) => en.studentId === base.studentId);

  const attendanceStatus: DailyLabActivityReport['attendanceStatus'] =
    matchedEval?.attendanceStatus ||
    (sheetEntry ? (sheetEntry.status === 'Present' ? 'Present' : 'Regular Absent') : 'Not Marked');

  const selectedActivityType =
    matchedEval?.selectedActivityType || labSession?.evaluationActivityType || 'quiz';
  const vivaOrQuizMarks = matchedEval
    ? selectedActivityType === 'viva'
      ? matchedEval.vivaMarks
      : matchedEval.quizMarks
    : 0;
  const conductionMarks = matchedEval?.executionMarks ?? 0;
  const recordMarks = matchedEval?.labRecordMarks ?? 0;
  const deductionMarks = matchedEval
    ? roundTo2(
        (matchedEval.pasteDeduction || 0) +
          (matchedEval.compilationDeduction || 0) +
          (matchedEval.makeupPenalty || 0)
      )
    : 0;
  const maxMarks = matchedEval?.appliedMarksDistribution?.totalMarks ?? 30;
  const finalMarks = matchedEval ? matchedEval.finalMarks : null;
  const resultStatus: DailyLabActivityReport['resultStatus'] = matchedEval
    ? matchedEval.resultStatus
    : 'Not Recorded';

  const { completedQuestions, pendingQuestions } = resolveQuestionsProgress({
    subjectId: base.subjectId,
    labSession,
    allExperiments,
    evals: studentEvals,
    executionHistory: base.executionHistory,
    writtenExperimentIds: base.writtenExperimentIds,
  });

  const performanceStatus = computePerformanceStatus({
    finalMarks,
    maxMarks,
    resultStatus,
    attendanceStatus,
    hasActivity:
      base.totalRunAttempts > 0 ||
      base.activeCodingTimeSeconds > 0 ||
      Boolean(base.loginTime),
  });

  return {
    ...base,
    completedQuestions,
    pendingQuestions,
    conductionMarks,
    recordMarks,
    vivaOrQuizMarks,
    selectedActivityType,
    deductionMarks,
    finalMarks,
    maxMarks,
    resultStatus,
    attendanceStatus,
    performanceStatus,
  };
}

function getOrCreateDailyReportRecord(params: {
  student: User;
  labSession: LabSession;
  labDate: string;
}): DailyLabActivityReport {
  const subjects = getSubjects();
  const subject =
    subjects.find((s) => s.id === params.labSession.subjectId) ||
    subjects.find((s) => s.code === params.labSession.subjectCode);
  const subjectId = params.labSession.subjectId || subject?.id || 'sub-is504';
  const semesterNumber = params.student.semester || params.student.currentSemester || params.labSession.semesterNumber;
  const batch = params.student.batch || params.labSession.batch;

  const id = makeDailyReportId({
    labDate: params.labDate,
    semesterNumber,
    batch,
    subjectId,
    labSessionId: params.labSession.id,
    studentId: params.student.id,
  });

  const existing = getDailyLabActivityReportById(id);
  if (existing) {
    return existing;
  }

  const authEvents = getUserAuthEventsForDate(params.student.id, params.labDate);
  const firstLogin = authEvents.find((e) => e.eventType === 'login')?.timestamp ?? null;
  const lastLogout = [...authEvents].reverse().find((e) => e.eventType === 'logout')?.timestamp ?? null;

  const nowIso = new Date().toISOString();
  const initial: DailyLabActivityReport = {
    id,
    labDate: params.labDate,
    semesterNumber,
    batch,
    subjectId,
    subjectCode: params.labSession.subjectCode || subject?.code || `IS${semesterNumber}04`,
    subjectName: params.labSession.subjectName || subject?.name || 'Programming Laboratory',
    labSessionId: params.labSession.id,
    labName: params.labSession.title || params.labSession.experimentName,
    studentId: params.student.id,
    studentName: params.student.name,
    usn: params.student.usn || '',
    loginTime: firstLogin,
    logoutTime: lastLogout,
    activeCodingTimeSeconds: 0,
    idleTimeSeconds: 0,
    typingEditingTimeSeconds: 0,
    programsWrittenCount: 0,
    programsModifiedCount: 0,
    writtenExperimentIds: [],
    modifiedExperimentIds: [],
    codeModificationEvents: 0,
    totalRunAttempts: 0,
    runOnlyAttempts: 0,
    submitAttempts: 0,
    successfulCompilations: 0,
    failedCompilations: 0,
    executionHistory: [],
    firstCorrectRunNumber: null,
    firstCorrectRunTimestamp: null,
    completedQuestions: [],
    pendingQuestions: [],
    conductionMarks: 0,
    recordMarks: 0,
    vivaOrQuizMarks: 0,
    selectedActivityType: params.labSession.evaluationActivityType || 'quiz',
    deductionMarks: 0,
    finalMarks: null,
    maxMarks: 30,
    resultStatus: 'Not Recorded',
    performanceStatus: 'Not Evaluated',
    attendanceStatus: 'Not Marked',
    lastUpdatedAt: nowIso,
  };

  return hydrateReportWithMarksAndQuestions(initial, params.labSession);
}

export function recordStudentLoginOnDailyReports(student: User, timestampIso: string): void {
  if (student.role !== 'student') return;
  const labDate = timestampIso.split('T')[0];
  const existingToday = getDailyLabActivityReportsByStudentDate(student.id, labDate);
  for (const rep of existingToday) {
    if (!rep.loginTime) {
      upsertDailyLabActivityReport({
        ...rep,
        loginTime: timestampIso,
        lastUpdatedAt: timestampIso,
      });
    }
  }

  // Also ensure an ongoing batch session (if currently open) captures loginTime immediately
  const sem = student.semester || student.currentSemester || 5;
  const batch = student.batch || 'Batch A';
  const activeBatchSession = getLabSessions().find(
    (ls) =>
      ls.status === 'ongoing' &&
      ls.semesterNumber === sem &&
      ls.batch === batch &&
      (!ls.allowedStudentIds ||
        ls.allowedStudentIds.length === 0 ||
        ls.allowedStudentIds.includes(student.id))
  );
  if (activeBatchSession) {
    const rec = getOrCreateDailyReportRecord({
      student,
      labSession: activeBatchSession,
      labDate,
    });
    if (!rec.loginTime) {
      upsertDailyLabActivityReport(
        hydrateReportWithMarksAndQuestions(
          {
            ...rec,
            loginTime: timestampIso,
            lastUpdatedAt: timestampIso,
          },
          activeBatchSession
        )
      );
    }
  }
}

export function recordStudentLogoutOnDailyReports(student: User, timestampIso: string): void {
  if (student.role !== 'student') return;
  const labDate = timestampIso.split('T')[0];
  const existingToday = getDailyLabActivityReportsByStudentDate(student.id, labDate);
  for (const rep of existingToday) {
    upsertDailyLabActivityReport({
      ...rep,
      logoutTime: timestampIso,
      lastUpdatedAt: timestampIso,
    });
  }
}

export function ensureDailyReportOnLabStart(student: User, labSession: LabSession): void {
  if (student.role !== 'student') return;
  const nowIso = new Date().toISOString();
  const labDate = nowIso.split('T')[0];
  const rec = getOrCreateDailyReportRecord({ student, labSession, labDate });
  const authEvents = getUserAuthEventsForDate(student.id, labDate);
  const firstLogin =
    rec.loginTime || authEvents.find((e) => e.eventType === 'login')?.timestamp || nowIso;

  upsertDailyLabActivityReport(
    hydrateReportWithMarksAndQuestions(
      {
        ...rec,
        loginTime: firstLogin,
        lastUpdatedAt: nowIso,
      },
      labSession
    )
  );
}

export function recordInteractionOnDailyReport(params: {
  student: User;
  labSession: LabSession;
  experiment: Experiment | null;
  activeAdd: number;
  idleAdd: number;
  typingAdd: number;
  recordCodeModification: boolean;
  currentCode?: string;
}): void {
  if (params.student.role !== 'student') return;
  const nowIso = new Date().toISOString();
  const labDate = nowIso.split('T')[0];
  const rec = getOrCreateDailyReportRecord({
    student: params.student,
    labSession: params.labSession,
    labDate,
  });

  const expId = params.experiment?.id || params.labSession.experimentId;
  const starterTrimmed = (params.experiment?.starterCode || '').trim();
  const codeTrimmed = typeof params.currentCode === 'string' ? params.currentCode.trim() : '';
  const hasWrittenNonStarter =
    Boolean(codeTrimmed) && codeTrimmed !== starterTrimmed && codeTrimmed.length > 8;

  const writtenSet = new Set(rec.writtenExperimentIds || []);
  const modifiedSet = new Set(rec.modifiedExperimentIds || []);
  if (hasWrittenNonStarter && expId) {
    writtenSet.add(expId);
  }
  if (params.recordCodeModification && expId) {
    writtenSet.add(expId);
    modifiedSet.add(expId);
  }

  const nextActive = rec.activeCodingTimeSeconds + Math.max(0, params.activeAdd);
  const nextIdle = rec.idleTimeSeconds + Math.max(0, params.idleAdd);
  const nextTyping =
    rec.typingEditingTimeSeconds +
    (params.typingAdd > 0
      ? params.typingAdd
      : params.recordCodeModification
      ? Math.max(0, Math.min(params.activeAdd, 15))
      : 0);

  const authEvents = getUserAuthEventsForDate(params.student.id, labDate);
  const firstLogin =
    rec.loginTime || authEvents.find((e) => e.eventType === 'login')?.timestamp || nowIso;

  const updated: DailyLabActivityReport = {
    ...rec,
    loginTime: firstLogin,
    activeCodingTimeSeconds: nextActive,
    idleTimeSeconds: nextIdle,
    typingEditingTimeSeconds: nextTyping,
    writtenExperimentIds: Array.from(writtenSet),
    modifiedExperimentIds: Array.from(modifiedSet),
    programsWrittenCount: writtenSet.size,
    programsModifiedCount: modifiedSet.size,
    codeModificationEvents: rec.codeModificationEvents + (params.recordCodeModification ? 1 : 0),
    lastUpdatedAt: nowIso,
  };

  upsertDailyLabActivityReport(hydrateReportWithMarksAndQuestions(updated, params.labSession));
}

export function recordRunAttemptOnDailyReport(params: {
  student: User;
  labSession: LabSession;
  experiment: Experiment | null;
  actionType: 'run' | 'submit';
  language: SupportedLanguage;
  status: DailyLabRunEntry['status'];
  isCorrectOutput: boolean;
  errorMessage?: string;
  executionTimeSeconds?: number;
  testCasesPassed?: number;
  totalTestCases?: number;
  outputSnippet?: string;
  sourceCode?: string;
}): DailyLabActivityReport {
  const nowIso = new Date().toISOString();
  const labDate = nowIso.split('T')[0];
  const rec = getOrCreateDailyReportRecord({
    student: params.student,
    labSession: params.labSession,
    labDate,
  });

  const expId = params.experiment?.id || params.labSession.experimentId;
  const expTitle = params.experiment?.title || params.labSession.experimentName;
  const starterTrimmed = (params.experiment?.starterCode || '').trim();
  const codeTrimmed = (params.sourceCode || '').trim();

  const writtenSet = new Set(rec.writtenExperimentIds || []);
  const modifiedSet = new Set(rec.modifiedExperimentIds || []);
  if (expId && codeTrimmed.length > 0 && codeTrimmed !== starterTrimmed) {
    writtenSet.add(expId);
  }

  const nextRunNumber = rec.totalRunAttempts + 1;
  const entry: DailyLabRunEntry = {
    id: `drun-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    runNumber: nextRunNumber,
    actionType: params.actionType,
    experimentId: expId,
    experimentTitle: expTitle,
    language: params.language,
    timestamp: nowIso,
    status: params.status,
    isCorrectOutput: params.isCorrectOutput,
    errorMessage: params.errorMessage?.slice(0, 320),
    executionTimeSeconds: params.executionTimeSeconds,
    testCasesPassed: params.testCasesPassed,
    totalTestCases: params.totalTestCases,
    outputSnippet: params.outputSnippet?.slice(0, 160),
  };

  const isCompileFailure = params.status === 'Compilation Error';
  const authEvents = getUserAuthEventsForDate(params.student.id, labDate);
  const firstLogin =
    rec.loginTime || authEvents.find((e) => e.eventType === 'login')?.timestamp || nowIso;

  const updatedBase: DailyLabActivityReport = {
    ...rec,
    loginTime: firstLogin,
    writtenExperimentIds: Array.from(writtenSet),
    modifiedExperimentIds: Array.from(modifiedSet),
    programsWrittenCount: writtenSet.size,
    programsModifiedCount: modifiedSet.size,
    totalRunAttempts: nextRunNumber,
    runOnlyAttempts: rec.runOnlyAttempts + (params.actionType === 'run' ? 1 : 0),
    submitAttempts: rec.submitAttempts + (params.actionType === 'submit' ? 1 : 0),
    successfulCompilations: rec.successfulCompilations + (isCompileFailure ? 0 : 1),
    failedCompilations: rec.failedCompilations + (isCompileFailure ? 1 : 0),
    executionHistory: [...rec.executionHistory, entry],
    firstCorrectRunNumber:
      rec.firstCorrectRunNumber !== null
        ? rec.firstCorrectRunNumber
        : params.isCorrectOutput
        ? nextRunNumber
        : null,
    firstCorrectRunTimestamp:
      rec.firstCorrectRunTimestamp !== null
        ? rec.firstCorrectRunTimestamp
        : params.isCorrectOutput
        ? nowIso
        : null,
    lastUpdatedAt: nowIso,
  };

  return upsertDailyLabActivityReport(
    hydrateReportWithMarksAndQuestions(updatedBase, params.labSession)
  );
}

export function syncEvaluationMarksToDailyReports(studentId: string, experimentId?: string): void {
  const reports = getDailyLabActivityReportsFiltered({ studentId });
  if (reports.length === 0) return;

  const allSessions = getLabSessions();
  for (const rep of reports) {
    const ls = allSessions.find((s) => s.id === rep.labSessionId) || null;
    if (!experimentId || !ls || ls.experimentId === experimentId || rep.writtenExperimentIds.includes(experimentId)) {
      const updated = hydrateReportWithMarksAndQuestions(
        { ...rep, lastUpdatedAt: new Date().toISOString() },
        ls
      );
      upsertDailyLabActivityReport(updated);
    }
  }
}

export function syncAttendanceSheetToDailyReports(sheet: LabAttendanceSheet): void {
  const labSession = getLabSessionById(sheet.labSessionId);
  if (!labSession) return;
  const allUsers = getAllUsersSanitized();
  for (const entry of sheet.entries) {
    const student = allUsers.find((u) => u.id === entry.studentId && u.role === 'student');
    if (!student) continue;
    const rec = getOrCreateDailyReportRecord({
      student,
      labSession,
      labDate: sheet.date || todayIsoDate(),
    });
    const hydrated = hydrateReportWithMarksAndQuestions(
      { ...rec, lastUpdatedAt: new Date().toISOString() },
      labSession
    );
    upsertDailyLabActivityReport(hydrated);
  }
}

/**
 * Queries real individual DailyLabActivityReports for a cohort (every enrolled student
 * gets their own distinct report). Never invents fake numbers: if a student had no
 * recorded session activity on that date, all counters remain 0 / null / Not Recorded.
 */
export function buildDailyLabActivityReportCollection(params: {
  labDate: string;
  semesterNumber: number;
  batch: BatchName;
  subjectId: string;
  labSessionId?: string;
}): {
  reports: DailyLabActivityReport[];
  summary: DailyLabBatchSummary;
  labSessionsForFilter: LabSession[];
} {
  const allUsers = getAllUsersSanitized();
  const subjects = getSubjects();
  const allLabSessions = getLabSessions();
  const allExperiments = getExperiments();

  const subject: Subject | undefined = subjects.find((s) => s.id === params.subjectId);
  const matchingSessions = allLabSessions.filter(
    (ls) =>
      ls.semesterNumber === params.semesterNumber &&
      ls.batch === params.batch &&
      (!params.subjectId || ls.subjectId === params.subjectId)
  );

  const selectedSession =
    (params.labSessionId && params.labSessionId !== 'all'
      ? matchingSessions.find((ls) => ls.id === params.labSessionId) ||
        allLabSessions.find((ls) => ls.id === params.labSessionId)
      : matchingSessions.find((ls) => ls.startDate === params.labDate) ||
        matchingSessions.find((ls) => ls.status === 'ongoing') ||
        matchingSessions[0]) || null;

  const enrolledStudents = allUsers
    .filter(
      (u) =>
        u.role === 'student' &&
        (u.semester || u.currentSemester || 5) === params.semesterNumber &&
        u.batch === params.batch
    )
    .sort((a, b) => (a.usn || a.name).localeCompare(b.usn || b.name));

  const savedReports = getDailyLabActivityReportsFiltered({
    labDate: params.labDate,
    semesterNumber: params.semesterNumber,
    batch: params.batch,
    subjectId: params.subjectId,
    labSessionId:
      params.labSessionId && params.labSessionId !== 'all' ? params.labSessionId : undefined,
  });

  const allStudentSessions = getStudentLabSessions();
  const allSubmissions = getSubmissions();
  const allExecLogs = getStudentExecutionLogs();
  const nowIso = new Date().toISOString();

  const reports: DailyLabActivityReport[] = enrolledStudents.map((student) => {
    // 1. Check persisted date-wise snapshot first
    const persisted =
      savedReports.find(
        (r) =>
          r.studentId === student.id &&
          (!selectedSession || !params.labSessionId || params.labSessionId === 'all' || r.labSessionId === selectedSession.id)
      ) || null;

    if (persisted) {
      const refSession = getLabSessionById(persisted.labSessionId) || selectedSession;
      return hydrateReportWithMarksAndQuestions(persisted, refSession);
    }

    // 2. Check genuine historical SQLite activity occurring on `params.labDate` (never fabricated!)
    const dayPrefix = params.labDate;
    const authEvents = getUserAuthEventsForDate(student.id, params.labDate);
    const slsForDate = allStudentSessions.filter((s) => {
      if (s.studentId !== student.id) return false;
      if (selectedSession && s.labSessionId !== selectedSession.id && params.labSessionId && params.labSessionId !== 'all') {
        return false;
      }
      const startDay = (s.sessionStartTime || s.loginTime || '').split('T')[0];
      const lastDay = (s.lastInteractionTime || '').split('T')[0];
      return startDay === dayPrefix || lastDay === dayPrefix;
    });
    const activeSls = slsForDate[0] || null;
    const slsSession = activeSls ? getLabSessionById(activeSls.labSessionId) : selectedSession;
    const effectiveSessionId = slsSession?.id || selectedSession?.id || `unstarted-${params.subjectId}`;

    const execLogsForDate = allExecLogs.filter(
      (l) =>
        l.studentId === student.id &&
        l.timestamp.startsWith(dayPrefix) &&
        (!slsSession || l.labSessionId === slsSession.id)
    );
    const submissionsForDate = allSubmissions.filter(
      (sub) =>
        sub.studentId === student.id &&
        sub.submittedAt.startsWith(dayPrefix) &&
        (!slsSession || sub.labSessionId === slsSession.id)
    );

    const loginTime =
      authEvents.find((e) => e.eventType === 'login')?.timestamp ||
      (activeSls?.loginTime && activeSls.loginTime.includes('T') ? activeSls.loginTime : null);
    const logoutTime =
      [...authEvents].reverse().find((e) => e.eventType === 'logout')?.timestamp ||
      (activeSls?.logoutTime && activeSls.logoutTime.includes('T') ? activeSls.logoutTime : null);

    // Reconstruct real run entries only from genuine recorded logs/submissions on that date
    const chronologicalRuns = execLogsForDate
      .filter((l) => l.actionType === 'compilation' || l.actionType === 'execution' || l.actionType === 'submission')
      .slice()
      .sort((a, b) => a.timestamp.localeCompare(b.timestamp));

    const executionHistory: DailyLabRunEntry[] = chronologicalRuns.map((log, idx) => {
      const matchedSub =
        log.actionType === 'submission'
          ? submissionsForDate.find((sub) => Math.abs(new Date(sub.submittedAt).getTime() - new Date(log.timestamp).getTime()) < 5000)
          : undefined;
      const isCorrect =
        log.actionType === 'submission'
          ? log.verdict === 'Accepted'
          : log.success && (log.verdict === 'Accepted' || (matchedSub?.status === 'Accepted'));

      const mappedStatus: DailyLabRunEntry['status'] =
        log.verdict === 'Accepted'
          ? 'Accepted'
          : log.verdict === 'Wrong Answer'
          ? 'Wrong Answer'
          : log.actionType === 'compilation' || log.verdict === 'Compilation Error'
          ? 'Compilation Error'
          : log.verdict === 'Time Limit Exceeded'
          ? 'Time Limit Exceeded'
          : !log.success
          ? 'Runtime Error'
          : 'Executed';

      return {
        id: log.id,
        runNumber: idx + 1,
        actionType: log.actionType === 'submission' ? 'submit' : 'run',
        experimentId: log.experimentId,
        experimentTitle: log.experimentTitle,
        language: log.language,
        timestamp: log.timestamp,
        status: mappedStatus,
        isCorrectOutput: Boolean(isCorrect),
        errorMessage: !log.success ? log.details : undefined,
        testCasesPassed: matchedSub?.testCaseResults?.filter((t) => t.passed).length,
        totalTestCases: matchedSub?.testCaseResults?.length,
      };
    });

    const firstCorrect = executionHistory.find((e) => e.isCorrectOutput) || null;
    const writtenExpIds = Array.from(
      new Set([
        ...Object.keys(activeSls?.draftsByExperiment || {}),
        ...execLogsForDate
          .filter((l) => l.actionType === 'code_modified' || l.actionType === 'submission' || l.actionType === 'execution')
          .map((l) => l.experimentId),
      ])
    ).filter((expId) => {
      const draftCode = activeSls?.draftsByExperiment?.[expId]?.code;
      if (!draftCode) return true;
      const exp = allExperiments.find((e) => e.id === expId);
      return draftCode.trim() !== (exp?.starterCode || '').trim();
    });

    const modifiedExpIds = Array.from(
      new Set(
        execLogsForDate
          .filter((l) => l.actionType === 'code_modified')
          .map((l) => l.experimentId)
      )
    );

    const baseReport: DailyLabActivityReport = {
      id: makeDailyReportId({
        labDate: params.labDate,
        semesterNumber: params.semesterNumber,
        batch: params.batch,
        subjectId: params.subjectId,
        labSessionId: effectiveSessionId,
        studentId: student.id,
      }),
      labDate: params.labDate,
      semesterNumber: params.semesterNumber,
      batch: params.batch,
      subjectId: params.subjectId,
      subjectCode: subject?.code || slsSession?.subjectCode || `IS${params.semesterNumber}04`,
      subjectName: subject?.name || slsSession?.subjectName || 'Programming Laboratory',
      labSessionId: effectiveSessionId,
      labName:
        slsSession?.title ||
        slsSession?.experimentName ||
        `${subject?.code || 'Lab'} Session (${params.labDate})`,
      studentId: student.id,
      studentName: student.name,
      usn: student.usn || '',
      loginTime,
      logoutTime,
      activeCodingTimeSeconds: activeSls?.activeTimeSeconds ?? 0,
      idleTimeSeconds: activeSls?.idleTimeSeconds ?? 0,
      typingEditingTimeSeconds: 0,
      programsWrittenCount: writtenExpIds.length,
      programsModifiedCount: modifiedExpIds.length,
      writtenExperimentIds: writtenExpIds,
      modifiedExperimentIds: modifiedExpIds,
      codeModificationEvents: execLogsForDate.filter((l) => l.actionType === 'code_modified').length,
      totalRunAttempts: executionHistory.length,
      runOnlyAttempts: executionHistory.filter((e) => e.actionType === 'run').length,
      submitAttempts: executionHistory.filter((e) => e.actionType === 'submit').length,
      successfulCompilations: executionHistory.filter((e) => e.status !== 'Compilation Error').length,
      failedCompilations: executionHistory.filter((e) => e.status === 'Compilation Error').length,
      executionHistory,
      firstCorrectRunNumber: firstCorrect ? firstCorrect.runNumber : null,
      firstCorrectRunTimestamp: firstCorrect ? firstCorrect.timestamp : null,
      completedQuestions: [],
      pendingQuestions: [],
      conductionMarks: 0,
      recordMarks: 0,
      vivaOrQuizMarks: 0,
      selectedActivityType: slsSession?.evaluationActivityType || 'quiz',
      deductionMarks: 0,
      finalMarks: null,
      maxMarks: 30,
      resultStatus: 'Not Recorded',
      performanceStatus: 'Not Evaluated',
      attendanceStatus: 'Not Marked',
      lastUpdatedAt: activeSls?.lastInteractionTime || nowIso,
    };

    return hydrateReportWithMarksAndQuestions(baseReport, slsSession);
  });

  // Compute real cohort summary
  const presentOrActiveStudents = reports.filter(
    (r) =>
      r.attendanceStatus === 'Present' ||
      r.attendanceStatus === 'Make-up Lab Completed' ||
      r.totalRunAttempts > 0 ||
      r.activeCodingTimeSeconds > 0 ||
      Boolean(r.loginTime)
  ).length;
  const absentStudents = reports.filter(
    (r) => r.attendanceStatus === 'Regular Absent' || r.performanceStatus === 'Absent'
  ).length;
  const completedStudents = reports.filter((r) => r.completedQuestions.length > 0).length;
  const totalCount = reports.length;

  const avgActiveMinutes =
    totalCount > 0
      ? roundTo2(
          reports.reduce((acc, r) => acc + r.activeCodingTimeSeconds, 0) / totalCount / 60
        )
      : 0;
  const avgIdleMinutes =
    totalCount > 0
      ? roundTo2(reports.reduce((acc, r) => acc + r.idleTimeSeconds, 0) / totalCount / 60)
      : 0;
  const avgTypingMinutes =
    totalCount > 0
      ? roundTo2(
          reports.reduce((acc, r) => acc + r.typingEditingTimeSeconds, 0) / totalCount / 60
        )
      : 0;

  const firstCorrectValues = reports
    .map((r) => r.firstCorrectRunNumber)
    .filter((v): v is number => typeof v === 'number' && v > 0);
  const averageFirstCorrectRun =
    firstCorrectValues.length > 0
      ? roundTo2(firstCorrectValues.reduce((a, b) => a + b, 0) / firstCorrectValues.length)
      : null;

  const evaluatedMarks = reports
    .map((r) => r.finalMarks)
    .filter((m): m is number => typeof m === 'number' && Number.isFinite(m));
  const averageMarks =
    evaluatedMarks.length > 0
      ? roundTo2(evaluatedMarks.reduce((a, b) => a + b, 0) / evaluatedMarks.length)
      : null;
  const highestMarks = evaluatedMarks.length > 0 ? Math.max(...evaluatedMarks) : null;

  const summary: DailyLabBatchSummary = {
    labDate: params.labDate,
    semesterNumber: params.semesterNumber,
    batch: params.batch,
    subjectId: params.subjectId,
    subjectCode: subject?.code || `IS${params.semesterNumber}04`,
    subjectName: subject?.name || 'Programming Laboratory',
    labSessionId: selectedSession?.id || 'all',
    labName:
      selectedSession?.title ||
      selectedSession?.experimentName ||
      `${subject?.code || 'Lab'} Session`,
    totalStudents: totalCount,
    presentOrActiveStudents,
    absentStudents,
    completedStudents,
    averageActiveMinutes: avgActiveMinutes,
    averageIdleMinutes: avgIdleMinutes,
    averageTypingMinutes: avgTypingMinutes,
    totalRunAttempts: reports.reduce((acc, r) => acc + r.totalRunAttempts, 0),
    averageFirstCorrectRun,
    averageMarks,
    highestMarks,
    generatedAt: nowIso,
  };

  return {
    reports,
    summary,
    labSessionsForFilter: matchingSessions,
  };
}
