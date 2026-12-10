/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Navbar } from './components/layout/Navbar';
import { Sidebar } from './components/layout/Sidebar';
import { AuthPage } from './components/auth/AuthPage';

// Student Components
import { StudentDashboard } from './components/student/StudentDashboard';
import { MyLab } from './components/student/MyLab';
import { LabHistory } from './components/student/LabHistory';
import { StudentProfile } from './components/student/StudentProfile';
import { NotificationCentre } from './components/student/NotificationCentre';
import { AttendanceOverview } from './components/student/AttendanceOverview';
import { StudentQuizzes } from './components/student/StudentQuizzes';
import { HelpAndSupport } from './components/student/HelpAndSupport';

// Editor Component
import { OnlineCodeEditor } from './components/editor/OnlineCodeEditor';

// Teacher Components
import { TeacherDashboard } from './components/teacher/TeacherDashboard';
import { MyBatches } from './components/teacher/MyBatches';
import { QuizManagement } from './components/teacher/QuizManagement';
import { DailyLabActivityReportView } from './components/teacher/DailyLabActivityReport';
import { VivaAndMarksWorkspace } from './components/teacher/VivaAndMarksWorkspace';
import { LabManagementWorkspace } from './components/teacher/LabManagementWorkspace';
import { FacultyLabHistory } from './components/teacher/FacultyLabHistory';
import { FacultyReportsWorkspace } from './components/teacher/FacultyReportsWorkspace';
import { FacultyProfile } from './components/teacher/FacultyProfile';

// Admin Components
import { AdminDashboard } from './components/admin/AdminDashboard';
import { StudentManagement } from './components/admin/StudentManagement';
import { TeacherManagement } from './components/admin/TeacherManagement';
import { SemesterBatchManagement } from './components/admin/SemesterBatchManagement';
import { SubjectExperimentManagement } from './components/admin/SubjectExperimentManagement';
import { LabScheduleManagement } from './components/admin/LabScheduleManagement';

// Architecture & Modal
import { DatabaseArchitecture } from './components/architecture/DatabaseArchitecture';
import { SmartLab3DArchitecture } from './components/architecture/SmartLab3DArchitecture';
import { Judge0ConfigModal } from './components/modals/Judge0ConfigModal';
import { UserRole } from './types';

const ALLOWED_TABS: Record<UserRole, string[]> = {
  student: [
    'dashboard',
    'my_lab',
    'editor',
    'lab_history',
    'profile',
    'notifications',
    'attendance',
    'quizzes',
    'support',
    'architecture',
    'lab_3d_system',
  ],
  teacher: [
    'dashboard',
    'my_batches',
    'quizzes',
    'marks_evaluation',
    'lab_management',
    'lab_sessions',
    'faculty_attendance',
    'scheme_management',
    'student_monitoring',
    'academic_integrity',
    'faculty_lab_history',
    'faculty_notifications',
    'teacher_reports',
    'daily_activity_report',
    'profile',
    'architecture',
    'lab_3d_system',
  ],
  admin: [
    'dashboard',
    'admin_students',
    'admin_teachers',
    'admin_semesters',
    'admin_curriculum',
    'admin_schedules',
    'daily_activity_report',
    'architecture',
    'lab_3d_system',
  ],
};

const MainLayout: React.FC = () => {
  const { currentUser, currentRole, isBootstrapping, activeNavTab, setActiveNavTab } = useApp();
  const [isJudge0ModalOpen, setIsJudge0ModalOpen] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // Strict route protection guard: prevent cross-role URL/tab manipulation
  useEffect(() => {
    if (currentUser && currentRole) {
      const allowed = ALLOWED_TABS[currentRole] || [];
      if (!allowed.includes(activeNavTab)) {
        setActiveNavTab('dashboard');
      }
    }
  }, [currentUser, currentRole, activeNavTab, setActiveNavTab]);

  if (isBootstrapping) {
    return (
      <div className="min-h-screen bg-[#f4f8ff] flex items-center justify-center p-6">
        <div className="bg-white border border-blue-100 rounded-2xl px-6 py-5 shadow-sm flex items-center gap-3 text-xs text-slate-700 font-medium">
          <div className="w-4 h-4 rounded-full border-2 border-blue-600 border-t-transparent animate-spin" />
          <span>Loading SmartLab workspace &amp; verifying session...</span>
        </div>
      </div>
    );
  }

  // If user is not authenticated, render Login/Auth module
  if (!currentUser) {
    return <AuthPage />;
  }

  const isTabAllowed = ALLOWED_TABS[currentRole]?.includes(activeNavTab);

  // Full-page dedicated Lab Workspace when student launches Start Lab
  if (currentRole === 'student' && activeNavTab === 'editor') {
    return (
      <div className="min-h-screen h-screen bg-[#f4f8ff] text-slate-900 flex flex-col font-sans overflow-hidden">
        <OnlineCodeEditor onOpenJudge0Modal={() => setIsJudge0ModalOpen(true)} />
        <Judge0ConfigModal
          isOpen={isJudge0ModalOpen}
          onClose={() => setIsJudge0ModalOpen(false)}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f4f8ff] text-slate-900 flex flex-col font-sans">
      {/* Top Navigation Bar without Role Switcher */}
      <Navbar
        onOpenJudge0Modal={() => setIsJudge0ModalOpen(true)}
        onToggleMobileSidebar={() => setIsMobileSidebarOpen((prev) => !prev)}
      />

      {/* Main Body */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Role-Based Sidebar */}
        <Sidebar
          onOpenJudge0Modal={() => setIsJudge0ModalOpen(true)}
          isMobileOpen={isMobileSidebarOpen}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
        />

        {/* Content Viewport */}
        <main className="flex-1 overflow-y-auto bg-[#f4f8ff]">
          {/* Fallback to role-specific dashboard if unauthorized tab */}
          {(!isTabAllowed || activeNavTab === 'dashboard') && (
            <>
              {currentRole === 'student' && <StudentDashboard />}
              {currentRole === 'teacher' && <TeacherDashboard />}
              {currentRole === 'admin' && <AdminDashboard />}
            </>
          )}

          {/* Student Routes */}
          {currentRole === 'student' && (
            <>
              {activeNavTab === 'my_lab' && <MyLab />}
              {activeNavTab === 'editor' && (
                <OnlineCodeEditor onOpenJudge0Modal={() => setIsJudge0ModalOpen(true)} />
              )}
              {activeNavTab === 'lab_history' && <LabHistory />}
              {activeNavTab === 'profile' && <StudentProfile />}
              {activeNavTab === 'notifications' && <NotificationCentre />}
              {activeNavTab === 'attendance' && <AttendanceOverview />}
              {activeNavTab === 'quizzes' && <StudentQuizzes />}
              {activeNavTab === 'support' && <HelpAndSupport />}
            </>
          )}

          {/* Teacher Routes (9 Organized Sections + Deep-Link Compatibility) */}
          {currentRole === 'teacher' && (
            <>
              {activeNavTab === 'my_batches' && <MyBatches />}
              {activeNavTab === 'quizzes' && <QuizManagement />}
              {activeNavTab === 'marks_evaluation' && <VivaAndMarksWorkspace />}
              {activeNavTab === 'lab_management' && <LabManagementWorkspace initialTab="sessions" />}
              {activeNavTab === 'lab_sessions' && <LabManagementWorkspace initialTab="sessions" />}
              {activeNavTab === 'faculty_attendance' && <LabManagementWorkspace initialTab="attendance" />}
              {activeNavTab === 'student_monitoring' && <LabManagementWorkspace initialTab="monitoring" />}
              {activeNavTab === 'scheme_management' && <LabManagementWorkspace initialTab="schemes" />}
              {activeNavTab === 'academic_integrity' && <LabManagementWorkspace initialTab="integrity" />}
              {activeNavTab === 'faculty_lab_history' && <FacultyLabHistory />}
              {activeNavTab === 'teacher_reports' && <FacultyReportsWorkspace initialTab="daily" />}
              {activeNavTab === 'daily_activity_report' && <FacultyReportsWorkspace initialTab="daily" />}
              {activeNavTab === 'profile' && <FacultyProfile initialSection="profile" />}
              {activeNavTab === 'faculty_notifications' && <FacultyProfile initialSection="notifications" />}
            </>
          )}

          {/* Admin Routes */}
          {currentRole === 'admin' && (
            <>
              {activeNavTab === 'admin_students' && <StudentManagement />}
              {activeNavTab === 'admin_teachers' && <TeacherManagement />}
              {activeNavTab === 'admin_semesters' && <SemesterBatchManagement />}
              {activeNavTab === 'admin_curriculum' && <SubjectExperimentManagement />}
              {activeNavTab === 'admin_schedules' && <LabScheduleManagement />}
              {activeNavTab === 'daily_activity_report' && <DailyLabActivityReportView />}
            </>
          )}

          {/* Shared Architecture Routes */}
          {activeNavTab === 'architecture' && <DatabaseArchitecture />}
          {activeNavTab === 'lab_3d_system' && <SmartLab3DArchitecture />}
        </main>
      </div>

      {/* Judge0 Configuration Modal */}
      <Judge0ConfigModal
        isOpen={isJudge0ModalOpen}
        onClose={() => setIsJudge0ModalOpen(false)}
      />
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <MainLayout />
    </AppProvider>
  );
}
