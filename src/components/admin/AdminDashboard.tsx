import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { COLLEGE_CONFIG } from '../../constants/college';
import { TeacherDashboardInspector } from './TeacherDashboardInspector';
import { isCohortAssignedToTeacher, isSessionForTeacher } from '../../utils/facultyScope';
import {
  ShieldCheck,
  GraduationCap,
  Users2,
  Layers,
  BookOpen,
  CalendarDays,
  Plus,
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

export const AdminDashboard: React.FC = () => {
  const {
    currentUser,
    users,
    semesters,
    batches,
    subjects,
    experiments,
    labSessions,
    clipboardEvents,
    setActiveNavTab,
  } = useApp();

  const students = users.filter((u) => u.role === 'student');
  const teachers = useMemo(() => users.filter((u) => u.role === 'teacher'), [users]);
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>('');
  const selectedTeacher = useMemo(
    () => teachers.find((t) => t.id === selectedTeacherId) || null,
    [teachers, selectedTeacherId]
  );

  // Distribution by batch
  const batchCounts = [
    { name: 'Sem 5 A', count: students.filter((s) => s.semester === 5 && s.batch === 'Batch A').length },
    { name: 'Sem 5 B', count: students.filter((s) => s.semester === 5 && s.batch === 'Batch B').length },
    { name: 'Sem 5 C', count: students.filter((s) => s.semester === 5 && s.batch === 'Batch C').length },
    { name: 'Sem 3 C', count: students.filter((s) => s.semester === 3 && s.batch === 'Batch C').length },
  ];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Admin Profile Banner */}
      <div className="bg-white border border-blue-100 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-xl">
        <div className="flex items-start gap-4">
          <div className="w-14 h-14 rounded-xl bg-gradient-to-tr from-rose-600 to-indigo-600 flex items-center justify-center font-bold text-xl text-white shadow-md shadow-rose-600/20 shrink-0">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">{currentUser?.name}</h1>
              <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200">
                System Administrator
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
              <span className="text-slate-700 font-medium">{COLLEGE_CONFIG.name}</span>
              <span aria-hidden="true">·</span>
              <span>{currentUser?.designation || 'Head of Academic Computing'}</span>
              <span aria-hidden="true">·</span>
              <span>Central Computing Facility</span>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-600">All System Invariants Operational</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveNavTab('admin_students')}
            className="py-2 px-3.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-colors flex items-center gap-1.5 shadow-md shadow-rose-600/20"
          >
            <Plus className="w-4 h-4" />
            <span>Enroll Student</span>
          </button>
          <button
            onClick={() => setActiveNavTab('admin_curriculum')}
            className="py-2 px-3.5 rounded-lg bg-blue-100 hover:bg-blue-100 text-slate-800 text-xs font-semibold transition-colors border border-blue-200"
          >
            <span>Manage Curriculum</span>
          </button>
        </div>
      </div>

      {/* KPI Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
        <div className="bg-white border border-blue-100 rounded-xl p-4 space-y-1 shadow-sm">
          <span className="text-xs text-slate-600 font-medium">Total Students</span>
          <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums">{students.length}</div>
          <span className="text-[10px] text-blue-600">Enrolled Cohort</span>
        </div>

        <div className="bg-white border border-blue-100 rounded-xl p-4 space-y-1 shadow-sm">
          <span className="text-xs text-slate-600 font-medium">Lab Faculty</span>
          <div className="text-2xl font-bold text-blue-600 font-mono tabular-nums">{teachers.length}</div>
          <span className="text-[10px] text-slate-600">Assigned In-Charge</span>
        </div>

        <div className="bg-white border border-blue-100 rounded-xl p-4 space-y-1 shadow-sm">
          <span className="text-xs text-slate-600 font-medium">Active Semesters</span>
          <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums">{semesters.length}</div>
          <span className="text-[10px] text-slate-600">Semesters 3-6</span>
        </div>

        <div className="bg-white border border-blue-100 rounded-xl p-4 space-y-1 shadow-sm">
          <span className="text-xs text-slate-600 font-medium">Configured Batches</span>
          <div className="text-2xl font-bold text-amber-600 font-mono tabular-nums">{batches.length}</div>
          <span className="text-[10px] text-slate-600">Batches A, B, C</span>
        </div>

        <div className="bg-white border border-blue-100 rounded-xl p-4 space-y-1 shadow-sm">
          <span className="text-xs text-slate-600 font-medium">Active Lab Slots</span>
          <div className="text-2xl font-bold text-emerald-600 font-mono tabular-nums">{labSessions.length}</div>
          <span className="text-[10px] text-slate-600">Timetable Slots</span>
        </div>

        <div className="bg-white border border-blue-100 rounded-xl p-4 space-y-1 shadow-sm">
          <span className="text-xs text-slate-600 font-medium">Clipboard Flags</span>
          <div className="text-2xl font-bold text-rose-600 font-mono tabular-nums">{clipboardEvents.length}</div>
          <span className="text-[10px] text-rose-700">Violations Blocked</span>
        </div>
      </div>

      {/* Main Grid: Management Shortcuts & Batch Enrollment Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 7 Cols: Quick Administrative Management Modules */}
        <div className="lg:col-span-7 bg-white border border-blue-100 rounded-xl p-5 space-y-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Administration Management Hub</h2>
            <p className="text-xs text-slate-600">Direct shortcuts to {COLLEGE_CONFIG.shortAcronym} academic configuration</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <button
              onClick={() => setActiveNavTab('admin_students')}
              className="p-3.5 rounded-xl bg-blue-50/60 border border-blue-100 hover:border-blue-500 transition-all text-left flex items-start gap-3 group"
            >
              <GraduationCap className="w-5 h-5 text-blue-600 shrink-0 group-hover:scale-110 transition-transform" />
              <div>
                <span className="font-bold text-slate-800 block">Student Roster Management</span>
                <span className="text-[11px] text-slate-600">
                  Assign semesters, Batches A/B/C, and configure student USNs.
                </span>
              </div>
            </button>

            <button
              onClick={() => setActiveNavTab('admin_teachers')}
              className="p-3.5 rounded-xl bg-blue-50/60 border border-blue-100 hover:border-blue-500 transition-all text-left flex items-start gap-3 group"
            >
              <Users2 className="w-5 h-5 text-blue-600 shrink-0 group-hover:scale-110 transition-transform" />
              <div>
                <span className="font-bold text-slate-800 block">Teacher Staff Management</span>
                <span className="text-[11px] text-slate-600">
                  Assign lab instructors to specific subjects and batches.
                </span>
              </div>
            </button>

            <button
              onClick={() => setActiveNavTab('admin_semesters')}
              className="p-3.5 rounded-xl bg-blue-50/60 border border-blue-100 hover:border-amber-500 transition-all text-left flex items-start gap-3 group"
            >
              <Layers className="w-5 h-5 text-amber-600 shrink-0 group-hover:scale-110 transition-transform" />
              <div>
                <span className="font-bold text-slate-800 block">Semester & Batches (A/B/C)</span>
                <span className="text-[11px] text-slate-600">
                  Create semesters and regulate Batch A, B, C capacities.
                </span>
              </div>
            </button>

            <button
              onClick={() => setActiveNavTab('admin_curriculum')}
              className="p-3.5 rounded-xl bg-blue-50/60 border border-blue-100 hover:border-emerald-500 transition-all text-left flex items-start gap-3 group"
            >
              <BookOpen className="w-5 h-5 text-emerald-600 shrink-0 group-hover:scale-110 transition-transform" />
              <div>
                <span className="font-bold text-slate-800 block">Subjects & Experiments</span>
                <span className="text-[11px] text-slate-600">
                  Author syllabus experiments in C, Python, Java with test cases.
                </span>
              </div>
            </button>

            <button
              onClick={() => setActiveNavTab('admin_schedules')}
              className="p-3.5 rounded-xl bg-blue-50/60 border border-blue-100 hover:border-purple-500 transition-all text-left flex items-start gap-3 group sm:col-span-2"
            >
              <CalendarDays className="w-5 h-5 text-blue-600 shrink-0 group-hover:scale-110 transition-transform" />
              <div>
                <span className="font-bold text-slate-800 block">Laboratory Timetable & Slot Schedules</span>
                <span className="text-[11px] text-slate-600">
                  Master laboratory timetable controlling weekly slot allocations for Batches A, B, and C.
                </span>
              </div>
            </button>
          </div>
        </div>

        {/* Right 5 Cols: Batch Distribution Chart */}
        <div className="lg:col-span-5 bg-white border border-blue-100 rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900">Student Distribution by Batch</h2>
          <p className="text-xs text-slate-600">Verified enrollment counts per laboratory division</p>

          <div className="h-56 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={batchCounts} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#dbeafe" />
                <XAxis dataKey="name" stroke="#64748b" fontSize={10} />
                <YAxis stroke="#64748b" fontSize={10} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#ffffff', borderColor: '#cbd5e1', fontSize: '11px' }}
                />
                <Bar dataKey="count" name="Enrolled Students" fill="#f43f5e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Admin: Select Any Teacher Dashboard Inspector */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Eye className="w-4 h-4 text-blue-600" />
              <span>Teacher Dashboard Inspector (Assigned Batches &amp; Student Programs)</span>
            </h2>
            <p className="text-xs text-slate-600">
              Select any faculty member to view their complete assigned batches, enrolled students, programs assigned, quizzes, attendance, and marks.
            </p>
          </div>
          <select
            value={selectedTeacherId}
            onChange={(e) => setSelectedTeacherId(e.target.value)}
            className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800 focus:outline-hidden focus:border-blue-500 min-w-[240px]"
          >
            <option value="">-- Select a Teacher Dashboard --</option>
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({t.employeeCode || 'FAC'} · {(t.assignedBatches || []).length} batches)
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {teachers.map((t) => {
            const isSelected = t.id === selectedTeacherId;
            const batchCount = (t.assignedBatches || []).length;
            const studentCount = students.filter((st) =>
              isCohortAssignedToTeacher(t, st.semester || st.currentSemester || 5, st.batch || 'Batch A')
            ).length;
            const programCount = labSessions.filter((ls) => isSessionForTeacher(ls, t)).length;

            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSelectedTeacherId(isSelected ? '' : t.id)}
                className={`p-3.5 rounded-xl border text-left transition-colors space-y-2 ${
                  isSelected
                    ? 'bg-blue-50 border-blue-500'
                    : 'bg-slate-50/70 border-slate-200 hover:border-blue-300 hover:bg-white'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  {t.avatar ? (
                    <img
                      src={t.avatar}
                      alt={t.name}
                      className="w-8 h-8 rounded-lg object-cover border border-slate-200 shrink-0"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold text-xs shrink-0">
                      {t.name.charAt(0)}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">{t.name}</div>
                    <div className="text-[10px] font-mono text-slate-500 truncate">
                      {t.employeeCode} · {t.labRoom || 'ISE-LAB'}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-1 pt-2 border-t border-slate-200 text-[10px] font-mono tabular-nums text-slate-600">
                  <span>Batches: <strong className="text-slate-900">{batchCount}</strong></span>
                  <span>Students: <strong className="text-blue-700">{studentCount}</strong></span>
                  <span>Programs: <strong className="text-emerald-700">{programCount}</strong></span>
                </div>
              </button>
            );
          })}
        </div>

        {selectedTeacher && (
          <div className="pt-2">
            <TeacherDashboardInspector
              teacher={selectedTeacher}
              onClose={() => setSelectedTeacherId('')}
              onManagePermissions={() => setActiveNavTab('admin_teachers')}
            />
          </div>
        )}
      </div>
    </div>
  );
};
