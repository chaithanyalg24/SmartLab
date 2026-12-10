import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { StudentLabSession, StudentActivityStatus } from '../../types';
import { COLLEGE_CONFIG } from '../../constants/college';
import { StudentDetailModal } from './StudentDetailModal';
import { LabReportModal } from './LabReportModal';
import {
  Activity,
  Search,
  Eye,
  Clock,
  CheckCircle2,
  Sparkles,
  FileSpreadsheet,
  User,
  Cpu,
  Terminal,
  PauseCircle,
  Square,
  Lock,
} from 'lucide-react';
import { isCohortAssignedToTeacher } from '../../utils/facultyScope';

export const StudentMonitoring: React.FC = () => {
  const {
    currentUser,
    studentLabSessions,
    approveStudentMarks,
    runAiEvaluationForSession,
    sessionRemainingSeconds,
    activeBatchSession,
    endBatchLabSession,
  } = useApp();

  const assignedBatches = useMemo(
    () => currentUser?.assignedBatches || [],
    [currentUser?.assignedBatches]
  );

  const [scopeMode, setScopeMode] = useState<'assigned' | 'all'>(
    assignedBatches.length > 0 ? 'assigned' : 'all'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSemester, setSelectedSemester] = useState<string>(
    activeBatchSession
      ? String(activeBatchSession.semesterNumber)
      : assignedBatches[0]
      ? String(assignedBatches[0].semester)
      : '5'
  );
  const [selectedBatch, setSelectedBatch] = useState<string>(
    activeBatchSession
      ? activeBatchSession.batch
      : assignedBatches[0]
      ? assignedBatches[0].batch
      : 'Batch A'
  );
  const [selectedStatus, setSelectedStatus] = useState<string>('all');

  useEffect(() => {
    if (activeBatchSession) {
      setSelectedSemester(String(activeBatchSession.semesterNumber));
      setSelectedBatch(activeBatchSession.batch);
      setScopeMode('assigned');
    } else if (assignedBatches.length > 0) {
      setSelectedSemester(String(assignedBatches[0].semester));
      setSelectedBatch(assignedBatches[0].batch);
      setScopeMode('assigned');
    } else {
      setScopeMode('all');
    }
  }, [currentUser?.id, activeBatchSession?.id]);

  // Modals state
  const [inspectSession, setInspectSession] = useState<StudentLabSession | null>(null);
  const [isInspectModalOpen, setIsInspectModalOpen] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);

  // Scope sessions by teacher assignment (when in assigned mode) and selected semester/batch
  const cohortSessions = studentLabSessions.filter((s) => {
    if (s.labSessionId.startsWith('ls-prev-')) return false;
    if (scopeMode === 'assigned' && assignedBatches.length > 0) {
      if (!isCohortAssignedToTeacher(currentUser, s.semesterNumber, s.batch)) {
        return false;
      }
    }
    const matchesSem = selectedSemester === 'all' || s.semesterNumber === Number(selectedSemester);
    const matchesBatch = selectedBatch === 'all' || s.batch === selectedBatch;
    if (
      activeBatchSession &&
      selectedSemester === String(activeBatchSession.semesterNumber) &&
      selectedBatch === activeBatchSession.batch
    ) {
      return matchesSem && matchesBatch && s.labSessionId === activeBatchSession.id;
    }
    return matchesSem && matchesBatch;
  });

  // Status Metrics Aggregation
  const totalStudents = cohortSessions.length;
  const typingStudents = cohortSessions.filter((s) => s.activityStatus === 'Typing');
  const compilingStudents = cohortSessions.filter((s) => s.activityStatus === 'Compiling');
  const idleStudents = cohortSessions.filter((s) => s.activityStatus === 'Idle');
  const viewingStudents = cohortSessions.filter((s) => s.activityStatus === 'Viewing');
  const absentStudents = cohortSessions.filter((s) => s.activityStatus === 'Absent');
  const submittedStudents = cohortSessions.filter((s) => s.activityStatus === 'Submitted');
  const presentStudents = totalStudents - absentStudents.length;

  const handleOpenInspect = (ses: StudentLabSession) => {
    setInspectSession(ses);
    setIsInspectModalOpen(true);
  };

  const handleApproveFromModal = async (sessionId: string, score: number, feedback: string) => {
    await approveStudentMarks(sessionId, score, feedback);
    if (inspectSession && inspectSession.id === sessionId) {
      setInspectSession({
        ...inspectSession,
        score,
        facultyApprovedScore: score,
        facultyFeedback: feedback,
        isFacultyApproved: true,
      });
    }
  };

  const handleRunAiFromModal = async (sessionId: string) => {
    await runAiEvaluationForSession(sessionId);
    const updated = studentLabSessions.find((s) => s.id === sessionId);
    if (updated) setInspectSession(updated);
  };

  const renderStatusBadge = (status: StudentActivityStatus) => {
    switch (status) {
      case 'Typing':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-[11px] font-mono font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            Typing
          </span>
        );
      case 'Compiling':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-[11px] font-mono font-semibold bg-orange-50 text-orange-700 border border-orange-200">
            <span className="w-2 h-2 rounded-full bg-orange-500" />
            Compiling
          </span>
        );
      case 'Idle':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-[11px] font-mono font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            <span className="w-2 h-2 rounded-full bg-amber-500" />
            Idle
          </span>
        );
      case 'Viewing':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-[11px] font-mono font-semibold bg-blue-50 text-blue-700 border border-blue-200">
            <span className="w-2 h-2 rounded-full bg-blue-500" />
            Viewing
          </span>
        );
      case 'Absent':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-[11px] font-mono font-semibold bg-rose-50 text-rose-700 border border-rose-200">
            <span className="w-2 h-2 rounded-full bg-rose-500" />
            Absent
          </span>
        );
      case 'Submitted':
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-[11px] font-mono font-semibold bg-purple-50 text-purple-700 border border-purple-200">
            <span className="w-2 h-2 rounded-full bg-purple-500" />
            Submitted
          </span>
        );
    }
  };

  const formatMinutes = (sec: number) => {
    const m = Math.floor(sec / 60);
    return `${m}m`;
  };

  const filteredSessions = cohortSessions.filter((s) => {
    const matchesSearch =
      s.studentName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.usn.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.experimentName.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus =
      selectedStatus === 'all' || s.activityStatus.toLowerCase() === selectedStatus.toLowerCase();

    return matchesSearch && matchesStatus;
  });

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Top Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-600">
              <Activity className="w-4 h-4" />
            </div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Live Student Activity Monitoring &amp; Evaluation
            </h1>
          </div>
          <p className="text-xs text-slate-600 mt-0.5">
            {currentUser?.name} · {currentUser?.labRoom || 'ISE-LAB-01'} · {COLLEGE_CONFIG.name}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-lg bg-white border border-slate-200 p-1">
            <button
              type="button"
              onClick={() => {
                setScopeMode('assigned');
                if (assignedBatches[0]) {
                  setSelectedSemester(String(assignedBatches[0].semester));
                  setSelectedBatch(assignedBatches[0].batch);
                }
              }}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                scopeMode === 'assigned'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              My Cohorts
            </button>
            <button
              type="button"
              onClick={() => setScopeMode('all')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                scopeMode === 'all'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Department
            </button>
          </div>

          {activeBatchSession ? (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-mono">
              <Clock className="w-4 h-4 text-emerald-600" />
              <span className="text-emerald-800 font-bold">
                Sem {activeBatchSession.semesterNumber} {activeBatchSession.batch}:
              </span>
              <span className="text-slate-900 font-bold tabular-nums">
                {Math.floor(sessionRemainingSeconds / 60)}m {sessionRemainingSeconds % 60}s left
              </span>
              <button
                onClick={() => void endBatchLabSession()}
                className="ml-1 px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-bold flex items-center gap-1"
              >
                <Square className="w-2.5 h-2.5 fill-current" /> End
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-mono text-amber-700">
              <Lock className="w-3.5 h-3.5" />
              <span>No Active Batch</span>
            </div>
          )}

          <button
            onClick={() => setIsReportModalOpen(true)}
            className="py-1.5 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 shrink-0"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Generate Lab Report</span>
          </button>
        </div>
      </div>

      {/* Activity Status Metric Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        <button
          onClick={() => setSelectedStatus('all')}
          className={`text-left bg-white border rounded-xl p-3.5 space-y-1 transition-all ${
            selectedStatus === 'all' ? 'border-blue-500 ring-1 ring-blue-500/30' : 'border-slate-200'
          }`}
        >
          <span className="text-[10px] uppercase font-mono text-slate-500 block">Tracked Cohort</span>
          <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums">{totalStudents}</div>
          <span className="text-[10px] text-slate-500 tabular-nums">{presentStudents} Logged In</span>
        </button>

        <button
          onClick={() => setSelectedStatus('typing')}
          className={`text-left border rounded-xl p-3.5 space-y-1 transition-all bg-white ${
            selectedStatus === 'typing' ? 'border-emerald-500 ring-1 ring-emerald-500/30' : 'border-slate-200'
          }`}
        >
          <span className="text-[10px] uppercase font-mono text-emerald-700 font-bold block">Typing</span>
          <div className="text-2xl font-bold text-emerald-600 font-mono tabular-nums">{typingStudents.length}</div>
          <span className="text-[10px] text-slate-500">Writing Code</span>
        </button>

        <button
          onClick={() => setSelectedStatus('compiling')}
          className={`text-left border rounded-xl p-3.5 space-y-1 transition-all bg-white ${
            selectedStatus === 'compiling' ? 'border-orange-500 ring-1 ring-orange-500/30' : 'border-slate-200'
          }`}
        >
          <span className="text-[10px] uppercase font-mono text-orange-700 font-bold block">Compiling</span>
          <div className="text-2xl font-bold text-orange-600 font-mono tabular-nums">{compilingStudents.length}</div>
          <span className="text-[10px] text-slate-500">Executing Now</span>
        </button>

        <button
          onClick={() => setSelectedStatus('idle')}
          className={`text-left border rounded-xl p-3.5 space-y-1 transition-all bg-white ${
            selectedStatus === 'idle' ? 'border-amber-500 ring-1 ring-amber-500/30' : 'border-slate-200'
          }`}
        >
          <span className="text-[10px] uppercase font-mono text-amber-700 font-bold block">Idle</span>
          <div className="text-2xl font-bold text-amber-600 font-mono tabular-nums">{idleStudents.length}</div>
          <span className="text-[10px] text-slate-500">&gt;3s Inactive</span>
        </button>

        <button
          onClick={() => setSelectedStatus('viewing')}
          className={`text-left border rounded-xl p-3.5 space-y-1 transition-all bg-white ${
            selectedStatus === 'viewing' ? 'border-blue-500 ring-1 ring-blue-500/30' : 'border-slate-200'
          }`}
        >
          <span className="text-[10px] uppercase font-mono text-blue-700 font-bold block">Viewing</span>
          <div className="text-2xl font-bold text-blue-600 font-mono tabular-nums">{viewingStudents.length}</div>
          <span className="text-[10px] text-slate-500">Reading Specs</span>
        </button>

        <button
          onClick={() => setSelectedStatus('submitted')}
          className={`text-left border rounded-xl p-3.5 space-y-1 transition-all bg-white ${
            selectedStatus === 'submitted' ? 'border-purple-500 ring-1 ring-purple-500/30' : 'border-slate-200'
          }`}
        >
          <span className="text-[10px] uppercase font-mono text-purple-700 font-bold block">Submitted</span>
          <div className="text-2xl font-bold text-purple-700 font-mono tabular-nums">{submittedStudents.length}</div>
          <span className="text-[10px] text-slate-500">Finalized Code</span>
        </button>

        <button
          onClick={() => setSelectedStatus('absent')}
          className={`text-left border rounded-xl p-3.5 space-y-1 transition-all bg-white ${
            selectedStatus === 'absent' ? 'border-rose-500 ring-1 ring-rose-500/30' : 'border-slate-200'
          }`}
        >
          <span className="text-[10px] uppercase font-mono text-rose-700 font-bold block">Absent</span>
          <div className="text-2xl font-bold text-rose-600 font-mono tabular-nums">{absentStudents.length}</div>
          <span className="text-[10px] text-slate-500">Not Logged In</span>
        </button>
      </div>

      {/* Exact Student Roster by Live Activity Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold text-emerald-700 border-b border-slate-100 pb-2">
            <span className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-emerald-600" />
              Typing ({typingStudents.length})
            </span>
            <span className="text-[10px] font-mono text-slate-500">Active Editor</span>
          </div>
          <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
            {typingStudents.length === 0 ? (
              <p className="text-xs text-slate-500 italic">None currently typing.</p>
            ) : (
              typingStudents.map((s) => (
                <button
                  key={s.id}
                  onClick={() => handleOpenInspect(s)}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-blue-50 border border-slate-200 text-xs transition-colors"
                >
                  <span className="font-semibold text-slate-900 truncate">{s.studentName}</span>
                  <span className="font-mono text-[10px] text-emerald-700 shrink-0 ml-2">{s.usn}</span>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold text-orange-700 border-b border-slate-100 pb-2">
            <span className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-orange-600" />
              Compiling ({compilingStudents.length})
            </span>
            <span className="text-[10px] font-mono text-slate-500">Running Code</span>
          </div>
          <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
            {compilingStudents.length === 0 ? (
              <p className="text-xs text-slate-500 italic">None compiling right now.</p>
            ) : (
              compilingStudents.map((s) => (
                <button
                  key={s.id}
                  onClick={() => handleOpenInspect(s)}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-blue-50 border border-slate-200 text-xs transition-colors"
                >
                  <span className="font-semibold text-slate-900 truncate">{s.studentName}</span>
                  <span className="font-mono text-[10px] text-orange-700 shrink-0 ml-2">{s.usn}</span>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold text-amber-700 border-b border-slate-100 pb-2">
            <span className="flex items-center gap-2">
              <PauseCircle className="w-4 h-4 text-amber-600" />
              Idle ({idleStudents.length})
            </span>
            <span className="text-[10px] font-mono text-slate-500">&gt;3s Inactive</span>
          </div>
          <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
            {idleStudents.length === 0 ? (
              <p className="text-xs text-slate-500 italic">No idle students.</p>
            ) : (
              idleStudents.map((s) => (
                <button
                  key={s.id}
                  onClick={() => handleOpenInspect(s)}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-blue-50 border border-slate-200 text-xs transition-colors"
                >
                  <span className="font-semibold text-slate-900 truncate">{s.studentName}</span>
                  <span className="font-mono text-[10px] text-amber-700 shrink-0 ml-2">{s.usn}</span>
                </button>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-wrap items-center gap-3 bg-white border border-slate-200 rounded-xl p-3 text-xs">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by student name or USN (e.g. 4GW24IS010)..."
            className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 text-xs focus:outline-hidden focus:border-blue-500 font-mono"
          />
        </div>

        <select
          value={selectedStatus}
          onChange={(e) => setSelectedStatus(e.target.value)}
          className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 text-xs focus:outline-hidden focus:border-blue-500 font-mono"
        >
          <option value="all">All Statuses</option>
          <option value="typing">Typing</option>
          <option value="compiling">Compiling</option>
          <option value="idle">Idle</option>
          <option value="viewing">Viewing</option>
          <option value="submitted">Submitted</option>
          <option value="absent">Absent</option>
        </select>

        <select
          value={selectedSemester}
          onChange={(e) => setSelectedSemester(e.target.value)}
          className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 text-xs focus:outline-hidden focus:border-blue-500 font-mono"
        >
          <option value="all">All Semesters</option>
          {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => {
            const hasAssigned = assignedBatches.some((ab) => ab.semester === sem);
            return (
              <option key={sem} value={String(sem)}>
                Semester {sem}{hasAssigned ? ' (Assigned)' : ''}
              </option>
            );
          })}
        </select>

        <select
          value={selectedBatch}
          onChange={(e) => setSelectedBatch(e.target.value)}
          className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 text-xs focus:outline-hidden focus:border-blue-500 font-mono"
        >
          <option value="all">All Batches (A, B, C)</option>
          <option value="Batch A">Batch A</option>
          <option value="Batch B">Batch B</option>
          <option value="Batch C">Batch C</option>
        </select>
      </div>

      {/* Live Student Monitoring Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
            <User className="w-4 h-4 text-blue-600" />
            <span className="tabular-nums">
              Live Student Telemetry &amp; Marks Evaluation Roster ({filteredSessions.length} students)
            </span>
          </div>
          <span className="text-[11px] font-mono text-slate-500">
            Click any student row to inspect code &amp; approve AI marks
          </span>
        </div>

        {filteredSessions.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-500">
            No live session telemetry recorded yet for this semester/batch filter. Start a lab session on your Faculty Dashboard to populate live student telemetry.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[10px] font-mono">
                  <th className="py-3 px-4">Student Name &amp; USN</th>
                  <th className="py-3 px-3">Live Status</th>
                  <th className="py-3 px-3">Login Time</th>
                  <th className="py-3 px-2 text-right">Active Time</th>
                  <th className="py-3 px-2 text-right">Idle Time</th>
                  <th className="py-3 px-2 text-right">Tests Passed</th>
                  <th className="py-3 px-3 text-right">AI Marks (30)</th>
                  <th className="py-3 px-3 text-right">Approved (30)</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                {filteredSessions.map((ses) => (
                  <tr
                    key={ses.id}
                    className="hover:bg-slate-50/80 transition-colors group cursor-pointer"
                    onClick={() => handleOpenInspect(ses)}
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center font-bold text-xs text-blue-700 shrink-0">
                          {ses.studentName.charAt(0)}
                        </div>
                        <div>
                          <span className="font-sans font-bold text-slate-800 block group-hover:text-blue-700 transition-colors">
                            {ses.studentName}
                          </span>
                          <span className="text-[10px] text-emerald-700 font-mono block">
                            {ses.usn} · Sem {ses.semesterNumber} {ses.batch}
                          </span>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-3">{renderStatusBadge(ses.activityStatus)}</td>

                    <td className="py-3 px-3 text-slate-700 tabular-nums">{ses.loginTime || '09:02 AM'}</td>

                    <td className="py-3 px-2 text-right font-semibold text-emerald-700 tabular-nums">
                      {formatMinutes(ses.activeTimeSeconds)}
                    </td>

                    <td className="py-3 px-2 text-right text-amber-700 tabular-nums">
                      {formatMinutes(ses.idleTimeSeconds)}
                    </td>

                    <td className="py-3 px-2 text-right text-slate-800 tabular-nums">
                      {ses.testCasesPassed || 0}/5
                    </td>

                    <td className="py-3 px-3 text-right font-bold text-blue-700 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Sparkles className="w-3 h-3 text-blue-600" />
                        {ses.aiEvaluation?.totalSuggestedScore ?? ses.score ?? 0}
                      </span>
                    </td>

                    <td className="py-3 px-3 text-right font-bold text-emerald-700 tabular-nums">
                      {ses.isFacultyApproved ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {ses.facultyApprovedScore ?? ses.score}
                        </span>
                      ) : (
                        <span className="text-slate-400 font-normal">Pending</span>
                      )}
                    </td>

                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenInspect(ses);
                        }}
                        className="py-1 px-2.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-semibold transition-colors inline-flex items-center gap-1"
                      >
                        <Eye className="w-3 h-3" />
                        <span>Inspect &amp; Grade</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <StudentDetailModal
        session={inspectSession}
        isOpen={isInspectModalOpen}
        onClose={() => {
          setIsInspectModalOpen(false);
          setInspectSession(null);
        }}
        onApproveMarks={handleApproveFromModal}
        onRunAiEvaluation={handleRunAiFromModal}
      />

      <LabReportModal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
        sessions={filteredSessions}
        semesterNumber={selectedSemester === 'all' ? 5 : Number(selectedSemester)}
        batchName={selectedBatch === 'all' ? 'All Batches' : selectedBatch}
      />
    </div>
  );
};
