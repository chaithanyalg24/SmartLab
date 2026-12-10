import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  AuthorizedAbsenceCategory,
  ExperimentEvaluationRecord,
} from '../../types';
import {
  computeStudentMarksSummary,
  DEFAULT_DEDUCTION_POLICY,
  DEFAULT_MARKS_DISTRIBUTION,
  DEFAULT_RUBRIC_5,
  getDisplayAttendanceLabel,
  getDisplayFinalMarks,
} from '../../services/marksEvaluationService';
import {
  Clock,
  AlertTriangle,
  Play,
  Code2,
  CalendarPlus,
  Lock,
  Award,
  FileCheck2,
  Upload,
  CheckCircle2,
  FileText,
  Ban,
  Eye,
  Layers,
  ShieldCheck,
  X,
} from 'lucide-react';

const AUTHORIZED_CATEGORIES: AuthorizedAbsenceCategory[] = [
  'VTU Activity',
  'VTU Competition',
  'Hackathon',
  'Technical Seminar',
  'Workshop',
  'College Approved Event',
  'Other Academic Activity',
];

export const StudentDashboard: React.FC = () => {
  const {
    currentUser,
    labSessions,
    experiments,
    studentLabSessions,
    startLab,
    activeLabSessionId,
    sessionStartTime,
    sessionEndTime,
    isLabTimerRunning,
    studentLabTimerSeconds,
    canStudentExecute,
    activeBatchSession,
    makeupRequests,
    requestMakeupLab,
    experimentEvaluations,
    authorizedAbsenceRequests,
    submitAuthorizedAbsenceRequest,
    activeScheme,
  } = useApp();

  const [inspectEvalRecord, setInspectEvalRecord] =
    useState<ExperimentEvaluationRecord | null>(null);

  const [showMakeupForm, setShowMakeupForm] = useState<boolean>(false);
  const [makeupExpId, setMakeupExpId] = useState<string>(experiments[0]?.id || 'exp-01');
  const [missedDate, setMissedDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [preferredSlot, setPreferredSlot] = useState<string>(
    'Afternoon Makeup Slot (02:00 PM – 04:00 PM)'
  );
  const [makeupReason, setMakeupReason] = useState<string>('');
  const [makeupFeedback, setMakeupFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Authorized Absence Permission Request Form State
  const [showPermissionForm, setShowPermissionForm] = useState<boolean>(false);
  const [permExpId, setPermExpId] = useState<string>(experiments[0]?.id || 'exp-01');
  const [permAbsenceDate, setPermAbsenceDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [permCategory, setPermCategory] = useState<AuthorizedAbsenceCategory>('VTU Activity');
  const [permReason, setPermReason] = useState<string>('');
  const [permEventName, setPermEventName] = useState<string>('');
  const [permEventDesc, setPermEventDesc] = useState<string>('');
  const [permRemarks, setPermRemarks] = useState<string>('');
  const [permAttachment, setPermAttachment] = useState<{
    name: string;
    type: string;
    dataUrl: string;
  } | null>(null);
  const [permFeedback, setPermFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const executionGate = canStudentExecute(currentUser);

  // Regular assigned lab programs for this student's semester, batch, and individual target scope
  const assignedSessions = labSessions.filter(
    (ls) =>
      !ls.isMakeup &&
      ls.semesterNumber === (currentUser?.semester || currentUser?.currentSemester) &&
      ls.batch === currentUser?.batch &&
      (!ls.allowedStudentIds ||
        ls.allowedStudentIds.length === 0 ||
        ls.allowedStudentIds.includes(currentUser?.id || ''))
  );

  // My Makeup Lab Requests & Unlocked Sessions
  const myMakeupRequests = makeupRequests.filter(
    (r) => r.studentId === currentUser?.id
  );

  // My Experiment-Wise Evaluations (/30)
  const myEvaluations = experimentEvaluations
    .filter((ev) => ev.studentId === currentUser?.id)
    .sort((a, b) => a.experimentNumber - b.experimentNumber);

  const marksSummary = computeStudentMarksSummary(myEvaluations);

  // My Authorized Absence Permission Requests
  const myPermissionRequests = authorizedAbsenceRequests.filter(
    (r) => r.studentId === currentUser?.id
  );

  // Primary assigned lab program (ongoing preferred, otherwise first scheduled)
  const currentSession =
    assignedSessions.find((ls) => ls.status === 'ongoing') || assignedSessions[0];

  const primaryExecutionGate = canStudentExecute(currentUser, currentSession?.id);

  // Student's own lab session records
  const mySessions = studentLabSessions.filter((s) => s.studentId === currentUser?.id);

  // Active telemetry record for the currently assigned lab program
  const activeStudentSession = mySessions.find(
    (s) => s.labSessionId === currentSession?.id
  );

  const handlePermissionFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setPermFeedback({
        type: 'error',
        text: 'File size exceeds 2 MB limit. Please upload a smaller certificate or permission letter.',
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setPermAttachment({
        name: file.name,
        type: file.type || 'application/octet-stream',
        dataUrl: typeof reader.result === 'string' ? reader.result : '',
      });
      setPermFeedback(null);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitPermissionRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!permEventName.trim() || !permReason.trim() || !permEventDesc.trim()) {
      setPermFeedback({
        type: 'error',
        text: 'Please fill in Event/Activity Name, Absence Reason, and Event Description.',
      });
      return;
    }
    const res = await submitAuthorizedAbsenceRequest({
      experimentId: permExpId,
      dateOfAbsence: permAbsenceDate,
      category: permCategory,
      reason: permReason,
      eventName: permEventName,
      eventDescription: permEventDesc,
      attachmentName: permAttachment?.name,
      attachmentType: permAttachment?.type,
      attachmentDataUrl: permAttachment?.dataUrl,
      remarks: permRemarks,
    });
    setPermFeedback({
      type: res.success ? 'success' : 'error',
      text: res.message,
    });
    if (res.success) {
      setPermReason('');
      setPermEventName('');
      setPermEventDesc('');
      setPermRemarks('');
      setPermAttachment(null);
      setShowPermissionForm(false);
    }
  };

  const formatCountdown = (totalSec: number) => {
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const getActivityStatusBadge = (status?: string) => {
    switch (status) {
      case 'Typing':
        return {
          label: 'Typing (Active Editor)',
          bg: 'bg-emerald-50',
          text: 'text-emerald-600',
          border: 'border-emerald-300',
          dot: 'bg-emerald-400',
        };
      case 'Compiling':
        return {
          label: 'Compiling (Running Code)',
          bg: 'bg-orange-50',
          text: 'text-orange-600',
          border: 'border-orange-300',
          dot: 'bg-orange-400',
        };
      case 'Idle':
        return {
          label: 'Idle (>3s Inactive)',
          bg: 'bg-amber-50',
          text: 'text-amber-600',
          border: 'border-amber-300',
          dot: 'bg-amber-400',
        };
      case 'Submitted':
        return {
          label: 'Submitted',
          bg: 'bg-blue-50',
          text: 'text-blue-600',
          border: 'border-blue-300',
          dot: 'bg-purple-400',
        };
      case 'Absent':
        return {
          label: 'Marked Absent (Locked)',
          bg: 'bg-rose-50',
          text: 'text-rose-600',
          border: 'border-rose-300',
          dot: 'bg-rose-500',
        };
      default:
        return {
          label: 'Viewing',
          bg: 'bg-blue-50',
          text: 'text-blue-600',
          border: 'border-blue-300',
          dot: 'bg-sky-400',
        };
    }
  };

  const statusBadge = getActivityStatusBadge(
    primaryExecutionGate.isAbsentBlocked ? 'Absent' : activeStudentSession?.activityStatus || 'Viewing'
  );

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      {/* Compact Absent Lock or Batch Execution Lock Alert */}
      {(!executionGate.allowed || !primaryExecutionGate.allowed) && (
        <div
          className={`rounded-xl px-4 py-3 border text-xs flex flex-wrap items-center justify-between gap-2 ${
            primaryExecutionGate.isAbsentBlocked || executionGate.isAbsentBlocked
              ? 'bg-rose-50 border-rose-200 text-rose-900'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {primaryExecutionGate.isAbsentBlocked || executionGate.isAbsentBlocked ? (
              <Lock className="w-4 h-4 text-rose-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            )}
            <span className="font-medium">
              {primaryExecutionGate.isAbsentBlocked
                ? primaryExecutionGate.reason
                : executionGate.reason}
            </span>
          </div>
          {activeBatchSession && (
            <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-[#f4f8ff] border border-blue-200 text-slate-800">
              Active Batch: Sem {activeBatchSession.semesterNumber} · {activeBatchSession.batch}
            </span>
          )}
        </div>
      )}

      {/* 1. ASSIGNED LAB PROGRAM & START BUTTON */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shrink-0">
              <Code2 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900 tracking-tight">
                Assigned Lab Program
              </h1>
              <p className="text-xs text-slate-600">
                Semester {currentUser?.semester || currentUser?.currentSemester || 5} · {currentUser?.batch || 'Batch A'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isLabTimerRunning && activeLabSessionId === currentSession?.id && (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-blue-50/60 border border-blue-100 font-mono text-xs">
                <Clock className="w-3.5 h-3.5 text-blue-600" />
                <span className="text-slate-600">Lab Timer:</span>
                <span className="font-bold text-blue-600 tabular-nums">
                  {formatCountdown(studentLabTimerSeconds)}
                </span>
              </div>
            )}

            <div
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold font-mono border ${statusBadge.bg} ${statusBadge.text} ${statusBadge.border}`}
            >
              <span className={`w-2 h-2 rounded-full ${statusBadge.dot} animate-pulse`} />
              <span>{statusBadge.label}</span>
            </div>

            <button
              type="button"
              onClick={() => {
                setShowMakeupForm((prev) => !prev);
                setMakeupFeedback(null);
              }}
              className="px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-300 text-xs font-semibold text-blue-800 flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <CalendarPlus className="w-3.5 h-3.5 text-blue-700" />
              <span>{showMakeupForm ? 'Close Makeup Form' : 'Request Makeup Lab'}</span>
            </button>
          </div>
        </div>

        {currentSession ? (
          <div className="p-5 rounded-xl bg-[#f4f8ff] border border-blue-100 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                    {currentSession.subjectCode}
                  </span>
                  <span className="text-xs font-medium text-slate-700">
                    {currentSession.subjectName}
                  </span>
                  <span
                    className={`text-[11px] font-mono font-semibold px-2 py-0.5 rounded border capitalize ${
                      currentSession.status === 'ongoing'
                        ? 'bg-emerald-50 text-emerald-600 border-emerald-200'
                        : 'bg-blue-50 text-blue-600 border-blue-200'
                    }`}
                  >
                    {currentSession.status}
                  </span>
                </div>

                <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                  {currentSession.experimentName}
                </h2>
              </div>

              {primaryExecutionGate.isAbsentBlocked ? (
                <button
                  type="button"
                  disabled
                  title={primaryExecutionGate.reason}
                  className="py-3 px-5 rounded-xl bg-rose-100 border border-rose-300 text-rose-800 text-sm font-bold flex items-center justify-center gap-2 shrink-0 cursor-not-allowed"
                >
                  <Lock className="w-4 h-4" />
                  <span>Access Denied (Marked Absent)</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void startLab(currentSession.id)}
                  className="py-3 px-6 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold transition-colors flex items-center justify-center gap-2 shadow-lg shadow-blue-600/20 shrink-0 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Start Lab</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-lg bg-[#f4f8ff] border border-blue-100 font-mono text-xs">
              <div>
                <span className="text-slate-500 block text-[10px] uppercase">Language</span>
                <span className="text-blue-600 uppercase font-bold">
                  {currentSession.programmingLanguage}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] uppercase">Lab Slot Timing</span>
                <span className="text-slate-800 font-semibold">
                  {currentSession.startTime || sessionStartTime} – {currentSession.endTime || sessionEndTime}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] uppercase">Faculty In-Charge</span>
                <span className="text-slate-800 truncate block">{currentSession.teacherName}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] uppercase">Copy / Paste Policy</span>
                <span
                  className={
                    currentSession.isCopyPasteRestricted ? 'text-amber-600 font-semibold' : 'text-emerald-600'
                  }
                >
                  {currentSession.isCopyPasteRestricted ? 'Restricted' : 'Allowed'}
                </span>
              </div>
            </div>

            {currentSession.instructions && (
              <p className="text-xs text-slate-700 leading-relaxed">
                <span className="font-semibold text-slate-600 mr-1.5">Instructions:</span>
                {currentSession.instructions}
              </p>
            )}

            {/* Pre-Lab Transparent Evaluation Criteria & Marking Scheme */}
            {(() => {
              const matchedExp = experiments.find((e) => e.id === currentSession.experimentId);
              const dist = activeScheme?.marksDistribution || DEFAULT_MARKS_DISTRIBUTION;
              const rubric = matchedExp?.rubric5 || activeScheme?.conductionRubric5 || DEFAULT_RUBRIC_5;
              const policy = matchedExp?.deductionPolicy || activeScheme?.deductionPolicy || DEFAULT_DEDUCTION_POLICY;
              const modeLabel = currentSession.evaluationActivityType === 'viva' ? 'Viva' : 'Quiz';

              return (
                <div className="p-4 rounded-xl bg-white border border-blue-200 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                    <div className="flex items-center gap-2 font-bold text-slate-900">
                      <Layers className="w-4 h-4 text-blue-600" />
                      <span>Evaluation Criteria &amp; Marking Scheme</span>
                    </div>
                    <span className="font-mono text-[11px] font-bold text-blue-700">
                      {activeScheme?.name || '2025 Scheme'} · Total {dist.totalMarks} Marks ({dist.conductionMax} Cond + {dist.recordMax} Rec + {dist.vivaQuizMax} {modeLabel})
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 font-mono text-[11px]">
                    <div className="p-2 rounded-lg bg-slate-50 border border-slate-200">
                      <span className="text-[10px] text-slate-500 block">Compile &amp; Exec</span>
                      <strong className="text-slate-900">{rubric.compilationAndExecution} Marks</strong>
                    </div>
                    <div className="p-2 rounded-lg bg-slate-50 border border-slate-200">
                      <span className="text-[10px] text-slate-500 block">Test Cases</span>
                      <strong className="text-slate-900">{rubric.testCaseVerification} Marks</strong>
                    </div>
                    <div className="p-2 rounded-lg bg-slate-50 border border-slate-200">
                      <span className="text-[10px] text-slate-500 block">Logical Impl.</span>
                      <strong className="text-slate-900">{rubric.logicalImplementation} Marks</strong>
                    </div>
                    <div className="p-2 rounded-lg bg-slate-50 border border-slate-200">
                      <span className="text-[10px] text-slate-500 block">Completeness</span>
                      <strong className="text-slate-900">{rubric.programCompleteness} Marks</strong>
                    </div>
                    <div className="p-2 rounded-lg bg-slate-50 border border-slate-200">
                      <span className="text-[10px] text-slate-500 block">Originality</span>
                      <strong className="text-slate-900">{rubric.independentOriginality} Marks</strong>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px]">
                    <div className="p-2.5 rounded-lg bg-emerald-50/70 border border-emerald-200 text-emerald-900 flex items-start gap-2">
                      <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <div>
                        <strong>Compilation Attempt Policy:</strong>{' '}
                        {policy.penalizeCompilationRetries
                          ? `First ${policy.freeCompilationAttempts} compiles are free; from attempt #${policy.freeCompilationAttempts + 1} onwards, -${policy.compilationPenaltyPerExtra} mark is deducted per attempt${
                              policy.maxCompilationDeduction > 0
                                ? ` (cap -${policy.maxCompilationDeduction})`
                                : ' (coding marks cannot go below 0)'
                            }.`
                          : 'Compilation attempts are logged for debugging progress analytics with 0 arbitrary mark deduction.'}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-amber-50/70 border border-amber-200 text-amber-900">
                      <strong>Copy-Paste &amp; Review Policy:</strong>{' '}
                      {policy.restrictCopyPaste
                        ? `Editor clipboard blocked. Attempts 1–${policy.freePasteAttempts} issue warnings; attempt ${policy.freePasteAttempts + 1}+ deducts -${policy.pastePenaltyPerExtra}/attempt (max cap -${policy.maxPasteDeduction}).`
                        : 'Copy-paste events are monitored for faculty review.'}{' '}
                      {policy.allowFacultyException && 'Faculty may review or waive deductions.'}
                    </div>
                  </div>
                </div>
              );
            })()}

            {assignedSessions.length > 1 && (
              <div className="pt-3 border-t border-blue-100 space-y-2">
                <span className="text-[11px] font-mono uppercase text-slate-600 block">
                  Other Assigned Programs ({assignedSessions.length - 1})
                </span>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {assignedSessions
                    .filter((ls) => ls.id !== currentSession.id)
                    .map((ls) => {
                      const lsGate = canStudentExecute(currentUser, ls.id);
                      const isLockedAbsent = lsGate.isAbsentBlocked;
                      return (
                        <div
                          key={ls.id}
                          className={`flex items-center justify-between gap-3 p-3 rounded-lg border ${
                            isLockedAbsent
                              ? 'bg-rose-50/70 border-rose-200'
                              : 'bg-[#f4f8ff] border-blue-100'
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="text-[11px] font-mono text-blue-600 block">
                              {ls.subjectCode} · {ls.programmingLanguage.toUpperCase()}
                              {ls.isMakeup ? ' · MAKE-UP' : ''}
                            </span>
                            <span className="text-xs font-semibold text-slate-900 truncate block">
                              {ls.experimentName}
                            </span>
                            {isLockedAbsent && (
                              <span className="text-[10px] font-semibold text-rose-700 block mt-0.5">
                                {lsGate.reason}
                              </span>
                            )}
                          </div>
                          {isLockedAbsent ? (
                            <span className="py-1.5 px-3 rounded-lg bg-rose-100 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-1.5 shrink-0">
                              <Ban className="w-3.5 h-3.5" />
                              <span>Access Denied</span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => void startLab(ls.id)}
                              className="py-1.5 px-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer"
                            >
                              <Play className="w-3 h-3 fill-current" />
                              <span>Start</span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="p-8 rounded-xl bg-[#f4f8ff] border border-blue-100 text-center space-y-1.5">
            <p className="text-sm font-semibold text-slate-700">
              No lab program is currently assigned to Semester {currentUser?.semester || 5} · {currentUser?.batch || 'Batch A'}.
            </p>
            <p className="text-xs text-slate-500">
              Once your faculty starts or schedules a lab slot, it will appear here with the Start Lab button.
            </p>
          </div>
        )}

        {/* Inline Request Makeup Lab Form */}
        {showMakeupForm && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!makeupReason.trim()) {
                setMakeupFeedback({
                  type: 'error',
                  text: 'Please provide a brief reason for missing the scheduled lab.',
                });
                return;
              }
              const res = await requestMakeupLab({
                experimentId: makeupExpId,
                missedLabDate: missedDate,
                reason: makeupReason.trim(),
                preferredSlot,
              });
              setMakeupFeedback({
                type: res.success ? 'success' : 'error',
                text: res.message,
              });
              if (res.success) {
                setMakeupReason('');
                setShowMakeupForm(false);
              }
            }}
            className="p-5 rounded-xl bg-blue-50 border border-blue-200 space-y-4"
          >
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Request Makeup Lab Access (Regular Absence)
              </h3>
              <p className="text-xs text-slate-600">
                Submit a request if you missed an experiment on its scheduled day. Status stays Pending until resolved.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="text-slate-700 font-semibold block mb-1">
                  Missed Experiment / Program
                </label>
                <select
                  value={makeupExpId}
                  onChange={(e) => setMakeupExpId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-white border border-blue-200 text-slate-800 focus:outline-hidden focus:border-blue-600"
                >
                  {experiments.map((exp) => (
                    <option key={exp.id} value={exp.id}>
                      Exp #{exp.experimentNumber} ({exp.subjectCode}): {exp.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-slate-700 font-semibold block mb-1">
                  Date Missed
                </label>
                <input
                  type="date"
                  value={missedDate}
                  onChange={(e) => setMissedDate(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-lg bg-white border border-blue-200 text-slate-800 focus:outline-hidden focus:border-blue-600"
                />
              </div>

              <div>
                <label className="text-slate-700 font-semibold block mb-1">
                  Preferred Makeup Slot
                </label>
                <select
                  value={preferredSlot}
                  onChange={(e) => setPreferredSlot(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-white border border-blue-200 text-slate-800 focus:outline-hidden focus:border-blue-600"
                >
                  <option value="Morning Makeup Slot (09:00 AM – 11:00 AM)">
                    Morning (09:00 AM – 11:00 AM)
                  </option>
                  <option value="Afternoon Makeup Slot (02:00 PM – 04:00 PM)">
                    Afternoon (02:00 PM – 04:00 PM)
                  </option>
                  <option value="Saturday Extra Lab (10:00 AM – 12:00 PM)">
                    Saturday Extra Lab (10:00 AM – 12:00 PM)
                  </option>
                </select>
              </div>
            </div>

            <div className="text-xs">
              <label className="text-slate-700 font-semibold block mb-1">
                Reason for Absence
              </label>
              <input
                type="text"
                value={makeupReason}
                onChange={(e) => setMakeupReason(e.target.value)}
                placeholder="e.g. Medical leave or personal emergency"
                className="w-full px-3 py-2 rounded-lg bg-white border border-blue-200 text-slate-800 focus:outline-hidden focus:border-blue-600"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowMakeupForm(false)}
                className="px-3.5 py-2 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer"
              >
                Submit Makeup Request
              </button>
            </div>
          </form>
        )}

        {makeupFeedback && (
          <div
            className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${
              makeupFeedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-rose-50 border-rose-200 text-rose-700'
            }`}
          >
            <span>{makeupFeedback.text}</span>
            <button
              type="button"
              onClick={() => setMakeupFeedback(null)}
              className="underline text-[11px] opacity-80 hover:opacity-100 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Makeup Lab Access Status */}
        <div className="pt-2 space-y-2.5">
          <span className="text-[11px] font-mono uppercase tracking-wider text-blue-700 block">
            Makeup Lab Access ({myMakeupRequests.length})
          </span>

          {myMakeupRequests.length === 0 ? (
            <div className="p-4 rounded-xl bg-[#f4f8ff] border border-blue-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <span className="text-xs font-semibold text-slate-700 block">
                  Makeup Lab is currently disabled
                </span>
                <p className="text-[11px] text-slate-500">
                  Submit a make-up or authorized absence request; access unlocks once faculty approves.
                </p>
              </div>
              <button
                type="button"
                disabled
                className="py-2 px-4 rounded-xl bg-blue-50/60 border border-blue-200 text-slate-500 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-not-allowed shrink-0"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Makeup Lab Disabled</span>
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {myMakeupRequests.map((req) => {
                const isApproved = req.status === 'Approved' && Boolean(req.makeupLabSessionId);
                return (
                  <div
                    key={req.id}
                    className={`p-4 rounded-xl border flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                      isApproved
                        ? 'bg-[#f4f8ff] border-blue-300'
                        : 'bg-[#f4f8ff] border-blue-100'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                          MAKEUP LAB
                        </span>
                        <span className="text-xs font-mono text-blue-600 font-bold">
                          {req.subjectCode}
                        </span>
                        <span className="text-[11px] text-slate-600 tabular-nums">
                          Missed on {req.missedLabDate}
                        </span>
                        <span
                          className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded border ${
                            req.status === 'Approved'
                              ? 'bg-emerald-50 text-emerald-600 border-emerald-200'
                              : req.status === 'Pending'
                              ? 'bg-amber-50 text-amber-600 border-amber-200'
                              : req.status === 'Completed'
                              ? 'bg-blue-50 text-blue-700 border-blue-200'
                              : 'bg-rose-50 text-rose-600 border-rose-200'
                          }`}
                        >
                          {req.status === 'Approved'
                            ? 'Permission Granted'
                            : req.status === 'Pending'
                            ? 'Pending Faculty Permission'
                            : req.status}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-slate-900">
                        {req.experimentName}
                      </h3>
                      <p className="text-xs text-slate-600">
                        {req.facultyRemarks || `Requested slot: ${req.preferredSlot}`}
                      </p>
                    </div>

                    {isApproved ? (
                      <button
                        type="button"
                        onClick={() => void startLab(req.makeupLabSessionId!)}
                        className="py-2.5 px-5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-colors flex items-center justify-center gap-2 shadow-lg shadow-blue-600/20 shrink-0 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Start Makeup Lab</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled
                        title="Makeup Lab is disabled until faculty grants permission"
                        className="py-2.5 px-5 rounded-xl bg-blue-50/60 border border-blue-200 text-slate-500 text-xs font-bold flex items-center justify-center gap-2 shrink-0 cursor-not-allowed"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>
                          {req.status === 'Completed'
                            ? 'Makeup Completed'
                            : req.status === 'Rejected'
                            ? 'Access Declined'
                            : 'Locked (Awaiting Faculty)'}
                        </span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* 2. EXPERIMENT-WISE INTERNAL MARKS DETAILS (/30) */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 tracking-tight">
                Experiment-Wise Internal Marks &amp; Deductions (/30)
              </h2>
              <p className="text-xs text-slate-600">
                {(() => {
                  const dist = activeScheme?.marksDistribution || DEFAULT_MARKS_DISTRIBUTION;
                  const pol = activeScheme?.deductionPolicy || DEFAULT_DEDUCTION_POLICY;
                  return `${activeScheme?.name || '2025 Scheme'} · Conduction (${dist.conductionMax}) + Record (${dist.recordMax}) + Viva/Quiz (${dist.vivaQuizMax}) = ${dist.totalMarks} Marks · ${
                    pol.penalizeCompilationRetries
                      ? `Compiles (>${pol.freeCompilationAttempts}: -${pol.compilationPenaltyPerExtra})`
                      : 'Compiles: 0 Retry Penalty'
                  } · Paste (>${pol.freePasteAttempts}: -${pol.pastePenaltyPerExtra}, cap -${pol.maxPasteDeduction})`;
                })()}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 text-center font-mono">
            <div className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200">
              <span className="text-[10px] text-slate-500 uppercase block">Lab Marks Avg</span>
              <span className="text-xs font-bold text-slate-900 tabular-nums">
                {marksSummary.scaledOutOf30} / 30
              </span>
            </div>
            <div className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200">
              <span className="text-[10px] text-slate-500 uppercase block">Pending</span>
              <span className="text-xs font-bold text-amber-700 tabular-nums">
                {marksSummary.pendingCount}
              </span>
            </div>
            <div className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200">
              <span className="text-[10px] text-slate-500 uppercase block">Deductions</span>
              <span className="text-xs font-bold text-rose-700 tabular-nums">
                -{marksSummary.totalDeductions}
              </span>
            </div>
          </div>
        </div>

        {myEvaluations.length === 0 ? (
          <div className="p-8 rounded-xl border border-dashed border-slate-200 bg-slate-50 text-center text-xs text-slate-500">
            Your experiment-wise 30-mark evaluations will appear here automatically as you attempt labs, submit quizzes, or receive faculty grades.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-mono uppercase text-slate-600">
                  <th className="py-2.5 px-3">Exp</th>
                  <th className="py-2.5 px-3">Attendance</th>
                  <th className="py-2.5 px-3">Orig Date</th>
                  <th className="py-2.5 px-3">Permission</th>
                  <th className="py-2.5 px-3">Make-up</th>
                  <th className="py-2.5 px-3 text-right">Conduction /18</th>
                  <th className="py-2.5 px-3 text-center">Record /7</th>
                  <th className="py-2.5 px-3 text-center">Viva/Quiz /5</th>
                  <th className="py-2.5 px-3 text-right">Pastes (Ded)</th>
                  <th className="py-2.5 px-3 text-right">Comp (Ded)</th>
                  <th className="py-2.5 px-3 text-right">MK Penalty</th>
                  <th className="py-2.5 px-3 text-right">Final /30</th>
                  <th className="py-2.5 px-3 text-center">Breakdown</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {myEvaluations.map((ev) => {
                  const activeMode = ev.selectedActivityType === 'viva' ? 'viva' : 'quiz';
                  const activeScore = activeMode === 'viva' ? ev.vivaMarks : ev.quizMarks;
                  const netCoding =
                    typeof ev.netCodingMarks === 'number'
                      ? ev.netCodingMarks
                      : Math.max(0, ev.executionMarks - ev.pasteDeduction - ev.compilationDeduction);
                  return (
                  <tr key={ev.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3">
                      <span className="font-mono font-bold text-blue-700 block tabular-nums">
                        Exp #{ev.experimentNumber}
                      </span>
                      <span className="text-[11px] text-slate-700 font-medium block max-w-[160px] truncate" title={ev.experimentTitle}>
                        {ev.experimentTitle}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-800">
                      {getDisplayAttendanceLabel(ev)}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 tabular-nums">
                      {ev.originalLabDate}
                    </td>
                    <td className="py-2.5 px-3 text-[11px] text-slate-700">
                      {ev.permissionStatus}
                    </td>
                    <td className="py-2.5 px-3 text-[11px] text-slate-700">
                      {ev.makeupStatus}
                      {ev.makeupCompletedDate && (
                        <span className="block font-mono text-[10px] text-slate-500 tabular-nums">
                          {ev.makeupCompletedDate}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">
                      <div>{ev.executionMarks} / 18</div>
                      {netCoding !== ev.executionMarks && (
                        <div className="text-[10px] text-slate-500">Net {netCoding}/18</div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono tabular-nums">
                      <div className="text-slate-900 font-semibold">{ev.labRecordMarks} / 7</div>
                      <span
                        className={`inline-block mt-0.5 px-1.5 py-0.5 rounded border text-[9px] font-bold uppercase ${
                          ev.recordSubmitted
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                            : 'bg-slate-50 border-slate-200 text-slate-500'
                        }`}
                      >
                        {ev.recordSubmitted ? 'Submitted' : 'Not Submitted'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono tabular-nums">
                      <div className="text-slate-900 font-semibold">{activeScore} / 5</div>
                      <span
                        className={`inline-block mt-0.5 px-1.5 py-0.5 rounded border text-[9px] font-bold uppercase ${
                          activeMode === 'viva'
                            ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                            : 'bg-blue-50 border-blue-200 text-blue-700'
                        }`}
                      >
                        {activeMode === 'viva' ? 'Viva' : 'Quiz'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {ev.pasteAttempts}{' '}
                      <span className={ev.pasteDeduction > 0 ? 'text-rose-600 font-semibold' : 'text-slate-400'}>
                        (-{ev.pasteDeduction})
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {ev.compilationAttempts}{' '}
                      <span className={ev.compilationDeduction > 0 ? 'text-rose-600 font-semibold' : 'text-slate-400'}>
                        (-{ev.compilationDeduction})
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-rose-700">
                      {ev.makeupPenalty > 0 ? `-${ev.makeupPenalty}` : '0'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums">
                      {ev.resultStatus === 'Pending' || ev.finalMarks === null ? (
                        <span className="text-amber-700">Pending</span>
                      ) : ev.resultStatus === 'Absent Zero' ? (
                        <span className="text-rose-700">0 / 30</span>
                      ) : (
                        <span className="text-emerald-700">{getDisplayFinalMarks(ev)}</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <button
                        type="button"
                        onClick={() => setInspectEvalRecord(ev)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 text-[11px] font-semibold cursor-pointer"
                      >
                        <Eye className="w-3 h-3" />
                        <span>Details</span>
                      </button>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 3. AUTHORIZED ACADEMIC ABSENCE PERMISSION REQUEST FORM */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-700 shrink-0">
              <FileCheck2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 tracking-tight">
                Authorized Academic Absence Permission Request
              </h2>
              <p className="text-xs text-slate-600">
                For VTU Activities, Hackathons, Technical Seminars, Workshops &amp; College-Approved Events (0 Make-up Penalty when completed within faculty deadline)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setShowPermissionForm((prev) => !prev);
              setPermFeedback(null);
            }}
            className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors shrink-0 cursor-pointer"
          >
            {showPermissionForm ? 'Close Permission Form' : 'Apply for Authorized Absence'}
          </button>
        </div>

        {permFeedback && (
          <div
            className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${
              permFeedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-rose-50 border-rose-200 text-rose-700'
            }`}
          >
            <span className="flex items-center gap-2">
              {permFeedback.type === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
              <span>{permFeedback.text}</span>
            </span>
            <button
              type="button"
              onClick={() => setPermFeedback(null)}
              className="underline text-[11px] cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {showPermissionForm && (
          <form
            onSubmit={handleSubmitPermissionRequest}
            className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-4 text-xs"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Student Name</label>
                <input
                  type="text"
                  value={currentUser?.name || ''}
                  readOnly
                  className="w-full px-3 py-2 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 font-medium"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">USN</label>
                <input
                  type="text"
                  value={currentUser?.usn || ''}
                  readOnly
                  className="w-full px-3 py-2 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 font-mono font-semibold"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Experiment Number</label>
                <select
                  value={permExpId}
                  onChange={(e) => setPermExpId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-white border border-slate-200 text-slate-800 focus:outline-hidden focus:border-blue-500"
                >
                  {experiments.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      Exp #{ex.experimentNumber} ({ex.subjectCode}) — {ex.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Date of Absence</label>
                <input
                  type="date"
                  required
                  value={permAbsenceDate}
                  onChange={(e) => setPermAbsenceDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-white border border-slate-200 text-slate-800 font-mono focus:outline-hidden focus:border-blue-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Absence Reason Category</label>
                <select
                  value={permCategory}
                  onChange={(e) => setPermCategory(e.target.value as AuthorizedAbsenceCategory)}
                  className="w-full px-3 py-2 rounded-lg bg-white border border-slate-200 text-slate-800 focus:outline-hidden focus:border-blue-500"
                >
                  {AUTHORIZED_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Event / Activity Name</label>
                <input
                  type="text"
                  required
                  value={permEventName}
                  onChange={(e) => setPermEventName(e.target.value)}
                  placeholder="e.g. VTU Inter-Collegiate Hackathon 2026"
                  className="w-full px-3 py-2 rounded-lg bg-white border border-slate-200 text-slate-800 focus:outline-hidden focus:border-blue-500"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Absence Reason</label>
                <input
                  type="text"
                  required
                  value={permReason}
                  onChange={(e) => setPermReason(e.target.value)}
                  placeholder="e.g. Official team representative"
                  className="w-full px-3 py-2 rounded-lg bg-white border border-slate-200 text-slate-800 focus:outline-hidden focus:border-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Event Description</label>
              <textarea
                rows={2}
                required
                value={permEventDesc}
                onChange={(e) => setPermEventDesc(e.target.value)}
                placeholder="Describe event organizer, venue, schedule, and academic relevance..."
                className="w-full px-3 py-2 rounded-lg bg-white border border-slate-200 text-slate-800 focus:outline-hidden focus:border-blue-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Supporting Certificate / Permission Letter (PDF / Image)
                </label>
                <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white border border-dashed border-blue-300 text-slate-700 cursor-pointer hover:bg-blue-50/40">
                  <span className="flex items-center gap-2 truncate">
                    <Upload className="w-4 h-4 text-blue-600 shrink-0" />
                    <span className="truncate">
                      {permAttachment ? permAttachment.name : 'Choose certificate or letter (max 2MB)'}
                    </span>
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                    onChange={handlePermissionFileUpload}
                    className="hidden"
                  />
                </label>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Additional Remarks</label>
                <input
                  type="text"
                  value={permRemarks}
                  onChange={(e) => setPermRemarks(e.target.value)}
                  placeholder="Optional remarks for faculty review..."
                  className="w-full px-3 py-2 rounded-lg bg-white border border-slate-200 text-slate-800 focus:outline-hidden focus:border-blue-500"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowPermissionForm(false)}
                className="px-4 py-2 rounded-lg bg-white border border-slate-200 text-slate-700 font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer"
              >
                Submit Request
              </button>
            </div>
          </form>
        )}

        {/* Submitted Permission Requests Status Table */}
        <div className="space-y-2.5">
          <span className="text-[11px] font-mono uppercase tracking-wider text-slate-600 block">
            Submitted Authorized Absence Requests ({myPermissionRequests.length})
          </span>
          {myPermissionRequests.length === 0 ? (
            <p className="text-xs text-slate-500 py-3">
              No authorized academic absence requests submitted yet.
            </p>
          ) : (
            <div className="space-y-2">
              {myPermissionRequests.map((req) => (
                <div
                  key={req.id}
                  className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-blue-700">
                        Exp #{req.experimentNumber} · {req.subjectCode}
                      </span>
                      <span className="font-semibold text-slate-900">{req.eventName}</span>
                      <span className="text-slate-500 font-mono tabular-nums">({req.dateOfAbsence})</span>
                    </div>
                    <p className="text-slate-600">
                      Category: <strong className="text-slate-800">{req.category}</strong> · {req.reason}
                    </p>
                    {req.attachmentName && (
                      <p className="text-[11px] text-blue-700 flex items-center gap-1">
                        <FileText className="w-3 h-3" />
                        <span>Document: {req.attachmentName}</span>
                      </p>
                    )}
                    {req.facultyRemarks && (
                      <p className="text-[11px] text-slate-700">
                        Faculty Remarks: <strong>{req.facultyRemarks}</strong>
                        {req.approvedDeadline ? ` · Deadline: ${req.approvedDeadline}` : ''}
                      </p>
                    )}
                  </div>

                  <span
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono font-bold shrink-0 self-start sm:self-center ${
                      req.status === 'Approved Authorized Absence'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : req.status === 'Rejected'
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                    }`}
                  >
                    {req.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
      {/* Student Marks Breakdown Inspection Modal */}
      {inspectEvalRecord && (() => {
        const r5 = inspectEvalRecord.rubricBreakdown5 || inspectEvalRecord.conductionReport?.rubricBreakdown5;
        const reasons =
          (inspectEvalRecord.deductionReasons && inspectEvalRecord.deductionReasons.length > 0
            ? inspectEvalRecord.deductionReasons
            : inspectEvalRecord.conductionReport?.deductionReasons) || [];
        return (
          <div
            className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
            onClick={() => setInspectEvalRecord(null)}
          >
            <div
              className="bg-white border border-slate-200 rounded-2xl w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden shadow-xl text-xs"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-mono font-bold uppercase text-blue-700 block">
                    {inspectEvalRecord.schemeName || activeScheme?.name || '2025 Scheme'} · Exp #{inspectEvalRecord.experimentNumber}
                  </span>
                  <h3 className="text-sm font-bold text-slate-900">
                    {inspectEvalRecord.experimentTitle} — Detailed Marks Breakdown
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectEvalRecord(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-500"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 overflow-y-auto space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 font-mono">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-[10px] text-slate-500 uppercase block">Conduction</span>
                    <strong className="text-sm text-slate-900">
                      {inspectEvalRecord.netCodingMarks ?? inspectEvalRecord.executionMarks} / {inspectEvalRecord.appliedMarksDistribution?.conductionMax || 18}
                    </strong>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-[10px] text-slate-500 uppercase block">Record</span>
                    <strong className="text-sm text-slate-900">
                      {inspectEvalRecord.labRecordMarks} / {inspectEvalRecord.appliedMarksDistribution?.recordMax || 7}
                    </strong>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-[10px] text-slate-500 uppercase block">
                      {inspectEvalRecord.selectedActivityType === 'viva' ? 'Viva' : 'Quiz'}
                    </span>
                    <strong className="text-sm text-slate-900">
                      {inspectEvalRecord.selectedActivityType === 'viva'
                        ? inspectEvalRecord.vivaMarks
                        : inspectEvalRecord.quizMarks}{' '}
                      / {inspectEvalRecord.appliedMarksDistribution?.vivaQuizMax || 5}
                    </strong>
                  </div>
                  <div className="p-3 rounded-xl bg-blue-50 border border-blue-200">
                    <span className="text-[10px] text-blue-700 uppercase block">Final Score</span>
                    <strong className="text-sm text-blue-900">
                      {getDisplayFinalMarks(inspectEvalRecord)}
                    </strong>
                  </div>
                </div>

                {r5 && (
                  <div className="p-4 rounded-xl bg-[#f4f8ff] border border-blue-200 space-y-2.5">
                    <div className="font-bold text-slate-900">
                      5-Component Conduction Breakdown
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 font-mono text-[11px]">
                      <div className="p-2 rounded bg-white border border-blue-100">
                        <span className="text-[10px] text-slate-500 block">Compile &amp; Exec</span>
                        <strong>{r5.compilationAndExecution.awarded} / {r5.compilationAndExecution.max}</strong>
                      </div>
                      <div className="p-2 rounded bg-white border border-blue-100">
                        <span className="text-[10px] text-slate-500 block">Test Cases</span>
                        <strong>{r5.testCaseVerification.awarded} / {r5.testCaseVerification.max}</strong>
                      </div>
                      <div className="p-2 rounded bg-white border border-blue-100">
                        <span className="text-[10px] text-slate-500 block">Logical Impl.</span>
                        <strong>{r5.logicalImplementation.awarded} / {r5.logicalImplementation.max}</strong>
                      </div>
                      <div className="p-2 rounded bg-white border border-blue-100">
                        <span className="text-[10px] text-slate-500 block">Completeness</span>
                        <strong>{r5.programCompleteness.awarded} / {r5.programCompleteness.max}</strong>
                      </div>
                      <div className="p-2 rounded bg-white border border-blue-100">
                        <span className="text-[10px] text-slate-500 block">Originality</span>
                        <strong>{r5.independentOriginality.awarded} / {r5.independentOriginality.max}</strong>
                      </div>
                    </div>
                    {inspectEvalRecord.conductionReport && (
                      <div className="text-[11px] font-mono text-slate-700">
                        Tests Passed: <strong>{inspectEvalRecord.conductionReport.testCasesPassed}/{inspectEvalRecord.conductionReport.testCasesExecuted}</strong> · Logic: <strong>{inspectEvalRecord.conductionReport.logicalCorrectnessStatus}</strong> · Completeness: <strong>{inspectEvalRecord.conductionReport.codeCompletenessStatus}</strong>
                      </div>
                    )}
                  </div>
                )}

                <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-1.5">
                  <div className="font-bold text-slate-900">
                    Telemetry &amp; Deduction Audit
                  </div>
                  <div className="font-mono text-[11px] text-slate-700">
                    Compilations: {inspectEvalRecord.compilationAttempts} (-{inspectEvalRecord.compilationDeduction}) · Copy-Paste Attempts: {inspectEvalRecord.pasteAttempts} (-{inspectEvalRecord.pasteDeduction}) · Make-up Penalty: -{inspectEvalRecord.makeupPenalty}
                  </div>
                  {reasons.length > 0 ? (
                    <ul className="list-disc pl-4 space-y-0.5 text-rose-700 text-[11px]">
                      {reasons.map((r, i) => (
                        <li key={i}>{r}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-[11px] text-emerald-700">
                      No arbitrary compilation or copy-paste deductions applied.
                    </p>
                  )}
                  {inspectEvalRecord.facultyOverrideReason && (
                    <p className="text-[11px] text-blue-800 bg-blue-50 border border-blue-200 rounded p-2 mt-1">
                      <strong>Faculty Review Note ({inspectEvalRecord.facultyReviewedBy || 'Faculty'}):</strong>{' '}
                      {inspectEvalRecord.facultyOverrideReason}
                    </p>
                  )}
                </div>
              </div>

              <div className="p-3 border-t border-slate-200 bg-slate-50 flex justify-end">
                <button
                  type="button"
                  onClick={() => setInspectEvalRecord(null)}
                  className="px-4 py-1.5 rounded-lg bg-slate-900 text-white font-semibold"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};

