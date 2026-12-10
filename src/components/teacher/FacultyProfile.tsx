import React, { useState } from 'react';
import { Bell, User } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { isNotificationForTeacher } from '../../utils/facultyScope';
import { FacultyNotificationCentre } from './FacultyNotificationCentre';

interface FacultyProfileProps {
  initialSection?: 'profile' | 'notifications';
}

export const FacultyProfile: React.FC<FacultyProfileProps> = ({
  initialSection = 'profile',
}) => {
  const { currentUser, subjects, facultyNotifications, setActiveNavTab } = useApp();
  const [section, setSection] = useState<'profile' | 'notifications'>(initialSection);

  const unreadCount = facultyNotifications.filter(
    (n) => !n.isRead && isNotificationForTeacher(n, currentUser)
  ).length;

  if (!currentUser) return null;

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            My Profile &amp; Notifications
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Faculty credentials, assigned teaching cohorts, and real-time lab notifications
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setSection('profile')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap ${
              section === 'profile'
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>Profile</span>
          </button>
          <button
            type="button"
            onClick={() => setSection('notifications')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap ${
              section === 'notifications'
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            <span>Notifications</span>
            {unreadCount > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums ${
                  section === 'notifications'
                    ? 'bg-white/20 text-white'
                    : 'bg-blue-50 text-blue-700 border border-blue-200'
                }`}
              >
                {unreadCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {section === 'notifications' ? (
        <div className="-m-6">
          <FacultyNotificationCentre />
        </div>
      ) : (
        <div className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="flex flex-col sm:flex-row sm:items-center gap-5">
              {currentUser.avatar ? (
                <img
                  src={currentUser.avatar}
                  alt={currentUser.name}
                  referrerPolicy="no-referrer"
                  className="w-20 h-20 rounded-xl object-cover border border-slate-200 shrink-0"
                />
              ) : (
                <div className="w-20 h-20 rounded-xl bg-blue-600 text-white flex items-center justify-center text-2xl font-bold shrink-0">
                  {currentUser.name.charAt(0)}
                </div>
              )}
              <div className="space-y-1.5">
                <h2 className="text-lg font-bold text-slate-900">{currentUser.name}</h2>
                <p className="text-xs text-blue-700 font-semibold">
                  {currentUser.designation || 'Faculty Supervisor'} · {currentUser.department}
                </p>
                {currentUser.specialization && (
                  <p className="text-xs text-slate-600">
                    Specialization: {currentUser.specialization}
                  </p>
                )}
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-mono text-slate-700 pt-1">
                  <span>
                    Faculty ID:{' '}
                    <strong className="text-blue-700">
                      {currentUser.employeeCode || 'FAC-ISE-01'}
                    </strong>
                  </span>
                  <span>
                    Lab Room:{' '}
                    <strong className="text-slate-900">
                      {currentUser.labRoom || 'ISE-LAB-01'}
                    </strong>
                  </span>
                  <span>
                    Email: <strong className="text-slate-800">{currentUser.email}</strong>
                  </span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveNavTab('dashboard')}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shrink-0 self-start sm:self-center whitespace-nowrap"
            >
              Manage Batches on Dashboard
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Assigned Teaching Batches
              </h3>
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                {currentUser.assignedBatches?.length || 0} cohort
                {(currentUser.assignedBatches?.length || 0) === 1 ? '' : 's'}
              </span>
            </div>

            {!currentUser.assignedBatches || currentUser.assignedBatches.length === 0 ? (
              <p className="text-xs text-slate-500">No laboratory batches assigned yet.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {currentUser.assignedBatches.map((ab) => {
                  const sub = subjects.find((s) => s.id === ab.subjectId);
                  return (
                    <div
                      key={`${ab.semester}-${ab.batch}-${ab.subjectId}`}
                      className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1"
                    >
                      <div className="font-bold text-slate-900">
                        Semester {ab.semester} · {ab.batch}
                      </div>
                      <div className="font-mono text-[11px] text-blue-700">
                        {sub ? `${sub.code} · ${sub.name}` : `Subject ID: ${ab.subjectId}`}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
