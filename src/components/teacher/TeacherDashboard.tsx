import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { COLLEGE_CONFIG } from '../../constants/college';
import { BatchName, StudentActivityStatus, StudentLabSession } from '../../types';
import { getProgressionDetails } from '../../utils/usnHelper';
import { StudentDetailModal } from './StudentDetailModal';
import {
  Users,
  Activity,
  CheckCircle2,
  ClipboardCheck,
  BookOpen,
  ArrowRight,
  Clock,
  ShieldAlert,
  Search,
  Play,
  Square,
  Lock,
  SlidersHorizontal,
  Plus,
  Trash2,
  X,
  Eye,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';

export const TeacherDashboard: React.FC = () => {
  const {
    currentUser,
    users,
    subjects,
    studentLabSessions,
    experiments,
    clipboardEvents,
    integrityAlerts,
    makeupRequests,
    authorizedAbsenceRequests,
    labAttendanceSheets,
    activeLabSessions,
    activeBatchSession,
    sessionRemainingSeconds,
    startBatchLabSession,
    endBatchLabSession,
    toggleSessionCopyPaste,
    updateSessionActivityType,
    approveStudentMarks,
    runAiEvaluationForSession,
    updateTeacherAssignedBatches,
    setActiveNavTab,
  } = useApp();

  const assignedBatches = useMemo(
    () => currentUser?.assignedBatches || [],
    [currentUser?.assignedBatches]
  );

  // Initialize selected semester/batch from teacher's active session or first assigned batch
  const defaultSem =
    activeBatchSession?.semesterNumber ||
    assignedBatches[0]?.semester ||
    5;
  const defaultBatch: BatchName =
    activeBatchSession?.batch ||
    assignedBatches[0]?.batch ||
    'Batch A';

  const [selectedSemester, setSelectedSemester] = useState<number>(defaultSem);
  const [selectedBatch, setSelectedBatch] = useState<BatchName>(defaultBatch);
  const [workspaceView, setWorkspaceView] = useState<'activity' | 'roster'>('activity');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeStatusTab, setActiveStatusTab] = useState<'all' | StudentActivityStatus>('all');

  // Re-sync selected batch when switching faculty accounts
  useEffect(() => {
    if (activeBatchSession) {
      setSelectedSemester(activeBatchSession.semesterNumber);
      setSelectedBatch(activeBatchSession.batch);
    } else if (assignedBatches.length > 0) {
      setSelectedSemester(assignedBatches[0].semester);
      setSelectedBatch(assignedBatches[0].batch);
    }
  }, [currentUser?.id]);

  // Lab Session Controller State
  const [sessionDurationInput, setSessionDurationInput] = useState<number>(120);
  const [selectedExpId, setSelectedExpId] = useState<string>(experiments[0]?.id || 'exp-01');
  const [copyPasteLocked, setCopyPasteLocked] = useState<boolean>(true);
  const [activityTypeInput, setActivityTypeInput] = useState<'quiz' | 'viva'>('quiz');
  const [sessionFeedback, setSessionFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Manage Assigned Batches Modal State
  const [isManageBatchesOpen, setIsManageBatchesOpen] = useState(false);
  const [draftBatches, setDraftBatches] = useState(assignedBatches);
  const [draftLabRoom, setDraftLabRoom] = useState(currentUser?.labRoom || 'ISE-LAB-01');
  const [newSem, setNewSem] = useState<number>(5);
  const [newBatch, setNewBatch] = useState<BatchName>('Batch A');
  const [newSubjectId, setNewSubjectId] = useState<string>(subjects[0]?.id || 'sub-is504');

  // Student Detail Modal State
  const [inspectSession, setInspectSession] = useState<StudentLabSession | null>(null);
  const [isInspectModalOpen, setIsInspectModalOpen] = useState(false);

  const openManageBatches = () => {
    setDraftBatches(assignedBatches);
    setDraftLabRoom(currentUser?.labRoom || 'ISE-LAB-01');
    setIsManageBatchesOpen(true);
  };

  const handleAddBatchAssignment = () => {
    const exists = draftBatches.some(
      (b) => b.semester === newSem && b.batch === newBatch
    );
    if (exists) return;
    setDraftBatches((prev) => [
      ...prev,
      { semester: newSem, batch: newBatch, subjectId: newSubjectId },
    ]);
  };

  const handleSaveBatchAssignments = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    await updateTeacherAssignedBatches(currentUser.id, draftBatches, draftLabRoom);
    if (draftBatches.length > 0) {
      const stillExists = draftBatches.some(
        (b) => b.semester === selectedSemester && b.batch === selectedBatch
      );
      if (!stillExists) {
        setSelectedSemester(draftBatches[0].semester);
        setSelectedBatch(draftBatches[0].batch);
      }
    }
    setIsManageBatchesOpen(false);
  };

  // Progression details for selected semester
  const progression = getProgressionDetails(selectedSemester, 'IS', COLLEGE_CONFIG.department);

  // Students across all cohorts vs students in THIS teacher's assigned batches
  const allStudents = users.filter((u) => u.role === 'student');
  const isAssignedCohort = (sem: number, batch: string) =>
    assignedBatches.some((ab) => ab.semester === sem && ab.batch === batch);

  const myCohortStudents = allStudents.filter((st) =>
    isAssignedCohort(st.semester || st.currentSemester || 5, st.batch || 'Batch A')
  );

  // Selected batch students
  const batchStudents = allStudents.filter(
    (st) =>
      (st.semester || st.currentSemester || 5) === selectedSemester &&
      st.batch === selectedBatch
  );

  const filteredRoster = batchStudents.filter((st) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      st.name.toLowerCase().includes(q) ||
      (st.usn || '').toLowerCase().includes(q) ||
      st.email.toLowerCase().includes(q)
    );
  });

  // Live monitoring records for selected semester & batch
  const matchingBatchSessions = studentLabSessions.filter(
    (s) =>
      !s.labSessionId.startsWith('ls-prev-') &&
      s.semesterNumber === selectedSemester &&
      s.batch === selectedBatch &&
      (!activeBatchSession ||
      (activeBatchSession.semesterNumber === selectedSemester &&
        activeBatchSession.batch === selectedBatch)
        ? !activeBatchSession || s.labSessionId === activeBatchSession.id
        : true)
  );

  const liveBatchMonitorList: StudentLabSession[] =
    matchingBatchSessions.length > 0
      ? matchingBatchSessions
      : batchStudents.map((st) => ({
          id: `preview-${st.id}`,
          studentId: st.id,
          studentName: st.name,
          usn: st.usn || '',
          semesterNumber: selectedSemester,
          batch: selectedBatch,
          labSessionId: '',
          experimentName: 'Awaiting Batch Lab Start',
          subjectName: COLLEGE_CONFIG.department,
          programmingLanguage: 'python' as const,
          sessionStartTime: '',
          loginTime: 'Not Started',
          totalDurationSeconds: 0,
          activeTimeSeconds: 0,
          idleTimeSeconds: 0,
          compilationAttempts: 0,
          successfulCompilations: 0,
          failedCompilations: 0,
          programExecutions: 0,
          executionErrors: 0,
          clipboardViolationCount: 0,
          lastInteractionTime: '',
          status: 'idle' as const,
          activityStatus: 'Absent' as StudentActivityStatus,
          sessionDurationMinutes: 120,
          remainingSeconds: 0,
          testCasesPassed: 0,
          totalTestCases: 5,
          submissionCount: 0,
          assignmentStatus: 'Not Started' as const,
          currentCode: '',
        }));

  const statusFilteredMonitor = liveBatchMonitorList.filter((s) => {
    const statusOk = activeStatusTab === 'all' || s.activityStatus === activeStatusTab;
    if (!searchQuery.trim()) return statusOk;
    const q = searchQuery.toLowerCase();
    return (
      statusOk &&
      (s.studentName.toLowerCase().includes(q) || s.usn.toLowerCase().includes(q))
    );
  });

  // Teacher-scoped KPIs across this teacher's assigned batches
  const myLiveSessions = studentLabSessions.filter((s) =>
    isAssignedCohort(s.semesterNumber, s.batch)
  );
  const myActiveCodingCount = myLiveSessions.filter(
    (s) => s.activityStatus === 'Typing' || s.activityStatus === 'Compiling'
  ).length;
  const mySubmittedCount = myLiveSessions.filter(
    (s) => s.activityStatus === 'Submitted' || s.status === 'completed'
  ).length;

  const myIntegrityAlerts = integrityAlerts.filter(
    (a) =>
      a.teacherId === currentUser?.id ||
      isAssignedCohort(a.semesterNumber, a.batch)
  );
  const myPendingIntegrityCount = myIntegrityAlerts.filter(
    (a) => a.status === 'Pending Review'
  ).length;

  const myPendingMakeups = makeupRequests.filter(
    (r) => r.status === 'Pending' && isAssignedCohort(r.semesterNumber, r.batch)
  );
  const myPendingPermissions = authorizedAbsenceRequests.filter(
    (r) =>
      r.status === 'Pending Approval' &&
      (!assignedBatches.length || isAssignedCohort(r.semesterNumber, r.batch))
  );
  const totalPendingAlertsAndReviews =
    myPendingIntegrityCount + myPendingMakeups.length + myPendingPermissions.length;

  // Other faculty currently running sessions in other rooms
  const otherFacultyActiveSessions = activeLabSessions.filter(
    (ls) => ls.teacherId !== currentUser?.id
  );

  // Selected batch's assigned subject
  const selectedAssignment = assignedBatches.find(
    (ab) => ab.semester === selectedSemester && ab.batch === selectedBatch
  );
  const selectedSubject =
    subjects.find((s) => s.id === selectedAssignment?.subjectId) ||
    subjects.find((s) => s.semesterNumber === selectedSemester);

  // Chart data for selected batch
  const chartData = liveBatchMonitorList.slice(0, 8).map((s) => ({
    name: s.studentName.split(' ')[0],
    active: Math.round(s.activeTimeSeconds / 60),
    idle: Math.round(s.idleTimeSeconds / 60),
  }));

  const formatCountdown = (totalSec: number) => {
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const handleStartBatchSession = async () => {
    const result = await startBatchLabSession({
      semesterNumber: selectedSemester,
      batch: selectedBatch,
      durationMinutes: sessionDurationInput || 120,
      subjectId: selectedSubject?.id,
      experimentId: selectedExpId,
      isCopyPasteRestricted: copyPasteLocked,
      evaluationActivityType: activityTypeInput,
    });
    setSessionFeedback({
      type: result.success ? 'success' : 'error',
      text: result.message,
    });
    setTimeout(() => setSessionFeedback(null), 6000);
  };

  const handleEndActiveSession = async () => {
    await endBatchLabSession(activeBatchSession?.id);
    setSessionFeedback({
      type: 'success',
      text: 'Your active batch lab session has ended. You can start another assigned batch session anytime.',
    });
    setTimeout(() => setSessionFeedback(null), 5000);
  };

  const statusCounts = {
    all: liveBatchMonitorList.length,
    Typing: liveBatchMonitorList.filter((s) => s.activityStatus === 'Typing').length,
    Compiling: liveBatchMonitorList.filter((s) => s.activityStatus === 'Compiling').length,
    Idle: liveBatchMonitorList.filter((s) => s.activityStatus === 'Idle').length,
    Viewing: liveBatchMonitorList.filter((s) => s.activityStatus === 'Viewing').length,
    Submitted: liveBatchMonitorList.filter((s) => s.activityStatus === 'Submitted').length,
    Absent: liveBatchMonitorList.filter((s) => s.activityStatus === 'Absent').length,
  };

  const getStatusBadgeClasses = (status: StudentActivityStatus) => {
    switch (status) {
      case 'Typing':
        return 'text-emerald-700 bg-emerald-50 border-emerald-200';
      case 'Compiling':
        return 'text-orange-700 bg-orange-50 border-orange-200';
      case 'Idle':
        return 'text-amber-700 bg-amber-50 border-amber-200';
      case 'Viewing':
        return 'text-blue-700 bg-blue-50 border-blue-200';
      case 'Submitted':
        return 'text-indigo-700 bg-indigo-50 border-indigo-200';
      case 'Absent':
      default:
        return 'text-rose-700 bg-rose-50 border-rose-200';
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* 1. Personalized Faculty Identity & Quick Workspace Header */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5 shadow-xs">
        <div className="flex items-center gap-4 min-w-0">
          {currentUser?.avatar ? (
            <img
              src={currentUser.avatar}
              alt={currentUser.name}
              referrerPolicy="no-referrer"
              className="w-16 h-16 rounded-xl object-cover border border-slate-200 shrink-0"
            />
          ) : (
            <div className="w-16 h-16 rounded-xl bg-blue-600 text-white font-bold text-xl flex items-center justify-center shrink-0">
              {currentUser?.name?.charAt(0) || 'F'}
            </div>
          )}

          <div className="min-w-0 space-y-1">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight truncate">
              {currentUser?.name}
            </h1>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600">
              <span className="font-mono font-semibold text-blue-700">
                {currentUser?.employeeCode || 'TCH-ISE-012'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{currentUser?.designation || 'Faculty Supervisor'}</span>
              <span aria-hidden="true">·</span>
              <span>{currentUser?.department || COLLEGE_CONFIG.department}</span>
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 font-mono">
              <span>Lab Room: <strong className="text-slate-800">{currentUser?.labRoom || 'ISE-LAB-01'}</strong></span>
              <span aria-hidden="true">·</span>
              <span>{currentUser?.email}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{assignedBatches.length} Assigned Batches</span>
            </div>
          </div>
        </div>

        {/* Streamlined Workspace Actions */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={openManageBatches}
            className="py-2 px-3.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Manage Batches</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveNavTab('student_monitoring')}
            className="py-2 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Live Lab Monitor</span>
          </button>
        </div>
      </section>

      {/* 2. Neat 4-Card Overview Summary */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => setActiveNavTab('my_batches')}
          className="text-left bg-white border border-slate-200 hover:border-blue-300 rounded-xl p-4 space-y-1.5 shadow-xs transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>My Students</span>
            <Users className="w-4 h-4 text-blue-600" />
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {myCohortStudents.length}
            </span>
            <span className="text-xs text-slate-500">Across {assignedBatches.length} batches</span>
          </div>
        </button>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1.5 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>Active Coding Now</span>
            <Activity className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-bold text-emerald-600 font-mono tabular-nums">
              {myActiveCodingCount}
            </span>
            <span className="text-xs text-slate-500">Typing / Compiling</span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1.5 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>Completed Labs</span>
            <CheckCircle2 className="w-4 h-4 text-blue-600" />
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {mySubmittedCount}
            </span>
            <span className="text-xs text-slate-500">Submitted sessions</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setActiveNavTab('academic_integrity')}
          className="text-left bg-white border border-slate-200 hover:border-rose-300 rounded-xl p-4 space-y-1.5 shadow-xs transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>Pending Reviews</span>
            <ShieldAlert className="w-4 h-4 text-rose-600" />
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {totalPendingAlertsAndReviews}
            </span>
            <span className="text-xs text-slate-500">
              {myPendingIntegrityCount} alerts · {myPendingMakeups.length + myPendingPermissions.length} requests
            </span>
          </div>
        </button>
      </section>

      {/* 2. My Assigned Teaching Batches Selector */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              My Assigned Teaching Batches
            </h2>
            <p className="text-xs text-slate-600">
              Select one of your assigned cohorts to launch a lab session, view its roster, and monitor student code execution.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {progression.yearOfStudy} · {progression.usnPrefix}XXX
          </span>
        </div>

        {assignedBatches.length === 0 ? (
          <div className="p-8 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-center space-y-3">
            <p className="text-xs font-medium text-slate-700">
              No student batches are assigned to your faculty profile yet.
            </p>
            <button
              type="button"
              onClick={openManageBatches}
              className="py-2 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Assign My First Batch</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {assignedBatches.map((item) => {
              const subj = subjects.find((s) => s.id === item.subjectId);
              const enrolledCount = allStudents.filter(
                (st) =>
                  (st.semester || st.currentSemester || 5) === item.semester &&
                  st.batch === item.batch
              ).length;
              const isSelected =
                selectedSemester === item.semester && selectedBatch === item.batch;
              const isLiveHere =
                activeBatchSession?.semesterNumber === item.semester &&
                activeBatchSession?.batch === item.batch;

              return (
                <button
                  key={`${item.semester}-${item.batch}`}
                  type="button"
                  onClick={() => {
                    setSelectedSemester(item.semester);
                    setSelectedBatch(item.batch);
                  }}
                  className={`text-left p-4 rounded-xl border transition-colors space-y-1.5 ${
                    isSelected
                      ? 'bg-blue-50/70 border-blue-500'
                      : 'bg-slate-50/60 border-slate-200 hover:bg-slate-50 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900">
                      Semester {item.semester} · {item.batch}
                    </span>
                    <span className="text-[11px] font-mono text-slate-600 tabular-nums">
                      {isLiveHere ? (
                        <span className="text-emerald-700 font-semibold">Live Session</span>
                      ) : (
                        `${enrolledCount} Students`
                      )}
                    </span>
                  </div>
                  <div className="text-xs text-slate-700 truncate">
                    <span className="font-mono font-semibold text-blue-700">
                      {subj?.code || `IS${item.semester}04`}
                    </span>{' '}
                    · {subj?.name || 'Programming Laboratory'}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. Teacher-Owned Lab Room Session Controller */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Lab Session Control · {currentUser?.labRoom || 'ISE-LAB-01'}
            </h2>
            <p className="text-xs text-slate-600">
              Start or end a 120-minute execution session for your selected cohort.
              {otherFacultyActiveSessions.length > 0 && (
                <span className="ml-1.5 font-mono text-slate-500">
                  ({otherFacultyActiveSessions.length} other faculty session running concurrently)
                </span>
              )}
            </p>
          </div>

          {activeBatchSession ? (
            <div className="flex flex-wrap items-center gap-2.5 bg-emerald-50 border border-emerald-200 px-3.5 py-2 rounded-xl">
              <Clock className="w-4 h-4 text-emerald-700 shrink-0" />
              <div className="font-mono text-xs">
                <div className="font-bold text-emerald-800">
                  Active: Sem {activeBatchSession.semesterNumber} · {activeBatchSession.batch}
                </div>
                <div className="text-[11px] text-emerald-700 tabular-nums">
                  {formatCountdown(sessionRemainingSeconds)} remaining ({activeBatchSession.durationMinutes || 120}m slot)
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  void toggleSessionCopyPaste(
                    activeBatchSession.id,
                    !activeBatchSession.isCopyPasteRestricted
                  )
                }
                className={`ml-2 py-1.5 px-2.5 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  activeBatchSession.isCopyPasteRestricted
                    ? 'bg-white border-amber-300 text-amber-800 hover:bg-amber-50'
                    : 'bg-white border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                }`}
                title="Toggle live copy-paste restriction for this session"
              >
                {activeBatchSession.isCopyPasteRestricted ? 'Paste: Restricted' : 'Paste: Open'}
              </button>
              <div className="inline-flex rounded-lg bg-white border border-emerald-200 p-0.5">
                <button
                  type="button"
                  onClick={() => void updateSessionActivityType(activeBatchSession.id, 'quiz')}
                  className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    (activeBatchSession.evaluationActivityType || 'quiz') === 'quiz'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Quiz (5M)
                </button>
                <button
                  type="button"
                  onClick={() => void updateSessionActivityType(activeBatchSession.id, 'viva')}
                  className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    activeBatchSession.evaluationActivityType === 'viva'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Viva (5M)
                </button>
              </div>
              <button
                type="button"
                onClick={() => void handleEndActiveSession()}
                className="py-1.5 px-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <Square className="w-3 h-3 fill-current" />
                <span>End Session</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
              <button
                type="button"
                onClick={() => setActiveNavTab('faculty_attendance')}
                className="px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
              >
                <ClipboardCheck className="w-3.5 h-3.5" />
                <span>Take Attendance First</span>
              </button>
              <div className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-600 flex items-center gap-2">
                <Lock className="w-3.5 h-3.5 text-amber-600" />
                <span>Your lab room is idle</span>
              </div>
            </div>
          )}
        </div>

        {sessionFeedback && (
          <div
            className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
              sessionFeedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {sessionFeedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <Lock className="w-4 h-4 shrink-0" />
            )}
            <span>{sessionFeedback.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
          <div>
            <label className="text-xs font-medium text-slate-700 block mb-1">
              Selected Cohort
            </label>
            <div className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono font-semibold text-slate-900">
              Sem {selectedSemester} · {selectedBatch}
            </div>
          </div>

          <div className="lg:col-span-2">
            <label className="text-xs font-medium text-slate-700 block mb-1">
              Lab Experiment
            </label>
            <select
              value={selectedExpId}
              onChange={(e) => setSelectedExpId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-hidden focus:border-blue-500"
            >
              {experiments.map((exp) => (
                <option key={exp.id} value={exp.id}>
                  {exp.subjectCode}: {exp.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-medium text-slate-700 block mb-1">
              Evaluation (5 Marks)
            </label>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-50 border border-slate-200">
              <button
                type="button"
                onClick={() => {
                  if (activeBatchSession) {
                    void updateSessionActivityType(activeBatchSession.id, 'quiz');
                  } else {
                    setActivityTypeInput('quiz');
                  }
                }}
                className={`py-1.5 px-2 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  (activeBatchSession
                    ? (activeBatchSession.evaluationActivityType || 'quiz') === 'quiz'
                    : activityTypeInput === 'quiz')
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Conduct Quiz
              </button>
              <button
                type="button"
                onClick={() => {
                  if (activeBatchSession) {
                    void updateSessionActivityType(activeBatchSession.id, 'viva');
                  } else {
                    setActivityTypeInput('viva');
                  }
                }}
                className={`py-1.5 px-2 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  (activeBatchSession
                    ? activeBatchSession.evaluationActivityType === 'viva'
                    : activityTypeInput === 'viva')
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Conduct Viva
              </button>
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-slate-700 block mb-1">
              Duration &amp; Clipboard
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={15}
                max={240}
                value={sessionDurationInput}
                onChange={(e) => setSessionDurationInput(Math.max(15, Number(e.target.value)))}
                className="w-20 px-2.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-900 tabular-nums focus:outline-hidden focus:border-blue-500"
                title="Duration in minutes"
              />
              <button
                type="button"
                onClick={() => setCopyPasteLocked((prev) => !prev)}
                className={`flex-1 py-2 px-2.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                  copyPasteLocked
                    ? 'bg-blue-50 border-blue-200 text-blue-700'
                    : 'bg-slate-50 border-slate-200 text-slate-600'
                }`}
              >
                {copyPasteLocked ? 'Paste Locked' : 'Paste Open'}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveNavTab('faculty_attendance')}
              className="py-2 px-3 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              title="Mark Present/Absent at the start of lab before running experiments"
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              <span>Attendance</span>
            </button>
            <button
              type="button"
              onClick={handleStartBatchSession}
              disabled={Boolean(activeBatchSession) || assignedBatches.length === 0}
              className={`flex-1 py-2 px-4 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                activeBatchSession || assignedBatches.length === 0
                  ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                  : 'bg-emerald-600 hover:bg-emerald-700 text-white'
              }`}
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>
                {activeBatchSession ? 'Session Active' : 'Start Lab Session'}
              </span>
            </button>
          </div>
        </div>
        {(() => {
          const today = new Date().toISOString().split('T')[0];
          const todaySheet = labAttendanceSheets.find(
            (sh) =>
              sh.isLocked &&
              sh.semesterNumber === selectedSemester &&
              sh.batch === selectedBatch &&
              (sh.date === today || (activeBatchSession && sh.labSessionId === activeBatchSession.id))
          );
          if (!todaySheet) return null;
          const pCount = todaySheet.entries.filter((e) => e.status === 'Present').length;
          const aCount = todaySheet.entries.filter((e) => e.status === 'Absent').length;
          return (
            <div className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-mono text-slate-700 flex flex-wrap items-center justify-between gap-2">
              <span>
                Attendance Locked ({todaySheet.date} · Exp #{todaySheet.experimentNumber}):{' '}
                <strong className="text-emerald-700">{pCount} Present</strong> ·{' '}
                <strong className="text-rose-700">{aCount} Absent (Blocked)</strong>
              </span>
              <button
                type="button"
                onClick={() => setActiveNavTab('faculty_attendance')}
                className="text-blue-700 hover:underline font-sans font-semibold"
              >
                Review / Edit Attendance
              </button>
            </div>
          );
        })()}
      </section>

      {/* 5. Dual-Pane Live Workspace: Cohort Activity / Roster (7 cols) + Analytics & Alerts (5 cols) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Live Activity & Cohort Roster */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Semester {selectedSemester} · {selectedBatch} Workspace
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                {selectedSubject?.code || `IS${selectedSemester}04`} — {selectedSubject?.name || 'Laboratory'}
              </p>
            </div>

            {/* Segmented Switch: Live Activity | Batch Roster */}
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setWorkspaceView('activity')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  workspaceView === 'activity'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Live Activity
              </button>
              <button
                type="button"
                onClick={() => setWorkspaceView('roster')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  workspaceView === 'roster'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Batch Roster ({batchStudents.length})
              </button>
            </div>
          </div>

          {/* Search + Status Filters */}
          <div className="flex flex-col gap-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Filter Sem ${selectedSemester} ${selectedBatch} by name or USN...`}
                className="w-full pl-8 pr-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-hidden focus:border-blue-500 font-mono"
              />
            </div>

            {workspaceView === 'activity' && (
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: `All (${statusCounts.all})` },
                    { id: 'Typing', label: `Typing (${statusCounts.Typing})` },
                    { id: 'Compiling', label: `Compiling (${statusCounts.Compiling})` },
                    { id: 'Idle', label: `Idle (${statusCounts.Idle})` },
                    { id: 'Viewing', label: `Viewing (${statusCounts.Viewing})` },
                    { id: 'Submitted', label: `Submitted (${statusCounts.Submitted})` },
                    { id: 'Absent', label: `Offline (${statusCounts.Absent})` },
                  ] as Array<{ id: 'all' | StudentActivityStatus; label: string }>
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveStatusTab(tab.id)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-mono font-medium transition-colors whitespace-nowrap shrink-0 ${
                      activeStatusTab === tab.id
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* High-Density Data Table */}
          {workspaceView === 'activity' ? (
            <div className="overflow-x-auto max-h-80 overflow-y-auto rounded-xl border border-slate-200">
              <table className="w-full text-xs text-left">
                <thead className="sticky top-0 bg-slate-50 z-10 border-b border-slate-200">
                  <tr className="text-[11px] font-mono text-slate-600">
                    <th className="py-2.5 px-3.5 font-semibold">Student</th>
                    <th className="py-2.5 px-3.5 font-semibold">USN</th>
                    <th className="py-2.5 px-3.5 font-semibold">Status</th>
                    <th className="py-2.5 px-3.5 font-semibold text-right">Active</th>
                    <th className="py-2.5 px-3.5 font-semibold text-right">Runs</th>
                    <th className="py-2.5 px-3.5 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {statusFilteredMonitor.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 px-4 text-center text-xs text-slate-500">
                        {liveBatchMonitorList.length === 0
                          ? `No students enrolled in Semester ${selectedSemester} ${selectedBatch} yet.`
                          : `No students match the current filter.`}
                      </td>
                    </tr>
                  ) : (
                    statusFilteredMonitor.map((ses) => (
                      <tr key={ses.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-2.5 px-3.5 font-medium text-slate-900">
                          {ses.studentName}
                        </td>
                        <td className="py-2.5 px-3.5 font-mono text-slate-600">
                          {ses.usn}
                        </td>
                        <td className="py-2.5 px-3.5">
                          <span
                            className={`inline-block px-2 py-0.5 rounded border text-[11px] font-mono font-medium ${getStatusBadgeClasses(
                              ses.activityStatus
                            )}`}
                          >
                            {ses.activityStatus}
                          </span>
                        </td>
                        <td className="py-2.5 px-3.5 text-right font-mono tabular-nums text-slate-700">
                          {Math.floor(ses.activeTimeSeconds / 60)}m {ses.activeTimeSeconds % 60}s
                        </td>
                        <td className="py-2.5 px-3.5 text-right font-mono tabular-nums text-slate-700">
                          {ses.compilationAttempts}
                        </td>
                        <td className="py-2.5 px-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setInspectSession(ses);
                              setIsInspectModalOpen(true);
                            }}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:text-blue-800"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Inspect</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto max-h-80 overflow-y-auto rounded-xl border border-slate-200">
              <table className="w-full text-xs text-left">
                <thead className="sticky top-0 bg-slate-50 z-10 border-b border-slate-200">
                  <tr className="text-[11px] font-mono text-slate-600">
                    <th className="py-2.5 px-3.5 font-semibold">#</th>
                    <th className="py-2.5 px-3.5 font-semibold">Student Name</th>
                    <th className="py-2.5 px-3.5 font-semibold">USN</th>
                    <th className="py-2.5 px-3.5 font-semibold">Institutional Email</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRoster.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-10 px-4 text-center text-xs text-slate-500">
                        No students registered in Semester {selectedSemester} {selectedBatch} yet.
                      </td>
                    </tr>
                  ) : (
                    filteredRoster.map((student, idx) => (
                      <tr key={student.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-2.5 px-3.5 font-mono tabular-nums text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3.5 font-medium text-slate-900">
                          {student.name}
                        </td>
                        <td className="py-2.5 px-3.5 font-mono font-semibold text-blue-700">
                          {student.usn}
                        </td>
                        <td className="py-2.5 px-3.5 font-mono text-slate-600">
                          {student.email}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right: Typing Focus Chart + Cohort Integrity & Alerts */}
        <div className="lg:col-span-5 space-y-6">
          {/* Typing vs Idle Focus Chart */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 shadow-xs">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Typing Focus · Sem {selectedSemester} {selectedBatch}
                </h2>
                <p className="text-xs text-slate-600">
                  Active coding minutes vs. idle intervals
                </p>
              </div>
              <BookOpen className="w-4 h-4 text-slate-400" />
            </div>

            {chartData.length === 0 ? (
              <div className="h-52 w-full flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 text-center px-4">
                <Activity className="w-6 h-6 text-slate-300 mb-2" />
                <p className="text-xs font-medium text-slate-600">
                  No student session metrics yet
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Start a live lab session to record typing and idle activity for this batch.
                </p>
              </div>
            ) : (
              <div className="h-52 w-full pt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" stroke="#64748b" fontSize={10} />
                    <YAxis stroke="#64748b" fontSize={10} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#ffffff',
                        borderColor: '#e2e8f0',
                        fontSize: '11px',
                      }}
                    />
                    <Bar dataKey="active" name="Active (min)" fill="#16a34a" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="idle" name="Idle (min)" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Cohort Integrity Alerts */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 shadow-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-rose-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  Cohort Integrity Alerts
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveNavTab('academic_integrity')}
                className="text-xs font-medium text-blue-600 hover:underline flex items-center gap-1"
              >
                <span>View all ({myIntegrityAlerts.length})</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            {myIntegrityAlerts.length === 0 && clipboardEvents.length === 0 ? (
              <div className="p-6 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 text-center space-y-1">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 mx-auto" />
                <p className="text-xs font-medium text-slate-700">
                  No integrity flags in your cohorts
                </p>
                <p className="text-[11px] text-slate-500">
                  Copy/paste similarity alerts from your batches appear here automatically.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {myIntegrityAlerts.slice(0, 3).map((alert) => (
                  <button
                    key={alert.id}
                    type="button"
                    onClick={() => setActiveNavTab('academic_integrity')}
                    className="w-full text-left p-3 rounded-xl bg-slate-50 hover:bg-rose-50/60 border border-slate-200 hover:border-rose-200 text-xs space-y-1 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2 font-semibold text-slate-900">
                      <span className="truncate">
                        {alert.studentName} · {alert.usn}
                      </span>
                      <span className="text-[11px] font-mono text-rose-700 shrink-0 tabular-nums">
                        {alert.riskLevel} ({alert.similarityScore}%)
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 truncate">
                      {alert.linesPasted} lines pasted · {alert.assignmentName}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Manage Assigned Batches Modal */}
      {isManageBatchesOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Manage My Teaching Workload
                </h2>
                <p className="text-xs text-slate-600">
                  Configure batches and lab room for {currentUser?.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsManageBatchesOpen(false)}
                className="text-slate-400 hover:text-slate-700 p-1"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveBatchAssignments} className="p-6 space-y-4 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Assigned Laboratory Room
                </label>
                <input
                  type="text"
                  value={draftLabRoom}
                  onChange={(e) => setDraftLabRoom(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 font-mono uppercase focus:outline-hidden focus:border-blue-500"
                  placeholder="ISE-LAB-01"
                />
              </div>

              <div className="space-y-2">
                <label className="font-semibold text-slate-700 block">
                  Assigned Semester &amp; Batch Cohorts ({draftBatches.length})
                </label>

                <div className="space-y-1.5 max-h-44 overflow-y-auto">
                  {draftBatches.length === 0 ? (
                    <p className="text-slate-500 py-3 text-center border border-dashed border-slate-200 rounded-lg">
                      No batches assigned yet. Add a semester and batch below.
                    </p>
                  ) : (
                    draftBatches.map((item) => {
                      const subj = subjects.find((s) => s.id === item.subjectId);
                      return (
                        <div
                          key={`${item.semester}-${item.batch}`}
                          className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 border border-slate-200"
                        >
                          <div className="min-w-0">
                            <span className="font-semibold text-slate-900">
                              Semester {item.semester} · {item.batch}
                            </span>
                            <span className="text-slate-500 ml-2 font-mono">
                              {subj?.code || `IS${item.semester}04`}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setDraftBatches((prev) =>
                                prev.filter(
                                  (b) =>
                                    !(b.semester === item.semester && b.batch === item.batch)
                                )
                              )
                            }
                            className="text-slate-400 hover:text-rose-600 p-1"
                            aria-label="Remove cohort"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Add Cohort Row */}
                <div className="grid grid-cols-12 gap-2 pt-2 border-t border-slate-100">
                  <select
                    value={newSem}
                    onChange={(e) => setNewSem(Number(e.target.value))}
                    className="col-span-3 px-2 py-2 rounded-lg bg-slate-50 border border-slate-200 font-mono text-slate-800"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                      <option key={s} value={s}>
                        Sem {s}
                      </option>
                    ))}
                  </select>
                  <select
                    value={newBatch}
                    onChange={(e) => setNewBatch(e.target.value as BatchName)}
                    className="col-span-3 px-2 py-2 rounded-lg bg-slate-50 border border-slate-200 font-mono text-slate-800"
                  >
                    <option value="Batch A">Batch A</option>
                    <option value="Batch B">Batch B</option>
                    <option value="Batch C">Batch C</option>
                  </select>
                  <select
                    value={newSubjectId}
                    onChange={(e) => setNewSubjectId(e.target.value)}
                    className="col-span-4 px-2 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-800"
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.code}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleAddBatchAssignment}
                    className="col-span-2 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold flex items-center justify-center"
                    aria-label="Add cohort"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsManageBatchesOpen(false)}
                  className="py-2 px-4 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="py-2 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                >
                  Save Workload
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Student Detail & AI Evaluation Modal */}
      {isInspectModalOpen && inspectSession && (
        <StudentDetailModal
          session={inspectSession}
          isOpen={isInspectModalOpen}
          onClose={() => setIsInspectModalOpen(false)}
          onApproveMarks={async (sessionId, score, feedback) => {
            await approveStudentMarks(sessionId, score, feedback);
            setInspectSession((prev) =>
              prev && prev.id === sessionId
                ? {
                    ...prev,
                    score,
                    facultyApprovedScore: score,
                    facultyFeedback: feedback,
                    isFacultyApproved: true,
                  }
                : prev
            );
          }}
          onRunAiEvaluation={async (sessionId: string) => {
            await runAiEvaluationForSession(sessionId);
            const updated = studentLabSessions.find((s) => s.id === sessionId);
            if (updated) setInspectSession(updated);
          }}
        />
      )}
    </div>
  );
};
