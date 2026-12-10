import React, { useEffect, useState } from 'react';
import { Award, FileSpreadsheet, FileText, History } from 'lucide-react';
import { DailyLabActivityReportView } from './DailyLabActivityReport';
import { QuizVivaMarksView } from './QuizVivaMarksView';
import { FacultyLabHistory } from './FacultyLabHistory';
import { TeacherReports } from './TeacherReports';

export type FacultyReportsSubTab = 'daily' | 'quiz_viva' | 'history' | 'exports';

interface FacultyReportsWorkspaceProps {
  initialTab?: FacultyReportsSubTab;
}

export const FacultyReportsWorkspace: React.FC<FacultyReportsWorkspaceProps> = ({
  initialTab = 'daily',
}) => {
  const [activeTab, setActiveTab] = useState<FacultyReportsSubTab>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  return (
    <div className="min-h-full">
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Faculty Reports &amp; Exports
            </h1>
            <p className="text-xs text-slate-600 mt-0.5">
              Generate daily batch activity reports, student-wise quiz &amp; viva marksheets, and lab history PDFs or Excel sheets
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start lg:self-auto">
            <button
              type="button"
              onClick={() => setActiveTab('daily')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                activeTab === 'daily'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="w-3.5 h-3.5 text-blue-600" />
              <span>Daily Lab Activity</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('quiz_viva')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                activeTab === 'quiz_viva'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Award className="w-3.5 h-3.5 text-indigo-600" />
              <span>Quiz &amp; Viva Marks</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                activeTab === 'history'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <History className="w-3.5 h-3.5 text-emerald-600" />
              <span>Lab History Reports</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('exports')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                activeTab === 'exports'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-amber-600" />
              <span>Session CSV Exports</span>
            </button>
          </div>
        </div>
      </div>

      {activeTab === 'daily' && <DailyLabActivityReportView />}
      {activeTab === 'quiz_viva' && (
        <div className="p-6 max-w-7xl mx-auto">
          <QuizVivaMarksView />
        </div>
      )}
      {activeTab === 'history' && <FacultyLabHistory />}
      {activeTab === 'exports' && <TeacherReports />}
    </div>
  );
};
