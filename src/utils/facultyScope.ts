import {
  AcademicIntegrityAlert,
  BatchName,
  FacultyNotificationItem,
  LabSession,
  MakeupLabRequest,
  Quiz,
  User,
} from '../types';

export function isCohortAssignedToTeacher(
  teacher: User | null | undefined,
  semesterNumber?: number,
  batch?: BatchName | string
): boolean {
  if (!teacher || teacher.role !== 'teacher') return true;
  const assigned = teacher.assignedBatches || [];
  if (assigned.length === 0) return false;
  if (!semesterNumber) return false;
  if (!batch || batch === 'All Batches') {
    return assigned.some((ab) => ab.semester === semesterNumber);
  }
  return assigned.some((ab) => ab.semester === semesterNumber && ab.batch === batch);
}

export function isNotificationForTeacher(
  notif: FacultyNotificationItem,
  teacher: User | null | undefined
): boolean {
  if (!teacher || teacher.role !== 'teacher') return true;
  if (notif.teacherId) {
    return notif.teacherId === teacher.id;
  }
  if (notif.semesterNumber) {
    return isCohortAssignedToTeacher(teacher, notif.semesterNumber, notif.batch);
  }
  return true;
}

export function isAlertForTeacher(
  alert: AcademicIntegrityAlert,
  teacher: User | null | undefined
): boolean {
  if (!teacher || teacher.role !== 'teacher') return true;
  if (alert.teacherId) {
    return alert.teacherId === teacher.id;
  }
  return isCohortAssignedToTeacher(teacher, alert.semesterNumber, alert.batch);
}

export function isSessionForTeacher(
  session: LabSession,
  teacher: User | null | undefined
): boolean {
  if (!teacher || teacher.role !== 'teacher') return true;
  if (session.teacherId === teacher.id) return true;
  return isCohortAssignedToTeacher(teacher, session.semesterNumber, session.batch);
}

export function isQuizForTeacher(
  quiz: Quiz,
  teacher: User | null | undefined
): boolean {
  if (!teacher || teacher.role !== 'teacher') return true;
  if (quiz.createdById && quiz.createdById === teacher.id) return true;
  if (quiz.createdBy && quiz.createdBy.toLowerCase() === teacher.name.toLowerCase()) return true;
  return isCohortAssignedToTeacher(teacher, quiz.semesterNumber, quiz.batch);
}

export function isMakeupRequestForTeacher(
  req: MakeupLabRequest,
  teacher: User | null | undefined
): boolean {
  if (!teacher || teacher.role !== 'teacher') return true;
  return isCohortAssignedToTeacher(teacher, req.semesterNumber, req.batch);
}
