import React from 'react';
import { useApp } from '../../context/AppContext';
import { COLLEGE_CONFIG } from '../../constants/college';
import {
  FlaskConical,
  Play,
  Calendar,
  Clock,
  Code2,
  ShieldAlert,
  CheckCircle2,
  ArrowRight,
  BookOpen,
  Lock,
} from 'lucide-react';

export const MyLab: React.FC = () => {
  const { currentUser, labSessions, experiments, startLab, canStudentExecute } = useApp();

  // Filter strictly for student's assigned semester, batch, and individual/makeup permissions
  const myAssignedSessions = labSessions.filter(
    (ls) =>
      ls.semesterNumber === currentUser?.semester &&
      ls.batch === currentUser?.batch &&
      (!ls.isMakeup || (currentUser?.id ? ls.allowedStudentIds?.includes(currentUser.id) : false)) &&
      (!ls.allowedStudentIds ||
        ls.allowedStudentIds.length === 0 ||
        (currentUser?.id ? ls.allowedStudentIds.includes(currentUser.id) : false))
  );

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
              Semester {currentUser?.semester} · {currentUser?.batch}
            </span>
            <span className="text-xs text-slate-600">Assigned Curriculum Labs</span>
          </div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">My Laboratory Sessions</h1>
        </div>

        <div className="text-xs text-slate-600 font-mono bg-blue-50/60 border border-blue-100 px-3 py-1.5 rounded-lg">
          Student USN: <strong className="text-blue-600">{currentUser?.usn}</strong>
        </div>
      </div>

      {/* Lab Sessions Grid */}
      {myAssignedSessions.length === 0 ? (
        <div className="p-12 text-center bg-white border border-blue-100 rounded-2xl text-slate-600 text-xs space-y-2">
          <FlaskConical className="w-8 h-8 text-slate-600 mx-auto" />
          <p className="font-semibold text-slate-700">No laboratory sessions scheduled for {currentUser?.batch}.</p>
          <p className="text-slate-500 text-[11px]">
            Please check back during your scheduled {COLLEGE_CONFIG.shortAcronym} timetable slot or contact your faculty coordinator.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {myAssignedSessions.map((session) => {
            const exp = experiments.find((e) => e.id === session.experimentId);
            const sessionGate = canStudentExecute(currentUser, session.id);

            return (
              <div
                key={session.id}
                className="bg-white border border-blue-100 rounded-2xl p-6 space-y-5 shadow-lg flex flex-col justify-between"
              >
                <div className="space-y-4">
                  {/* Top Bar with Subject & Language */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-0.5">
                      <span className="text-[11px] font-mono font-bold text-blue-600">
                        {session.subjectCode} · {session.subjectName}
                      </span>
                      <h2 className="text-base font-bold text-slate-900 tracking-tight">
                        {session.experimentName}
                      </h2>
                    </div>
                    <span className="text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded bg-blue-50/60 text-slate-700 border border-blue-200 shrink-0">
                      {session.programmingLanguage}
                    </span>
                  </div>

                  {/* Metadata Chips */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 p-3 rounded-xl bg-blue-50/60 border border-blue-100 font-mono text-[11px]">
                    <div>
                      <span className="text-slate-500 block text-[10px]">Date</span>
                      <span className="text-slate-800">{session.startDate}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[10px]">Lab Time</span>
                      <span className="text-slate-800">{session.startTime} - {session.endTime}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[10px]">Status</span>
                      <span
                        className={`capitalize font-bold ${
                          sessionGate.isAbsentBlocked
                            ? 'text-rose-600'
                            : session.status === 'ongoing'
                            ? 'text-emerald-600'
                            : 'text-blue-600'
                        }`}
                      >
                        {sessionGate.isAbsentBlocked ? 'Absent Locked' : session.status}
                      </span>
                    </div>
                  </div>

                  {sessionGate.isAbsentBlocked && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-[11px] flex items-start gap-2">
                      <Lock className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                      <span>{sessionGate.reason}</span>
                    </div>
                  )}

                  {/* Experiment Description (hidden when marked Absent and locked) */}
                  {exp && !sessionGate.isAbsentBlocked && (
                    <div className="space-y-1 text-xs">
                      <span className="font-semibold text-slate-700 block text-[11px]">
                        Experiment Overview:
                      </span>
                      <p className="text-slate-600 leading-relaxed text-[11px]">
                        {exp.description}
                      </p>
                    </div>
                  )}

                  {/* Teacher & Policy */}
                  <div className="space-y-1.5 pt-2 border-t border-blue-100 text-xs">
                    <div className="flex items-center justify-between text-slate-600 text-[11px]">
                      <span>Faculty: <strong>{session.teacherName}</strong></span>
                      <span className="font-mono text-amber-600">
                        {session.isCopyPasteRestricted ? 'Copy/Paste: Restricted' : 'Copy/Paste: Allowed'}
                      </span>
                    </div>
                    {!sessionGate.isAbsentBlocked && (
                      <p className="text-[11px] text-slate-500 italic">
                        Instructions: {session.instructions}
                      </p>
                    )}
                  </div>
                </div>

                {/* Start Lab CTA */}
                <div className="pt-4 border-t border-blue-100 flex items-center justify-between">
                  <span className="text-[11px] font-mono text-slate-600">
                    Allocated: {session.batch}
                  </span>
                  {sessionGate.isAbsentBlocked ? (
                    <button
                      type="button"
                      disabled
                      title={sessionGate.reason}
                      className="py-2 px-4 rounded-lg bg-rose-100 border border-rose-300 text-rose-800 text-xs font-bold flex items-center gap-1.5 cursor-not-allowed"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Access Denied (Marked Absent)</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void startLab(session.id)}
                      className="py-2 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 shadow-md shadow-blue-600/20 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Start Lab</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
