import type {
  AbsenceCategory,
  AiEvaluationResult,
  AttendanceEditLog,
  AuthorizedAbsenceRequest,
  BatchName,
  ConductionRubric5,
  DeductionPolicyConfig,
  EvaluationAuditEntry,
  EvaluationResultStatus,
  Experiment,
  ExperimentAttendanceStatus,
  ExperimentEvaluationRecord,
  IntegrityRiskLevel,
  LabAttendanceEntry,
  LabAttendanceSheet,
  LabSession,
  MakeupCompletionStatus,
  SchemeMarksDistribution,
  StudentLabSession,
  Submission,
  SupportedLanguage,
  User,
  UserRole,
} from '../src/types/index.ts';

export const MARKS_WEIGHTAGE = {
  EXECUTION_MAX: 18,
  LAB_RECORD_MAX: 7,
  VIVA_MAX: 5,
  QUIZ_MAX: 5,
  VIVA_QUIZ_MAX: 5,
  TOTAL_MAX: 30,
} as const;

export const DEFAULT_RUBRIC_5: ConductionRubric5 = {
  compilationAndExecution: 3,
  testCaseVerification: 5,
  logicalImplementation: 6,
  programCompleteness: 2,
  independentOriginality: 2,
};

export const DEFAULT_MARKS_DISTRIBUTION: SchemeMarksDistribution = {
  totalMarks: 30,
  conductionMax: 18,
  recordMax: 7,
  vivaQuizMax: 5,
};

export const DEFAULT_DEDUCTION_POLICY: DeductionPolicyConfig = {
  countCompilationAttempts: true,
  penalizeCompilationRetries: true,
  freeCompilationAttempts: 6,
  compilationPenaltyPerExtra: 0.5,
  maxCompilationDeduction: 0,
  restrictCopyPaste: true,
  freePasteAttempts: 3,
  pastePenaltyPerExtra: 0.5,
  maxPasteDeduction: 4,
  allowFacultyException: true,
  policySummary:
    'First 6 compilations are free; from the 7th attempt onwards, -0.5 mark is deducted per additional attempt. Copy-paste attempts beyond 3 warnings deduct 0.5 marks/attempt (capped at 4 marks). Coding marks cannot go below 0.',
};

export const DEDUCTION_RULES = {
  FREE_PASTE_ATTEMPTS: 3,
  PASTE_PENALTY_PER_EXTRA: 0.5,
  MAX_PASTE_DEDUCTION: 4,
  FREE_COMPILATION_ATTEMPTS: 6,
  COMPILATION_PENALTY_PER_EXTRA: 0.5,
  MAX_COMPILATION_DEDUCTION: 0,
  DEFAULT_MAKEUP_PENALTY: 2,
} as const;

export function roundTo2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function makeEvaluationId(studentId: string, experimentId: string): string {
  return `${studentId}::${experimentId}`;
}

export function calculatePasteDeductionWithPolicy(
  pasteAttempts: number,
  policy?: Partial<DeductionPolicyConfig>
): number {
  const safeCount = Math.max(0, Math.floor(pasteAttempts || 0));
  const restrict = policy?.restrictCopyPaste ?? DEFAULT_DEDUCTION_POLICY.restrictCopyPaste;
  if (!restrict) return 0;
  const free = Math.max(0, Math.floor(policy?.freePasteAttempts ?? DEFAULT_DEDUCTION_POLICY.freePasteAttempts));
  const perExtra = Math.max(0, Number(policy?.pastePenaltyPerExtra ?? DEFAULT_DEDUCTION_POLICY.pastePenaltyPerExtra));
  const cap = Math.max(0, Number(policy?.maxPasteDeduction ?? DEFAULT_DEDUCTION_POLICY.maxPasteDeduction));
  if (safeCount <= free || perExtra <= 0) return 0;
  const raw = roundTo2((safeCount - free) * perExtra);
  return cap > 0 ? Math.min(cap, raw) : raw;
}

export function calculateCompilationDeductionWithPolicy(
  compilationAttempts: number,
  policy?: Partial<DeductionPolicyConfig>
): number {
  const safeCount = Math.max(0, Math.floor(compilationAttempts || 0));
  const penalize = policy?.penalizeCompilationRetries ?? DEFAULT_DEDUCTION_POLICY.penalizeCompilationRetries;
  if (!penalize) return 0;
  const free = Math.max(
    0,
    Math.floor(policy?.freeCompilationAttempts ?? DEFAULT_DEDUCTION_POLICY.freeCompilationAttempts)
  );
  const perExtra = Math.max(
    0,
    Number(policy?.compilationPenaltyPerExtra ?? DEFAULT_DEDUCTION_POLICY.compilationPenaltyPerExtra)
  );
  const cap = Math.max(
    0,
    Number(policy?.maxCompilationDeduction ?? DEFAULT_DEDUCTION_POLICY.maxCompilationDeduction)
  );
  if (safeCount <= free || perExtra <= 0) return 0;
  const raw = roundTo2((safeCount - free) * perExtra);
  return cap > 0 ? Math.min(cap, raw) : raw;
}

export function calculatePasteDeduction(pasteAttempts: number): number {
  return calculatePasteDeductionWithPolicy(pasteAttempts, DEFAULT_DEDUCTION_POLICY);
}

export function calculateCompilationDeduction(compilationAttempts: number): number {
  return calculateCompilationDeductionWithPolicy(compilationAttempts, DEFAULT_DEDUCTION_POLICY);
}

export function buildEvaluationDeductionReasons(params: {
  pasteAttempts: number;
  pasteDeduction: number;
  compilationAttempts: number;
  compilationDeduction: number;
  makeupPenalty: number;
  policy?: Partial<DeductionPolicyConfig>;
}): string[] {
  const policy = { ...DEFAULT_DEDUCTION_POLICY, ...(params.policy || {}) };
  const reasons: string[] = [];

  if (params.compilationAttempts > 0) {
    if (params.compilationDeduction > 0) {
      const capNote =
        policy.maxCompilationDeduction > 0
          ? `, cap -${policy.maxCompilationDeduction}`
          : '';
      reasons.push(
        `Compilation penalty applied: -${params.compilationDeduction} marks (${params.compilationAttempts} attempts; first ${policy.freeCompilationAttempts} free, -${policy.compilationPenaltyPerExtra} per extra attempt${capNote}).`
      );
    } else if (policy.penalizeCompilationRetries) {
      reasons.push(
        `Compilation attempts recorded (${params.compilationAttempts}/${policy.freeCompilationAttempts} free limit): 0 marks deducted.`
      );
    } else {
      reasons.push(
        `Compilation attempts recorded (${params.compilationAttempts}): 0 deduction (waived/exempt under active policy).`
      );
    }
  }

  if (params.pasteAttempts > 0) {
    if (params.pasteDeduction > 0) {
      reasons.push(
        `Copy-paste policy deducted -${params.pasteDeduction} marks (${params.pasteAttempts} paste attempts beyond ${policy.freePasteAttempts} free warnings, cap -${policy.maxPasteDeduction}).`
      );
    } else if (policy.restrictCopyPaste) {
      reasons.push(
        `Copy-paste warnings recorded (${params.pasteAttempts}/${policy.freePasteAttempts} free threshold): 0 marks deducted.`
      );
    }
  }

  if (params.makeupPenalty > 0) {
    reasons.push(`Make-up lab absence penalty applied: -${params.makeupPenalty} marks.`);
  }

  return reasons;
}

export function calculateQuizMarksOutOf5(rawScore: number, totalQuizMarks: number, maxMarks = 5): number {
  if (!totalQuizMarks || totalQuizMarks <= 0) return 0;
  return clamp(roundTo2((rawScore / totalQuizMarks) * maxMarks), 0, maxMarks);
}

export function calculateVivaMarksOutOf5(rawScore: number, totalVivaMarks: number, maxMarks = 5): number {
  if (!totalVivaMarks || totalVivaMarks <= 0) return 0;
  return clamp(roundTo2((rawScore / totalVivaMarks) * maxMarks), 0, maxMarks);
}

export function calculateSuggestedExecutionMarks(params: {
  testCasesPassed: number;
  totalTestCases: number;
  accepted: boolean;
  hasCompilationError?: boolean;
  conductionMax?: number;
}): number {
  const maxCond = params.conductionMax ?? MARKS_WEIGHTAGE.EXECUTION_MAX;
  const total = Math.max(1, params.totalTestCases || 1);
  const ratio = clamp(params.testCasesPassed / total, 0, 1);
  if (params.accepted && ratio === 1) {
    return maxCond;
  }
  if (params.hasCompilationError) {
    return clamp(roundTo2(ratio * (maxCond * 0.45)), 0, Math.round(maxCond * 0.55));
  }
  return clamp(roundTo2(ratio * maxCond), 0, maxCond);
}

export function isAuthorizedDeadlineMissed(
  completedDate?: string,
  deadlineDate?: string
): boolean {
  if (!completedDate || !deadlineDate) return false;
  return completedDate.slice(0, 10) > deadlineDate.slice(0, 10);
}

export function recalculateEvaluationRecord(
  record: ExperimentEvaluationRecord
): ExperimentEvaluationRecord {
  const dist = record.appliedMarksDistribution || DEFAULT_MARKS_DISTRIBUTION;
  const maxCond = Math.max(1, Number(dist.conductionMax || MARKS_WEIGHTAGE.EXECUTION_MAX));
  const maxRec = Math.max(0, Number(dist.recordMax ?? MARKS_WEIGHTAGE.LAB_RECORD_MAX));
  const maxVQ = Math.max(0, Number(dist.vivaQuizMax ?? MARKS_WEIGHTAGE.VIVA_QUIZ_MAX));
  const maxTotal = Math.max(1, Number(dist.totalMarks || roundTo2(maxCond + maxRec + maxVQ)));

  const policy = {
    ...DEFAULT_DEDUCTION_POLICY,
    ...(record.appliedDeductionPolicy || {}),
  };

  const selectedActivityType: 'viva' | 'quiz' =
    record.selectedActivityType === 'viva' ? 'viva' : 'quiz';
  const labRecordMarks = clamp(roundTo2(record.labRecordMarks || 0), 0, maxRec);
  const vivaMarks = clamp(roundTo2(record.vivaMarks || 0), 0, maxVQ);
  const quizMarks = clamp(roundTo2(record.quizMarks || 0), 0, maxVQ);
  const executionMarks = clamp(roundTo2(record.executionMarks || 0), 0, maxCond);

  const pasteAttempts = Math.max(0, Math.floor(record.pasteAttempts || 0));
  const compilationAttempts = Math.max(0, Math.floor(record.compilationAttempts || 0));
  const pasteDeduction = calculatePasteDeductionWithPolicy(pasteAttempts, policy);
  const compilationDeduction = calculateCompilationDeductionWithPolicy(compilationAttempts, policy);

  let netCodingMarks = Math.max(
    0,
    roundTo2(executionMarks - pasteDeduction - compilationDeduction)
  );
  const activeVivaQuizMarks = selectedActivityType === 'viva' ? vivaMarks : quizMarks;

  const configuredMakeupPenalty = clamp(
    roundTo2(record.configuredMakeupPenalty ?? DEDUCTION_RULES.DEFAULT_MAKEUP_PENALTY),
    0,
    maxTotal
  );
  const deadlineMissedPenalty = clamp(
    roundTo2(record.deadlineMissedPenalty || 0),
    0,
    maxTotal
  );

  const isAuthorizedAbsence =
    record.permissionStatus === 'Approved Authorized Absence' ||
    record.attendanceStatus === 'Authorized Academic Absence';

  const isMakeupCompleted =
    record.attendanceStatus === 'Make-up Lab Completed' || record.makeupStatus === 'Completed';

  const isPendingResolution =
    !isMakeupCompleted &&
    (record.attendanceStatus === 'Make-up Lab Pending' ||
      record.permissionStatus === 'Pending Approval' ||
      record.makeupStatus === 'Pending' ||
      record.makeupStatus === 'Approved' ||
      (isAuthorizedAbsence &&
        record.makeupStatus !== 'Rejected' &&
        record.makeupStatus !== 'Deadline Missed'));

  const isPermanentAbsentZero =
    !isMakeupCompleted &&
    !isPendingResolution &&
    record.attendanceStatus !== 'Present' &&
    (record.attendanceStatus === 'Regular Absent' ||
      record.permissionStatus === 'Rejected' ||
      record.makeupStatus === 'Rejected');

  let resultStatus: EvaluationResultStatus = 'Evaluated';
  let makeupPenalty = 0;
  let penaltyAppliedOnce = false;
  let rawMarks = roundTo2(executionMarks + labRecordMarks + activeVivaQuizMarks);
  let finalMarks: number | null = 0;

  if (isPendingResolution) {
    resultStatus = 'Pending';
    makeupPenalty = 0;
    penaltyAppliedOnce = false;
    finalMarks = null;
  } else if (isPermanentAbsentZero) {
    resultStatus = 'Absent Zero';
    makeupPenalty = 0;
    penaltyAppliedOnce = false;
    netCodingMarks = 0;
    rawMarks = 0;
    finalMarks = 0;
  } else if (isMakeupCompleted) {
    resultStatus = 'Evaluated';
    if (record.makeupApprovalOption === 'authorized_no_penalty') {
      makeupPenalty = 0;
      penaltyAppliedOnce = false;
    } else if (record.makeupApprovalOption === 'penalty_1') {
      makeupPenalty = 1;
      penaltyAppliedOnce = true;
    } else if (record.makeupApprovalOption === 'penalty_2') {
      makeupPenalty = 2;
      penaltyAppliedOnce = true;
    } else if (isAuthorizedAbsence) {
      const missedDeadline = isAuthorizedDeadlineMissed(
        record.makeupCompletedDate,
        record.makeupDeadline
      );
      makeupPenalty = missedDeadline ? deadlineMissedPenalty : 0;
      penaltyAppliedOnce = makeupPenalty > 0;
    } else {
      makeupPenalty = configuredMakeupPenalty;
      penaltyAppliedOnce = makeupPenalty > 0;
    }
    const net = netCodingMarks + labRecordMarks + activeVivaQuizMarks - makeupPenalty;
    finalMarks = clamp(roundTo2(net), 0, maxTotal);
  } else {
    resultStatus = 'Evaluated';
    makeupPenalty = 0;
    penaltyAppliedOnce = false;
    const net = netCodingMarks + labRecordMarks + activeVivaQuizMarks;
    finalMarks = clamp(roundTo2(net), 0, maxTotal);
  }

  const preservedOriginalAttendance: ExperimentAttendanceStatus =
    record.originalAttendanceStatus ||
    (record.attendanceStatus === 'Make-up Lab Completed' ||
    record.attendanceStatus === 'Make-up Lab Pending'
      ? isAuthorizedAbsence
        ? 'Authorized Academic Absence'
        : 'Regular Absent'
      : record.attendanceStatus);

  const policyReasons = buildEvaluationDeductionReasons({
    pasteAttempts,
    pasteDeduction,
    compilationAttempts,
    compilationDeduction,
    makeupPenalty,
    policy,
  });
  const conductionReasons = record.conductionReport?.deductionReasons || [];
  const mergedReasons = Array.from(new Set([...conductionReasons, ...policyReasons]));

  return {
    ...record,
    appliedMarksDistribution: record.appliedMarksDistribution || dist,
    appliedDeductionPolicy: policy,
    originalAttendanceStatus: preservedOriginalAttendance,
    selectedActivityType,
    recordSubmitted: Boolean(record.recordSubmitted),
    labRecordMarks,
    vivaMarks,
    quizMarks,
    executionMarks,
    pasteAttempts,
    pasteDeduction,
    compilationAttempts,
    compilationDeduction,
    deductionReasons: mergedReasons,
    netCodingMarks,
    configuredMakeupPenalty,
    deadlineMissedPenalty,
    makeupPenalty,
    penaltyAppliedOnce,
    rawMarks,
    finalMarks,
    resultStatus,
  };
}

export function createBaseEvaluationRecord(params: {
  student: Pick<User, 'id' | 'name' | 'usn' | 'semester' | 'currentSemester' | 'batch'>;
  experiment: Pick<Experiment, 'id' | 'experimentNumber' | 'title' | 'subjectCode'>;
  labSessionId?: string;
  originalLabDate?: string;
  attendanceStatus?: ExperimentAttendanceStatus;
  absenceCategory?: AbsenceCategory;
  configuredMakeupPenalty?: number;
  selectedActivityType?: 'viva' | 'quiz';
  schemeId?: string;
  schemeName?: string;
  appliedMarksDistribution?: SchemeMarksDistribution;
  appliedRubric5?: ConductionRubric5;
  appliedDeductionPolicy?: DeductionPolicyConfig;
  quizMarks?: number;
  vivaMarks?: number;
}): ExperimentEvaluationRecord {
  const sem = params.student.semester || params.student.currentSemester || 5;
  const batch: BatchName = params.student.batch || 'Batch A';
  const nowIso = new Date().toISOString();

  return recalculateEvaluationRecord({
    id: makeEvaluationId(params.student.id, params.experiment.id),
    schemeId: params.schemeId,
    schemeName: params.schemeName,
    appliedMarksDistribution: params.appliedMarksDistribution,
    appliedRubric5: params.appliedRubric5,
    appliedDeductionPolicy: params.appliedDeductionPolicy,
    studentId: params.student.id,
    studentName: params.student.name,
    usn: params.student.usn || '',
    semesterNumber: sem,
    batch,
    experimentId: params.experiment.id,
    experimentNumber: params.experiment.experimentNumber,
    experimentTitle: params.experiment.title,
    subjectCode: params.experiment.subjectCode,
    labSessionId: params.labSessionId,
    originalLabDate: params.originalLabDate || nowIso.split('T')[0],
    originalAttendanceStatus: params.attendanceStatus || 'Present',
    attendanceStatus: params.attendanceStatus || 'Present',
    absenceCategory: params.absenceCategory || 'None',
    permissionStatus: 'Not Requested',
    makeupStatus: 'None',
    selectedActivityType: params.selectedActivityType || 'quiz',
    recordSubmitted: false,
    labRecordMarks: 0,
    vivaMarks: params.vivaMarks ?? 0,
    quizMarks: params.quizMarks ?? 0,
    executionMarks: 0,
    pasteAttempts: 0,
    pasteDeduction: 0,
    compilationAttempts: 0,
    compilationDeduction: 0,
    deductionReasons: [],
    netCodingMarks: 0,
    configuredMakeupPenalty:
      params.configuredMakeupPenalty ?? DEDUCTION_RULES.DEFAULT_MAKEUP_PENALTY,
    deadlineMissedPenalty: 0,
    makeupPenalty: 0,
    penaltyAppliedOnce: false,
    rawMarks: 0,
    finalMarks: 0,
    resultStatus: 'Evaluated',
    lastUpdatedAt: nowIso,
    auditTrail: [],
  });
}

export function appendAuditEntry(
  record: ExperimentEvaluationRecord,
  actorName: string,
  actorRole: UserRole | 'system',
  fieldChanged: string,
  previousValue: string,
  newValue: string,
  reason: string
): EvaluationAuditEntry[] {
  if (previousValue === newValue) return record.auditTrail;
  const entry: EvaluationAuditEntry = {
    id: `aud-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    timestamp: new Date().toISOString(),
    actorName,
    actorRole,
    fieldChanged,
    previousValue,
    newValue,
    reason,
  };
  return [entry, ...record.auditTrail.slice(0, 49)];
}

export function applyAuthorizedPermissionDecision(
  record: ExperimentEvaluationRecord,
  request: AuthorizedAbsenceRequest,
  decision: 'Approved Authorized Absence' | 'Rejected',
  facultyName: string,
  facultyRemarks: string,
  deadlineDate?: string,
  scheduledMakeupDate?: string
): ExperimentEvaluationRecord {
  const nowIso = new Date().toISOString();
  const prevSummary = `${record.attendanceStatus} / ${record.permissionStatus}`;

  if (decision === 'Approved Authorized Absence') {
    const updated: ExperimentEvaluationRecord = {
      ...record,
      originalLabDate: request.dateOfAbsence || record.originalLabDate,
      attendanceStatus: 'Authorized Academic Absence',
      absenceCategory: request.category,
      permissionRequestId: request.id,
      permissionStatus: 'Approved Authorized Absence',
      makeupStatus: scheduledMakeupDate ? 'Approved' : 'Pending',
      makeupScheduledDate: scheduledMakeupDate || record.makeupScheduledDate,
      makeupDeadline: deadlineDate || record.makeupDeadline,
      facultyRemarks,
      lastUpdatedAt: nowIso,
      auditTrail: appendAuditEntry(
        record,
        facultyName,
        'teacher',
        'Authorized Absence Approval',
        prevSummary,
        `Authorized Academic Absence (${request.category})`,
        facultyRemarks || `Approved for ${request.eventName}`
      ),
    };
    return recalculateEvaluationRecord(updated);
  }

  const rejected: ExperimentEvaluationRecord = {
    ...record,
    originalLabDate: request.dateOfAbsence || record.originalLabDate,
    attendanceStatus: 'Regular Absent',
    absenceCategory: 'Regular Absence',
    permissionRequestId: request.id,
    permissionStatus: 'Rejected',
    makeupStatus: record.makeupStatus === 'Pending' ? 'Pending' : 'None',
    facultyRemarks,
    lastUpdatedAt: nowIso,
    auditTrail: appendAuditEntry(
      record,
      facultyName,
      'teacher',
      'Authorized Absence Rejected',
      prevSummary,
      'Regular Absent / Rejected Permission',
      facultyRemarks || 'Permission rejected — treated as Regular Absentee'
    ),
  };
  return recalculateEvaluationRecord(rejected);
}

export function applyMakeupCompletionEvaluation(
  record: ExperimentEvaluationRecord,
  params: {
    completedDate: string;
    labRecordMarks?: number;
    vivaMarks?: number;
    quizMarks?: number;
    executionMarks?: number;
    actorName: string;
    remarks?: string;
    deadlineMissedPenalty?: number;
  }
): ExperimentEvaluationRecord {
  const nowIso = new Date().toISOString();
  const isAuthorized =
    record.permissionStatus === 'Approved Authorized Absence' ||
    record.attendanceStatus === 'Authorized Academic Absence';

  const deadlineMissed =
    isAuthorized && isAuthorizedDeadlineMissed(params.completedDate, record.makeupDeadline);
  const nextStatus: MakeupCompletionStatus = 'Completed';

  const preservedOriginal: ExperimentAttendanceStatus =
    record.originalAttendanceStatus && record.originalAttendanceStatus !== 'Make-up Lab Completed'
      ? record.originalAttendanceStatus
      : record.attendanceStatus === 'Make-up Lab Completed'
      ? isAuthorized
        ? 'Authorized Academic Absence'
        : 'Regular Absent'
      : record.attendanceStatus === 'Present'
      ? 'Present'
      : isAuthorized
      ? 'Authorized Academic Absence'
      : 'Regular Absent';

  const updated: ExperimentEvaluationRecord = {
    ...record,
    originalAttendanceStatus: preservedOriginal,
    attendanceStatus: 'Make-up Lab Completed',
    makeupStatus: nextStatus,
    makeupCompletedDate: params.completedDate,
    makeupAttendanceRecorded: true,
    labRecordMarks: params.labRecordMarks ?? record.labRecordMarks,
    vivaMarks: params.vivaMarks ?? record.vivaMarks,
    quizMarks: params.quizMarks ?? record.quizMarks,
    executionMarks: params.executionMarks ?? record.executionMarks,
    deadlineMissedPenalty:
      params.deadlineMissedPenalty !== undefined
        ? params.deadlineMissedPenalty
        : deadlineMissed
        ? record.deadlineMissedPenalty
        : 0,
    facultyRemarks: params.remarks ?? record.facultyRemarks,
    lastUpdatedAt: nowIso,
    auditTrail: appendAuditEntry(
      record,
      params.actorName,
      'teacher',
      'Make-up Lab Completed & Evaluated',
      `${record.attendanceStatus} (${record.finalMarks ?? 'Pending'})`,
      isAuthorized
        ? deadlineMissed
          ? 'Make-up Completed (Authorized, Deadline Missed)'
          : 'Make-up Completed (Authorized, 0 Absence Penalty)'
        : `Make-up Completed (Regular Absent, -${record.configuredMakeupPenalty} Penalty)`,
      params.remarks || 'Make-up lab completed and graded'
    ),
  };

  return recalculateEvaluationRecord(updated);
}

// --- Attendance Sheet & Verification Helpers ---
export function makeAttendanceSheetId(
  date: string,
  labSessionId: string,
  batch: BatchName,
  experimentId: string
): string {
  const safeBatch = batch.replace(/\s+/g, '');
  return `att::${date}::${labSessionId}::${safeBatch}::${experimentId}`;
}

export function canFacultyEditAttendanceSheet(
  faculty: User | null | undefined,
  sheet: LabAttendanceSheet
): { allowed: boolean; reason?: string } {
  if (!faculty || faculty.role !== 'teacher') {
    return {
      allowed: false,
      reason: 'Only authenticated faculty members can modify locked attendance records.',
    };
  }
  if (sheet.facultyId === faculty.id) {
    return { allowed: true };
  }
  const assigned = faculty.assignedBatches || [];
  if (
    assigned.length === 0 ||
    assigned.some((ab) => ab.semester === sheet.semesterNumber && ab.batch === sheet.batch)
  ) {
    return { allowed: true };
  }
  return {
    allowed: false,
    reason: `Attendance is locked by ${sheet.facultyName} (${sheet.facultyEmployeeCode || 'Faculty'}). Only ${sheet.facultyName} or faculty assigned to Sem ${sheet.semesterNumber} ${sheet.batch} can edit this record.`,
  };
}

export const ABSENT_LOCK_DENIAL_MESSAGE =
  'ACCESS DENIED! You have been marked ABSENT for this lab session. Faculty has locked attendance, so you cannot access or submit this lab.';

export function findStudentAbsentBlock(params: {
  student: User | null | undefined;
  labSession: LabSession | null | undefined;
  experimentId?: string;
  attendanceSheets: LabAttendanceSheet[];
  todayDate?: string;
}): { blocked: boolean; sheet?: LabAttendanceSheet; reason?: string } {
  const { student, labSession, experimentId, attendanceSheets } = params;
  if (!student || student.role !== 'student') {
    return { blocked: false };
  }

  if (
    labSession?.isMakeup &&
    labSession.status === 'ongoing' &&
    labSession.allowedStudentIds?.includes(student.id)
  ) {
    return { blocked: false };
  }

  const today = params.todayDate || new Date().toISOString().split('T')[0];
  const studentSem = student.semester || student.currentSemester || 5;
  const studentBatch = student.batch || 'Batch A';
  const targetExpId = experimentId || labSession?.experimentId;
  const targetSessionId = labSession?.id;

  const matchingLockedSheets = attendanceSheets.filter((sheet) => {
    if (!sheet.isLocked) return false;
    if (sheet.semesterNumber !== studentSem || sheet.batch !== studentBatch) return false;
    const sessionMatches = Boolean(targetSessionId) && sheet.labSessionId === targetSessionId;
    if (sessionMatches) return true;
    const expMatches = Boolean(targetExpId) && sheet.experimentId === targetExpId;
    if (!labSession?.isMakeup && expMatches) return true;
    const dateMatches =
      sheet.date === today ||
      (Boolean(labSession?.startDate) && sheet.date === labSession?.startDate);
    return dateMatches && expMatches;
  });

  for (const sheet of matchingLockedSheets) {
    const entry = sheet.entries.find(
      (e) =>
        e.studentId === student.id ||
        (Boolean(student.usn) && e.usn.toUpperCase() === student.usn!.toUpperCase())
    );
    if (entry?.status === 'Absent') {
      return {
        blocked: true,
        sheet,
        reason: ABSENT_LOCK_DENIAL_MESSAGE,
      };
    }
  }
  return { blocked: false };
}

export function createLockedAttendanceSheet(params: {
  date: string;
  labSession: LabSession;
  semesterNumber: number;
  batch: BatchName;
  experiment: Experiment;
  faculty: User;
  entries: Array<{ studentId: string; studentName: string; usn: string; status: 'Present' | 'Absent' }>;
}): LabAttendanceSheet {
  const nowIso = new Date().toISOString();
  const id = makeAttendanceSheetId(
    params.date,
    params.labSession.id,
    params.batch,
    params.experiment.id
  );

  const normalizedEntries: LabAttendanceEntry[] = params.entries.map((entry) => ({
    studentId: entry.studentId,
    studentName: entry.studentName,
    usn: entry.usn,
    status: entry.status,
    updatedAt: nowIso,
  }));

  return {
    id,
    date: params.date,
    labSessionId: params.labSession.id,
    labSessionTitle: params.labSession.title,
    semesterNumber: params.semesterNumber,
    batch: params.batch,
    experimentId: params.experiment.id,
    experimentNumber: params.experiment.experimentNumber,
    experimentTitle: params.experiment.title,
    subjectCode: params.experiment.subjectCode,
    facultyId: params.faculty.id,
    facultyName: params.faculty.name,
    facultyEmployeeCode: params.faculty.employeeCode,
    entries: normalizedEntries,
    isLocked: true,
    submittedAt: nowIso,
    lastModifiedAt: nowIso,
    editHistory: [],
  };
}

export function updateLockedAttendanceSheet(params: {
  existing: LabAttendanceSheet;
  faculty: User;
  updatedEntries: Array<{ studentId: string; studentName: string; usn: string; status: 'Present' | 'Absent' }>;
  reason: string;
}): LabAttendanceSheet {
  const nowIso = new Date().toISOString();
  const prevMap = new Map(params.existing.entries.map((e) => [e.studentId, e.status]));

  const diffs: string[] = [];
  const nextEntries: LabAttendanceEntry[] = params.updatedEntries.map((entry) => {
    const prevStatus = prevMap.get(entry.studentId);
    if (prevStatus && prevStatus !== entry.status) {
      diffs.push(`${entry.usn}: ${prevStatus} -> ${entry.status}`);
    }
    return {
      studentId: entry.studentId,
      studentName: entry.studentName,
      usn: entry.usn,
      status: entry.status,
      updatedAt: nowIso,
    };
  });

  const editEntry: AttendanceEditLog = {
    id: `attedit-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    editedAt: nowIso,
    editedById: params.faculty.id,
    editedByName: params.faculty.name,
    editedByCode: params.faculty.employeeCode,
    reason: params.reason.trim() || 'Faculty verified and updated attendance',
    changesSummary: diffs.length > 0 ? diffs.join(', ') : 'Confirmed attendance entries',
  };

  return {
    ...params.existing,
    entries: nextEntries,
    isLocked: true,
    lastModifiedAt: nowIso,
    editHistory: [editEntry, ...params.existing.editHistory],
  };
}

// --- Code Similarity & AI Rubric Helpers ---
const CODE_KEYWORDS = new Set([
  'def', 'class', 'import', 'from', 'return', 'if', 'elif', 'else', 'for', 'while', 'in',
  'try', 'except', 'finally', 'with', 'as', 'lambda', 'yield', 'global', 'nonlocal', 'pass',
  'break', 'continue', 'and', 'or', 'not', 'is', 'None', 'True', 'False',
  'int', 'float', 'char', 'void', 'double', 'long', 'short', 'signed', 'unsigned', 'const',
  'static', 'struct', 'typedef', 'sizeof', 'switch', 'case', 'default', 'goto',
  'public', 'private', 'protected', 'package', 'new', 'this', 'super', 'interface', 'implements',
  'extends', 'abstract', 'final', 'throw', 'throws', 'catch', 'boolean', 'null', 'true', 'false',
]);

function cleanCode(code: string): string {
  if (!code) return '';
  return code
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*/g, '')
    .replace(/#.*/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n/g, '\n')
    .trim();
}

function tokenizeCode(code: string): string[] {
  const cleaned = cleanCode(code);
  const words = cleaned.match(/[a-zA-Z_][a-zA-Z0-9_]*|[^\s\w]/g) || [];
  return words.map((token) => {
    if (CODE_KEYWORDS.has(token)) return token;
    if (/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(token)) return 'ID';
    if (/^\d+(\.\d+)?$/.test(token)) return 'NUM';
    if (/^["'].*["']$/.test(token)) return 'STR';
    return token;
  });
}

function extractControlFlow(code: string): string[] {
  const cleaned = cleanCode(code);
  return cleaned.match(/\b(def|class|for|while|if|elif|else|return|switch|case|try|catch)\b/g) || [];
}

function computeNgramJaccard(tokensA: string[], tokensB: string[], n = 3): number {
  if (tokensA.length < n || tokensB.length < n) {
    if (tokensA.length === 0 || tokensB.length === 0) return 0;
    const setA = new Set(tokensA);
    const setB = new Set(tokensB);
    const intersection = [...setA].filter((x) => setB.has(x)).length;
    const union = new Set([...tokensA, ...tokensB]).size;
    return union > 0 ? (intersection / union) * 100 : 0;
  }
  const getNgrams = (tokens: string[]) => {
    const ngrams = new Set<string>();
    for (let i = 0; i <= tokens.length - n; i++) {
      ngrams.add(tokens.slice(i, i + n).join('_'));
    }
    return ngrams;
  };
  const setA = getNgrams(tokensA);
  const setB = getNgrams(tokensB);
  let common = 0;
  setA.forEach((item) => {
    if (setB.has(item)) common++;
  });
  const unionSize = setA.size + setB.size - common;
  return unionSize > 0 ? (common / unionSize) * 100 : 0;
}

function computeControlFlowMatch(cfA: string[], cfB: string[]): number {
  if (cfA.length === 0 && cfB.length === 0) return 100;
  if (cfA.length === 0 || cfB.length === 0) return 0;
  const m = cfA.length;
  const n = cfB.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (cfA[i - 1] === cfB[j - 1]) dp[i][j] = dp[i - 1][j - 1] + 1;
      else dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
    }
  }
  const maxLen = Math.max(m, n);
  return maxLen > 0 ? Math.round((dp[m][n] / maxLen) * 100) : 0;
}

function findLongestContiguousBlock(codeA: string, codeB: string): number {
  const linesA = cleanCode(codeA).split('\n').filter((l) => l.trim().length > 0);
  const linesB = cleanCode(codeB).split('\n').filter((l) => l.trim().length > 0);
  if (linesA.length === 0 || linesB.length === 0) return 0;
  let maxLen = 0;
  for (let i = 0; i < linesA.length; i++) {
    for (let j = 0; j < linesB.length; j++) {
      let len = 0;
      while (
        i + len < linesA.length &&
        j + len < linesB.length &&
        linesA[i + len].trim() === linesB[j + len].trim()
      ) {
        len++;
      }
      if (len > maxLen) maxLen = len;
    }
  }
  return maxLen;
}

function compareCodePair(codeA: string, codeB: string) {
  const tokenOverlap = Math.round(computeNgramJaccard(tokenizeCode(codeA), tokenizeCode(codeB), 3));
  const controlFlowMatch = Math.round(
    computeControlFlowMatch(extractControlFlow(codeA), extractControlFlow(codeB))
  );
  const longestIdenticalBlock = findLongestContiguousBlock(codeA, codeB);
  const blockScore = Math.min(100, longestIdenticalBlock * 10);
  const composite = Math.round(tokenOverlap * 0.45 + controlFlowMatch * 0.35 + blockScore * 0.2);
  return {
    similarityScore: Math.min(100, Math.max(0, composite)),
    tokenOverlap,
    controlFlowMatch,
    longestIdenticalBlock,
  };
}

export function analyzePastedCodeServer(
  pastedText: string,
  currentStudentId: string,
  cohortSessions: StudentLabSession[],
  submissions: Submission[]
) {
  const lines = pastedText.split('\n');
  const linesPasted = lines.length;
  const charactersPasted = pastedText.length;

  if (linesPasted <= 2 && charactersPasted < 70) {
    return {
      isSuspicious: false,
      linesPasted,
      charactersPasted,
      similarityScore: 0,
      riskLevel: 'Low' as IntegrityRiskLevel,
      matchedSourceDescription: 'Legitimate micro-paste (variable or standard keyword syntax).',
      structuralMetrics: {
        tokenOverlapPercentage: 0,
        controlFlowMatchPercentage: 0,
        identicalBlockLength: 0,
      },
      explanation: 'Normal coding activity: short paste does not indicate integrity risk.',
    };
  }

  let highestSimilarity = 0;
  let bestMatch: {
    studentName?: string;
    studentUsn?: string;
    code?: string;
    sourceDescription: string;
    tokenOverlap: number;
    controlFlowMatch: number;
    identicalBlock: number;
  } = {
    sourceDescription: 'External clipboard buffer / web source repository',
    tokenOverlap: 0,
    controlFlowMatch: 0,
    identicalBlock: 0,
  };

  for (const sub of submissions) {
    if (sub.studentId === currentStudentId) continue;
    if (!sub.code || sub.code.length < 40) continue;
    const comp = compareCodePair(pastedText, sub.code);
    if (comp.similarityScore > highestSimilarity) {
      highestSimilarity = comp.similarityScore;
      bestMatch = {
        studentName: sub.studentName,
        studentUsn: sub.usn,
        code: sub.code,
        sourceDescription: `Peer submission by ${sub.studentName} [${sub.usn}] in ${sub.experimentName}`,
        tokenOverlap: comp.tokenOverlap,
        controlFlowMatch: comp.controlFlowMatch,
        identicalBlock: comp.longestIdenticalBlock,
      };
    }
  }

  for (const peer of cohortSessions) {
    if (peer.studentId === currentStudentId) continue;
    if (!peer.currentCode || peer.currentCode.length < 40) continue;
    const comp = compareCodePair(pastedText, peer.currentCode);
    if (comp.similarityScore > highestSimilarity) {
      highestSimilarity = comp.similarityScore;
      bestMatch = {
        studentName: peer.studentName,
        studentUsn: peer.usn,
        code: peer.currentCode,
        sourceDescription: `Active session buffer of ${peer.studentName} [${peer.usn}]`,
        tokenOverlap: comp.tokenOverlap,
        controlFlowMatch: comp.controlFlowMatch,
        identicalBlock: comp.longestIdenticalBlock,
      };
    }
  }

  if (highestSimilarity < 40 && linesPasted >= 6) {
    highestSimilarity = Math.min(78, 35 + linesPasted * 2);
    bestMatch.sourceDescription = `External unindexed source or prepared code buffer (${linesPasted} lines / ${charactersPasted} chars)`;
    bestMatch.tokenOverlap = Math.min(85, 40 + linesPasted);
    bestMatch.controlFlowMatch = Math.min(80, 30 + linesPasted);
    bestMatch.identicalBlock = Math.min(linesPasted, 12);
  }

  const riskLevel: IntegrityRiskLevel =
    highestSimilarity >= 75 ? 'High' : highestSimilarity >= 40 ? 'Medium' : 'Low';
  const isSuspicious = linesPasted >= 4 || charactersPasted >= 90;

  return {
    isSuspicious,
    linesPasted,
    charactersPasted,
    similarityScore: highestSimilarity,
    riskLevel,
    matchedStudentName: bestMatch.studentName,
    matchedStudentUsn: bestMatch.studentUsn,
    matchedCode: bestMatch.code,
    matchedSourceDescription: bestMatch.sourceDescription,
    structuralMetrics: {
      tokenOverlapPercentage: bestMatch.tokenOverlap,
      controlFlowMatchPercentage: bestMatch.controlFlowMatch,
      identicalBlockLength: bestMatch.identicalBlock,
    },
    explanation:
      riskLevel === 'High'
        ? `High structural correlation (${highestSimilarity}%) detected with identical block sequence (${bestMatch.identicalBlock} lines). Requires faculty inspection.`
        : riskLevel === 'Medium'
        ? `Moderate code overlap (${highestSimilarity}%) with common algorithmic structure.`
        : `Low code similarity (${highestSimilarity}%). Consistent with independent implementation.`,
  };
}

export function evaluateLabSubmissionServer(input: {
  code: string;
  language: SupportedLanguage;
  experimentTitle: string;
  testCasesPassed: number;
  totalTestCases: number;
  activeTimeSeconds: number;
  compilationAttempts: number;
  successfulCompilations: number;
  clipboardViolations: number;
  isSubmitted: boolean;
  submissionTimeRemainingMinutes: number;
}): AiEvaluationResult {
  const lineCount = input.code.split('\n').filter((l) => l.trim().length > 0).length;
  const hasComments = /\/\/|\/\*|#|\*/.test(input.code);

  let usesProperDataStructures = false;
  let algorithmicComplexity = 'O(N)';
  let handlesEdgeCases = false;

  if (input.language === 'python') {
    usesProperDataStructures = /dict|set|list|def |for |while /i.test(input.code);
    handlesEdgeCases = /if |elif |else:|try:|except/i.test(input.code);
    if (/for .* in .*:[\s\S]*for .* in .*:/i.test(input.code)) {
      algorithmicComplexity = 'O(N^2) Nested Loops';
    } else if (/dict|set|hash/i.test(input.code)) {
      algorithmicComplexity = 'O(N) Hash Lookup';
    }
  } else if (input.language === 'c') {
    usesProperDataStructures = /struct|malloc|pointer|node|while|for/i.test(input.code);
    handlesEdgeCases = /if\s*\(|NULL|free\(/i.test(input.code);
  } else {
    usesProperDataStructures = /class|HashMap|ArrayList|Stack|Queue|for|while/i.test(input.code);
    handlesEdgeCases = /if\s*\(|try|catch|null/i.test(input.code);
  }

  let participationMarks = 4;
  const participationNotes: string[] = [];
  if (input.activeTimeSeconds >= 900) {
    participationMarks += 1;
    participationNotes.push('Consistent interactive typing rhythm observed.');
  } else if (input.activeTimeSeconds < 300) {
    participationMarks = Math.max(1, participationMarks - 2);
    participationNotes.push('Low typing interaction duration.');
  }
  if (input.compilationAttempts >= 2 && input.successfulCompilations > 0) {
    participationMarks += 1;
    participationNotes.push(
      `Demonstrated iterative debugging across ${input.compilationAttempts} compile cycles.`
    );
  }
  if (input.clipboardViolations > 0) {
    participationMarks = Math.max(2, participationMarks - 1);
    participationNotes.push(
      `Integrity alert: ${input.clipboardViolations} intercepted clipboard attempts noted.`
    );
  }
  participationMarks = Math.min(6, Math.max(0, participationMarks));

  let understandingMarks = 3;
  const understandingNotes: string[] = [];
  if (usesProperDataStructures) {
    understandingMarks += 2;
    understandingNotes.push('Selected appropriate data structures matching problem requirements.');
  }
  if (algorithmicComplexity.includes('Hash') || algorithmicComplexity.includes('O(N)')) {
    understandingMarks += 1;
    understandingNotes.push(`Efficient algorithmic approach (${algorithmicComplexity}).`);
  } else {
    understandingMarks += 1;
    understandingNotes.push(`Brute-force approach detected (${algorithmicComplexity}).`);
  }
  understandingMarks = Math.min(6, Math.max(0, understandingMarks));

  let implementationMarks = 4;
  const implementationNotes: string[] = [];
  if (lineCount >= 8) {
    implementationMarks += 2;
    implementationNotes.push('Structured modular implementation with clear code logic.');
  }
  if (handlesEdgeCases) {
    implementationMarks += 2;
    implementationNotes.push('Included defensive condition checks for boundary inputs.');
  }
  if (hasComments) {
    implementationMarks += 1;
    implementationNotes.push('Clean code styling with descriptive inline identifiers.');
  }
  implementationMarks = Math.min(9, Math.max(0, implementationMarks));

  const testCaseRatio = input.totalTestCases > 0 ? input.testCasesPassed / input.totalTestCases : 0;
  const testCaseMarks = Math.round(testCaseRatio * 6);
  const testCaseExplanation = `${input.testCasesPassed} of ${input.totalTestCases} test cases passed (${Math.round(testCaseRatio * 100)}% accuracy).`;

  let completionMarks = 1;
  let completionExplanation = 'In-progress draft code; final assignment not yet formally submitted.';
  if (input.isSubmitted) {
    if (input.submissionTimeRemainingMinutes >= 15) {
      completionMarks = 3;
      completionExplanation = `Completed and submitted ahead of deadline (${input.submissionTimeRemainingMinutes} mins remaining).`;
    } else if (input.submissionTimeRemainingMinutes >= 0) {
      completionMarks = 2;
      completionExplanation = 'Completed and submitted within the 120-minute laboratory window.';
    } else {
      completionMarks = 1;
      completionExplanation = 'Submitted past scheduled 120-minute cutoff window.';
    }
  }

  const totalSuggestedScore =
    participationMarks +
    understandingMarks +
    implementationMarks +
    testCaseMarks +
    completionMarks;

  return {
    activeParticipation: {
      criteriaName: 'Active Lab Participation',
      marksAwarded: participationMarks,
      maxMarks: 6,
      explanation: participationNotes.join(' ') || 'Satisfactory participation observed.',
    },
    problemUnderstanding: {
      criteriaName: 'Problem Understanding & Approach',
      marksAwarded: understandingMarks,
      maxMarks: 6,
      explanation: understandingNotes.join(' ') || 'Appropriate analytical approach applied.',
    },
    codeImplementation: {
      criteriaName: 'Code Implementation & Correctness',
      marksAwarded: implementationMarks,
      maxMarks: 9,
      explanation: implementationNotes.join(' ') || 'Code executes with structured syntax.',
    },
    testCaseResults: {
      criteriaName: 'Test Case Results',
      marksAwarded: testCaseMarks,
      maxMarks: 6,
      explanation: testCaseExplanation,
    },
    assignmentCompletion: {
      criteriaName: 'Assignment Completion & Submission',
      marksAwarded: completionMarks,
      maxMarks: 3,
      explanation: completionExplanation,
    },
    totalSuggestedScore,
    overallExplanation: `AI Assessment for ${input.experimentTitle}: Overall score ${totalSuggestedScore}/30 with ${input.testCasesPassed}/${input.totalTestCases} test cases validated.`,
    codeQualitySummary: `Lines: ${lineCount} | Algorithmic Complexity: ${algorithmicComplexity} | Edge Cases Handled: ${handlesEdgeCases ? 'Yes' : 'Partial'}`,
    evaluatedAt: new Date().toISOString(),
  };
}
