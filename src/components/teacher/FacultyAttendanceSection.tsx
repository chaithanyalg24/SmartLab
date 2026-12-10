import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  BatchName,
  LabAttendanceSheet,
  StudentExecutionActionType,
  User,
} from '../../types';
import {
  canFacultyEditAttendanceSheet,
  makeAttendanceSheetId,
} from '../../services/attendanceVerificationService';
import {
  Activity,
  AlertCircle,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Edit3,
  FileCode2,
  Lock,
  Play,
  Save,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Unlock,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';

interface FacultyAttendanceSectionProps {
  selectedSemester: number;
  selectedBatch: BatchName;
  initialSessionId?: string;
  initialDate?: string;
}

export const FacultyAttendanceSection: React.FC<FacultyAttendanceSectionProps> = ({
  selectedSemester: parentSem,
  selectedBatch: parentBatch,
  initialSessionId,
  initialDate,
}) => {
  const {
    currentUser,
    users,
    labSessions,
    experiments,
    activeBatchSession,
    labAttendanceSheets,
    studentExecutionLogs,
    submitLabAttendance,
    updateSubmittedAttendance,
    updateLabSessionStatus,
  } = useApp();

  const todayIso = new Date().toISOString().split('T')[0];

  const regularSessions = useMemo(
    () => labSessions.filter((ls) => !ls.isMakeup),
    [labSessions]
  );

  const initialSession =
    (initialSessionId ? regularSessions.find((ls) => ls.id === initialSessionId) : undefined) ||
    activeBatchSession ||
    regularSessions.find(
      (ls) => ls.semesterNumber === parentSem && ls.batch === parentBatch
    ) ||
    regularSessions[0];

  const [selectedDate, setSelectedDate] = useState<string>(initialDate || todayIso);
  const [selectedSessionId, setSelectedSessionId] = useState<string>(
    initialSession?.id || 'ls-501'
  );
  const [selectedCohortSem, setSelectedCohortSem] = useState<number>(
    initialSession?.semesterNumber || parentSem
  );
  const [selectedCohortBatch, setSelectedCohortBatch] = useState<BatchName>(
    initialSession?.batch || parentBatch
  );
  const [selectedExpId, setSelectedExpId] = useState<string>(
    initialSession?.experimentId || experiments[0]?.id || 'exp-01'
  );

  // Sync when deep-linked from Lab Sessions ("Take Attendance")
  useEffect(() => {
    if (!initialSessionId) return;
    const sess = regularSessions.find((ls) => ls.id === initialSessionId);
    if (sess) {
      setSelectedSessionId(sess.id);
      setSelectedCohortSem(sess.semesterNumber);
      setSelectedCohortBatch(sess.batch);
      setSelectedExpId(sess.experimentId);
    }
    if (initialDate) {
      setSelectedDate(initialDate);
    }
  }, [initialSessionId, initialDate]);

  // Sync cohort when parent TeacherDashboard batch changes
  useEffect(() => {
    if (initialSessionId) return;
    setSelectedCohortSem(parentSem);
    setSelectedCohortBatch(parentBatch);
    const matchingSession = regularSessions.find(
      (ls) => ls.semesterNumber === parentSem && ls.batch === parentBatch
    );
    if (matchingSession) {
      setSelectedSessionId(matchingSession.id);
      setSelectedExpId(matchingSession.experimentId);
    }
  }, [parentSem, parentBatch]);

  const handleSessionSelect = (sessionId: string) => {
    setSelectedSessionId(sessionId);
    const sess = regularSessions.find((ls) => ls.id === sessionId);
    if (sess) {
      setSelectedCohortSem(sess.semesterNumber);
      setSelectedCohortBatch(sess.batch);
      setSelectedExpId(sess.experimentId);
    }
  };

  // Enrolled students for the selected Semester + Batch
  const cohortStudents = useMemo(
    () =>
      users
        .filter(
          (u) =>
            u.role === 'student' &&
            (u.semester || u.currentSemester || 5) === selectedCohortSem &&
            (u.batch || 'Batch A') === selectedCohortBatch
        )
        .sort((a, b) => (a.usn || '').localeCompare(b.usn || '')),
    [users, selectedCohortSem, selectedCohortBatch]
  );

  const activeSheetId = makeAttendanceSheetId(
    selectedDate,
    selectedSessionId,
    selectedCohortBatch,
    selectedExpId
  );

  const submittedSheet: LabAttendanceSheet | undefined = useMemo(
    () => labAttendanceSheets.find((s) => s.id === activeSheetId),
    [labAttendanceSheets, activeSheetId]
  );

  // Manual Present / Absent draft map keyed by studentId
  const [draftStatuses, setDraftStatuses] = useState<Record<string, 'Present' | 'Absent'>>({});
  const [isEditingLocked, setIsEditingLocked] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [editReason, setEditReason] = useState<string>('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Activity Log Inspection Modal
  const [inspectStudent, setInspectStudent] = useState<User | null>(null);
  const [logFilter, setLogFilter] = useState<'all' | StudentExecutionActionType>('all');

  // Reinitialize draftStatuses when date/session/batch/experiment or submittedSheet changes
  useEffect(() => {
    setIsEditingLocked(false);
    setEditReason('');
    setFeedback(null);

    const nextMap: Record<string, 'Present' | 'Absent'> = {};
    if (submittedSheet) {
      const existingById = new Map(
        submittedSheet.entries.map((e) => [e.studentId, e.status])
      );
      cohortStudents.forEach((st) => {
        nextMap[st.id] = existingById.get(st.id) || 'Present';
      });
    } else {
      cohortStudents.forEach((st) => {
        nextMap[st.id] = 'Present';
      });
    }
    setDraftStatuses(nextMap);
  }, [activeSheetId, submittedSheet?.lastModifiedAt, cohortStudents.length]);

  const isLockedReadOnly = Boolean(submittedSheet?.isLocked) && !isEditingLocked;
  const editAuth = submittedSheet
    ? canFacultyEditAttendanceSheet(currentUser, submittedSheet)
    : { allowed: true };

  const handleToggleStatus = (studentId: string, status: 'Present' | 'Absent') => {
    if (isLockedReadOnly) return;
    setDraftStatuses((prev) => ({ ...prev, [studentId]: status }));
  };

  const handleMarkAll = (status: 'Present' | 'Absent') => {
    if (isLockedReadOnly) return;
    const next: Record<string, 'Present' | 'Absent'> = {};
    cohortStudents.forEach((st) => {
      next[st.id] = status;
    });
    setDraftStatuses(next);
  };

  const buildEntriesPayload = () =>
    cohortStudents.map((st) => ({
      studentId: st.id,
      studentName: st.name,
      usn: st.usn || '4GW24IS000',
      status: draftStatuses[st.id] || 'Present',
    }));

  const handleSubmitAttendance = async () => {
    if (cohortStudents.length === 0) {
      setFeedback({
        type: 'error',
        text: `No students enrolled in Semester ${selectedCohortSem} ${selectedCohortBatch}.`,
      });
      return;
    }

    setIsSaving(true);
    try {
      const res = await submitLabAttendance({
        date: selectedDate,
        labSessionId: selectedSessionId,
        semesterNumber: selectedCohortSem,
        batch: selectedCohortBatch,
        experimentId: selectedExpId,
        entries: buildEntriesPayload(),
      });

      setFeedback({
        type: res.success ? 'success' : 'error',
        text: res.message,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleUnlockForEdit = () => {
    if (!submittedSheet) return;
    if (!editAuth.allowed) {
      setFeedback({
        type: 'error',
        text: editAuth.reason || 'Only authorized faculty can edit this locked attendance sheet.',
      });
      return;
    }
    setFeedback(null);
    setIsEditingLocked(true);
  };

  const handleSaveEditedAttendance = async () => {
    if (!submittedSheet) return;
    setIsSaving(true);
    try {
      const res = await updateSubmittedAttendance({
        sheetId: submittedSheet.id,
        entries: buildEntriesPayload(),
        reason: editReason || 'Faculty attendance verification update',
      });
      setFeedback({
        type: res.success ? 'success' : 'error',
        text: res.message,
      });
      if (res.success) {
        setIsEditingLocked(false);
        setEditReason('');
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancelEdit = () => {
    if (submittedSheet) {
      const resetMap: Record<string, 'Present' | 'Absent'> = {};
      submittedSheet.entries.forEach((e) => {
        resetMap[e.studentId] = e.status;
      });
      setDraftStatuses(resetMap);
    }
    setIsEditingLocked(false);
    setEditReason('');
    setFeedback(null);
  };

  const presentCount = cohortStudents.filter(
    (st) => (draftStatuses[st.id] || 'Present') === 'Present'
  ).length;
  const absentCount = cohortStudents.length - presentCount;

  const selectedExperiment = experiments.find((e) => e.id === selectedExpId);
  const selectedSessionObj = regularSessions.find((ls) => ls.id === selectedSessionId);

  const handleStartSelectedSession = async () => {
    if (!selectedSessionObj) return;
    const res = await updateLabSessionStatus(selectedSessionObj.id, 'ongoing');
    setFeedback({
      type: res.success ? 'success' : 'error',
      text: res.success
        ? `Session "${selectedSessionObj.title}" is now ACTIVE. Present students can enter; Absent students remain strictly blocked.`
        : res.message || 'Unable to start session.',
    });
  };

  const inspectStudentLogs = useMemo(() => {
    if (!inspectStudent) return [];
    return studentExecutionLogs.filter((log) => {
      if (log.studentId !== inspectStudent.id) return false;
      if (logFilter !== 'all' && log.actionType !== logFilter) return false;
      return true;
    });
  }, [inspectStudent, studentExecutionLogs, logFilter]);

  const formatLogTimestamp = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleString([], {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  const getActionBadge = (action: StudentExecutionActionType) => {
    switch (action) {
      case 'execution':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'compilation':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'code_modified':
        return 'bg-slate-100 text-slate-700 border-slate-200';
      case 'submission':
        return 'bg-indigo-50 text-indigo-700 border-indigo-200';
      case 'blocked_absent':
      default:
        return 'bg-rose-50 text-rose-700 border-rose-200';
    }
  };

  const getActionLabel = (action: StudentExecutionActionType) => {
    switch (action) {
      case 'code_modified':
        return 'Code Modified';
      case 'compilation':
        return 'Compilation';
      case 'execution':
        return 'Program Execution';
      case 'submission':
        return 'Lab Submission';
      case 'blocked_absent':
        return 'Blocked (Absent)';
    }
  };

  return (
    <section
      id="faculty-attendance-management"
      className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5 shadow-xs"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="w-4 h-4 text-blue-600" />
            <h2 className="text-base font-bold text-slate-900 tracking-tight">
              Faculty Attendance Management &amp; Execution Lock
            </h2>
            {submittedSheet?.isLocked && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-900 text-white text-[11px] font-mono font-semibold">
                <Lock className="w-3 h-3" />
                <span>{isEditingLocked ? 'Unlocked for Edit' : 'Locked'}</span>
              </span>
            )}
          </div>
          <p className="text-xs text-slate-600">
            Manually mark Present or Absent per date, session, batch, and experiment. Submitting locks attendance and automatically blocks lab execution &amp; submission for absent students.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 font-semibold tabular-nums">
            Present: {presentCount}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-semibold tabular-nums">
            Absent: {absentCount}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 tabular-nums">
            Total: {cohortStudents.length}
          </span>
        </div>
      </div>

      {/* Filters: Date, Lab Session, Batch, Experiment Number */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-1">
            Lab Date
          </label>
          <div className="relative">
            <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full pl-8 pr-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-900 focus:outline-hidden focus:border-blue-500"
            />
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-1">
            Lab Session
          </label>
          <select
            value={selectedSessionId}
            onChange={(e) => handleSessionSelect(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-hidden focus:border-blue-500"
          >
            {regularSessions.map((ls) => (
              <option key={ls.id} value={ls.id}>
                [{ls.id}] Sem {ls.semesterNumber} {ls.batch} · {ls.subjectCode} ({ls.startTime})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-1">
            Semester &amp; Batch
          </label>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={selectedCohortSem}
              onChange={(e) => setSelectedCohortSem(Number(e.target.value))}
              className="px-2.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-900 focus:outline-hidden focus:border-blue-500"
            >
              {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                <option key={s} value={s}>
                  Sem {s}
                </option>
              ))}
            </select>
            <select
              value={selectedCohortBatch}
              onChange={(e) => setSelectedCohortBatch(e.target.value as BatchName)}
              className="px-2.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-900 focus:outline-hidden focus:border-blue-500"
            >
              <option value="Batch A">Batch A</option>
              <option value="Batch B">Batch B</option>
              <option value="Batch C">Batch C</option>
            </select>
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-1">
            Experiment Number
          </label>
          <select
            value={selectedExpId}
            onChange={(e) => setSelectedExpId(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-hidden focus:border-blue-500"
          >
            {experiments.map((exp) => (
              <option key={exp.id} value={exp.id}>
                Exp #{exp.experimentNumber} · {exp.subjectCode}: {exp.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Start-of-Lab Attendance Workflow Bar */}
      {selectedSessionObj && (
        <div
          className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
            submittedSheet?.isLocked
              ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
              : 'bg-amber-50/80 border-amber-200 text-amber-900'
          }`}
        >
          <div className="space-y-0.5">
            <div className="font-bold flex items-center gap-1.5">
              {submittedSheet?.isLocked ? (
                <>
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    Attendance Locked — {absentCount} Absent student{absentCount === 1 ? '' : 's'} strictly blocked from attending this lab
                  </span>
                </>
              ) : (
                <>
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    Step 1 (Start of Lab): Mark Present/Absent below and click &ldquo;Submit &amp; Lock Attendance&rdquo; before starting coding
                  </span>
                </>
              )}
            </div>
            <div className="text-[11px] font-mono opacity-80">
              Selected Slot: {selectedSessionObj.title} · Status: {selectedSessionObj.status.toUpperCase()}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {selectedSessionObj.status === 'scheduled' && submittedSheet?.isLocked && (
              <button
                type="button"
                onClick={() => void handleStartSelectedSession()}
                className="py-1.5 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Start Lab Session Now</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Lock / Submitted Metadata Bar */}
      {submittedSheet && (
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="space-y-0.5">
            <div className="font-semibold text-slate-900 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-blue-600" />
              <span>
                Submitted by {submittedSheet.facultyName} (
                {submittedSheet.facultyEmployeeCode || 'Faculty'})
              </span>
            </div>
            <div className="text-[11px] font-mono text-slate-600">
              Date: {submittedSheet.date} · Session: {submittedSheet.labSessionId} · Exp #
              {submittedSheet.experimentNumber} · Saved:{' '}
              {formatLogTimestamp(submittedSheet.lastModifiedAt)}
              {submittedSheet.editHistory.length > 0 &&
                ` · Edits: ${submittedSheet.editHistory.length}`}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!isEditingLocked ? (
              <button
                type="button"
                onClick={handleUnlockForEdit}
                className={`py-2 px-3.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  editAuth.allowed
                    ? 'bg-white hover:bg-slate-100 text-slate-800 border border-slate-300'
                    : 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                }`}
                title={
                  editAuth.allowed
                    ? 'Unlock sheet for authorized faculty correction'
                    : editAuth.reason
                }
              >
                <Edit3 className="w-3.5 h-3.5 text-blue-600" />
                <span>Edit Attendance</span>
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={editReason}
                  onChange={(e) => setEditReason(e.target.value)}
                  placeholder="Edit reason (e.g. Late arrival verified)"
                  className="px-3 py-1.5 rounded-lg bg-white border border-blue-300 text-xs text-slate-900 w-56 focus:outline-hidden focus:border-blue-500"
                />
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => void handleSaveEditedAttendance()}
                  className="py-1.5 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isSaving ? 'Saving...' : 'Save & Re-Lock'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="py-1.5 px-3 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-medium"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Action Strip when unlocked */}
      {!isLockedReadOnly && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleMarkAll('Present')}
              className="py-1.5 px-3 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold transition-colors"
            >
              Mark All Present
            </button>
            <button
              type="button"
              onClick={() => handleMarkAll('Absent')}
              className="py-1.5 px-3 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold transition-colors"
            >
              Mark All Absent
            </button>
            <span className="text-[11px] text-slate-500 font-mono">
              Exp #{selectedExperiment?.experimentNumber || 1}: {selectedExperiment?.title}
            </span>
          </div>

          {!submittedSheet && (
            <button
              type="button"
              onClick={() => void handleSubmitAttendance()}
              disabled={cohortStudents.length === 0 || isSaving}
              className="py-2 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>{isSaving ? 'Locking...' : 'Submit & Lock Attendance'}</span>
            </button>
          )}
        </div>
      )}

      {/* Student Roster Attendance Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr className="text-[11px] font-mono text-slate-600">
              <th className="py-2.5 px-3.5 font-semibold">#</th>
              <th className="py-2.5 px-3.5 font-semibold">Student Name</th>
              <th className="py-2.5 px-3.5 font-semibold">USN</th>
              <th className="py-2.5 px-3.5 font-semibold">Verified Activity</th>
              <th className="py-2.5 px-3.5 font-semibold text-center">Attendance Status</th>
              <th className="py-2.5 px-3.5 font-semibold text-right">Activity Logs</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {cohortStudents.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 px-4 text-center text-xs text-slate-500">
                  No students enrolled in Semester {selectedCohortSem} {selectedCohortBatch}.
                </td>
              </tr>
            ) : (
              cohortStudents.map((student, idx) => {
                const status = draftStatuses[student.id] || 'Present';
                const studentLogs = studentExecutionLogs.filter(
                  (l) => l.studentId === student.id
                );
                const latestLog = studentLogs[0];

                return (
                  <tr key={student.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2.5 px-3.5 font-mono tabular-nums text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 px-3.5">
                      <div className="font-semibold text-slate-900">{student.name}</div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {student.email}
                      </div>
                    </td>
                    <td className="py-2.5 px-3.5 font-mono font-bold text-blue-700">
                      {student.usn || 'NO-USN'}
                    </td>
                    <td className="py-2.5 px-3.5 text-[11px]">
                      {latestLog ? (
                        <div className="space-y-0.5">
                          <span
                            className={`inline-block px-2 py-0.5 rounded border font-mono text-[10px] font-semibold ${getActionBadge(
                              latestLog.actionType
                            )}`}
                          >
                            {getActionLabel(latestLog.actionType)}
                          </span>
                          <div className="text-[10px] font-mono text-slate-500">
                            {formatLogTimestamp(latestLog.timestamp)}
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-400 font-mono">No runs logged yet</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3.5">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          disabled={isLockedReadOnly}
                          onClick={() => handleToggleStatus(student.id, 'Present')}
                          className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold border flex items-center gap-1 transition-colors ${
                            status === 'Present'
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                          } ${isLockedReadOnly ? 'opacity-75 cursor-not-allowed' : 'cursor-pointer'}`}
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>Present</span>
                        </button>
                        <button
                          type="button"
                          disabled={isLockedReadOnly}
                          onClick={() => handleToggleStatus(student.id, 'Absent')}
                          className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold border flex items-center gap-1 transition-colors ${
                            status === 'Absent'
                              ? 'bg-rose-600 border-rose-600 text-white'
                              : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                          } ${isLockedReadOnly ? 'opacity-75 cursor-not-allowed' : 'cursor-pointer'}`}
                        >
                          <UserX className="w-3.5 h-3.5" />
                          <span>Absent</span>
                        </button>
                      </div>
                    </td>
                    <td className="py-2.5 px-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setInspectStudent(student);
                          setLogFilter('all');
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-[11px] font-mono font-semibold transition-colors cursor-pointer"
                      >
                        <Terminal className="w-3 h-3" />
                        <span>Logs ({studentLogs.length})</span>
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Saved Locked Attendance Sheets Ledger */}
      {labAttendanceSheets.length > 0 && (
        <div className="pt-2 border-t border-slate-100 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Unlock className="w-3.5 h-3.5 text-slate-500" />
              <span>Submitted &amp; Locked Attendance Sheets ({labAttendanceSheets.length})</span>
            </h3>
            <span className="text-[11px] font-mono text-slate-500">
              Click a sheet to view or edit
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {labAttendanceSheets.slice(0, 6).map((sheet) => {
              const pCount = sheet.entries.filter((e) => e.status === 'Present').length;
              const aCount = sheet.entries.filter((e) => e.status === 'Absent').length;
              const isSelected = sheet.id === activeSheetId;
              return (
                <button
                  key={sheet.id}
                  type="button"
                  onClick={() => {
                    setSelectedDate(sheet.date);
                    setSelectedSessionId(sheet.labSessionId);
                    setSelectedCohortSem(sheet.semesterNumber);
                    setSelectedCohortBatch(sheet.batch);
                    setSelectedExpId(sheet.experimentId);
                  }}
                  className={`text-left p-3 rounded-xl border text-xs space-y-1 transition-colors ${
                    isSelected
                      ? 'bg-blue-50/70 border-blue-400'
                      : 'bg-slate-50/70 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-slate-900">
                      {sheet.date} · Sem {sheet.semesterNumber} {sheet.batch}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[10px] font-mono text-slate-600">
                      <Lock className="w-3 h-3" />
                      Exp #{sheet.experimentNumber}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-600 truncate">
                    By {sheet.facultyName} · {sheet.labSessionId}
                  </div>
                  <div className="flex items-center gap-3 text-[11px] font-mono">
                    <span className="text-emerald-700 font-semibold">Present: {pCount}</span>
                    <span className="text-rose-700 font-semibold">Absent: {aCount}</span>
                    {sheet.editHistory.length > 0 && (
                      <span className="text-amber-700 ml-auto">
                        {sheet.editHistory.length} edit(s)
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Individual Student Activity Logs Modal */}
      {inspectStudent && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setInspectStudent(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl w-full max-w-3xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900">{inspectStudent.name}</h3>
                  <span className="px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-blue-700 font-mono font-bold text-[11px]">
                    {inspectStudent.usn}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Verified Individual Activity &amp; Execution Audit Trail · Semester{' '}
                  {inspectStudent.semester || inspectStudent.currentSemester || 5} ·{' '}
                  {inspectStudent.batch || 'Batch A'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectStudent(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Filter Bar */}
            <div className="px-6 py-3 border-b border-slate-100 flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'All Events' },
                  { id: 'execution', label: 'Executions' },
                  { id: 'compilation', label: 'Compilations' },
                  { id: 'code_modified', label: 'Code Edits' },
                  { id: 'submission', label: 'Submissions' },
                  { id: 'blocked_absent', label: 'Blocked (Absent)' },
                ] as Array<{ id: 'all' | StudentExecutionActionType; label: string }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setLogFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-mono font-medium transition-colors ${
                    logFilter === tab.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Logs Table */}
            <div className="p-6 overflow-y-auto flex-1 space-y-2.5">
              {inspectStudentLogs.length === 0 ? (
                <div className="py-12 text-center text-slate-500 space-y-2 border border-dashed border-slate-200 rounded-xl">
                  <Activity className="w-6 h-6 text-slate-300 mx-auto" />
                  <p className="font-medium text-slate-700">
                    No activity logs recorded under {inspectStudent.usn} for this filter yet.
                  </p>
                  <p className="text-[11px]">
                    Logs appear automatically whenever the student modifies code, compiles, runs, submits, or attempts execution while absent.
                  </p>
                </div>
              ) : (
                inspectStudentLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded border font-mono text-[10px] font-bold ${getActionBadge(
                            log.actionType
                          )}`}
                        >
                          {getActionLabel(log.actionType)}
                        </span>
                        <span className="font-mono text-[11px] font-semibold text-slate-800">
                          Exp #{log.experimentNumber} · {log.language.toUpperCase()}
                        </span>
                        {log.verdict && (
                          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-700">
                            {log.verdict}
                          </span>
                        )}
                      </div>
                      <p className="text-slate-700 text-xs leading-snug">{log.details}</p>
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 shrink-0 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      <span>{formatLogTimestamp(log.timestamp)}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
