import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { BatchName, MakeupApprovalOption, SupportedLanguage } from '../../types';
import {
  Plus,
  CheckCircle2,
  ClipboardCheck,
  Lock,
  AlertTriangle,
  Radio,
} from 'lucide-react';
import { isMakeupRequestForTeacher, isSessionForTeacher } from '../../utils/facultyScope';

interface LabSessionManagementProps {
  onOpenAttendance?: (sessionId: string, date?: string) => void;
}

export const LabSessionManagement: React.FC<LabSessionManagementProps> = ({
  onOpenAttendance,
}) => {
  const {
    currentUser,
    labSessions,
    subjects,
    experiments,
    labAttendanceSheets,
    createLabSession,
    updateLabSessionStatus,
    updateSessionActivityType,
    activeBatchSession,
    activeLabSessions,
    sessionRemainingSeconds,
    endBatchLabSession,
    makeupRequests,
    approveMakeupRequest,
    rejectMakeupRequest,
  } = useApp();

  const assignedBatches = useMemo(
    () => currentUser?.assignedBatches || [],
    [currentUser?.assignedBatches]
  );

  const [scopeMode, setScopeMode] = useState<'mine' | 'all'>('mine');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedSemester, setSelectedSemester] = useState<number>(
    assignedBatches[0]?.semester || 5
  );
  const [selectedBatch, setSelectedBatch] = useState<BatchName>(
    assignedBatches[0]?.batch || 'Batch A'
  );
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    assignedBatches[0]?.subjectId || subjects[0]?.id || 'sub-is504'
  );
  const [selectedExpId, setSelectedExpId] = useState<string>(experiments[0]?.id || 'exp-01');
  const [title, setTitle] = useState('');
  const [language, setLanguage] = useState<SupportedLanguage>('python');
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('11:00');
  const [durationMinutes, setDurationMinutes] = useState<number>(120);
  const [instructions, setInstructions] = useState('Solve the experiment. Copy/paste is restricted.');
  const [isCopyPasteRestricted, setIsCopyPasteRestricted] = useState(true);
  const [evaluationActivityType, setEvaluationActivityType] = useState<'quiz' | 'viva'>('quiz');
  const [approvalOptionsByReq, setApprovalOptionsByReq] = useState<
    Record<string, MakeupApprovalOption>
  >({});
  const [statusFeedback, setStatusFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  useEffect(() => {
    if (assignedBatches.length > 0) {
      setSelectedSemester(assignedBatches[0].semester);
      setSelectedBatch(assignedBatches[0].batch);
      setSelectedSubjectId(assignedBatches[0].subjectId);
    }
  }, [currentUser?.id]);

  const formatDurationTimer = (totalSec: number) => {
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const handleToggleSessionStatus = async (sessionId: string, nextStatus: 'ongoing' | 'completed') => {
    const res = await updateLabSessionStatus(sessionId, nextStatus);
    if (!res.success && res.message) {
      setStatusFeedback({ type: 'error', text: res.message });
    } else {
      setStatusFeedback({
        type: 'success',
        text:
          nextStatus === 'ongoing'
            ? `Lab session is now ACTIVE in ${currentUser?.labRoom || 'your lab room'}. Only students in this batch can execute code.`
            : 'Lab session ended. You can now start another batch session.',
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const subj = subjects.find((s) => s.id === selectedSubjectId);
    const exp = experiments.find((ex) => ex.id === selectedExpId);

    await createLabSession({
      title: title || `${subj?.code || 'LAB'}: ${exp?.title || 'Experiment'}`,
      subjectId: selectedSubjectId,
      subjectName: subj?.name || 'Programming Lab',
      subjectCode: subj?.code || `IS${selectedSemester}04`,
      semesterNumber: selectedSemester,
      batch: selectedBatch,
      experimentId: selectedExpId,
      experimentName: exp?.title || 'Programming Experiment',
      programmingLanguage: language,
      startDate,
      startTime,
      endTime,
      durationMinutes,
      instructions,
      isCopyPasteRestricted,
      evaluationActivityType,
    });

    setIsModalOpen(false);
    setTitle('');
    setStatusFeedback({
      type: 'success',
      text: `Scheduled Semester ${selectedSemester} ${selectedBatch} (${durationMinutes} mins) under ${currentUser?.name}.`,
    });
  };

  const nonMakeupSessions = labSessions.filter((s) => !s.isMakeup);
  const visibleSessions =
    scopeMode === 'mine'
      ? nonMakeupSessions.filter((s) => isSessionForTeacher(s, currentUser))
      : nonMakeupSessions;

  const visibleMakeupRequests =
    scopeMode === 'mine'
      ? makeupRequests.filter((r) => isMakeupRequestForTeacher(r, currentUser))
      : makeupRequests;

  const otherActiveSessions = activeLabSessions.filter(
    (s) => s.teacherId !== currentUser?.id
  );

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Laboratory Session Management</h1>
          <p className="text-xs text-slate-600 mt-0.5">
            {currentUser?.name} · {currentUser?.labRoom || 'ISE-LAB-01'} · Schedule and run batch-wise slots in your assigned laboratory
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-lg bg-white border border-slate-200 p-1">
            <button
              type="button"
              onClick={() => setScopeMode('mine')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                scopeMode === 'mine'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              My Sessions ({nonMakeupSessions.filter((s) => isSessionForTeacher(s, currentUser)).length})
            </button>
            <button
              type="button"
              onClick={() => setScopeMode('all')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                scopeMode === 'all'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Department ({nonMakeupSessions.length})
            </button>
          </div>

          <button
            onClick={() => setIsModalOpen(true)}
            className="py-2 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Schedule New Session</span>
          </button>
        </div>
      </div>

      {/* Active Batch Banner for Current Teacher */}
      {activeBatchSession ? (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Radio className="w-5 h-5 text-emerald-600 shrink-0" />
            <div>
              <div className="text-xs font-bold text-emerald-800">
                Your Active Batch ({currentUser?.labRoom || 'ISE-LAB-01'}): Semester {activeBatchSession.semesterNumber} · {activeBatchSession.batch}
              </div>
              <div className="text-[11px] text-slate-700">
                {activeBatchSession.experimentName} · Only {activeBatchSession.batch} students can execute programs in this lab.
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="px-3 py-1.5 rounded-lg bg-white border border-emerald-200 font-mono text-xs text-emerald-700 font-bold tabular-nums">
              {formatDurationTimer(sessionRemainingSeconds)} left
            </div>
            <button
              type="button"
              onClick={() => void endBatchLabSession(activeBatchSession.id)}
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-colors"
            >
              End Active Session
            </button>
          </div>
        </div>
      ) : (
        <div className="p-3.5 rounded-xl bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600">
          <div className="flex items-center gap-2.5">
            <Lock className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              No batch is currently active under your session ({currentUser?.labRoom || 'ISE-LAB-01'}). Start a scheduled session below to unlock execution.
            </span>
          </div>
          {otherActiveSessions.length > 0 && (
            <span className="text-[11px] font-mono text-blue-700">
              {otherActiveSessions.length} other faculty session{otherActiveSessions.length > 1 ? 's' : ''} active concurrently
            </span>
          )}
        </div>
      )}

      {/* Feedback Banner */}
      {statusFeedback && (
        <div
          className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${
            statusFeedback.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-700'
              : 'bg-emerald-50 border-emerald-200 text-emerald-700'
          }`}
        >
          <div className="flex items-center gap-2">
            {statusFeedback.type === 'error' ? (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{statusFeedback.text}</span>
          </div>
          <button onClick={() => setStatusFeedback(null)} className="text-[11px] underline opacity-80 hover:opacity-100">
            Dismiss
          </button>
        </div>
      )}

      {/* Lab Sessions Grid */}
      {visibleSessions.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-xs text-slate-500">
          No lab sessions scheduled under your batches yet. Click &ldquo;Schedule New Session&rdquo; or switch to &ldquo;All Department&rdquo;.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleSessions.map((session) => {
            const isOwner = session.teacherId === currentUser?.id;
            const matchingAtt = labAttendanceSheets
              .filter((sh) => sh.labSessionId === session.id && sh.isLocked)
              .sort((a, b) => (b.lastModifiedAt || '').localeCompare(a.lastModifiedAt || ''))[0];
            const presentCount = matchingAtt
              ? matchingAtt.entries.filter((e) => e.status === 'Present').length
              : 0;
            const absentCount = matchingAtt
              ? matchingAtt.entries.filter((e) => e.status === 'Absent').length
              : 0;

            return (
              <div
                key={session.id}
                className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-mono font-bold text-blue-700">
                      Semester {session.semesterNumber} · {session.batch}
                    </span>
                    <span
                      className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded border ${
                        session.status === 'ongoing'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : session.status === 'completed'
                          ? 'bg-slate-100 text-slate-600 border-slate-200'
                          : 'bg-blue-50 text-blue-700 border-blue-200'
                      }`}
                    >
                      {session.status}
                    </span>
                  </div>

                  <div>
                    <span className="text-[11px] font-mono text-slate-500 block">{session.subjectCode}</span>
                    <h3 className="text-sm font-bold text-slate-900 tracking-tight">{session.experimentName}</h3>
                  </div>

                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 font-mono text-[11px] space-y-1">
                    <div className="flex justify-between text-slate-600">
                      <span>Language:</span>
                      <span className="text-blue-600 uppercase font-bold">{session.programmingLanguage}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Duration:</span>
                      <span className="text-emerald-600 font-bold tabular-nums">{session.durationMinutes || 120} Minutes</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Date &amp; Slot:</span>
                      <span className="text-slate-800 tabular-nums">{session.startDate} ({session.startTime}-{session.endTime})</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Copy/Paste:</span>
                      <span className={session.isCopyPasteRestricted ? 'text-amber-700' : 'text-slate-600'}>
                        {session.isCopyPasteRestricted ? 'Restricted' : 'Allowed'}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Attendance:</span>
                      {matchingAtt ? (
                        <span className="text-emerald-700 font-semibold tabular-nums">
                          {presentCount} P · {absentCount} A (Locked)
                        </span>
                      ) : (
                        <span className="text-amber-700 font-semibold">Pending at Start</span>
                      )}
                    </div>
                    <div className="flex justify-between items-center text-slate-600 pt-1 border-t border-slate-200/70">
                      <span>Eval Mode (5M):</span>
                      <div className="inline-flex rounded bg-white border border-slate-200 p-0.5">
                        <button
                          type="button"
                          onClick={async () => {
                            await updateSessionActivityType(session.id, 'quiz');
                            setStatusFeedback({
                              type: 'success',
                              text: `Set ${session.experimentName} (${session.batch}) to Conduct Quiz – 5 Marks.`,
                            });
                          }}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-colors ${
                            (session.evaluationActivityType || 'quiz') === 'quiz'
                              ? 'bg-blue-600 text-white'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          Quiz
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await updateSessionActivityType(session.id, 'viva');
                            setStatusFeedback({
                              type: 'success',
                              text: `Set ${session.experimentName} (${session.batch}) to Conduct Viva – 5 Marks.`,
                            });
                          }}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-colors ${
                            session.evaluationActivityType === 'viva'
                              ? 'bg-indigo-600 text-white'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          Viva
                        </button>
                      </div>
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-600 line-clamp-2">
                    {session.instructions}
                  </p>
                </div>

                {/* Quick Status Toggles + Take Attendance */}
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                  <span className="text-[11px] text-slate-500 font-mono truncate">
                    {isOwner ? 'Your Session' : `By ${session.teacherName}`}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {onOpenAttendance && (
                      <button
                        type="button"
                        onClick={() => onOpenAttendance(session.id)}
                        className="py-1 px-2.5 rounded bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap"
                      >
                        <ClipboardCheck className="w-3 h-3" />
                        <span>{matchingAtt ? 'Attendance' : 'Take Attendance'}</span>
                      </button>
                    )}
                    {session.status === 'scheduled' && (
                      <button
                        onClick={() => handleToggleSessionStatus(session.id, 'ongoing')}
                        className="py-1 px-2.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold whitespace-nowrap"
                      >
                        Start Session
                      </button>
                    )}
                    {session.status === 'ongoing' && (
                      <button
                        onClick={() => handleToggleSessionStatus(session.id, 'completed')}
                        className="py-1 px-2.5 rounded bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold whitespace-nowrap"
                      >
                        End Session
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Makeup Lab Access Requests */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 tracking-tight">
              Makeup Lab Access Requests
            </h2>
            <p className="text-xs text-slate-600">
              {scopeMode === 'mine'
                ? 'Makeup lab requests from students in your assigned batches'
                : 'All department makeup lab execution requests'}
            </p>
          </div>
          <span className="text-xs font-mono text-amber-700 font-semibold tabular-nums">
            {visibleMakeupRequests.filter((r) => r.status === 'Pending').length} Pending Review
          </span>
        </div>

        {visibleMakeupRequests.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center">
            No makeup lab requests in this view.
          </p>
        ) : (
          <div className="space-y-3">
            {visibleMakeupRequests.map((req) => (
              <div
                key={req.id}
                className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-slate-900">{req.studentName}</span>
                    <span className="text-[11px] font-mono text-blue-700 font-semibold">
                      {req.usn}
                    </span>
                    <span className="text-[11px] font-mono text-slate-500">
                      · Sem {req.semesterNumber} · {req.batch}
                    </span>
                    <span
                      className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded border ${
                        req.status === 'Approved'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : req.status === 'Pending'
                          ? 'bg-amber-50 text-amber-700 border-amber-200'
                          : req.status === 'Completed'
                          ? 'bg-blue-50 text-blue-700 border-blue-200'
                          : 'bg-rose-50 text-rose-700 border-rose-200'
                      }`}
                    >
                      {req.status}
                    </span>
                  </div>

                  <div className="text-sm font-semibold text-blue-700">
                    {req.subjectCode}: {req.experimentName} ({req.programmingLanguage.toUpperCase()})
                  </div>
                  <div className="text-xs text-slate-600 space-y-0.5">
                    <div>
                      <span className="text-slate-500">Missed Date:</span>{' '}
                      <strong className="text-slate-800">{req.missedLabDate}</strong> ·{' '}
                      <span className="text-slate-500">Preferred Slot:</span>{' '}
                      <strong className="text-slate-800">{req.preferredSlot}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Reason:</span> {req.reason}
                    </div>
                    {req.facultyRemarks && (
                      <div className="text-emerald-700">
                        <span className="font-semibold">Remarks:</span> {req.facultyRemarks}
                      </div>
                    )}
                  </div>
                </div>

                {req.status === 'Pending' && (() => {
                  const chosenOpt: MakeupApprovalOption =
                    approvalOptionsByReq[req.id] || 'penalty_2';
                  const chosenPenalty: 0 | 1 | 2 =
                    chosenOpt === 'authorized_no_penalty'
                      ? 0
                      : chosenOpt === 'penalty_1'
                      ? 1
                      : 2;
                  return (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <select
                        value={chosenOpt}
                        onChange={(e) =>
                          setApprovalOptionsByReq((prev) => ({
                            ...prev,
                            [req.id]: e.target.value as MakeupApprovalOption,
                          }))
                        }
                        aria-label="Makeup approval penalty option"
                        className="px-2.5 py-2 rounded-lg bg-white border border-slate-300 text-[11px] font-semibold text-slate-800 focus:outline-hidden focus:border-blue-500"
                      >
                        <option value="authorized_no_penalty">
                          Option A: Authorized (0 Penalty)
                        </option>
                        <option value="penalty_1">Option B: Approve (-1 Mark)</option>
                        <option value="penalty_2">Option B: Approve (-2 Marks)</option>
                      </select>
                      <button
                        type="button"
                        onClick={async () => {
                          await approveMakeupRequest(
                            req.id,
                            `Approved by ${currentUser?.name || 'Faculty'} (${
                              chosenPenalty === 0
                                ? 'Authorized Request - 0 Penalty'
                                : `-${chosenPenalty} Mark Penalty`
                            }). Editor & compiler unlocked.`,
                            undefined,
                            undefined,
                            chosenPenalty,
                            chosenOpt
                          );
                          setStatusFeedback({
                            type: 'success',
                            text: `Granted makeup lab access to ${req.studentName} (${req.usn}) for "${req.experimentName}" with ${
                              chosenPenalty === 0 ? '0 (Authorized)' : `-${chosenPenalty}`
                            } mark penalty.`,
                          });
                        }}
                        className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors cursor-pointer"
                      >
                        Grant Makeup Access
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await rejectMakeupRequest(req.id, 'Please meet faculty in-charge during lab hours.');
                          setStatusFeedback({
                            type: 'error',
                            text: `Declined makeup lab request for ${req.studentName}.`,
                          });
                        }}
                        className="px-3 py-2 rounded-lg bg-white hover:bg-rose-50 text-slate-700 hover:text-rose-700 border border-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                      >
                        Decline
                      </button>
                    </div>
                  );
                })()}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Schedule Lab Session Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-xl bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">Schedule New Laboratory Session</h2>
                <p className="text-[11px] text-slate-500">
                  Assigned Lab: {currentUser?.labRoom || 'ISE-LAB-01'} · Instructor: {currentUser?.name}
                </p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-600 hover:text-slate-900"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Session Title (Optional)</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Weekly Lab Slot 1: Dynamic Arrays"
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 text-xs focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Semester</label>
                  <select
                    value={selectedSemester}
                    onChange={(e) => setSelectedSemester(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 text-xs focus:outline-hidden focus:border-blue-500"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                      <option key={sem} value={sem}>Semester {sem}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Batch</label>
                  <select
                    value={selectedBatch}
                    onChange={(e) => setSelectedBatch(e.target.value as BatchName)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 text-xs focus:outline-hidden focus:border-blue-500"
                  >
                    <option value="Batch A">Batch A</option>
                    <option value="Batch B">Batch B</option>
                    <option value="Batch C">Batch C</option>
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Duration (Mins)</label>
                  <input
                    type="number"
                    min={15}
                    max={240}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Math.max(15, Number(e.target.value)))}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 text-xs focus:outline-hidden focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Subject</label>
                  <select
                    value={selectedSubjectId}
                    onChange={(e) => setSelectedSubjectId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 text-xs focus:outline-hidden focus:border-blue-500"
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>{s.code}: {s.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Experiment</label>
                  <select
                    value={selectedExpId}
                    onChange={(e) => setSelectedExpId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 text-xs focus:outline-hidden focus:border-blue-500"
                  >
                    {experiments.map((exp) => (
                      <option key={exp.id} value={exp.id}>{exp.subjectCode} - {exp.title}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Language</label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 text-xs font-mono focus:outline-hidden focus:border-blue-500"
                  >
                    <option value="c">C</option>
                    <option value="python">Python</option>
                    <option value="java">Java</option>
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Start Time</label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 text-xs focus:outline-hidden focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">End Time</label>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 text-xs focus:outline-hidden focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Instructions for Students</label>
                <textarea
                  rows={2}
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 text-xs focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-slate-800 block">Evaluation Activity – 5 Marks</span>
                  <span className="text-[11px] text-slate-600">
                    Choose whether this lab session evaluates students via Viva or Quiz (5 Marks).
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setEvaluationActivityType('quiz')}
                    className={`px-3 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors ${
                      evaluationActivityType === 'quiz'
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    Conduct Quiz – 5 Marks
                  </button>
                  <button
                    type="button"
                    onClick={() => setEvaluationActivityType('viva')}
                    className={`px-3 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors ${
                      evaluationActivityType === 'viva'
                        ? 'bg-indigo-600 border-indigo-600 text-white'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    Conduct Viva – 5 Marks
                  </button>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
                <div>
                  <span className="font-bold text-slate-800 block">Enforce Copy &amp; Paste Restrictions</span>
                  <span className="text-[11px] text-slate-600">
                    Blocks Ctrl+C, Ctrl+V, right-click, and logs clipboard violations.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={isCopyPasteRestricted}
                  onChange={(e) => setIsCopyPasteRestricted(e.target.checked)}
                  className="w-4 h-4 rounded text-blue-600 focus:ring-0"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="py-1.5 px-4 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="py-1.5 px-5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold"
                >
                  Create &amp; Schedule Session
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
