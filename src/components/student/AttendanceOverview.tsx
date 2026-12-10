import React, { useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { getDisplayAttendanceLabel } from '../../services/marksEvaluationService';
import {
  CalendarCheck2,
  CalendarX2,
  Percent,
  BookOpen,
  User,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';

export const AttendanceOverview: React.FC = () => {
  const { currentUser, experimentEvaluations, labAttendanceSheets, subjects, labSessions, users } = useApp();

  const myEvaluations = useMemo(
    () =>
      experimentEvaluations
        .filter((ev) => ev.studentId === currentUser?.id)
        .sort((a, b) => a.experimentNumber - b.experimentNumber),
    [experimentEvaluations, currentUser?.id]
  );

  const subject = useMemo(() => {
    const sem = currentUser?.semester || currentUser?.currentSemester || 5;
    const batch = currentUser?.batch || 'Batch A';

    const matchedSubj =
      subjects.find((s) => s.semesterNumber === sem) || subjects[0];

    const matchingSession = labSessions.find(
      (ls) => ls.semesterNumber === sem && ls.batch === batch
    );
    const matchingTeacher = users.find(
      (u) =>
        u.role === 'teacher' &&
        (u.assignedBatches || []).some((ab) => ab.semester === sem && ab.batch === batch)
    );

    const evalExpIds = new Set(myEvaluations.map((ev) => ev.experimentId));

    let attended = 0;
    let missed = 0;

    for (const ev of myEvaluations) {
      if (
        ev.attendanceStatus === 'Present' ||
        ev.attendanceStatus === 'Make-up Lab Completed' ||
        (ev.attendanceStatus === 'Authorized Academic Absence' && ev.makeupStatus === 'Completed')
      ) {
        attended += 1;
      } else {
        missed += 1;
      }
    }

    const recordedSheetExps = new Set<string>();
    for (const sheet of labAttendanceSheets) {
      if (recordedSheetExps.has(sheet.experimentId) || evalExpIds.has(sheet.experimentId)) {
        continue;
      }
      const entry = sheet.entries.find((e) => e.studentId === currentUser?.id);
      if (!entry) continue;
      recordedSheetExps.add(sheet.experimentId);
      if (entry.status === 'Present') attended += 1;
      else missed += 1;
    }

    const totalClasses = attended + missed;
    const percentage = totalClasses > 0 ? (attended / totalClasses) * 100 : 100;

    return {
      subjectCode: matchedSubj?.code || myEvaluations[0]?.subjectCode || 'BCS502',
      subjectName: matchedSubj?.name || 'Design & Analysis of Algorithms Lab',
      facultyInCharge:
        matchingSession?.teacherName ||
        matchingTeacher?.name ||
        labAttendanceSheets[0]?.facultyName ||
        'Department Faculty',
      totalClasses,
      attended,
      missed,
      percentage,
    };
  }, [currentUser, subjects, labSessions, users, myEvaluations, labAttendanceSheets]);

  const isEligible = subject.percentage >= 75;

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Laboratory Attendance</h1>
          <p className="text-xs text-slate-600 mt-0.5">
            {subject.subjectCode} · {subject.subjectName}
          </p>
        </div>

        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs text-slate-700">
          <User className="w-3.5 h-3.5 text-blue-600" />
          <span>Faculty: <strong className="text-slate-900">{subject.facultyInCharge}</strong></span>
        </div>
      </div>

      {/* Simple 4-Metric Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2 shadow-xs">
          <div className="flex items-center justify-between text-slate-600">
            <span className="text-xs font-medium">Total Practical Labs</span>
            <BookOpen className="w-4 h-4 text-blue-600" />
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-3xl font-bold text-slate-900 font-mono tabular-nums">
              {subject.totalClasses}
            </span>
            <span className="text-xs text-slate-600">Labs</span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2 shadow-xs">
          <div className="flex items-center justify-between text-slate-600">
            <span className="text-xs font-medium">Attended</span>
            <CalendarCheck2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-3xl font-bold text-emerald-600 font-mono tabular-nums">
              {subject.attended}
            </span>
            <span className="text-xs text-slate-600 font-mono">Present</span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2 shadow-xs">
          <div className="flex items-center justify-between text-slate-600">
            <span className="text-xs font-medium">Missed</span>
            <CalendarX2 className="w-4 h-4 text-rose-600" />
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-3xl font-bold text-rose-600 font-mono tabular-nums">
              {subject.missed}
            </span>
            <span className="text-xs text-slate-600 font-mono">Absent</span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2 shadow-xs">
          <div className="flex items-center justify-between text-slate-600">
            <span className="text-xs font-medium">Attendance</span>
            <Percent className="w-4 h-4 text-amber-600" />
          </div>
          <div className="flex items-baseline justify-between">
            <span className={`text-3xl font-bold font-mono tabular-nums ${isEligible ? 'text-emerald-600' : 'text-rose-600'}`}>
              {subject.percentage.toFixed(1)}%
            </span>
            <span className={`text-xs font-mono ${isEligible ? 'text-emerald-600' : 'text-rose-600'}`}>
              {isEligible ? 'Eligible' : 'Low'}
            </span>
          </div>
        </div>
      </div>

      {/* Single Subject Progress Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-mono font-bold text-blue-600 px-2.5 py-0.5 rounded bg-blue-50 border border-blue-200">
              {subject.subjectCode}
            </span>
            <span className="text-sm font-semibold text-slate-900">
              {subject.subjectName}
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs font-mono">
            {isEligible ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-600 border border-emerald-200 font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" />
                Eligible ({subject.attended}/{subject.totalClasses} Labs)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-600 border border-rose-200 font-semibold">
                <AlertTriangle className="w-3.5 h-3.5" />
                Below 75% ({subject.attended}/{subject.totalClasses} Labs)
              </span>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <div className="w-full h-3 rounded-full bg-slate-100 border border-slate-200 overflow-hidden relative">
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-amber-400 z-10"
              style={{ left: '75%' }}
              title="Minimum Required: 75%"
            />
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                subject.percentage >= 85
                  ? 'bg-emerald-500'
                  : subject.percentage >= 75
                  ? 'bg-blue-500'
                  : 'bg-rose-500'
              }`}
              style={{ width: `${Math.min(100, subject.percentage)}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-600 font-mono">
            <span>0%</span>
            <span className="text-amber-600 font-semibold">Minimum Required: 75%</span>
            <span>100%</span>
          </div>
        </div>

        <p className="text-xs text-slate-600 pt-1">
          A minimum of 75% attendance across practical lab sessions is required. Authorized academic absences (VTU / Hackathons / Seminars) preserve eligibility for make-up completion without penalty.
        </p>
      </div>

      {/* Experiment-Wise Attendance & Make-up Status Table */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-xs">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Experiment-Wise Attendance &amp; Make-up Ledger</h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Tracks original scheduled lab date, authorized absence category, and make-up completion separately.
          </p>
        </div>

        {myEvaluations.length === 0 ? (
          <div className="p-6 rounded-xl border border-dashed border-slate-200 bg-slate-50 text-center text-xs text-slate-500">
            Experiment attendance records populate as you enter lab sessions, request permissions, or receive faculty attendance updates.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 font-mono text-[11px] text-slate-600">
                  <th className="py-2.5 px-3.5 font-semibold">Exp #</th>
                  <th className="py-2.5 px-3.5 font-semibold">Experiment Title</th>
                  <th className="py-2.5 px-3.5 font-semibold">Original Date</th>
                  <th className="py-2.5 px-3.5 font-semibold">Attendance Status</th>
                  <th className="py-2.5 px-3.5 font-semibold">Category</th>
                  <th className="py-2.5 px-3.5 font-semibold">Make-up Date</th>
                  <th className="py-2.5 px-3.5 font-semibold text-right">Final Marks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {myEvaluations.map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3.5 font-mono font-bold text-blue-700 tabular-nums">
                      #{ev.experimentNumber}
                    </td>
                    <td className="py-2.5 px-3.5 font-medium text-slate-900">{ev.experimentTitle}</td>
                    <td className="py-2.5 px-3.5 font-mono text-slate-600 tabular-nums">{ev.originalLabDate}</td>
                    <td className="py-2.5 px-3.5 font-mono text-[11px] font-semibold text-slate-800">
                      {getDisplayAttendanceLabel(ev)}
                    </td>
                    <td className="py-2.5 px-3.5 text-slate-600">{ev.absenceCategory}</td>
                    <td className="py-2.5 px-3.5 font-mono text-slate-600 tabular-nums">
                      {ev.makeupCompletedDate || ev.makeupScheduledDate || '—'}
                    </td>
                    <td className="py-2.5 px-3.5 text-right font-mono font-bold tabular-nums text-slate-900">
                      {ev.resultStatus === 'Pending' || ev.finalMarks === null ? 'Pending' : `${ev.finalMarks} / 30`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};


