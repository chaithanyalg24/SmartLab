import { supabase } from '../lib/supabase';
import {
  AuthorizedAbsenceRequest,
  CompilationActivityLog,
  ExperimentEvaluationRecord,
  LabAttendanceSheet,
  PasteActivityLog,
  StudentExecutionLog,
} from '../types';

export interface MarksSyncStatus {
  synced: boolean;
  errorMessage?: string;
}

export async function syncEvaluationToSupabase(
  record: ExperimentEvaluationRecord
): Promise<MarksSyncStatus> {
  try {
    const payload = {
      id: record.id,
      student_id: record.studentId,
      student_name: record.studentName,
      usn: record.usn,
      semester_number: record.semesterNumber,
      batch: record.batch,
      experiment_id: record.experimentId,
      experiment_number: record.experimentNumber,
      experiment_title: record.experimentTitle,
      subject_code: record.subjectCode,
      original_lab_date: record.originalLabDate,
      attendance_status: record.attendanceStatus,
      absence_category: record.absenceCategory,
      permission_status: record.permissionStatus,
      makeup_status: record.makeupStatus,
      makeup_scheduled_date: record.makeupScheduledDate || null,
      makeup_deadline: record.makeupDeadline || null,
      makeup_completed_date: record.makeupCompletedDate || null,
      lab_record_marks: record.labRecordMarks,
      viva_marks: record.vivaMarks,
      quiz_marks: record.quizMarks,
      execution_marks: record.executionMarks,
      paste_attempts: record.pasteAttempts,
      paste_deduction: record.pasteDeduction,
      compilation_attempts: record.compilationAttempts,
      compilation_deduction: record.compilationDeduction,
      makeup_penalty: record.makeupPenalty,
      configured_makeup_penalty: record.configuredMakeupPenalty,
      deadline_missed_penalty: record.deadlineMissedPenalty,
      penalty_applied_once: record.penaltyAppliedOnce,
      final_marks: record.finalMarks,
      result_status: record.resultStatus,
      audit_trail: record.auditTrail,
      last_updated_at: record.lastUpdatedAt,
    };

    const { error } = await supabase
      .from('experiment_evaluations')
      .upsert(payload, { onConflict: 'id' });

    if (error) {
      return { synced: false, errorMessage: error.message };
    }
    return { synced: true };
  } catch (err: any) {
    return { synced: false, errorMessage: err?.message || 'Supabase unavailable' };
  }
}

export async function syncAbsenceRequestToSupabase(
  req: AuthorizedAbsenceRequest
): Promise<MarksSyncStatus> {
  try {
    const payload = {
      id: req.id,
      student_id: req.studentId,
      student_name: req.studentName,
      usn: req.usn,
      semester_number: req.semesterNumber,
      batch: req.batch,
      experiment_id: req.experimentId,
      experiment_number: req.experimentNumber,
      experiment_title: req.experimentTitle,
      subject_code: req.subjectCode,
      date_of_absence: req.dateOfAbsence,
      category: req.category,
      reason: req.reason,
      event_name: req.eventName,
      event_description: req.eventDescription,
      attachment_name: req.attachmentName || null,
      attachment_type: req.attachmentType || null,
      attachment_data_url: req.attachmentDataUrl || null,
      remarks: req.remarks || null,
      status: req.status,
      requested_at: req.requestedAt,
      reviewed_by: req.reviewedBy || null,
      reviewed_at: req.reviewedAt || null,
      faculty_remarks: req.facultyRemarks || null,
      approved_deadline: req.approvedDeadline || null,
    };

    const { error } = await supabase
      .from('authorized_absence_requests')
      .upsert(payload, { onConflict: 'id' });

    if (error) {
      return { synced: false, errorMessage: error.message };
    }
    return { synced: true };
  } catch (err: any) {
    return { synced: false, errorMessage: err?.message || 'Supabase unavailable' };
  }
}

export async function syncActivityLogToSupabase(
  logType: 'paste' | 'compilation',
  entry: PasteActivityLog | CompilationActivityLog
): Promise<MarksSyncStatus> {
  try {
    const payload = {
      id: entry.id,
      student_id: entry.studentId,
      experiment_id: entry.experimentId,
      lab_session_id: entry.labSessionId,
      log_type: logType,
      payload: entry,
      created_at: entry.timestamp,
    };
    const { error } = await supabase
      .from('experiment_activity_logs')
      .upsert(payload, { onConflict: 'id' });

    if (error) {
      return { synced: false, errorMessage: error.message };
    }
    return { synced: true };
  } catch (err: any) {
    return { synced: false, errorMessage: err?.message || 'Supabase unavailable' };
  }
}

export async function fetchEvaluationsFromSupabase(): Promise<ExperimentEvaluationRecord[]> {
  try {
    const { data, error } = await supabase
      .from('experiment_evaluations')
      .select('*')
      .order('last_updated_at', { ascending: false });

    if (error || !data) return [];

    return data.map((row: any) => {
      const labRecord = Number(row.lab_record_marks || 0);
      const viva = Number(row.viva_marks || 0);
      const quiz = Number(row.quiz_marks || 0);
      const exec = Number(row.execution_marks || 0);
      const selectedActivityType: 'viva' | 'quiz' =
        row.selected_activity_type === 'viva' ? 'viva' : 'quiz';
      const activeVivaQuiz = selectedActivityType === 'viva' ? viva : quiz;
      return {
        id: String(row.id),
        studentId: String(row.student_id),
        studentName: String(row.student_name),
        usn: String(row.usn),
        semesterNumber: Number(row.semester_number || 5),
        batch: row.batch || 'Batch A',
        experimentId: String(row.experiment_id),
        experimentNumber: Number(row.experiment_number || 1),
        experimentTitle: String(row.experiment_title),
        subjectCode: String(row.subject_code),
        originalLabDate: String(row.original_lab_date),
        attendanceStatus: row.attendance_status,
        absenceCategory: row.absence_category || 'None',
        permissionStatus: row.permission_status || 'Not Requested',
        makeupStatus: row.makeup_status || 'None',
        makeupScheduledDate: row.makeup_scheduled_date || undefined,
        makeupDeadline: row.makeup_deadline || undefined,
        makeupCompletedDate: row.makeup_completed_date || undefined,
        selectedActivityType,
        recordSubmitted: Boolean(row.record_submitted),
        labRecordMarks: labRecord,
        vivaMarks: viva,
        quizMarks: quiz,
        executionMarks: exec,
        pasteAttempts: Number(row.paste_attempts || 0),
        pasteDeduction: Number(row.paste_deduction || 0),
        compilationAttempts: Number(row.compilation_attempts || 0),
        compilationDeduction: Number(row.compilation_deduction || 0),
        makeupPenalty: Number(row.makeup_penalty || 0),
        configuredMakeupPenalty: Number(row.configured_makeup_penalty ?? 2),
        deadlineMissedPenalty: Number(row.deadline_missed_penalty || 0),
        penaltyAppliedOnce: Boolean(row.penalty_applied_once),
        rawMarks: labRecord + activeVivaQuiz + exec,
        finalMarks: row.final_marks === null ? null : Number(row.final_marks),
        resultStatus: row.result_status || 'Pending',
        auditTrail: Array.isArray(row.audit_trail) ? row.audit_trail : [],
        lastUpdatedAt: String(row.last_updated_at || new Date().toISOString()),
      };
    });
  } catch {
    return [];
  }
}

export async function fetchAbsenceRequestsFromSupabase(): Promise<AuthorizedAbsenceRequest[]> {
  try {
    const { data, error } = await supabase
      .from('authorized_absence_requests')
      .select('*')
      .order('requested_at', { ascending: false });

    if (error || !data) return [];

    return data.map((row: any) => ({
      id: String(row.id),
      studentId: String(row.student_id),
      studentName: String(row.student_name),
      usn: String(row.usn),
      semesterNumber: Number(row.semester_number || 5),
      batch: row.batch || 'Batch A',
      experimentId: String(row.experiment_id),
      experimentNumber: Number(row.experiment_number || 1),
      experimentTitle: String(row.experiment_title),
      subjectCode: String(row.subject_code),
      dateOfAbsence: String(row.date_of_absence),
      category: row.category,
      reason: String(row.reason),
      eventName: String(row.event_name),
      eventDescription: String(row.event_description),
      attachmentName: row.attachment_name || undefined,
      attachmentType: row.attachment_type || undefined,
      attachmentDataUrl: row.attachment_data_url || undefined,
      remarks: row.remarks || undefined,
      status: row.status || 'Pending Approval',
      requestedAt: String(row.requested_at || new Date().toISOString()),
      reviewedBy: row.reviewed_by || undefined,
      reviewedAt: row.reviewed_at || undefined,
      facultyRemarks: row.faculty_remarks || undefined,
      approvedDeadline: row.approved_deadline || undefined,
    }));
  } catch {
    return [];
  }
}

export async function syncAttendanceSheetToSupabase(
  sheet: LabAttendanceSheet
): Promise<MarksSyncStatus> {
  try {
    const payload = {
      id: sheet.id,
      date: sheet.date,
      lab_session_id: sheet.labSessionId,
      lab_session_title: sheet.labSessionTitle,
      semester_number: sheet.semesterNumber,
      batch: sheet.batch,
      experiment_id: sheet.experimentId,
      experiment_number: sheet.experimentNumber,
      experiment_title: sheet.experimentTitle,
      subject_code: sheet.subjectCode,
      faculty_id: sheet.facultyId,
      faculty_name: sheet.facultyName,
      faculty_employee_code: sheet.facultyEmployeeCode || null,
      entries: sheet.entries,
      is_locked: sheet.isLocked,
      submitted_at: sheet.submittedAt,
      last_modified_at: sheet.lastModifiedAt,
      edit_history: sheet.editHistory,
    };

    const { error } = await supabase
      .from('lab_attendance_sheets')
      .upsert(payload, { onConflict: 'id' });

    if (error) {
      return { synced: false, errorMessage: error.message };
    }
    return { synced: true };
  } catch (err: any) {
    return { synced: false, errorMessage: err?.message || 'Supabase unavailable' };
  }
}

export async function fetchAttendanceSheetsFromSupabase(): Promise<LabAttendanceSheet[]> {
  try {
    const { data, error } = await supabase
      .from('lab_attendance_sheets')
      .select('*')
      .order('last_modified_at', { ascending: false });

    if (error || !data) return [];

    return data.map((row: any) => ({
      id: String(row.id),
      date: String(row.date),
      labSessionId: String(row.lab_session_id),
      labSessionTitle: String(row.lab_session_title),
      semesterNumber: Number(row.semester_number || 5),
      batch: row.batch || 'Batch A',
      experimentId: String(row.experiment_id),
      experimentNumber: Number(row.experiment_number || 1),
      experimentTitle: String(row.experiment_title),
      subjectCode: String(row.subject_code),
      facultyId: String(row.faculty_id),
      facultyName: String(row.faculty_name),
      facultyEmployeeCode: row.faculty_employee_code || undefined,
      entries: Array.isArray(row.entries) ? row.entries : [],
      isLocked: row.is_locked !== false,
      submittedAt: String(row.submitted_at || new Date().toISOString()),
      lastModifiedAt: String(row.last_modified_at || new Date().toISOString()),
      editHistory: Array.isArray(row.edit_history) ? row.edit_history : [],
    }));
  } catch {
    return [];
  }
}

export async function syncStudentExecutionLogToSupabase(
  entry: StudentExecutionLog
): Promise<MarksSyncStatus> {
  try {
    const payload = {
      id: entry.id,
      student_id: entry.studentId,
      student_name: entry.studentName,
      usn: entry.usn,
      semester_number: entry.semesterNumber,
      batch: entry.batch,
      lab_session_id: entry.labSessionId,
      experiment_id: entry.experimentId,
      experiment_number: entry.experimentNumber,
      experiment_title: entry.experimentTitle,
      action_type: entry.actionType,
      language: entry.language,
      timestamp: entry.timestamp,
      success: entry.success,
      details: entry.details,
      code_length: entry.codeLength ?? null,
      verdict: entry.verdict ?? null,
    };

    const { error } = await supabase
      .from('student_execution_logs')
      .upsert(payload, { onConflict: 'id' });

    if (error) {
      return { synced: false, errorMessage: error.message };
    }
    return { synced: true };
  } catch (err: any) {
    return { synced: false, errorMessage: err?.message || 'Supabase unavailable' };
  }
}

export async function fetchStudentExecutionLogsFromSupabase(): Promise<StudentExecutionLog[]> {
  try {
    const { data, error } = await supabase
      .from('student_execution_logs')
      .select('*')
      .order('timestamp', { ascending: false })
      .limit(500);

    if (error || !data) return [];

    return data.map((row: any) => ({
      id: String(row.id),
      studentId: String(row.student_id),
      studentName: String(row.student_name),
      usn: String(row.usn),
      semesterNumber: Number(row.semester_number || 5),
      batch: row.batch || 'Batch A',
      labSessionId: String(row.lab_session_id),
      experimentId: String(row.experiment_id),
      experimentNumber: Number(row.experiment_number || 1),
      experimentTitle: String(row.experiment_title),
      actionType: row.action_type,
      language: row.language || 'python',
      timestamp: String(row.timestamp || new Date().toISOString()),
      success: Boolean(row.success),
      details: String(row.details || ''),
      codeLength: row.code_length ?? undefined,
      verdict: row.verdict ?? undefined,
    }));
  } catch {
    return [];
  }
}

