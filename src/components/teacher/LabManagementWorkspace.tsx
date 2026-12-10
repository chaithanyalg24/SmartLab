import React, { useEffect, useState } from 'react';
import {
  Activity,
  CalendarCheck2,
  ClipboardCheck,
  Layers,
  ShieldAlert,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { isAlertForTeacher } from '../../utils/facultyScope';
import { LabSessionManagement } from './LabSessionManagement';
import { StudentMonitoring } from './StudentMonitoring';
import { FacultyAttendanceSection } from './FacultyAttendanceSection';
import { SchemeCurriculumManagement } from './SchemeCurriculumManagement';
import { AcademicIntegrityMonitoring } from './AcademicIntegrityMonitoring';

export type LabManagementSubTab =
  | 'sessions'
  | 'monitoring'
  | 'attendance'
  | 'schemes'
  | 'integrity';

interface LabManagementWorkspaceProps {
  initialTab?: LabManagementSubTab;
}

export const LabManagementWorkspace: React.FC<LabManagementWorkspaceProps> = ({
  initialTab = 'sessions',
}) => {
  const { currentUser, integrityAlerts } = useApp();
  const [activeTab, setActiveTab] = useState<LabManagementSubTab>(initialTab);
  const [attendanceTarget, setAttendanceTarget] = useState<{
    sessionId?: string;
    date?: string;
  }>({});

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const defaultSem = currentUser?.assignedBatches?.[0]?.semester || 5;
  const defaultBatch = currentUser?.assignedBatches?.[0]?.batch || 'Batch A';

  const pendingAlerts = integrityAlerts.filter(
    (a) => a.status === 'Pending Review' && isAlertForTeacher(a, currentUser)
  ).length;

  const handleOpenAttendanceForSession = (sessionId: string, date?: string) => {
    setAttendanceTarget({ sessionId, date });
    setActiveTab('attendance');
  };

  return (
    <div className="min-h-full">
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Lab Management
            </h1>
            <p className="text-xs text-slate-600 mt-0.5">
              Take attendance at lab start, schedule sessions, monitor active coding, configure schemes, and review academic integrity
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start lg:self-auto">
            <button
              type="button"
              onClick={() => setActiveTab('sessions')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                activeTab === 'sessions'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CalendarCheck2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>Lab Sessions</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('attendance')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                activeTab === 'attendance'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ClipboardCheck className="w-3.5 h-3.5 text-blue-600" />
              <span>Attendance</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('monitoring')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                activeTab === 'monitoring'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Activity className="w-3.5 h-3.5 text-blue-600" />
              <span>Live Monitoring</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('schemes')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                activeTab === 'schemes'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Layers className="w-3.5 h-3.5 text-indigo-600" />
              <span>Schemes &amp; Programs</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('integrity')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                activeTab === 'integrity'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
              <span>Integrity</span>
              {pendingAlerts > 0 && (
                <span className="ml-0.5 px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-mono tabular-nums">
                  {pendingAlerts}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {activeTab === 'sessions' && (
        <LabSessionManagement onOpenAttendance={handleOpenAttendanceForSession} />
      )}
      {activeTab === 'monitoring' && <StudentMonitoring />}
      {activeTab === 'attendance' && (
        <div className="p-6 max-w-7xl mx-auto">
          <FacultyAttendanceSection
            selectedSemester={defaultSem}
            selectedBatch={defaultBatch}
            initialSessionId={attendanceTarget.sessionId}
            initialDate={attendanceTarget.date}
          />
        </div>
      )}
      {activeTab === 'schemes' && <SchemeCurriculumManagement />}
      {activeTab === 'integrity' && <AcademicIntegrityMonitoring />}
    </div>
  );
};
