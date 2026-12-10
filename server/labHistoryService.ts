import type {
  BatchName,
  LabAttendanceSheet,
  LabSession,
  Quiz,
  QuizAttempt,
  QuizVivaMarkRecord,
  StudentLabHistoryRecord,
  Subject,
  User,
} from '../src/types/index.ts';
import {
  getAllUsersSanitized,
  getExperimentEvaluations,
  getLabSessionById,
  getLabSessions,
  getQuizAttempts,
  getQuizById,
  getQuizVivaMarkById,
  getQuizVivaMarks,
  getQuizVivaMarksFiltered,
  getQuizzes,
  getStudentLabHistoryAll,
  getStudentLabHistoryById,
  getStudentLabHistoryFiltered,
  getSubjects,
  getSubmissions,
  getUserByIdStored,
  sanitizeUser,
  upsertQuizVivaMark,
  upsertStudentLabHistory,
} from './db.ts';
import { roundTo2 } from './evalMath.ts';

export function makeStudentLabHistoryId(studentId: string, labSessionId: string): string {
  return `${studentId}::${labSessionId}`;
}

export function makeQuizVivaMarkId(studentId: string, subjectId: string, quizId: string): string {
  return `${studentId}::${subjectId}::${quizId}`;
}

export function isTeacherAssignedToCohort(
  teacher: User | undefined | null,
  params: { semesterNumber?: number; batch?: string; subjectId?: string }
): boolean {
  if (!teacher || teacher.role !== 'teacher') return false;
  const assigned = teacher.assignedBatches || [];
  if (assigned.length === 0) return false;

  return assigned.some((ab) => {
    const semOk = params.semesterNumber === undefined || ab.semester === params.semesterNumber;
    const batchOk = !params.batch || params.batch === 'all' || ab.batch === params.batch;
    const subOk = !params.subjectId || params.subjectId === 'all' || ab.subjectId === params.subjectId;
    return semOk && batchOk && subOk;
  });
}

export function resolveAssignedTeacherForCohort(params: {
  semesterNumber: number;
  batch: BatchName | string;
  subjectId?: string;
  preferredTeacherId?: string;
}): User | null {
  const teachers = getAllUsersSanitized().filter((u) => u.role === 'teacher');
  if (params.preferredTeacherId) {
    const pref = teachers.find((t) => t.id === params.preferredTeacherId);
    if (pref) return pref;
  }
  const exact = teachers.find((t) =>
    (t.assignedBatches || []).some(
      (ab) =>
        ab.semester === params.semesterNumber &&
        ab.batch === params.batch &&
        (!params.subjectId || ab.subjectId === params.subjectId)
    )
  );
  if (exact) return exact;
  return (
    teachers.find((t) =>
      (t.assignedBatches || []).some(
        (ab) => ab.semester === params.semesterNumber && ab.batch === params.batch
      )
    ) || null
  );
}

export function resolveSubjectForQuiz(quiz: Quiz): Subject {
  const subjects = getSubjects();
  return (
    subjects.find((s) => s.code === quiz.subjectCode && s.semesterNumber === quiz.semesterNumber) ||
    subjects.find((s) => s.code === quiz.subjectCode) ||
    subjects.find((s) => s.semesterNumber === quiz.semesterNumber) || {
      id: `sub-${quiz.subjectCode.toLowerCase()}`,
      code: quiz.subjectCode,
      name: quiz.subjectName,
      semesterNumber: quiz.semesterNumber,
      department: 'Information Science & Engineering',
      credits: 2,
      primaryLanguage: 'python',
    }
  );
}

function getEnrolledStudentsForCohort(semesterNumber: number, batch: BatchName): User[] {
  return getAllUsersSanitized()
    .filter(
      (u) =>
        u.role === 'student' &&
        (u.semester || u.currentSemester || 5) === semesterNumber &&
        (u.batch || 'Batch A') === batch
    )
    .sort((a, b) => (a.usn || '').localeCompare(b.usn || ''));
}

export function syncLabHistoryOnSessionStart(labSession: LabSession): void {
  const students = getEnrolledStudentsForCohort(labSession.semesterNumber, labSession.batch);
  const targetStudents =
    labSession.isMakeup && labSession.allowedStudentIds?.length
      ? students.filter((s) => labSession.allowedStudentIds!.includes(s.id))
      : students;

  const nowIso = new Date().toISOString();
  const startIso = labSession.startedAt || nowIso;

  for (const st of targetStudents) {
    const id = makeStudentLabHistoryId(st.id, labSession.id);
    const existing = getStudentLabHistoryById(id);
    if (existing) {
      upsertStudentLabHistory({
        ...existing,
        studentName: st.name,
        usn: st.usn || existing.usn,
        facultyId: labSession.teacherId || existing.facultyId,
        facultyName: labSession.teacherName || existing.facultyName,
        startTime: existing.startTime || startIso,
        updatedAt: nowIso,
      });
      continue;
    }

    upsertStudentLabHistory({
      id,
      studentId: st.id,
      studentName: st.name,
      usn: st.usn || '',
      semesterNumber: labSession.semesterNumber,
      batch: labSession.batch,
      facultyId: labSession.teacherId,
      facultyName: labSession.teacherName,
      subjectId: labSession.subjectId,
      subjectCode: labSession.subjectCode,
      subjectName: labSession.subjectName,
      labSessionId: labSession.id,
      labName: labSession.title,
      experimentId: labSession.experimentId,
      experimentName: labSession.experimentName,
      labDate: labSession.startDate || nowIso.split('T')[0],
      startTime: startIso,
      completionTime: null,
      status: 'Pending',
      marks: null,
      maxMarks: 30,
      updatedAt: nowIso,
    });
  }
}

export function ensureOngoingSessionsSyncedToLabHistory(): void {
  const existingHistory = getStudentLabHistoryAll();
  const ongoingSessions = getLabSessions().filter((ls) => ls.status === 'ongoing');
  for (const ls of ongoingSessions) {
    const hasRows = existingHistory.some((h) => h.labSessionId === ls.id);
    if (!hasRows) {
      syncLabHistoryOnSessionStart(ls);
    }
  }
}

export function syncLabHistoryOnStudentStart(student: User, labSession: LabSession): void {
  const nowIso = new Date().toISOString();
  const id = makeStudentLabHistoryId(student.id, labSession.id);
  const existing = getStudentLabHistoryById(id);
  if (existing) {
    upsertStudentLabHistory({
      ...existing,
      startTime: existing.startTime || nowIso,
      updatedAt: nowIso,
    });
    return;
  }

  upsertStudentLabHistory({
    id,
    studentId: student.id,
    studentName: student.name,
    usn: student.usn || '',
    semesterNumber: student.semester || student.currentSemester || labSession.semesterNumber,
    batch: (student.batch || labSession.batch) as BatchName,
    facultyId: labSession.teacherId,
    facultyName: labSession.teacherName,
    subjectId: labSession.subjectId,
    subjectCode: labSession.subjectCode,
    subjectName: labSession.subjectName,
    labSessionId: labSession.id,
    labName: labSession.title,
    experimentId: labSession.experimentId,
    experimentName: labSession.experimentName,
    labDate: labSession.startDate || nowIso.split('T')[0],
    startTime: nowIso,
    completionTime: null,
    status: 'Pending',
    marks: null,
    maxMarks: 30,
    updatedAt: nowIso,
  });
}

export function syncLabHistoryOnSubmission(params: {
  student: User;
  labSession: LabSession;
  marks: number | null;
  maxMarks?: number;
  completionTime: string;
}): void {
  const id = makeStudentLabHistoryId(params.student.id, params.labSession.id);
  const existing = getStudentLabHistoryById(id);
  const nowIso = new Date().toISOString();

  upsertStudentLabHistory({
    id,
    studentId: params.student.id,
    studentName: params.student.name,
    usn: params.student.usn || existing?.usn || '',
    semesterNumber:
      params.student.semester || params.student.currentSemester || params.labSession.semesterNumber,
    batch: (params.student.batch || params.labSession.batch) as BatchName,
    facultyId: params.labSession.teacherId || existing?.facultyId || '',
    facultyName: params.labSession.teacherName || existing?.facultyName || 'Faculty',
    subjectId: params.labSession.subjectId,
    subjectCode: params.labSession.subjectCode,
    subjectName: params.labSession.subjectName,
    labSessionId: params.labSession.id,
    labName: params.labSession.title,
    experimentId: params.labSession.experimentId,
    experimentName: params.labSession.experimentName,
    labDate: params.labSession.startDate || params.completionTime.split('T')[0],
    startTime: existing?.startTime || params.labSession.startedAt || params.completionTime,
    completionTime: params.completionTime,
    status: 'Completed',
    marks: params.marks,
    maxMarks: params.maxMarks ?? 30,
    updatedAt: nowIso,
  });
}

export function syncLabHistoryOnAttendanceSheet(sheet: LabAttendanceSheet): void {
  const ls = getLabSessionById(sheet.labSessionId);
  const evals = getExperimentEvaluations();
  const subjects = getSubjects();
  const sub =
    subjects.find((s) => s.id === ls?.subjectId || s.code === sheet.subjectCode) || null;
  const nowIso = new Date().toISOString();

  for (const entry of sheet.entries) {
    const id = makeStudentLabHistoryId(entry.studentId, sheet.labSessionId);
    const existing = getStudentLabHistoryById(id);
    const ev = evals.find(
      (e) => e.studentId === entry.studentId && e.experimentId === sheet.experimentId
    );
    const isMakeupDone = ev?.attendanceStatus === 'Make-up Lab Completed';

    let nextStatus: StudentLabHistoryRecord['status'] = existing?.status || 'Pending';
    let nextMarks = existing?.marks ?? ev?.finalMarks ?? null;
    let nextCompletionTime = existing?.completionTime || null;

    if (entry.status === 'Absent' && !isMakeupDone) {
      nextStatus = 'Missed';
      nextMarks = 0;
      nextCompletionTime = null;
    } else if (entry.status === 'Present') {
      if (isMakeupDone || existing?.status === 'Completed' || Boolean(ev?.lastSubmissionId)) {
        nextStatus = 'Completed';
        nextMarks = ev?.finalMarks ?? existing?.marks ?? null;
        nextCompletionTime = existing?.completionTime || nowIso;
      } else {
        nextStatus = 'Pending';
        nextMarks = ev?.finalMarks ?? null;
      }
    }

    upsertStudentLabHistory({
      id,
      studentId: entry.studentId,
      studentName: entry.studentName,
      usn: entry.usn,
      semesterNumber: sheet.semesterNumber,
      batch: sheet.batch,
      facultyId: sheet.facultyId || ls?.teacherId || existing?.facultyId || '',
      facultyName: sheet.facultyName || ls?.teacherName || existing?.facultyName || 'Faculty',
      subjectId: ls?.subjectId || sub?.id || existing?.subjectId || '',
      subjectCode: sheet.subjectCode,
      subjectName: ls?.subjectName || sub?.name || existing?.subjectName || sheet.subjectCode,
      labSessionId: sheet.labSessionId,
      labName: ls?.title || sheet.labSessionTitle || existing?.labName || sheet.experimentTitle,
      experimentId: sheet.experimentId,
      experimentName: sheet.experimentTitle,
      labDate: sheet.date || ls?.startDate || nowIso.split('T')[0],
      startTime: existing?.startTime || ls?.startedAt || sheet.submittedAt,
      completionTime: nextCompletionTime,
      status: nextStatus,
      marks: nextMarks,
      maxMarks: 30,
      updatedAt: nowIso,
    });
  }
}

export function syncLabHistoryOnSessionEnd(labSession: LabSession, endedAt: string): void {
  const students = getEnrolledStudentsForCohort(labSession.semesterNumber, labSession.batch);
  const targetStudents =
    labSession.isMakeup && labSession.allowedStudentIds?.length
      ? students.filter((s) => labSession.allowedStudentIds!.includes(s.id))
      : students;
  const evals = getExperimentEvaluations();
  const submissions = getSubmissions();

  for (const st of targetStudents) {
    const id = makeStudentLabHistoryId(st.id, labSession.id);
    const existing = getStudentLabHistoryById(id);
    const ev = evals.find(
      (e) => e.studentId === st.id && e.experimentId === labSession.experimentId
    );
    const submittedInSession = submissions.some(
      (s) => s.studentId === st.id && s.labSessionId === labSession.id
    );
    const alreadySubmitted =
      existing?.status === 'Completed' ||
      submittedInSession ||
      (Boolean(ev?.lastSubmissionId) && ev?.lastUpdatedAt && ev.lastUpdatedAt >= (labSession.startedAt || ''));

    if (alreadySubmitted) {
      upsertStudentLabHistory({
        id,
        studentId: st.id,
        studentName: st.name,
        usn: st.usn || existing?.usn || '',
        semesterNumber: labSession.semesterNumber,
        batch: labSession.batch,
        facultyId: labSession.teacherId,
        facultyName: labSession.teacherName,
        subjectId: labSession.subjectId,
        subjectCode: labSession.subjectCode,
        subjectName: labSession.subjectName,
        labSessionId: labSession.id,
        labName: labSession.title,
        experimentId: labSession.experimentId,
        experimentName: labSession.experimentName,
        labDate: labSession.startDate || endedAt.split('T')[0],
        startTime: existing?.startTime || labSession.startedAt || endedAt,
        completionTime: existing?.completionTime || ev?.lastUpdatedAt || endedAt,
        status: 'Completed',
        marks: existing?.marks ?? ev?.finalMarks ?? null,
        maxMarks: 30,
        updatedAt: endedAt,
      });
    } else {
      upsertStudentLabHistory({
        id,
        studentId: st.id,
        studentName: st.name,
        usn: st.usn || existing?.usn || '',
        semesterNumber: labSession.semesterNumber,
        batch: labSession.batch,
        facultyId: labSession.teacherId,
        facultyName: labSession.teacherName,
        subjectId: labSession.subjectId,
        subjectCode: labSession.subjectCode,
        subjectName: labSession.subjectName,
        labSessionId: labSession.id,
        labName: labSession.title,
        experimentId: labSession.experimentId,
        experimentName: labSession.experimentName,
        labDate: labSession.startDate || endedAt.split('T')[0],
        startTime: existing?.startTime || labSession.startedAt || endedAt,
        completionTime: null,
        status: 'Missed',
        marks: existing?.marks ?? 0,
        maxMarks: 30,
        updatedAt: endedAt,
      });
    }
  }
}

export function syncLabHistoryFromEvaluation(studentId: string, experimentId: string): void {
  const ev = getExperimentEvaluations().find(
    (e) => e.studentId === studentId && e.experimentId === experimentId
  );
  if (!ev) return;

  const allRows = getStudentLabHistoryFiltered({ studentId }).filter(
    (r) => r.experimentId === experimentId
  );
  const nowIso = new Date().toISOString();

  for (const row of allRows) {
    let nextStatus = row.status;
    let nextCompletionTime = row.completionTime;
    if (ev.attendanceStatus === 'Make-up Lab Completed') {
      nextStatus = 'Completed';
      nextCompletionTime = nextCompletionTime || ev.makeupCompletedDate || nowIso;
    } else if (
      ev.attendanceStatus === 'Regular Absent' ||
      ev.attendanceStatus === 'Authorized Academic Absence'
    ) {
      nextStatus = 'Missed';
    }
    upsertStudentLabHistory({
      ...row,
      status: nextStatus,
      completionTime: nextCompletionTime,
      marks: ev.finalMarks,
      updatedAt: nowIso,
    });
  }
}

export function syncQuizAttemptToQuizVivaMarks(params: {
  student: User;
  quiz: Quiz;
  attempt: QuizAttempt;
}): QuizVivaMarkRecord {
  const subject = resolveSubjectForQuiz(params.quiz);
  const batch = (params.student.batch ||
    (params.quiz.batch !== 'All Batches' ? params.quiz.batch : 'Batch A')) as BatchName;
  const sem =
    params.student.semester || params.student.currentSemester || params.quiz.semesterNumber || 5;
  const teacher = resolveAssignedTeacherForCohort({
    semesterNumber: sem,
    batch,
    subjectId: subject.id,
    preferredTeacherId: params.quiz.createdById,
  });

  const recordId = makeQuizVivaMarkId(params.student.id, subject.id, params.quiz.id);
  const existing = getQuizVivaMarkById(recordId);
  const nowIso = params.attempt.submittedAt || new Date().toISOString();

  const existingVivaMarks = existing?.vivaMarks ?? 0;
  const vivaMaxMarks = existing?.vivaMaxMarks ?? 10;
  const quizMarks = roundTo2(params.attempt.score);
  const totalMarks = roundTo2(quizMarks + existingVivaMarks);

  const saved = upsertQuizVivaMark({
    id: recordId,
    studentId: params.student.id,
    studentName: params.student.name,
    usn: params.student.usn || '',
    facultyId: teacher?.id || params.quiz.createdById || existing?.facultyId || '',
    facultyName: teacher?.name || params.quiz.createdBy || existing?.facultyName || 'Assigned Faculty',
    subjectId: subject.id,
    subjectCode: subject.code,
    subjectName: subject.name,
    semesterNumber: sem,
    batch,
    quizId: params.quiz.id,
    quizTitle: params.quiz.title,
    quizAttemptId: params.attempt.id,
    experimentId: params.quiz.experimentId || existing?.experimentId,
    quizMarks,
    quizMaxMarks: params.attempt.totalMarks || params.quiz.totalMarks,
    vivaMarks: existingVivaMarks,
    vivaMaxMarks,
    totalMarks,
    quizSubmittedAt: nowIso,
    vivaUpdatedAt: existing?.vivaUpdatedAt,
    updatedAt: nowIso,
  });
  return saved;
}

export function buildQuizVivaCohortRosterMarks(params: {
  semesterNumber: number;
  batch: BatchName;
  subjectId: string;
  quizId: string;
  vivaMaxMarks?: number;
  actingFaculty: User;
}): QuizVivaMarkRecord[] {
  const students = getEnrolledStudentsForCohort(params.semesterNumber, params.batch);
  const subjects = getSubjects();
  const subject =
    subjects.find((s) => s.id === params.subjectId) ||
    subjects.find((s) => s.semesterNumber === params.semesterNumber) || {
      id: params.subjectId,
      code: `IS${params.semesterNumber}04`,
      name: 'Laboratory Course',
      semesterNumber: params.semesterNumber,
      department: 'Information Science & Engineering',
      credits: 2,
      primaryLanguage: 'python',
    };

  const quiz = params.quizId && params.quizId !== 'subject-viva' ? getQuizById(params.quizId) : null;
  const effectiveQuizId = quiz ? quiz.id : params.quizId || 'subject-viva';
  const effectiveQuizTitle = quiz ? quiz.title : `${subject.code} Combined Quiz & Viva`;
  const effectiveQuizMax = quiz?.totalMarks ?? 20;

  const existingRecords = getQuizVivaMarksFiltered({
    semesterNumber: params.semesterNumber,
    batch: params.batch,
    subjectId: subject.id,
    quizId: effectiveQuizId,
  });
  const byStudentId = new Map(existingRecords.map((r) => [r.studentId, r]));

  const attempts = quiz ? getQuizAttempts().filter((a) => a.quizId === quiz.id) : [];
  const attemptByStudent = new Map(attempts.map((a) => [a.studentId, a]));

  const assignedTeacher =
    resolveAssignedTeacherForCohort({
      semesterNumber: params.semesterNumber,
      batch: params.batch,
      subjectId: subject.id,
      preferredTeacherId: params.actingFaculty.id,
    }) || params.actingFaculty;

  return students.map((st) => {
    const existing = byStudentId.get(st.id);
    const attempt = attemptByStudent.get(st.id);
    const quizMarks = roundTo2(existing?.quizMarks ?? attempt?.score ?? 0);
    const vivaMarks = roundTo2(existing?.vivaMarks ?? 0);
    const vivaMax = existing?.vivaMaxMarks ?? params.vivaMaxMarks ?? 10;

    return {
      id: makeQuizVivaMarkId(st.id, subject.id, effectiveQuizId),
      studentId: st.id,
      studentName: st.name,
      usn: st.usn || '',
      facultyId: existing?.facultyId || assignedTeacher.id,
      facultyName: existing?.facultyName || assignedTeacher.name,
      subjectId: subject.id,
      subjectCode: subject.code,
      subjectName: subject.name,
      semesterNumber: params.semesterNumber,
      batch: params.batch,
      quizId: effectiveQuizId,
      quizTitle: existing?.quizTitle || effectiveQuizTitle,
      quizAttemptId: existing?.quizAttemptId || attempt?.id,
      experimentId: existing?.experimentId || quiz?.experimentId,
      quizMarks,
      quizMaxMarks: existing?.quizMaxMarks ?? attempt?.totalMarks ?? effectiveQuizMax,
      vivaMarks,
      vivaMaxMarks: vivaMax,
      totalMarks: roundTo2(quizMarks + vivaMarks),
      quizSubmittedAt: existing?.quizSubmittedAt || attempt?.submittedAt,
      vivaUpdatedAt: existing?.vivaUpdatedAt,
      updatedAt: existing?.updatedAt || '',
    };
  });
}

export function getScopedQuizVivaMarksForUser(user: User): QuizVivaMarkRecord[] {
  const all = getQuizVivaMarks();
  if (user.role === 'student') {
    return all.filter((r) => r.studentId === user.id);
  }
  if (user.role === 'teacher') {
    return all.filter(
      (r) =>
        r.facultyId === user.id ||
        isTeacherAssignedToCohort(user, {
          semesterNumber: r.semesterNumber,
          batch: r.batch,
          subjectId: r.subjectId,
        })
    );
  }
  return all;
}

export function getScopedLabHistoryForUser(user: User): StudentLabHistoryRecord[] {
  const all = getStudentLabHistoryAll();
  if (user.role === 'student') {
    return all.filter((r) => r.studentId === user.id);
  }
  if (user.role === 'teacher') {
    return all.filter(
      (r) =>
        r.facultyId === user.id ||
        isTeacherAssignedToCohort(user, {
          semesterNumber: r.semesterNumber,
          batch: r.batch,
        })
    );
  }
  return all;
}

export function checkTeacherCanAccessStudent(
  teacher: User,
  studentId: string,
  subjectId?: string
): { allowed: boolean; student?: User; reason?: string } {
  if (teacher.role !== 'teacher') {
    return { allowed: false, reason: 'Only assigned faculty are authorized for this operation.' };
  }
  const stStored = getUserByIdStored(studentId);
  if (!stStored || stStored.role !== 'student') {
    return { allowed: false, reason: 'Student not found.' };
  }
  const student = sanitizeUser(stStored);
  const sem = student.semester || student.currentSemester || 5;
  const batch = student.batch || 'Batch A';
  const assigned = isTeacherAssignedToCohort(teacher, {
    semesterNumber: sem,
    batch,
    subjectId,
  });
  if (!assigned) {
    return {
      allowed: false,
      student,
      reason: `Access denied: ${student.name} (${student.usn || student.id}, Sem ${sem} ${batch}) is not in your assigned batches.`,
    };
  }
  return { allowed: true, student };
}
