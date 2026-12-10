import React from 'react';
import { useApp } from '../../context/AppContext';
import { COLLEGE_CONFIG } from '../../constants/college';
import {
  LayoutDashboard,
  FlaskConical,
  History,
  User,
  LogOut,
  Users2,
  CalendarCheck2,
  Activity,
  FileSpreadsheet,
  GraduationCap,
  Layers,
  BookOpen,
  CalendarDays,
  ShieldAlert,
  Database,
  Sliders,
  Bell,
  Percent,
  HelpCircle,
  ClipboardList,
  Award,
  Cpu,
  FileText,
  Wrench,
  X,
} from 'lucide-react';
import { isAlertForTeacher, isNotificationForTeacher } from '../../utils/facultyScope';

interface SidebarProps {
  onOpenJudge0Modal: () => void;
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  onOpenJudge0Modal,
  isMobileOpen = false,
  onCloseMobile,
}) => {
  const {
    currentRole,
    activeNavTab,
    setActiveNavTab,
    logout,
    currentUser,
    studentNotifications,
    facultyNotifications,
    integrityAlerts,
    authorizedAbsenceRequests,
    makeupRequests,
  } = useApp();

  const navigate = (tab: string) => {
    setActiveNavTab(tab);
    onCloseMobile?.();
  };

  const studentUnreadCount = studentNotifications.filter((n) => !n.isRead).length;
  const hasActiveWarning = studentNotifications.some(
    (n) => n.category === 'integrity' && n.warningStatus === 'Active Warning'
  );

  const facultyUnreadCount = facultyNotifications.filter(
    (n) => !n.isRead && isNotificationForTeacher(n, currentUser)
  ).length;
  const pendingIntegrityAlerts = integrityAlerts.filter(
    (a) => a.status === 'Pending Review' && isAlertForTeacher(a, currentUser)
  ).length;
  const pendingEvaluationActions =
    authorizedAbsenceRequests.filter((r) => r.status === 'Pending Approval').length +
    makeupRequests.filter((r) => r.status === 'Pending').length;

  const isLabMgmtActive = [
    'lab_management',
    'lab_sessions',
    'faculty_attendance',
    'scheme_management',
    'student_monitoring',
    'academic_integrity',
  ].includes(activeNavTab);
  const isReportsActive = ['teacher_reports', 'daily_activity_report'].includes(activeNavTab);
  const isProfileActive = ['profile', 'faculty_notifications'].includes(activeNavTab);

  return (
    <>
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-xs md:hidden"
          onClick={onCloseMobile}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200 flex flex-col shrink-0 select-none transition-transform duration-200 md:static md:translate-x-0 ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
      {/* College Institution Header Badge */}
      <div className="px-3.5 py-3 border-b border-slate-200 bg-slate-50/70">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-md bg-blue-600 flex items-center justify-center shrink-0">
            <GraduationCap className="w-4 h-4 text-white" />
          </div>
          <div className="min-w-0 flex-1">
            <span className="text-[11px] font-bold text-slate-800 block truncate leading-tight" title={COLLEGE_CONFIG.name}>
              {COLLEGE_CONFIG.shortName}
            </span>
            <span className="text-[9px] text-blue-600 font-mono block truncate">
              {currentRole === 'teacher' && currentUser?.labRoom
                ? `${currentUser.labRoom} · ${COLLEGE_CONFIG.department}`
                : COLLEGE_CONFIG.department}
            </span>
          </div>
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              className="md:hidden p-1 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-200"
              aria-label="Close navigation menu"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Navigation Scroll Area */}
      <div className="flex-1 py-4 px-3 space-y-6 overflow-y-auto">
        {/* STUDENT ROLE LINKS */}
        {currentRole === 'student' && (
          <div>
            <div className="px-3 mb-2 text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">
              Student Laboratory Menu
            </div>
            <div className="space-y-1">
              <button
                onClick={() => setActiveNavTab('dashboard')}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                  activeNavTab === 'dashboard'
                    ? 'bg-blue-50 text-blue-700 border border-blue-200'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <LayoutDashboard className="w-4 h-4 text-blue-600" />
                <span>Dashboard</span>
              </button>

              <button
                onClick={() => setActiveNavTab('my_lab')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                  activeNavTab === 'my_lab'
                    ? 'bg-blue-50 text-blue-700 border border-blue-200'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-3">
                  <FlaskConical className="w-4 h-4 text-blue-600" />
                  <span>My Lab</span>
                </div>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-blue-100 text-blue-700">
                  {currentUser?.batch}
                </span>
              </button>

              <button
                onClick={() => setActiveNavTab('lab_history')}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                  activeNavTab === 'lab_history'
                    ? 'bg-blue-50 text-blue-700 border border-blue-200'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <History className="w-4 h-4 text-amber-600" />
                <span>Lab History</span>
              </button>

              <button
                onClick={() => setActiveNavTab('notifications')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                  activeNavTab === 'notifications'
                    ? 'bg-blue-50 text-blue-700 border border-blue-200'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Bell className="w-4 h-4 text-blue-600" />
                  <span>Notifications</span>
                </div>
                <div className="flex items-center gap-1">
                  {hasActiveWarning && (
                    <span className="w-2 h-2 rounded-full bg-rose-500" title="Active Academic Integrity Warning" />
                  )}
                  {studentUnreadCount > 0 && (
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 tabular-nums">
                      {studentUnreadCount}
                    </span>
                  )}
                </div>
              </button>

              <button
                onClick={() => setActiveNavTab('attendance')}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                  activeNavTab === 'attendance'
                    ? 'bg-blue-50 text-blue-700 border border-blue-200'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Percent className="w-4 h-4 text-emerald-600" />
                <span>Lab Attendance</span>
              </button>

              <button
                onClick={() => setActiveNavTab('quizzes')}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                  activeNavTab === 'quizzes'
                    ? 'bg-blue-50 text-blue-700 border border-blue-200'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <ClipboardList className="w-4 h-4 text-blue-600" />
                <span>Quizzes &amp; Viva</span>
              </button>

              <button
                onClick={() => setActiveNavTab('support')}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                  activeNavTab === 'support'
                    ? 'bg-blue-50 text-blue-700 border border-blue-200'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <HelpCircle className="w-4 h-4 text-blue-700" />
                <span>Help &amp; Support</span>
              </button>

              <button
                onClick={() => setActiveNavTab('profile')}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                  activeNavTab === 'profile'
                    ? 'bg-blue-50 text-blue-700 border border-blue-200'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <User className="w-4 h-4 text-slate-700" />
                <span>Student Profile</span>
              </button>
            </div>
          </div>
        )}

        {/* TEACHER ROLE LINKS (Clean 9-Section Organization) */}
        {currentRole === 'teacher' && (
          <div>
            <div className="px-3 mb-2 flex items-center justify-between">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">
                Faculty Menu
              </span>
              <span className="text-[10px] font-mono text-blue-600 font-semibold">
                {currentUser?.employeeCode || 'FAC'}
              </span>
            </div>
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => navigate('dashboard')}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  activeNavTab === 'dashboard'
                    ? 'bg-blue-50 text-blue-700 border border-blue-200'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <LayoutDashboard className="w-4 h-4 text-blue-600 shrink-0" />
                <span>Dashboard</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('my_batches')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  activeNavTab === 'my_batches'
                    ? 'bg-blue-50 text-blue-700 border border-blue-200'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Users2 className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>My Students</span>
                </div>
                <span className="text-[10px] font-mono text-slate-500 tabular-nums">
                  {currentUser?.assignedBatches?.length || 0}
                </span>
              </button>

              <button
                type="button"
                onClick={() => navigate('quizzes')}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  activeNavTab === 'quizzes'
                    ? 'bg-blue-50 text-blue-700 border border-blue-200'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <ClipboardList className="w-4 h-4 text-blue-600 shrink-0" />
                <span>Quiz Management</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('marks_evaluation')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  activeNavTab === 'marks_evaluation'
                    ? 'bg-blue-50 text-blue-700 border border-blue-200'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Award className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Viva &amp; Marks</span>
                </div>
                {pendingEvaluationActions > 0 && (
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 tabular-nums">
                    {pendingEvaluationActions}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => navigate('lab_management')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  isLabMgmtActive
                    ? 'bg-blue-50 text-blue-700 border border-blue-200'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Wrench className="w-4 h-4 text-indigo-600 shrink-0" />
                  <span>Lab Management</span>
                </div>
                {pendingIntegrityAlerts > 0 && (
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 tabular-nums">
                    {pendingIntegrityAlerts}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => navigate('faculty_lab_history')}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  activeNavTab === 'faculty_lab_history'
                    ? 'bg-blue-50 text-blue-700 border border-blue-200'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <History className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Student Lab History</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('teacher_reports')}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  isReportsActive
                    ? 'bg-blue-50 text-blue-700 border border-blue-200'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <FileSpreadsheet className="w-4 h-4 text-blue-600 shrink-0" />
                <span>Reports</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('profile')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  isProfileActive
                    ? 'bg-blue-50 text-blue-700 border border-blue-200'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-3">
                  <User className="w-4 h-4 text-slate-700 shrink-0" />
                  <span>My Profile</span>
                </div>
                {facultyUnreadCount > 0 && (
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 tabular-nums">
                    {facultyUnreadCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        )}

        {/* ADMIN ROLE LINKS */}
        {currentRole === 'admin' && (
          <div>
            <div className="px-3 mb-2 text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">
              Administrator Operations
            </div>
            <div className="space-y-1">
              <button
                onClick={() => setActiveNavTab('dashboard')}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                  activeNavTab === 'dashboard'
                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <LayoutDashboard className="w-4 h-4 text-rose-600" />
                <span>Admin Dashboard</span>
              </button>

              <button
                onClick={() => setActiveNavTab('admin_students')}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                  activeNavTab === 'admin_students'
                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <GraduationCap className="w-4 h-4 text-blue-600" />
                <span>Student Management</span>
              </button>

              <button
                onClick={() => setActiveNavTab('admin_teachers')}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                  activeNavTab === 'admin_teachers'
                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Users2 className="w-4 h-4 text-blue-600" />
                <span>Teacher Management</span>
              </button>

              <button
                onClick={() => setActiveNavTab('admin_semesters')}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                  activeNavTab === 'admin_semesters'
                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Layers className="w-4 h-4 text-amber-600" />
                <span>Semester &amp; Batches (A/B/C)</span>
              </button>

              <button
                onClick={() => setActiveNavTab('admin_curriculum')}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                  activeNavTab === 'admin_curriculum'
                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <BookOpen className="w-4 h-4 text-emerald-600" />
                <span>Subjects &amp; Experiments</span>
              </button>

              <button
                onClick={() => setActiveNavTab('admin_schedules')}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                  activeNavTab === 'admin_schedules'
                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <CalendarDays className="w-4 h-4 text-blue-600" />
                <span>Lab Schedule Timetable</span>
              </button>

              <button
                onClick={() => setActiveNavTab('daily_activity_report')}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                  activeNavTab === 'daily_activity_report'
                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <FileText className="w-4 h-4 text-indigo-600" />
                <span>DAILY LAB ACTIVITY REPORT</span>
              </button>
            </div>
          </div>
        )}

        {/* SYSTEM ARCHITECTURE & DATABASE SPECIFICATION (Hidden from Faculty for cleaner organization) */}
        {currentRole !== 'teacher' && (
          <div>
            <div className="px-3 mb-2 text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">
              System &amp; Architecture
            </div>
            <div className="space-y-1">
              <button
                onClick={() => navigate('architecture')}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                  activeNavTab === 'architecture'
                    ? 'bg-amber-50 text-amber-800 border border-amber-200'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Database className="w-4 h-4 text-amber-600" />
                <span>14-Table DB &amp; Schema</span>
              </button>

              <button
                onClick={() => navigate('lab_3d_system')}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                  activeNavTab === 'lab_3d_system'
                    ? 'bg-blue-50 text-blue-700 border border-blue-200'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Cpu className="w-4 h-4 text-blue-600" />
                <span>3D Lab Architecture</span>
              </button>

              <button
                onClick={onOpenJudge0Modal}
                className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors text-left"
              >
                <Sliders className="w-4 h-4 text-blue-600" />
                <span>Judge0 API Config</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Sidebar Footer / Logout */}
      <div className="p-3 border-t border-slate-200 bg-slate-50/70 space-y-2 text-xs">
        <div className="flex items-center justify-between text-[11px] text-slate-600 font-mono">
          <span className="truncate">{currentUser?.name || currentRole.toUpperCase()}</span>
          <span className="text-emerald-700 shrink-0">Active</span>
        </div>
        <button
          onClick={logout}
          className="w-full py-1.5 px-3 rounded-lg bg-white hover:bg-rose-50 text-slate-700 hover:text-rose-700 border border-slate-200 hover:border-rose-200 transition-colors flex items-center justify-center gap-1.5 text-xs font-semibold"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>{currentRole === 'teacher' ? 'Logout' : 'Sign Out'}</span>
        </button>
      </div>
    </aside>
    </>
  );
};
