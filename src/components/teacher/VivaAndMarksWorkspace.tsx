import React, { useState } from 'react';
import { Award, CheckSquare } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { QuizVivaMarksView } from './QuizVivaMarksView';
import { ExperimentMarksManagement } from './ExperimentMarksManagement';

export type VivaMarksSubTab = 'quiz_viva' | 'experiment_marks';

interface VivaAndMarksWorkspaceProps {
  initialTab?: VivaMarksSubTab;
}

export const VivaAndMarksWorkspace: React.FC<VivaAndMarksWorkspaceProps> = ({
  initialTab = 'quiz_viva',
}) => {
  const { authorizedAbsenceRequests, makeupRequests } = useApp();
  const [activeTab, setActiveTab] = useState<VivaMarksSubTab>(initialTab);

  const pendingApprovals =
    authorizedAbsenceRequests.filter((r) => r.status === 'Pending Approval').length +
    makeupRequests.filter((r) => r.status === 'Pending').length;

  return (
    <div className="min-h-full">
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Viva &amp; Marks Management
            </h1>
            <p className="text-xs text-slate-600 mt-0.5">
              Automatic online quiz marks, manual faculty viva grading, combined totals, and experiment rubric approvals
            </p>
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setActiveTab('quiz_viva')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                activeTab === 'quiz_viva'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Award className="w-3.5 h-3.5 text-blue-600" />
              <span>Quiz &amp; Viva Marks</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('experiment_marks')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                activeTab === 'experiment_marks'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CheckSquare className="w-3.5 h-3.5 text-emerald-600" />
              <span>Lab Experiment Marks (/30)</span>
              {pendingApprovals > 0 && (
                <span className="ml-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-mono tabular-nums">
                  {pendingApprovals}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {activeTab === 'quiz_viva' ? (
        <div className="p-6 max-w-7xl mx-auto">
          <QuizVivaMarksView />
        </div>
      ) : (
        <ExperimentMarksManagement />
      )}
    </div>
  );
};
