import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { StudentLabHistoryRecord, StudentLabSession } from '../../types';
import {
  downloadLabHistoryExcel,
  downloadLabHistoryPDF,
  formatDurationSeconds,
  formatTimestampTime,
} from '../../utils/dailyReportExport';
import {
  Search,
  Eye,
  X,
  CheckCircle2,
  Clock,
  AlertTriangle,
  History,
  FileText,
  FileSpreadsheet,
  RefreshCw,
} from 'lucide-react';

export const LabHistory: React.FC = () => {
  const { currentUser, studentLabHistory, studentLabSessions, fetchLabHistory } = useApp();

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | StudentLabHistoryRecord['status']>('all');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [selectedSessionModal, setSelectedSessionModal] = useState<{
    history: StudentLabHistoryRecord;
    session: StudentLabSession | null;
  } | null>(null);

  const loadMyHistory = async () => {
    setIsLoading(true);
    setLoadError(null);
    const res = await fetchLabHistory();
    if (!res.ok) {
      setLoadError(res.error || 'Failed to load your lab history from the server.');
    }
    setIsLoading(false);
  };

  useEffect(() => {
    void loadMyHistory();
  }, [currentUser?.id]);

  // Strict logged-in student scoping from database records only
  const myRecords = useMemo(() => {
    if (!currentUser?.id) return [];
    return studentLabHistory
      .filter((r) => r.studentId === currentUser.id)
      .sort((a, b) => {
        const dateCmp = b.labDate.localeCompare(a.labDate);
        if (dateCmp !== 0) return dateCmp;
        return (b.updatedAt || '').localeCompare(a.updatedAt || '');
      });
  }, [studentLabHistory, currentUser?.id]);

  const subjectOptions = useMemo(() => {
    const map = new Map<string, { id: string; label: string }>();
    for (const r of myRecords) {
      if (!map.has(r.subjectId)) {
        map.set(r.subjectId, { id: r.subjectId, label: `${r.subjectCode} - ${r.subjectName}` });
      }
    }
    return Array.from(map.values());
  }, [myRecords]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return myRecords.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (subjectFilter !== 'all' && r.subjectId !== subjectFilter) return false;
      if (dateFilter && r.labDate !== dateFilter) return false;
      if (!q) return true;
      return (
        r.experimentName.toLowerCase().includes(q) ||
        r.labName.toLowerCase().includes(q) ||
        r.subjectName.toLowerCase().includes(q) ||
        r.subjectCode.toLowerCase().includes(q) ||
        r.facultyName.toLowerCase().includes(q)
      );
    });
  }, [myRecords, statusFilter, subjectFilter, dateFilter, searchQuery]);

  const completedCount = myRecords.filter((r) => r.status === 'Completed').length;
  const pendingCount = myRecords.filter((r) => r.status === 'Pending').length;
  const missedCount = myRecords.filter((r) => r.status === 'Missed').length;

  const scoredRecords = myRecords.filter(
    (r) => typeof r.marks === 'number' && r.status === 'Completed'
  );
  const averageMarks =
    scoredRecords.length > 0
      ? Math.round(
          (scoredRecords.reduce((sum, r) => sum + Number(r.marks || 0), 0) /
            scoredRecords.length) *
            10
        ) / 10
      : null;

  const findMatchingLiveSession = (rec: StudentLabHistoryRecord): StudentLabSession | null => {
    return (
      studentLabSessions.find(
        (s) => s.studentId === rec.studentId && s.labSessionId === rec.labSessionId
      ) || null
    );
  };

  const getStatusBadge = (status: StudentLabHistoryRecord['status']) => {
    if (status === 'Completed') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border bg-emerald-50 text-emerald-700 border-emerald-200 text-[11px] font-semibold">
          <CheckCircle2 className="w-3 h-3" />
          <span>Completed</span>
        </span>
      );
    }
    if (status === 'Missed') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border bg-rose-50 text-rose-700 border-rose-200 text-[11px] font-semibold">
          <AlertTriangle className="w-3 h-3" />
          <span>Missed</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border bg-amber-50 text-amber-800 border-amber-200 text-[11px] font-semibold">
        <Clock className="w-3 h-3" />
        <span>Pending</span>
      </span>
    );
  };

  const handleDownloadPDF = () => {
    downloadLabHistoryPDF(
      filtered,
      `Student Lab History · ${currentUser?.name || ''} (${currentUser?.usn || ''})`,
      currentUser,
      `Lab_History_${currentUser?.usn || 'Student'}`
    );
  };

  const handleDownloadExcel = () => {
    void downloadLabHistoryExcel(
      filtered,
      `Student Lab History · ${currentUser?.name || ''} (${currentUser?.usn || ''})`,
      currentUser,
      `Lab_History_${currentUser?.usn || 'Student'}`
    );
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <History className="w-5 h-5 text-blue-600" />
            <span>My Laboratory History</span>
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            {currentUser?.name} · {currentUser?.usn} · Semester {currentUser?.semester || currentUser?.currentSemester || 5}{' '}
            {currentUser?.batch || 'Batch A'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadMyHistory()}
            className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          {filtered.length > 0 && (
            <>
              <button
                type="button"
                onClick={handleDownloadPDF}
                className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <FileText className="w-3.5 h-3.5 text-rose-600" />
                <span>Download PDF</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadExcel}
                className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Download Excel</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <span className="text-xs text-slate-600">Completed Labs</span>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-600">
            {completedCount}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <span className="text-xs text-slate-600">Pending Sessions</span>
          <div className="text-2xl font-bold font-mono tabular-nums text-amber-600">
            {pendingCount}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <span className="text-xs text-slate-600">Missed Sessions</span>
          <div className="text-2xl font-bold font-mono tabular-nums text-rose-600">
            {missedCount}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <span className="text-xs text-slate-600">Average Lab Marks</span>
          <div className="text-2xl font-bold font-mono tabular-nums text-blue-600">
            {averageMarks !== null ? `${averageMarks} / 30` : '—'}
          </div>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-3.5 flex flex-col md:flex-row md:items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by experiment, subject, or faculty..."
            className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 text-xs focus:outline-hidden focus:border-blue-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | StudentLabHistoryRecord['status'])}
            className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 text-xs focus:outline-hidden focus:border-blue-500"
          >
            <option value="all">All Statuses</option>
            <option value="Completed">Completed</option>
            <option value="Pending">Pending</option>
            <option value="Missed">Missed</option>
          </select>

          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 text-xs focus:outline-hidden focus:border-blue-500 max-w-[220px]"
          >
            <option value="all">All Subjects</option>
            {subjectOptions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 text-xs font-mono focus:outline-hidden focus:border-blue-500"
            title="Filter by lab date"
          />

          {(searchQuery || statusFilter !== 'all' || subjectFilter !== 'all' || dateFilter) && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('all');
                setSubjectFilter('all');
                setDateFilter('');
              }}
              className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-700"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {loadError && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
          {loadError}
        </div>
      )}

      {/* Lab History Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {isLoading && myRecords.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            Loading your laboratory history records...
          </div>
        ) : myRecords.length === 0 ? (
          <div className="p-12 text-center space-y-1.5">
            <History className="w-7 h-7 text-slate-300 mx-auto" />
            <p className="text-sm font-semibold text-slate-800">No lab history available yet.</p>
            <p className="text-xs text-slate-500">
              Your lab sessions, submissions, marks, and attendance records will appear here automatically once a session starts or completes.
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            No lab history records match the selected filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-mono text-slate-600">
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">Date</th>
                  <th className="py-3 px-4 font-semibold">Subject</th>
                  <th className="py-3 px-4 font-semibold">Experiment &amp; Lab</th>
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">Start / Done</th>
                  <th className="py-3 px-4 font-semibold">Faculty</th>
                  <th className="py-3 px-4 font-semibold text-center">Status</th>
                  <th className="py-3 px-4 font-semibold text-right whitespace-nowrap">Marks</th>
                  <th className="py-3 px-4 font-semibold text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((rec) => {
                  const matchedSession = findMatchingLiveSession(rec);
                  return (
                    <tr key={rec.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {rec.labDate}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-mono font-semibold text-blue-700">{rec.subjectCode}</div>
                        <div className="text-[11px] text-slate-500 truncate max-w-[180px]" title={rec.subjectName}>
                          {rec.subjectName}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{rec.experimentName}</div>
                        <div className="text-[11px] text-slate-500 truncate max-w-[220px]" title={rec.labName}>
                          {rec.labName}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-600 whitespace-nowrap tabular-nums">
                        <div>Start: {rec.startTime ? formatTimestampTime(rec.startTime) : '—'}</div>
                        <div>
                          Done: {rec.completionTime ? formatTimestampTime(rec.completionTime) : '—'}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                        {rec.facultyName}
                      </td>
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        {getStatusBadge(rec.status)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold tabular-nums whitespace-nowrap">
                        {rec.marks !== null && rec.marks !== undefined ? (
                          <span className="text-slate-900">
                            {rec.marks}{' '}
                            <span className="font-normal text-slate-500">/ {rec.maxMarks}</span>
                          </span>
                        ) : (
                          <span className="text-slate-400 font-normal">Pending</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedSessionModal({
                              history: rec,
                              session: matchedSession,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 text-[11px] font-semibold transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Session / Code Details Modal */}
      {selectedSessionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-4">
          <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-mono font-semibold text-blue-700">
                  {selectedSessionModal.history.subjectCode} · Sem{' '}
                  {selectedSessionModal.history.semesterNumber}{' '}
                  {selectedSessionModal.history.batch} · {selectedSessionModal.history.labDate}
                </div>
                <h3 className="text-sm font-bold text-slate-900 mt-0.5">
                  {selectedSessionModal.history.experimentName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSessionModal(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 font-mono text-[11px]">
                <div>
                  <span className="text-slate-500 block">Status</span>
                  <span className="font-bold text-slate-900">
                    {selectedSessionModal.history.status}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Marks</span>
                  <span className="font-bold text-blue-700 tabular-nums">
                    {selectedSessionModal.history.marks !== null &&
                    selectedSessionModal.history.marks !== undefined
                      ? `${selectedSessionModal.history.marks} / ${selectedSessionModal.history.maxMarks}`
                      : 'Pending'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Start Time</span>
                  <span className="text-slate-800 tabular-nums">
                    {selectedSessionModal.history.startTime
                      ? formatTimestampTime(selectedSessionModal.history.startTime)
                      : '—'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Completion Time</span>
                  <span className="text-slate-800 tabular-nums">
                    {selectedSessionModal.history.completionTime
                      ? formatTimestampTime(selectedSessionModal.history.completionTime)
                      : '—'}
                  </span>
                </div>
              </div>

              <div className="text-xs text-slate-600 flex flex-wrap gap-x-4 gap-y-1">
                <span>
                  Lab: <strong className="text-slate-800">{selectedSessionModal.history.labName}</strong>
                </span>
                <span>
                  Faculty:{' '}
                  <strong className="text-slate-800">{selectedSessionModal.history.facultyName}</strong>
                </span>
              </div>

              {selectedSessionModal.session && (
                <>
                  <div className="grid grid-cols-3 gap-3 p-3 rounded-xl bg-blue-50/60 border border-blue-100 font-mono text-[11px]">
                    <div>
                      <span className="text-slate-500 block">Active Coding</span>
                      <span className="font-bold text-emerald-700 tabular-nums">
                        {formatDurationSeconds(selectedSessionModal.session.activeTimeSeconds)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Test Cases Passed</span>
                      <span className="font-bold text-blue-700 tabular-nums">
                        {selectedSessionModal.session.testCasesPassed} /{' '}
                        {selectedSessionModal.session.totalTestCases}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Executions</span>
                      <span className="font-bold text-slate-800 tabular-nums">
                        {selectedSessionModal.session.programExecutions} runs
                      </span>
                    </div>
                  </div>

                  {(selectedSessionModal.session.facultyFeedback ||
                    selectedSessionModal.session.feedback) && (
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="font-semibold text-slate-800 block mb-0.5">
                        Faculty Remark:
                      </span>
                      <p className="text-slate-600">
                        {selectedSessionModal.session.facultyFeedback ||
                          selectedSessionModal.session.feedback}
                      </p>
                    </div>
                  )}

                  {selectedSessionModal.session.currentCode && (
                    <div>
                      <span className="font-semibold text-slate-700 block mb-1.5">
                        Saved Laboratory Program Code
                      </span>
                      <pre className="p-4 rounded-xl bg-slate-50 border border-slate-200 font-mono text-[11px] text-slate-800 overflow-x-auto whitespace-pre leading-relaxed max-h-64">
                        {selectedSessionModal.session.currentCode}
                      </pre>
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedSessionModal(null)}
                className="py-1.5 px-4 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
