import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { StudentLabHistoryRecord } from '../../types';
import {
  downloadLabHistoryExcel,
  downloadLabHistoryPDF,
  formatTimestampTime,
} from '../../utils/dailyReportExport';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  FileText,
  History,
  RefreshCw,
  Search,
} from 'lucide-react';

export const FacultyLabHistory: React.FC = () => {
  const { currentUser, users, subjects, fetchLabHistory } = useApp();

  const assignedBatches = useMemo(
    () => currentUser?.assignedBatches || [],
    [currentUser?.assignedBatches]
  );

  const [selectedCohortKey, setSelectedCohortKey] = useState<string>('all');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('all');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('all');
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<
    'all' | StudentLabHistoryRecord['status']
  >('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [records, setRecords] = useState<StudentLabHistoryRecord[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const cohortStudents = useMemo(() => {
    const allStudents = users.filter((u) => u.role === 'student');
    const assignedOnly =
      currentUser?.role === 'admin' || assignedBatches.length === 0
        ? allStudents
        : allStudents.filter((st) =>
            assignedBatches.some(
              (ab) =>
                ab.semester === (st.semester || st.currentSemester || 5) &&
                ab.batch === (st.batch || 'Batch A')
            )
          );

    if (selectedCohortKey === 'all') {
      return assignedOnly.sort((a, b) => (a.usn || '').localeCompare(b.usn || ''));
    }
    const [semStr, batchStr] = selectedCohortKey.split('::');
    const sem = Number(semStr);
    return assignedOnly
      .filter(
        (st) =>
          (st.semester || st.currentSemester || 5) === sem &&
          (st.batch || 'Batch A') === batchStr
      )
      .sort((a, b) => (a.usn || '').localeCompare(b.usn || ''));
  }, [users, currentUser?.role, assignedBatches, selectedCohortKey]);

  const subjectOptions = useMemo(() => {
    if (currentUser?.role === 'admin' || assignedBatches.length === 0) return subjects;
    const allowedIds = new Set(assignedBatches.map((ab) => ab.subjectId));
    return subjects.filter((s) => allowedIds.has(s.id));
  }, [subjects, assignedBatches, currentUser?.role]);

  const loadHistory = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    const [semStr, batchStr] =
      selectedCohortKey === 'all' ? ['', ''] : selectedCohortKey.split('::');
    const res = await fetchLabHistory({
      semester: semStr ? Number(semStr) : undefined,
      batch: batchStr || undefined,
      subjectId: selectedSubjectId !== 'all' ? selectedSubjectId : undefined,
      studentId: selectedStudentId !== 'all' ? selectedStudentId : undefined,
      date: selectedDate || undefined,
      status: selectedStatus !== 'all' ? selectedStatus : undefined,
    });
    if (!res.ok) {
      setLoadError(res.error || 'Failed to load student lab history.');
      setRecords([]);
    } else {
      setRecords(res.records || []);
    }
    setIsLoading(false);
  }, [
    fetchLabHistory,
    selectedCohortKey,
    selectedSubjectId,
    selectedStudentId,
    selectedDate,
    selectedStatus,
  ]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((r) => {
      if (!q) return true;
      return (
        r.studentName.toLowerCase().includes(q) ||
        r.usn.toLowerCase().includes(q) ||
        r.experimentName.toLowerCase().includes(q) ||
        r.subjectCode.toLowerCase().includes(q) ||
        r.labName.toLowerCase().includes(q)
      );
    });
  }, [records, searchQuery]);

  const completedCount = filteredRecords.filter((r) => r.status === 'Completed').length;
  const pendingCount = filteredRecords.filter((r) => r.status === 'Pending').length;
  const missedCount = filteredRecords.filter((r) => r.status === 'Missed').length;

  const selectedStudentObj =
    selectedStudentId !== 'all'
      ? cohortStudents.find((s) => s.id === selectedStudentId) || null
      : null;

  const handleDownloadBatchPDF = () => {
    const label =
      selectedCohortKey === 'all'
        ? 'All Assigned Batches'
        : selectedCohortKey.replace('::', ' ');
    downloadLabHistoryPDF(
      filteredRecords,
      `Daily Batch Lab History Report · ${label}${selectedDate ? ` · ${selectedDate}` : ''}`,
      currentUser,
      `Batch_Lab_History_${label.replace(/\s+/g, '_')}`
    );
  };

  const handleDownloadBatchExcel = () => {
    const label =
      selectedCohortKey === 'all'
        ? 'All Assigned Batches'
        : selectedCohortKey.replace('::', ' ');
    void downloadLabHistoryExcel(
      filteredRecords,
      `Daily Batch Lab History Report · ${label}${selectedDate ? ` · ${selectedDate}` : ''}`,
      currentUser,
      `Batch_Lab_History_${label.replace(/\s+/g, '_')}`
    );
  };

  const handleDownloadStudentPDF = (studentId: string) => {
    const studentRows = filteredRecords.filter((r) => r.studentId === studentId);
    const st = studentRows[0];
    downloadLabHistoryPDF(
      studentRows,
      `Individual Student Lab Report · ${st?.studentName || ''} (${st?.usn || studentId})`,
      currentUser,
      `Student_Lab_Report_${st?.usn || studentId}`
    );
  };

  const handleDownloadStudentExcel = (studentId: string) => {
    const studentRows = filteredRecords.filter((r) => r.studentId === studentId);
    const st = studentRows[0];
    void downloadLabHistoryExcel(
      studentRows,
      `Individual Student Lab Report · ${st?.studentName || ''} (${st?.usn || studentId})`,
      currentUser,
      `Student_Lab_Report_${st?.usn || studentId}`
    );
  };

  const renderStatusBadge = (status: StudentLabHistoryRecord['status']) => {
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

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header & Report Downloads */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <History className="w-5 h-5 text-blue-600" />
            <span>Student Lab History</span>
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Track assigned student lab completion, pending and missed sessions, marks, and export individual or daily batch reports
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadHistory()}
            className="px-3 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 flex items-center gap-1.5 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          {selectedStudentObj && filteredRecords.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => handleDownloadStudentPDF(selectedStudentObj.id)}
                className="px-3 py-2 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Student PDF ({selectedStudentObj.usn})</span>
              </button>
              <button
                type="button"
                onClick={() => handleDownloadStudentExcel(selectedStudentObj.id)}
                className="px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Student Excel</span>
              </button>
            </>
          )}

          <button
            type="button"
            disabled={filteredRecords.length === 0}
            onClick={handleDownloadBatchPDF}
            className="px-3 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
          >
            <FileText className="w-3.5 h-3.5 text-rose-600" />
            <span>Batch Report PDF</span>
          </button>

          <button
            type="button"
            disabled={filteredRecords.length === 0}
            onClick={handleDownloadBatchExcel}
            className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Batch Report Excel</span>
          </button>
        </div>
      </div>

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <span className="text-xs text-slate-600">Total History Records</span>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {filteredRecords.length}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <span className="text-xs text-slate-600">Completed</span>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-600">
            {completedCount}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <span className="text-xs text-slate-600">Pending</span>
          <div className="text-2xl font-bold font-mono tabular-nums text-amber-600">
            {pendingCount}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <span className="text-xs text-slate-600">Missed</span>
          <div className="text-2xl font-bold font-mono tabular-nums text-rose-600">
            {missedCount}
          </div>
        </div>
      </div>

      {/* Multi-Filter Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="text-[11px] font-medium text-slate-600 block mb-1">
              Batch
            </label>
            <select
              value={selectedCohortKey}
              onChange={(e) => {
                setSelectedCohortKey(e.target.value);
                setSelectedStudentId('all');
              }}
              className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-hidden focus:border-blue-500"
            >
              <option value="all">All Assigned Batches</option>
              {assignedBatches.map((ab) => (
                <option key={`${ab.semester}::${ab.batch}`} value={`${ab.semester}::${ab.batch}`}>
                  Semester {ab.semester} · {ab.batch}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-medium text-slate-600 block mb-1">
              Student (Student-Wise)
            </label>
            <select
              value={selectedStudentId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-hidden focus:border-blue-500"
            >
              <option value="all">All Assigned Students ({cohortStudents.length})</option>
              {cohortStudents.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.usn} · {st.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-medium text-slate-600 block mb-1">
              Subject
            </label>
            <select
              value={selectedSubjectId}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-hidden focus:border-blue-500"
            >
              <option value="all">All Assigned Subjects</option>
              {subjectOptions.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.code} · {sub.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-medium text-slate-600 block mb-1">
              Date
            </label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-900 focus:outline-hidden focus:border-blue-500"
            />
          </div>

          <div>
            <label className="text-[11px] font-medium text-slate-600 block mb-1">
              Status
            </label>
            <select
              value={selectedStatus}
              onChange={(e) =>
                setSelectedStatus(e.target.value as 'all' | StudentLabHistoryRecord['status'])
              }
              className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-hidden focus:border-blue-500"
            >
              <option value="all">All Statuses</option>
              <option value="Completed">Completed</option>
              <option value="Pending">Pending</option>
              <option value="Missed">Missed</option>
            </select>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <div className="relative max-w-md w-full">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search student name, USN, experiment, or subject..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-hidden focus:border-blue-500"
            />
          </div>
          {(selectedCohortKey !== 'all' ||
            selectedStudentId !== 'all' ||
            selectedSubjectId !== 'all' ||
            selectedDate ||
            selectedStatus !== 'all' ||
            searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setSelectedCohortKey('all');
                setSelectedStudentId('all');
                setSelectedSubjectId('all');
                setSelectedDate('');
                setSelectedStatus('all');
                setSearchQuery('');
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 self-start sm:self-auto"
            >
              Clear All Filters
            </button>
          )}
        </div>
      </div>

      {loadError && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
          {loadError}
        </div>
      )}

      {/* Records Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {isLoading && filteredRecords.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            Loading student laboratory history records...
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="p-12 text-center space-y-1.5">
            <History className="w-7 h-7 text-slate-300 mx-auto" />
            <p className="text-sm font-semibold text-slate-800">No lab history available yet.</p>
            <p className="text-xs text-slate-500">
              Lab history records are saved automatically whenever your batch starts or completes a lab session.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-mono text-slate-600">
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">Date</th>
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">USN</th>
                  <th className="py-3 px-4 font-semibold">Student Name</th>
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">Batch</th>
                  <th className="py-3 px-4 font-semibold">Subject</th>
                  <th className="py-3 px-4 font-semibold">Experiment</th>
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">Start / Done</th>
                  <th className="py-3 px-4 font-semibold text-center">Status</th>
                  <th className="py-3 px-4 font-semibold text-right whitespace-nowrap">Marks</th>
                  <th className="py-3 px-4 font-semibold text-right">Student Report</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRecords.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {rec.labDate}
                    </td>
                    <td className="py-2.5 px-4 font-mono font-bold text-blue-700 whitespace-nowrap">
                      {rec.usn}
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-slate-900">
                      {rec.studentName}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-700 whitespace-nowrap">
                      Sem {rec.semesterNumber} · {rec.batch}
                    </td>
                    <td className="py-2.5 px-4">
                      <span className="font-mono font-semibold text-slate-800">{rec.subjectCode}</span>
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="font-medium text-slate-900 max-w-[220px] truncate" title={rec.experimentName}>
                        {rec.experimentName}
                      </div>
                      <div className="text-[10px] text-slate-500 max-w-[220px] truncate" title={rec.labName}>
                        {rec.labName}
                      </div>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[11px] text-slate-600 whitespace-nowrap tabular-nums">
                      <div>{rec.startTime ? formatTimestampTime(rec.startTime) : '—'}</div>
                      <div className="text-slate-400">
                        {rec.completionTime ? formatTimestampTime(rec.completionTime) : '—'}
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-center whitespace-nowrap">
                      {renderStatusBadge(rec.status)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono font-bold tabular-nums whitespace-nowrap">
                      {rec.marks !== null && rec.marks !== undefined ? (
                        <span className="text-slate-900">
                          {rec.marks}{' '}
                          <span className="font-normal text-slate-400">/ {rec.maxMarks}</span>
                        </span>
                      ) : (
                        <span className="text-slate-400 font-normal">Pending</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleDownloadStudentPDF(rec.studentId)}
                          className="px-2 py-1 rounded bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 text-[10px] font-semibold"
                          title="Download Individual Student Lab Report PDF"
                        >
                          PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadStudentExcel(rec.studentId)}
                          className="px-2 py-1 rounded bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 text-[10px] font-semibold"
                          title="Download Individual Student Lab Report Excel"
                        >
                          XLSX
                        </button>
                      </div>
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
