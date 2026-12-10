import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { COLLEGE_CONFIG } from '../../constants/college';
import type {
  BatchName,
  DailyLabActivityReport,
  DailyLabBatchSummary,
  LabSession,
} from '../../types';
import {
  downloadAllIndividualReportsExcel,
  downloadAllIndividualReportsPDF,
  downloadBatchSummaryExcel,
  downloadBatchSummaryPDF,
  downloadIndividualReportExcel,
  downloadIndividualReportPDF,
  formatDurationSeconds,
  formatTimestampTime,
} from '../../utils/dailyReportExport';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Layers,
  Lock,
  RefreshCw,
  Search,
  Terminal,
  Users,
  X,
} from 'lucide-react';

function todayDateStr(): string {
  return new Date().toISOString().split('T')[0];
}

export const DailyLabActivityReportView: React.FC = () => {
  const {
    currentUser,
    subjects,
    semesters,
    fetchDailyLabActivityReports,
    setActiveNavTab,
  } = useApp();

  const isAdmin = currentUser?.role === 'admin';
  const assignedBatches = useMemo(
    () => currentUser?.assignedBatches || [],
    [currentUser?.assignedBatches]
  );

  // Scoped selectable semesters/batches/subjects for the faculty member (or all for admin)
  const allowedSemesters = useMemo(() => {
    if (isAdmin) {
      return semesters.map((s) => s.number).sort((a, b) => a - b);
    }
    return Array.from(new Set(assignedBatches.map((ab) => ab.semester))).sort((a, b) => a - b);
  }, [isAdmin, semesters, assignedBatches]);

  const [selectedSemester, setSelectedSemester] = useState<number>(
    allowedSemesters[0] || 5
  );

  const allowedBatchesForSem = useMemo(() => {
    if (isAdmin) {
      return ['Batch A', 'Batch B', 'Batch C'] as BatchName[];
    }
    return Array.from(
      new Set(
        assignedBatches
          .filter((ab) => ab.semester === selectedSemester)
          .map((ab) => ab.batch)
      )
    ) as BatchName[];
  }, [isAdmin, assignedBatches, selectedSemester]);

  const [selectedBatch, setSelectedBatch] = useState<BatchName>(
    allowedBatchesForSem[0] || 'Batch A'
  );

  const allowedSubjectsForCohort = useMemo(() => {
    if (isAdmin) {
      return subjects.filter((s) => s.semesterNumber === selectedSemester);
    }
    const assignedSubIds = new Set(
      assignedBatches
        .filter((ab) => ab.semester === selectedSemester && ab.batch === selectedBatch)
        .map((ab) => ab.subjectId)
    );
    return subjects.filter((s) => assignedSubIds.has(s.id));
  }, [isAdmin, assignedBatches, selectedSemester, selectedBatch, subjects]);

  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    allowedSubjectsForCohort[0]?.id || ''
  );
  const [selectedDate, setSelectedDate] = useState<string>(todayDateStr());
  const [selectedLabSessionId, setSelectedLabSessionId] = useState<string>('all');

  // Keep selections valid when cohort changes
  useEffect(() => {
    if (allowedSemesters.length > 0 && !allowedSemesters.includes(selectedSemester)) {
      setSelectedSemester(allowedSemesters[0]);
    }
  }, [allowedSemesters, selectedSemester]);

  useEffect(() => {
    if (allowedBatchesForSem.length > 0 && !allowedBatchesForSem.includes(selectedBatch)) {
      setSelectedBatch(allowedBatchesForSem[0]);
    }
  }, [allowedBatchesForSem, selectedBatch]);

  useEffect(() => {
    if (
      allowedSubjectsForCohort.length > 0 &&
      !allowedSubjectsForCohort.some((s) => s.id === selectedSubjectId)
    ) {
      setSelectedSubjectId(allowedSubjectsForCohort[0].id);
    } else if (allowedSubjectsForCohort.length === 0) {
      setSelectedSubjectId('');
    }
  }, [allowedSubjectsForCohort, selectedSubjectId]);

  // Report State
  const [reports, setReports] = useState<DailyLabActivityReport[]>([]);
  const [summary, setSummary] = useState<DailyLabBatchSummary | null>(null);
  const [sessionOptions, setSessionOptions] = useState<LabSession[]>([]);
  const [availableDates, setAvailableDates] = useState<string[]>([todayDateStr()]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Table Filters & Modal
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'active_runs' | 'correct_achieved' | 'pending' | 'absent'
  >('all');
  const [inspectedReport, setInspectedReport] = useState<DailyLabActivityReport | null>(null);
  const [isExporting, setIsExporting] = useState<string | null>(null);

  const hasPermission =
    currentUser?.role === 'admin' ||
    (currentUser?.role === 'teacher' && currentUser.canAccessDailyReports !== false);

  const loadReports = useCallback(async () => {
    if (!hasPermission || !selectedSubjectId) return;
    setIsLoading(true);
    setErrorMsg(null);
    const res = await fetchDailyLabActivityReports({
      semester: selectedSemester,
      batch: selectedBatch,
      subjectId: selectedSubjectId,
      date: selectedDate,
      labSessionId: selectedLabSessionId,
    });
    setIsLoading(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Unable to load Daily Lab Activity Reports.');
      setReports([]);
      setSummary(null);
      return;
    }
    setReports(res.reports || []);
    setSummary(res.summary || null);
    setSessionOptions(res.labSessions || []);
    if (res.availableDates && res.availableDates.length > 0) {
      setAvailableDates(res.availableDates);
    }
  }, [
    hasPermission,
    selectedSemester,
    selectedBatch,
    selectedSubjectId,
    selectedDate,
    selectedLabSessionId,
    fetchDailyLabActivityReports,
  ]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const filteredReports = useMemo(() => {
    return reports.filter((r) => {
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        r.studentName.toLowerCase().includes(q) ||
        r.usn.toLowerCase().includes(q);
      if (!matchesSearch) return false;
      if (statusFilter === 'active_runs') return r.totalRunAttempts > 0 || r.activeCodingTimeSeconds > 0;
      if (statusFilter === 'correct_achieved') return r.firstCorrectRunNumber !== null;
      if (statusFilter === 'pending') return r.pendingQuestions.length > 0;
      if (statusFilter === 'absent')
        return r.attendanceStatus === 'Regular Absent' || r.performanceStatus === 'Absent';
      return true;
    });
  }, [reports, searchQuery, statusFilter]);

  const handleBatchExport = async (
    kind: 'summary-pdf' | 'summary-excel' | 'all-pdf' | 'all-excel'
  ) => {
    if (!summary || reports.length === 0) return;
    setIsExporting(kind);
    try {
      if (kind === 'summary-pdf') {
        downloadBatchSummaryPDF(reports, summary, currentUser);
      } else if (kind === 'summary-excel') {
        await downloadBatchSummaryExcel(reports, summary, currentUser);
      } else if (kind === 'all-pdf') {
        downloadAllIndividualReportsPDF(reports, summary, currentUser);
      } else {
        await downloadAllIndividualReportsExcel(reports, summary, currentUser);
      }
    } finally {
      setIsExporting(null);
    }
  };

  if (currentUser?.role === 'student') {
    return null;
  }

  if (!hasPermission) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <div className="bg-white border border-rose-200 rounded-2xl p-8 text-center space-y-3">
          <Lock className="w-8 h-8 text-rose-600 mx-auto" />
          <h1 className="text-lg font-bold text-slate-900">
            Daily Lab Activity Report Access Restricted
          </h1>
          <p className="text-xs text-slate-600 max-w-md mx-auto">
            Your administrator has currently disabled Daily Lab Activity Report permissions for your faculty account. Contact the System Administrator to re-enable access.
          </p>
        </div>
      </div>
    );
  }

  if (!isAdmin && assignedBatches.length === 0) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-3">
          <Users className="w-8 h-8 text-blue-600 mx-auto" />
          <h1 className="text-lg font-bold text-slate-900">No Assigned Subjects or Batches</h1>
          <p className="text-xs text-slate-600 max-w-md mx-auto">
            Daily Lab Activity Reports are scoped to your assigned subjects and student batches. Assign a batch on your Faculty Dashboard or ask the Administrator to assign cohorts.
          </p>
          <button
            type="button"
            onClick={() => setActiveNavTab('dashboard')}
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
          >
            Go to Faculty Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header & Top Exports */}
      <header className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-blue-700">
            Faculty Analytics · {COLLEGE_CONFIG.shortName}
          </div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            DAILY LAB ACTIVITY REPORT
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Automatic date-wise individual coding reports for your assigned subjects &amp; cohorts ({currentUser?.name})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadReports()}
            disabled={isLoading}
            className="py-2 px-3 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 flex items-center gap-1.5 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => void handleBatchExport('summary-pdf')}
            disabled={!summary || reports.length === 0 || Boolean(isExporting)}
            className="py-2 px-3 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800 flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5 text-rose-600" />
            <span>Batch Summary PDF</span>
          </button>

          <button
            type="button"
            onClick={() => void handleBatchExport('summary-excel')}
            disabled={!summary || reports.length === 0 || Boolean(isExporting)}
            className="py-2 px-3 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800 flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            <span>Batch Summary Excel</span>
          </button>

          <button
            type="button"
            onClick={() => void handleBatchExport('all-pdf')}
            disabled={!summary || reports.length === 0 || Boolean(isExporting)}
            className="py-2 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>
              {isExporting === 'all-pdf'
                ? 'Generating PDF...'
                : `All Individual PDF (${reports.length})`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void handleBatchExport('all-excel')}
            disabled={!summary || reports.length === 0 || Boolean(isExporting)}
            className="py-2 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>
              {isExporting === 'all-excel'
                ? 'Generating Excel...'
                : `All Individual Excel (${reports.length})`}
            </span>
          </button>
        </div>
      </header>

      {/* Filter Bar */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-[11px] font-mono font-semibold text-slate-600 mb-1">
              Semester
            </label>
            <select
              value={selectedSemester}
              onChange={(e) => setSelectedSemester(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-900 focus:outline-hidden focus:border-blue-500"
            >
              {allowedSemesters.map((sem) => (
                <option key={sem} value={sem}>
                  Semester {sem}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-mono font-semibold text-slate-600 mb-1">
              Batch
            </label>
            <select
              value={selectedBatch}
              onChange={(e) => setSelectedBatch(e.target.value as BatchName)}
              className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-900 focus:outline-hidden focus:border-blue-500"
            >
              {allowedBatchesForSem.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label className="block text-[11px] font-mono font-semibold text-slate-600 mb-1">
              Subject &amp; Lab Session
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                value={selectedSubjectId}
                onChange={(e) => {
                  setSelectedSubjectId(e.target.value);
                  setSelectedLabSessionId('all');
                }}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-hidden focus:border-blue-500"
              >
                {allowedSubjectsForCohort.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.code}: {sub.name}
                  </option>
                ))}
              </select>

              <select
                value={selectedLabSessionId}
                onChange={(e) => setSelectedLabSessionId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-hidden focus:border-blue-500"
              >
                <option value="all">All / Latest Lab on Date</option>
                {sessionOptions.map((ls) => (
                  <option key={ls.id} value={ls.id}>
                    {ls.title} ({ls.startDate})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-mono font-semibold text-slate-600 mb-1">
              Lab Date
            </label>
            <div className="relative">
              <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full pl-8 pr-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-900 focus:outline-hidden focus:border-blue-500"
              />
            </div>
          </div>
        </div>

        {/* Recorded Historical Dates Quick Picker */}
        {availableDates.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 text-[11px]">
            <span className="font-mono text-slate-500 mr-1">Recorded Dates:</span>
            {availableDates.slice(0, 8).map((dt) => (
              <button
                key={dt}
                type="button"
                onClick={() => setSelectedDate(dt)}
                className={`px-2 py-0.5 rounded font-mono transition-colors ${
                  selectedDate === dt
                    ? 'bg-blue-600 text-white font-semibold'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                {dt}
              </button>
            ))}
          </div>
        )}
      </section>

      {errorMsg && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 flex items-center gap-2.5 text-xs text-rose-800">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Batch Summary KPIs */}
      {summary && (
        <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
            <div className="text-[11px] text-slate-500 flex items-center justify-between">
              <span>Individual Reports</span>
              <Users className="w-3.5 h-3.5 text-blue-600" />
            </div>
            <div className="text-xl font-bold font-mono tabular-nums text-slate-900">
              {summary.totalStudents}
            </div>
            <div className="text-[11px] text-slate-500 tabular-nums">
              {summary.presentOrActiveStudents} Active · {summary.absentStudents} Absent
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
            <div className="text-[11px] text-slate-500 flex items-center justify-between">
              <span>Avg Active Coding</span>
              <Clock className="w-3.5 h-3.5 text-emerald-600" />
            </div>
            <div className="text-xl font-bold font-mono tabular-nums text-emerald-700">
              {summary.averageActiveMinutes}m
            </div>
            <div className="text-[11px] text-slate-500 tabular-nums">
              Avg Idle: {summary.averageIdleMinutes}m
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
            <div className="text-[11px] text-slate-500 flex items-center justify-between">
              <span>Avg Typing / Editing</span>
              <Terminal className="w-3.5 h-3.5 text-indigo-600" />
            </div>
            <div className="text-xl font-bold font-mono tabular-nums text-slate-900">
              {summary.averageTypingMinutes}m
            </div>
            <div className="text-[11px] text-slate-500 tabular-nums">
              Verified editor focus
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
            <div className="text-[11px] text-slate-500 flex items-center justify-between">
              <span>Total RUN Attempts</span>
              <Layers className="w-3.5 h-3.5 text-blue-600" />
            </div>
            <div className="text-xl font-bold font-mono tabular-nums text-slate-900">
              {summary.totalRunAttempts}
            </div>
            <div className="text-[11px] text-slate-500 tabular-nums">
              Across cohort students
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
            <div className="text-[11px] text-slate-500 flex items-center justify-between">
              <span>Avg 1st Correct Run</span>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            </div>
            <div className="text-xl font-bold font-mono tabular-nums text-slate-900">
              {summary.averageFirstCorrectRun !== null
                ? `#${summary.averageFirstCorrectRun}`
                : '—'}
            </div>
            <div className="text-[11px] text-slate-500 tabular-nums">
              {summary.completedStudents}/{summary.totalStudents} completed
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
            <div className="text-[11px] text-slate-500 flex items-center justify-between">
              <span>Batch Average Marks</span>
              <FileText className="w-3.5 h-3.5 text-blue-600" />
            </div>
            <div className="text-xl font-bold font-mono tabular-nums text-slate-900">
              {summary.averageMarks !== null ? `${summary.averageMarks} / 30` : 'Pending'}
            </div>
            <div className="text-[11px] text-slate-500 tabular-nums">
              {summary.highestMarks !== null ? `Highest: ${summary.highestMarks}/30` : 'Awaiting grading'}
            </div>
          </div>
        </section>
      )}

      {/* Search + Status Filters */}
      <section className="bg-white border border-slate-200 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search student by Name or USN..."
            className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-900 focus:outline-hidden focus:border-blue-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: `All (${reports.length})` },
              { id: 'active_runs', label: 'Recorded Activity' },
              { id: 'correct_achieved', label: 'Correct Output' },
              { id: 'pending', label: 'Pending Questions' },
              { id: 'absent', label: 'Absent' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-mono font-medium transition-colors ${
                statusFilter === f.id
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:text-slate-900'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </section>

      {/* Individual Student Reports Data Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="text-xs font-semibold text-slate-900">
            Separate Individual Student Reports · Sem {selectedSemester} {selectedBatch} ({filteredReports.length} of {reports.length})
          </div>
          <div className="text-[11px] font-mono text-slate-500">
            {summary?.subjectCode} · {selectedDate}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-mono uppercase tracking-wider text-slate-600">
                <th className="py-3 px-3.5">USN &amp; Student</th>
                <th className="py-3 px-3">Login / Logout</th>
                <th className="py-3 px-3 text-right">Active / Idle</th>
                <th className="py-3 px-3 text-right">Typing</th>
                <th className="py-3 px-3 text-right">Written / Mod</th>
                <th className="py-3 px-3 text-right">RUNs</th>
                <th className="py-3 px-3 text-center">1st Correct Run #</th>
                <th className="py-3 px-3 text-center">Done / Pending</th>
                <th className="py-3 px-3 text-right">Marks (/30)</th>
                <th className="py-3 px-3">Performance</th>
                <th className="py-3 px-3.5 text-right">Individual Report</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
              {isLoading ? (
                <tr>
                  <td colSpan={11} className="py-10 px-4 text-center font-sans text-xs text-slate-500">
                    Loading real student activity logs for {selectedDate}...
                  </td>
                </tr>
              ) : filteredReports.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-10 px-4 text-center font-sans text-xs text-slate-500">
                    {reports.length === 0
                      ? `No students enrolled in Semester ${selectedSemester} ${selectedBatch}. Enroll students or select another assigned cohort.`
                      : 'No student reports match your current filter.'}
                  </td>
                </tr>
              ) : (
                filteredReports.map((rep) => (
                  <tr key={rep.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-3.5">
                      <div className="font-sans font-bold text-slate-900">{rep.studentName}</div>
                      <div className="text-[11px] font-bold text-blue-600">{rep.usn}</div>
                    </td>
                    <td className="py-3 px-3 text-slate-600 tabular-nums">
                      <div>In: {formatTimestampTime(rep.loginTime)}</div>
                      <div className="text-[10px] text-slate-500">
                        Out: {formatTimestampTime(rep.logoutTime)}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums">
                      <div className="text-emerald-700 font-semibold">
                        {formatDurationSeconds(rep.activeCodingTimeSeconds)}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        Idle: {formatDurationSeconds(rep.idleTimeSeconds)}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums text-slate-700">
                      {formatDurationSeconds(rep.typingEditingTimeSeconds)}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums text-slate-700">
                      {rep.programsWrittenCount}W / {rep.programsModifiedCount}M
                      <div className="text-[10px] text-slate-400">{rep.codeModificationEvents} edits</div>
                    </td>
                    <td className="py-3 px-3 text-right font-bold tabular-nums text-slate-900">
                      {rep.totalRunAttempts}
                      {rep.failedCompilations > 0 && (
                        <div className="text-[10px] font-normal text-rose-600">
                          {rep.failedCompilations} err
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-center tabular-nums">
                      {rep.firstCorrectRunNumber !== null ? (
                        <span className="inline-block px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
                          Run #{rep.firstCorrectRunNumber}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-center tabular-nums">
                      <span className="text-emerald-700 font-bold">
                        {rep.completedQuestions.length}
                      </span>
                      <span className="text-slate-400"> / </span>
                      <span className="text-amber-700 font-semibold">
                        {rep.pendingQuestions.length}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-bold tabular-nums text-slate-900">
                      {rep.finalMarks !== null ? `${rep.finalMarks}/${rep.maxMarks}` : 'Pending'}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`inline-block px-2 py-0.5 rounded border text-[10px] font-bold ${
                          rep.performanceStatus === 'Excellent'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : rep.performanceStatus === 'Good'
                            ? 'bg-blue-50 text-blue-700 border-blue-200'
                            : rep.performanceStatus === 'Absent'
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : rep.performanceStatus === 'Needs Improvement'
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : 'bg-slate-50 text-slate-600 border-slate-200'
                        }`}
                      >
                        {rep.performanceStatus}
                      </span>
                    </td>
                    <td className="py-3 px-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setInspectedReport(rep)}
                          className="px-2 py-1 rounded bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 font-sans font-semibold text-[11px] flex items-center gap-1"
                          title="View Complete Individual Report"
                        >
                          <Eye className="w-3 h-3" />
                          <span>View</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadIndividualReportPDF(rep, currentUser)}
                          className="p-1.5 rounded bg-slate-100 hover:bg-rose-50 text-slate-700 hover:text-rose-700 border border-slate-200"
                          title="Download Individual PDF Report"
                        >
                          <FileText className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void downloadIndividualReportExcel(rep, currentUser)}
                          className="p-1.5 rounded bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 border border-slate-200"
                          title="Download Individual Excel Report"
                        >
                          <FileSpreadsheet className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Detailed Individual Student Report Modal */}
      {inspectedReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-5xl max-h-[92vh] bg-white border border-slate-200 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
              <div>
                <div className="text-[10px] font-mono font-bold uppercase text-blue-700">
                  Individual Daily Lab Activity Report · {inspectedReport.labDate}
                </div>
                <h2 className="text-base font-bold text-slate-900">
                  {inspectedReport.studentName} ({inspectedReport.usn}) — Sem {inspectedReport.semesterNumber} · {inspectedReport.batch}
                </h2>
                <p className="text-xs text-slate-600">
                  {inspectedReport.subjectCode}: {inspectedReport.subjectName} · Lab: {inspectedReport.labName}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => downloadIndividualReportPDF(inspectedReport, currentUser)}
                  className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => void downloadIndividualReportExcel(inspectedReport, currentUser)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInspectedReport(null)}
                  className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-slate-900"
                  aria-label="Close report"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-6 text-xs">
              {/* Session Timing & Effort Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="text-[11px] text-slate-500">Login / Logout Time</div>
                  <div className="font-mono font-bold text-slate-900 tabular-nums">
                    {formatTimestampTime(inspectedReport.loginTime)}
                  </div>
                  <div className="font-mono text-[11px] text-slate-600 tabular-nums">
                    Out: {formatTimestampTime(inspectedReport.logoutTime)}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="text-[11px] text-slate-500">Active / Idle / Typing</div>
                  <div className="font-mono font-bold text-emerald-700 tabular-nums">
                    Active: {formatDurationSeconds(inspectedReport.activeCodingTimeSeconds)}
                  </div>
                  <div className="font-mono text-[11px] text-slate-600 tabular-nums">
                    Idle: {formatDurationSeconds(inspectedReport.idleTimeSeconds)} · Typing: {formatDurationSeconds(inspectedReport.typingEditingTimeSeconds)}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="text-[11px] text-slate-500">RUN Attempts &amp; 1st Correct</div>
                  <div className="font-mono font-bold text-slate-900 tabular-nums">
                    {inspectedReport.totalRunAttempts} Total Runs
                  </div>
                  <div className="font-mono text-[11px] text-emerald-700 font-semibold tabular-nums">
                    {inspectedReport.firstCorrectRunNumber !== null
                      ? `1st Correct: Run #${inspectedReport.firstCorrectRunNumber}`
                      : 'Correct output not reached yet'}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="text-[11px] text-slate-500">Final Marks &amp; Performance</div>
                  <div className="font-mono font-bold text-blue-700 text-base tabular-nums">
                    {inspectedReport.finalMarks !== null
                      ? `${inspectedReport.finalMarks} / ${inspectedReport.maxMarks}`
                      : 'Pending'}
                  </div>
                  <div className="font-mono text-[11px] text-slate-600 tabular-nums">
                    {inspectedReport.performanceStatus} · Cond {inspectedReport.conductionMarks}/18 + Rec {inspectedReport.recordMarks}/7 + {inspectedReport.selectedActivityType === 'viva' ? 'Viva' : 'Quiz'} {inspectedReport.vivaOrQuizMarks}/5
                  </div>
                </div>
              </div>

              {/* Programs Written/Modified & Questions Progress */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="border border-emerald-200 rounded-xl p-4 bg-emerald-50/40 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-emerald-900">
                      Questions Completed ({inspectedReport.completedQuestions.length})
                    </h3>
                    <span className="font-mono text-[11px] text-emerald-700 tabular-nums">
                      Programs Written: {inspectedReport.programsWrittenCount}
                    </span>
                  </div>
                  {inspectedReport.completedQuestions.length === 0 ? (
                    <p className="text-slate-500">No lab questions completed on this date yet.</p>
                  ) : (
                    <ul className="space-y-1.5">
                      {inspectedReport.completedQuestions.map((q) => (
                        <li
                          key={q.experimentId}
                          className="p-2 rounded-lg bg-white border border-emerald-200 flex items-center justify-between gap-2"
                        >
                          <span className="font-medium text-slate-800">
                            Exp #{q.experimentNumber}: {q.experimentTitle}
                          </span>
                          <span className="font-mono text-[11px] text-emerald-700 shrink-0 tabular-nums">
                            {q.firstCorrectRunNumber ? `Run #${q.firstCorrectRunNumber}` : `${q.runAttempts} runs`}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="border border-amber-200 rounded-xl p-4 bg-amber-50/40 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-amber-900">
                      Questions Pending ({inspectedReport.pendingQuestions.length})
                    </h3>
                    <span className="font-mono text-[11px] text-amber-800 tabular-nums">
                      Modified Programs: {inspectedReport.programsModifiedCount} ({inspectedReport.codeModificationEvents} edits)
                    </span>
                  </div>
                  {inspectedReport.pendingQuestions.length === 0 ? (
                    <p className="text-emerald-700 font-medium">All subject lab questions completed!</p>
                  ) : (
                    <ul className="space-y-1.5">
                      {inspectedReport.pendingQuestions.map((q) => (
                        <li
                          key={q.experimentId}
                          className="p-2 rounded-lg bg-white border border-amber-200 flex items-center justify-between gap-2"
                        >
                          <span className="font-medium text-slate-800">
                            Exp #{q.experimentNumber}: {q.experimentTitle}
                          </span>
                          <span className="font-mono text-[11px] text-amber-800 shrink-0 tabular-nums">
                            {q.status} ({q.runAttempts} runs)
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* Chronological Run-by-Run Execution & Error Log */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                  <h3 className="font-bold text-slate-900">
                    Run-by-Run Execution Results &amp; Error Log ({inspectedReport.executionHistory.length} runs)
                  </h3>
                  <span className="font-mono text-[11px] text-slate-600 tabular-nums">
                    Passed Compiles: {inspectedReport.successfulCompilations} · Failed: {inspectedReport.failedCompilations}
                  </span>
                </div>

                <div className="overflow-x-auto max-h-72 overflow-y-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-mono uppercase text-slate-600 sticky top-0">
                      <tr>
                        <th className="py-2.5 px-3">Run #</th>
                        <th className="py-2.5 px-3">Time</th>
                        <th className="py-2.5 px-3">Type</th>
                        <th className="py-2.5 px-3">Question</th>
                        <th className="py-2.5 px-3">Result</th>
                        <th className="py-2.5 px-3">Error / Output Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                      {inspectedReport.executionHistory.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-8 text-center font-sans text-slate-500">
                            No RUN or Submit executions recorded during this session yet.
                          </td>
                        </tr>
                      ) : (
                        inspectedReport.executionHistory.map((run) => {
                          const isFirstCorrect =
                            run.isCorrectOutput &&
                            run.runNumber === inspectedReport.firstCorrectRunNumber;
                          return (
                            <tr
                              key={run.id}
                              className={isFirstCorrect ? 'bg-emerald-50/70' : 'hover:bg-slate-50'}
                            >
                              <td className="py-2.5 px-3 font-bold tabular-nums text-slate-900">
                                #{run.runNumber}
                                {isFirstCorrect && (
                                  <span className="ml-1.5 text-[10px] text-emerald-700 font-bold">
                                    1st Correct
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 text-slate-600 tabular-nums">
                                {formatTimestampTime(run.timestamp)}
                              </td>
                              <td className="py-2.5 px-3 uppercase text-slate-700">
                                {run.actionType} ({run.language})
                              </td>
                              <td className="py-2.5 px-3 font-sans text-slate-800 max-w-[180px] truncate">
                                {run.experimentTitle}
                              </td>
                              <td className="py-2.5 px-3">
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                                    run.isCorrectOutput || run.status === 'Accepted'
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                      : run.status === 'Executed'
                                      ? 'bg-blue-50 text-blue-700 border-blue-200'
                                      : 'bg-rose-50 text-rose-700 border-rose-200'
                                  }`}
                                >
                                  {run.status}
                                  {run.totalTestCases !== undefined
                                    ? ` (${run.testCasesPassed ?? 0}/${run.totalTestCases})`
                                    : ''}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-slate-700 max-w-xs break-words">
                                {run.errorMessage ? (
                                  <span className="text-rose-700">{run.errorMessage}</span>
                                ) : run.outputSnippet ? (
                                  <span className="text-slate-600">{run.outputSnippet}</span>
                                ) : (
                                  <span className="text-emerald-700">Executed cleanly</span>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
