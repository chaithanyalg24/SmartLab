import {
  AttendanceEditLog,
  BatchName,
  Experiment,
  LabAttendanceEntry,
  LabAttendanceSheet,
  LabSession,
  User,
} from '../types';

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

export interface AbsentBlockCheckResult {
  blocked: boolean;
  sheet?: LabAttendanceSheet;
  reason?: string;
}

export function findStudentAbsentBlock(params: {
  student: User | null | undefined;
  labSession: LabSession | null | undefined;
  experimentId?: string;
  attendanceSheets: LabAttendanceSheet[];
  todayDate?: string;
}): AbsentBlockCheckResult {
  const { student, labSession, experimentId, attendanceSheets } = params;
  if (!student || student.role !== 'student') {
    return { blocked: false };
  }

  // Approved make-up lab sessions explicitly unlocked for this student allow execution ONLY within that separate make-up session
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
