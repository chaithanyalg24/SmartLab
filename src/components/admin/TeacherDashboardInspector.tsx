import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { User } from '../../types';
import {
  isCohortAssignedToTeacher,
  isQuizForTeacher,
  isSessionForTeacher,
} from '../../utils/facultyScope';
import {
  Award,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Code2,
  FileCheck2,
  GraduationCap,
  Layers,
  Mail,
  MapPin,
  Search,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';

interface TeacherDashboardInspectorProps {
  teacher: User;
  onClose?: () => void;
  onManagePermissions?: (teacher: User) => void;
}

type InspectorTab = 'batches' | 'programs' | 'assessments' | 'marks';

export const TeacherDashboardInspector: React.FC<TeacherDashboardInspectorProps> = ({
  teacher,
  onClose,
  onManagePermissions,
}) => {
  const {
    users,
    subjects,
    experiments,
    labSessions,
    studentLabSessions,
    quizzes,
    quizAttempts,
    experimentEvaluations,
    labAttendanceSheets,
    quizVivaMarks,
    studentLabHistory,
  } = useApp();

  const [activeTab, setActiveTab] = useState<InspectorTab>('batches');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCohortFilter, setSelectedCohortFilter] = useState<string>('all');

  const assignedBatches = useMemo(
    () => teacher.assignedBatches || [],
    [teacher.assignedBatches]
  );

  const allStudents = useMemo(
    () => users.filter((u) => u.role === 'student'),
    [users]
  );

  const studentById = useMemo(
    () => new Map(allStudents.map((s) => [s.id, s])),
    [allStudents]
  );

  // All students enrolled across this teacher's assigned batches
  const assignedStudents = useMemo(() => {
    const seen = new Map<string, User>();
    for (const st of allStudents) {
      const sem = st.semester || st.currentSemester || 5;
      const batch = st.batch || 'Batch A';
      if (isCohortAssignedToTeacher(teacher, sem, batch)) {
        seen.set(st.id, st);
      }
    }
    return Array.from(seen.values()).sort((a, b) =>
      (a.usn || a.name).localeCompare(b.usn || b.name)
    );
  }, [allStudents, teacher]);

  // All lab programs / sessions belonging to this teacher
  const teacherSessions = useMemo(() => {
    return labSessions
      .filter((ls) => isSessionForTeacher(ls, teacher))
      .sort((a, b) => {
        const statusRank = { ongoing: 0, scheduled: 1, completed: 2 };
        const diff = (statusRank[a.status] ?? 3) - (statusRank[b.status] ?? 3);
        if (diff !== 0) return diff;
        return (b.startDate || '').localeCompare(a.startDate || '');
      });
  }, [labSessions, teacher]);

  // Individually targeted programs (assigned to specific students via allowedStudentIds)
  const individualAssignedPrograms = useMemo(
    () => teacherSessions.filter((ls) => (ls.allowedStudentIds?.length || 0) > 0),
    [teacherSessions]
  );

  // Quizzes & Viva created by or belonging to this teacher
  const teacherQuizzes = useMemo(
    () => quizzes.filter((q) => isQuizForTeacher(q, teacher)),
    [quizzes, teacher]
  );

  // Attendance sheets submitted by or belonging to this teacher
  const teacherAttendanceSheets = useMemo(() => {
    return labAttendanceSheets
      .filter(
        (sh) =>
          sh.facultyId === teacher.id ||
          isCohortAssignedToTeacher(teacher, sh.semesterNumber, sh.batch)
      )
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [labAttendanceSheets, teacher]);

  // Experiment evaluations (/30) for students in this teacher's batches
  const teacherEvaluations = useMemo(() => {
    return experimentEvaluations
      .filter((ev) => isCohortAssignedToTeacher(teacher, ev.semesterNumber, ev.batch))
      .sort((a, b) => {
        const expDiff = a.experimentNumber - b.experimentNumber;
        if (expDiff !== 0) return expDiff;
        return (a.usn || a.studentName).localeCompare(b.usn || b.studentName);
      });
  }, [experimentEvaluations, teacher]);

  // Quiz & Viva combined marks for this teacher
  const teacherQuizVivaMarks = useMemo(() => {
    return quizVivaMarks.filter(
      (m) =>
        m.facultyId === teacher.id ||
        isCohortAssignedToTeacher(teacher, m.semesterNumber, m.batch)
    );
  }, [quizVivaMarks, teacher]);

  // Lab history records for this teacher
  const teacherLabHistory = useMemo(() => {
    return studentLabHistory
      .filter(
        (h) =>
          h.facultyId === teacher.id ||
          isCohortAssignedToTeacher(teacher, h.semesterNumber, h.batch)
      )
      .sort((a, b) => (b.labDate || '').localeCompare(a.labDate || ''));
  }, [studentLabHistory, teacher]);

  const filteredAssignedStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return assignedStudents.filter((st) => {
      const sem = st.semester || st.currentSemester || 5;
      const batch = st.batch || 'Batch A';
      if (selectedCohortFilter !== 'all' && `${sem}::${batch}` !== selectedCohortFilter) {
        return false;
      }
      if (!q) return true;
      return (
        st.name.toLowerCase().includes(q) ||
        (st.usn || '').toLowerCase().includes(q) ||
        st.email.toLowerCase().includes(q)
      );
    });
  }, [assignedStudents, searchQuery, selectedCohortFilter]);

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return teacherSessions.filter((ls) => {
      if (
        selectedCohortFilter !== 'all' &&
        `${ls.semesterNumber}::${ls.batch}` !== selectedCohortFilter
      ) {
        return false;
      }
      if (!q) return true;
      const exp = experiments.find((e) => e.id === ls.experimentId);
      const assignedNames = (ls.allowedStudentIds || [])
        .map((id) => {
          const s = studentById.get(id);
          return s ? `${s.name} ${s.usn || ''}` : '';
        })
        .join(' ')
        .toLowerCase();
      return (
        ls.title.toLowerCase().includes(q) ||
        (exp?.title || '').toLowerCase().includes(q) ||
        assignedNames.includes(q)
      );
    });
  }, [teacherSessions, selectedCohortFilter, searchQuery, experiments, studentById]);

  const filteredEvaluations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return teacherEvaluations.filter((ev) => {
      if (
        selectedCohortFilter !== 'all' &&
        `${ev.semesterNumber}::${ev.batch}` !== selectedCohortFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        ev.studentName.toLowerCase().includes(q) ||
        ev.usn.toLowerCase().includes(q) ||
        ev.experimentTitle.toLowerCase().includes(q)
      );
    });
  }, [teacherEvaluations, selectedCohortFilter, searchQuery]);

  const uniqueCohorts = useMemo(() => {
    const seen = new Map<string, { semester: number; batch: string }>();
    for (const ab of assignedBatches) {
      seen.set(`${ab.semester}::${ab.batch}`, { semester: ab.semester, batch: ab.batch });
    }
    return Array.from(seen.entries());
  }, [assignedBatches]);

  return (
    <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
      {/* Faculty Profile Header */}
      <div className="p-5 bg-slate-50 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          {teacher.avatar ? (
            <img
              src={teacher.avatar}
              alt={teacher.name}
              className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
            />
          ) : (
            <div className="w-12 h-12 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold text-lg shrink-0">
              {teacher.name.charAt(0)}
            </div>
          )}
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-slate-900">{teacher.name}</h2>
              <span className="text-[11px] font-mono font-bold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded">
                {teacher.employeeCode || teacher.id}
              </span>
              <span
                className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border ${
                  teacher.canAccessDailyReports !== false
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border-rose-200'
                }`}
              >
                Reports: {teacher.canAccessDailyReports !== false ? 'Enabled' : 'Restricted'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
              <span>{teacher.designation || 'Faculty'}</span>
              <span className="flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                {teacher.labRoom || 'ISE-LAB-01'}
              </span>
              <span className="flex items-center gap-1">
                <Mail className="w-3.5 h-3.5 text-slate-400" />
                {teacher.email}
              </span>
              {teacher.specialization && (
                <span className="text-slate-500">· {teacher.specialization}</span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onManagePermissions && (
            <button
              type="button"
              onClick={() => onManagePermissions(teacher)}
              className="px-3 py-1.5 rounded-lg bg-white hover:bg-indigo-50 border border-slate-200 text-xs font-semibold text-indigo-700 flex items-center gap-1.5 whitespace-nowrap"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Edit Batches &amp; Access</span>
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-semibold flex items-center gap-1 whitespace-nowrap"
            >
              <X className="w-3.5 h-3.5" />
              <span>Close View</span>
            </button>
          )}
        </div>
      </div>

      {/* Live Summary KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 p-4 bg-white border-b border-slate-200">
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
          <span className="text-[11px] text-slate-500 block">Assigned Batches</span>
          <span className="text-lg font-bold font-mono tabular-nums text-slate-900">
            {assignedBatches.length}
          </span>
        </div>
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
          <span className="text-[11px] text-slate-500 block">Assigned Students</span>
          <span className="text-lg font-bold font-mono tabular-nums text-blue-700">
            {assignedStudents.length}
          </span>
        </div>
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
          <span className="text-[11px] text-slate-500 block">Lab Programs &amp; Slots</span>
          <span className="text-lg font-bold font-mono tabular-nums text-emerald-700">
            {teacherSessions.length}
          </span>
        </div>
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
          <span className="text-[11px] text-slate-500 block">Student-Specific Programs</span>
          <span className="text-lg font-bold font-mono tabular-nums text-indigo-700">
            {individualAssignedPrograms.length}
          </span>
        </div>
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
          <span className="text-[11px] text-slate-500 block">Quizzes &amp; Viva</span>
          <span className="text-lg font-bold font-mono tabular-nums text-slate-900">
            {teacherQuizzes.length}
          </span>
        </div>
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
          <span className="text-[11px] text-slate-500 block">Attendance Sheets</span>
          <span className="text-lg font-bold font-mono tabular-nums text-slate-900">
            {teacherAttendanceSheets.length}
          </span>
        </div>
      </div>

      {/* Navigation Tabs + Cohort & Search Controls */}
      <div className="p-4 border-b border-slate-200 bg-slate-50/70 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-lg bg-white border border-slate-200 p-1 gap-1">
          {(
            [
              { id: 'batches', label: `Batches & Students (${assignedStudents.length})`, icon: Users },
              { id: 'programs', label: `Programs Assigned (${teacherSessions.length})`, icon: Code2 },
              {
                id: 'assessments',
                label: `Quizzes & Attendance (${teacherQuizzes.length + teacherAttendanceSheets.length})`,
                icon: ClipboardCheck,
              },
              {
                id: 'marks',
                label: `Marks & Lab History (${teacherEvaluations.length})`,
                icon: Award,
              },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  activeTab === t.id
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedCohortFilter}
            onChange={(e) => setSelectedCohortFilter(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-mono text-slate-800 focus:outline-hidden focus:border-blue-500"
          >
            <option value="all">All Assigned Batches ({assignedBatches.length})</option>
            {uniqueCohorts.map(([key, c]) => (
              <option key={key} value={key}>
                Sem {c.semester} · {c.batch}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter student, USN, program..."
              className="pl-8 pr-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs text-slate-800 focus:outline-hidden focus:border-blue-500 w-56"
            />
          </div>
        </div>
      </div>

      {/* TAB 1: ASSIGNED BATCHES & STUDENT ROSTER */}
      {activeTab === 'batches' && (
        <div className="p-5 space-y-5">
          <div>
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-600 mb-3 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-blue-600" />
              <span>Assigned Batches &amp; Subjects ({assignedBatches.length})</span>
            </h3>
            {assignedBatches.length === 0 ? (
              <div className="p-6 rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-500">
                No batches or subjects are currently assigned to {teacher.name}. Use &ldquo;Edit Batches &amp; Access&rdquo; to assign cohorts.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {assignedBatches.map((ab, idx) => {
                  const subj = subjects.find((s) => s.id === ab.subjectId);
                  const cohortCount = allStudents.filter(
                    (s) =>
                      (s.semester || s.currentSemester || 5) === ab.semester &&
                      (s.batch || 'Batch A') === ab.batch
                  ).length;
                  const subjSessions = teacherSessions.filter(
                    (ls) => ls.semesterNumber === ab.semester && ls.batch === ab.batch
                  ).length;

                  return (
                    <div
                      key={`${ab.semester}-${ab.batch}-${ab.subjectId}-${idx}`}
                      className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900">
                          Semester {ab.semester} · {ab.batch}
                        </span>
                        <span className="text-[11px] font-mono font-bold text-blue-700">
                          {subj?.code || ab.subjectId}
                        </span>
                      </div>
                      <div className="text-xs text-slate-700 font-medium">
                        {subj?.name || 'Laboratory Subject'}
                      </div>
                      <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-[11px] font-mono text-slate-600 tabular-nums">
                        <span>Students: <strong className="text-slate-900">{cohortCount}</strong></span>
                        <span>Programs/Slots: <strong className="text-slate-900">{subjSessions}</strong></span>
                        <span className="uppercase">{subj?.primaryLanguage || 'python'}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-600 mb-3 flex items-center gap-1.5">
              <GraduationCap className="w-3.5 h-3.5 text-blue-600" />
              <span>Enrolled Students Under {teacher.name} ({filteredAssignedStudents.length})</span>
            </h3>
            {filteredAssignedStudents.length === 0 ? (
              <div className="p-6 rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-500">
                No enrolled students match this filter.
              </div>
            ) : (
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="overflow-x-auto max-h-96">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-mono uppercase text-slate-600 sticky top-0">
                      <tr>
                        <th className="py-2.5 px-3">#</th>
                        <th className="py-2.5 px-3">USN</th>
                        <th className="py-2.5 px-3">Student Name</th>
                        <th className="py-2.5 px-3">Cohort</th>
                        <th className="py-2.5 px-3">Email</th>
                        <th className="py-2.5 px-3 text-right">Assigned Sessions</th>
                        <th className="py-2.5 px-3 text-right">Evaluated /30</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredAssignedStudents.map((st, idx) => {
                        const sem = st.semester || st.currentSemester || 5;
                        const batch = st.batch || 'Batch A';
                        const stEvals = teacherEvaluations.filter((e) => e.studentId === st.id);
                        const avgScore =
                          stEvals.length > 0
                            ? Math.round(
                                (stEvals.reduce((s, e) => s + (e.finalMarks || 0), 0) /
                                  stEvals.length) *
                                  10
                              ) / 10
                            : null;
                        const assignedSessCount = teacherSessions.filter(
                          (ls) =>
                            ls.semesterNumber === sem &&
                            ls.batch === batch &&
                            (!ls.allowedStudentIds ||
                              ls.allowedStudentIds.length === 0 ||
                              ls.allowedStudentIds.includes(st.id))
                        ).length;

                        return (
                          <tr key={st.id} className="hover:bg-slate-50">
                            <td className="py-2 px-3 font-mono tabular-nums text-slate-500">
                              {idx + 1}
                            </td>
                            <td className="py-2 px-3 font-mono font-bold text-blue-700 whitespace-nowrap">
                              {st.usn || st.id}
                            </td>
                            <td className="py-2 px-3 font-semibold text-slate-900 whitespace-nowrap">
                              {st.name}
                            </td>
                            <td className="py-2 px-3 font-mono text-slate-700 whitespace-nowrap">
                              Sem {sem} · {batch}
                            </td>
                            <td className="py-2 px-3 text-slate-600">{st.email}</td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-800">
                              {assignedSessCount}
                            </td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums font-bold text-slate-900">
                              {avgScore !== null ? `${avgScore} / 30 (${stEvals.length} exp)` : 'No marks yet'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: PROGRAMS & LAB SESSIONS ASSIGNED TO STUDENTS */}
      {activeTab === 'programs' && (
        <div className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
              <Code2 className="w-3.5 h-3.5 text-blue-600" />
              <span>Lab Programs &amp; Sessions Assigned by / under {teacher.name} ({filteredSessions.length})</span>
            </h3>
          </div>

          {filteredSessions.length === 0 ? (
            <div className="p-8 rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-500">
              No lab sessions or programs found for this teacher and filter.
            </div>
          ) : (
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-mono uppercase text-slate-600">
                    <tr>
                      <th className="py-2.5 px-3">Date &amp; Slot</th>
                      <th className="py-2.5 px-3">Cohort</th>
                      <th className="py-2.5 px-3">Program / Experiment</th>
                      <th className="py-2.5 px-3">Assigned To Students</th>
                      <th className="py-2.5 px-3">Language &amp; Mode</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3 text-right">Progress</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredSessions.map((ls) => {
                      const exp = experiments.find((e) => e.id === ls.experimentId);
                      const targetedStudents = (ls.allowedStudentIds || [])
                        .map((id) => studentById.get(id))
                        .filter((s): s is User => Boolean(s));
                      const activeEntries = studentLabSessions.filter(
                        (sls) => sls.labSessionId === ls.id
                      );
                      const submittedCount = activeEntries.filter(
                        (sls) => sls.activityStatus === 'Submitted'
                      ).length;

                      return (
                        <tr key={ls.id} className="hover:bg-slate-50 align-top">
                          <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                            <div className="font-semibold text-slate-900">{ls.startDate}</div>
                            <div className="text-[10px] text-slate-500">
                              {ls.startTime} – {ls.endTime}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                            <div className="font-semibold text-slate-800">
                              Sem {ls.semesterNumber} · {ls.batch}
                            </div>
                            <div className="text-[10px] text-slate-500">
                              {ls.isMakeup ? 'Make-up Session' : 'Regular Lab'}
                            </div>
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-slate-900">{ls.title}</div>
                            {exp && (
                              <div className="text-[11px] text-slate-600">
                                Exp #{exp.experimentNumber}: {exp.title}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 max-w-xs">
                            {targetedStudents.length > 0 ? (
                              <div className="space-y-1">
                                <span className="text-[10px] font-mono font-bold text-indigo-700">
                                  Selected Students ({targetedStudents.length}):
                                </span>
                                <div className="flex flex-wrap gap-1">
                                  {targetedStudents.slice(0, 6).map((st) => (
                                    <span
                                      key={st.id}
                                      className="px-1.5 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-[10px] font-mono text-indigo-800"
                                    >
                                      {st.usn || st.name} ({st.name.split(' ')[0]})
                                    </span>
                                  ))}
                                  {targetedStudents.length > 6 && (
                                    <span className="text-[10px] font-mono text-slate-500">
                                      +{targetedStudents.length - 6} more
                                    </span>
                                  )}
                                </div>
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-700 font-medium">
                                Full Batch (Sem {ls.semesterNumber} {ls.batch})
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                            <div className="uppercase font-semibold text-slate-800">
                              {ls.programmingLanguage}
                            </div>
                            <div className="text-[10px] text-slate-500">
                              Eval: {ls.evaluationActivityType === 'viva' ? 'Viva (/5)' : 'Quiz (/5)'}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 rounded border text-[10px] font-mono font-bold uppercase ${
                                ls.status === 'ongoing'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : ls.status === 'scheduled'
                                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                                  : 'bg-slate-100 text-slate-600 border-slate-200'
                              }`}
                            >
                              {ls.status}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                            <div className="font-semibold text-slate-900">
                              {submittedCount} submitted
                            </div>
                            <div className="text-[10px] text-slate-500">
                              {activeEntries.length} joined
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: QUIZZES, VIVA & ATTENDANCE SHEETS */}
      {activeTab === 'assessments' && (
        <div className="p-5 space-y-6">
          {/* Quizzes & Viva Section */}
          <div>
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-600 mb-3 flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-blue-600" />
              <span>Quizzes &amp; Viva Assessments ({teacherQuizzes.length})</span>
            </h3>
            {teacherQuizzes.length === 0 ? (
              <div className="p-6 rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-500">
                No quizzes or viva assessments created by this teacher yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {teacherQuizzes.map((q) => {
                  const attempts = quizAttempts.filter((a) => a.quizId === q.id);
                  const avgPct =
                    attempts.length > 0
                      ? Math.round(
                          attempts.reduce((s, a) => s + (a.score / a.totalMarks) * 100, 0) /
                            attempts.length
                        )
                      : null;
                  return (
                    <div
                      key={q.id}
                      className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-blue-700">
                          Sem {q.semesterNumber} · {q.batch}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded border text-[10px] font-mono font-bold uppercase ${
                            q.status === 'active'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-slate-100 text-slate-600 border-slate-200'
                          }`}
                        >
                          {q.assessmentType === 'viva' ? 'Viva' : 'Quiz'} · {q.status}
                        </span>
                      </div>
                      <div className="font-semibold text-slate-900">{q.title}</div>
                      <div className="text-[11px] font-mono text-slate-600 flex items-center justify-between tabular-nums">
                        <span>{q.questions.length} Qs · {q.totalMarks}M</span>
                        <span>{attempts.length} Attempts</span>
                        <span>Avg: {avgPct !== null ? `${avgPct}%` : '-'}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Attendance Sheets Section */}
          <div>
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-600 mb-3 flex items-center gap-1.5">
              <CalendarDays className="w-3.5 h-3.5 text-blue-600" />
              <span>Submitted Attendance Sheets ({teacherAttendanceSheets.length})</span>
            </h3>
            {teacherAttendanceSheets.length === 0 ? (
              <div className="p-6 rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-500">
                No attendance sheets recorded for this teacher yet.
              </div>
            ) : (
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-mono uppercase text-slate-600">
                    <tr>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Cohort</th>
                      <th className="py-2.5 px-3">Experiment / Lab</th>
                      <th className="py-2.5 px-3 text-right">Present</th>
                      <th className="py-2.5 px-3 text-right">Absent (Blocked)</th>
                      <th className="py-2.5 px-3">Lock State</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {teacherAttendanceSheets.map((sh) => {
                      const absentEntries = sh.entries.filter((e) => e.status === 'Absent');
                      const presentCount = sh.entries.length - absentEntries.length;
                      return (
                        <tr key={sh.id} className="hover:bg-slate-50">
                          <td className="py-2 px-3 font-mono text-slate-900">{sh.date}</td>
                          <td className="py-2 px-3 font-mono text-slate-700">
                            Sem {sh.semesterNumber} · {sh.batch}
                          </td>
                          <td className="py-2 px-3 text-slate-800 font-medium">
                            {sh.experimentTitle || sh.subjectCode || sh.labSessionId}
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-emerald-700 tabular-nums">
                            {presentCount}
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-rose-700 tabular-nums">
                            {absentEntries.length}
                          </td>
                          <td className="py-2 px-3">
                            {sh.isLocked ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Locked by {sh.facultyName}
                              </span>
                            ) : (
                              <span className="text-[11px] text-amber-700 font-medium">Draft</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: STUDENT MARKS (/30, QUIZ/VIVA) & LAB HISTORY */}
      {activeTab === 'marks' && (
        <div className="p-5 space-y-6">
          <div>
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-600 mb-3 flex items-center gap-1.5">
              <FileCheck2 className="w-3.5 h-3.5 text-blue-600" />
              <span>Experiment Marks Breakdown ({filteredEvaluations.length} records)</span>
            </h3>
            {filteredEvaluations.length === 0 ? (
              <div className="p-6 rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-500">
                No experiment evaluations recorded yet for this filter.
              </div>
            ) : (
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="overflow-x-auto max-h-80">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-mono uppercase text-slate-600 sticky top-0">
                      <tr>
                        <th className="py-2 px-3">USN</th>
                        <th className="py-2 px-3">Student</th>
                        <th className="py-2 px-3">Exp #</th>
                        <th className="py-2 px-3">Attendance</th>
                        <th className="py-2 px-3 text-right">Conduction /18</th>
                        <th className="py-2 px-3 text-right">Record /7</th>
                        <th className="py-2 px-3 text-center">Mode &amp; Score /5</th>
                        <th className="py-2 px-3 text-right">Final /30</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredEvaluations.map((ev) => {
                        const mode = ev.selectedActivityType === 'viva' ? 'Viva' : 'Quiz';
                        const vq = mode === 'Viva' ? ev.vivaMarks : ev.quizMarks;
                        return (
                          <tr key={ev.id} className="hover:bg-slate-50">
                            <td className="py-2 px-3 font-mono font-bold text-blue-700 whitespace-nowrap">
                              {ev.usn}
                            </td>
                            <td className="py-2 px-3 font-medium text-slate-900 whitespace-nowrap">
                              {ev.studentName}
                            </td>
                            <td className="py-2 px-3 font-mono text-slate-700 whitespace-nowrap">
                              Exp #{ev.experimentNumber}
                            </td>
                            <td className="py-2 px-3 text-slate-700 whitespace-nowrap">
                              {ev.attendanceStatus}
                            </td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums">
                              {ev.executionMarks}
                            </td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums">
                              {ev.labRecordMarks}
                            </td>
                            <td className="py-2 px-3 text-center font-mono tabular-nums">
                              {mode}: <strong>{vq}</strong>/5
                            </td>
                            <td className="py-2 px-3 text-right font-mono font-bold tabular-nums text-slate-900">
                              {ev.finalMarks === null ? 'Pending' : `${ev.finalMarks} / 30`}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="text-xs font-bold text-slate-900">
                Combined Quiz &amp; Viva Marks Entries ({teacherQuizVivaMarks.length})
              </div>
              <div className="max-h-48 overflow-y-auto divide-y divide-slate-200 text-xs">
                {teacherQuizVivaMarks.length === 0 ? (
                  <div className="py-4 text-slate-500">No combined quiz/viva records yet.</div>
                ) : (
                  teacherQuizVivaMarks.slice(0, 30).map((m) => (
                    <div key={m.id} className="py-1.5 flex items-center justify-between gap-2">
                      <span className="truncate text-slate-800">
                        <strong className="font-mono text-blue-700">{m.usn}</strong> · {m.studentName}
                      </span>
                      <span className="font-mono tabular-nums text-slate-900 shrink-0">
                        Q {m.quizMarks} + V {m.vivaMarks} = <strong>{m.totalMarks}</strong>
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="text-xs font-bold text-slate-900">
                Student Lab History Records ({teacherLabHistory.length})
              </div>
              <div className="max-h-48 overflow-y-auto divide-y divide-slate-200 text-xs">
                {teacherLabHistory.length === 0 ? (
                  <div className="py-4 text-slate-500">No lab history entries yet.</div>
                ) : (
                  teacherLabHistory.slice(0, 30).map((h) => (
                    <div key={h.id} className="py-1.5 flex items-center justify-between gap-2">
                      <span className="truncate text-slate-800">
                        <strong className="font-mono text-blue-700">{h.usn}</strong> · {h.experimentName} ({h.labDate})
                      </span>
                      <span className="font-mono tabular-nums text-slate-700 shrink-0">
                        {h.status} {h.marks !== null && h.marks !== undefined ? `· ${h.marks}` : ''}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
