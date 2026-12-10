import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { BatchName } from '../../types';
import { Search, Users2 } from 'lucide-react';
import { isCohortAssignedToTeacher } from '../../utils/facultyScope';

export const MyBatches: React.FC = () => {
  const { users, subjects, studentLabSessions, currentUser } = useApp();

  const assignedBatches = useMemo(
    () => currentUser?.assignedBatches || [],
    [currentUser?.assignedBatches]
  );

  const [scopeMode, setScopeMode] = useState<'assigned' | 'all'>(
    assignedBatches.length > 0 ? 'assigned' : 'all'
  );
  const [selectedSemester, setSelectedSemester] = useState<number>(
    assignedBatches[0]?.semester || 5
  );
  const [selectedBatch, setSelectedBatch] = useState<BatchName>(
    assignedBatches[0]?.batch || 'Batch A'
  );
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (assignedBatches.length > 0) {
      setScopeMode('assigned');
      setSelectedSemester(assignedBatches[0].semester);
      setSelectedBatch(assignedBatches[0].batch);
    } else {
      setScopeMode('all');
    }
  }, [currentUser?.id]);

  const students = users.filter((u) => u.role === 'student');

  const filteredStudents = students.filter((st) => {
    const sem = st.semester || st.currentSemester || 5;
    const matchesSem = sem === selectedSemester;
    const matchesBatch = st.batch === selectedBatch;
    const matchesSearch =
      st.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (st.usn && st.usn.toLowerCase().includes(searchQuery.toLowerCase()));

    return matchesSem && matchesBatch && matchesSearch;
  });

  const isSelectedCohortAssigned = isCohortAssignedToTeacher(
    currentUser,
    selectedSemester,
    selectedBatch
  );

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-5">
      {/* Header & Scope Toggle */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            {scopeMode === 'assigned' ? 'My Students' : 'All Department Students'}
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            {currentUser?.name} · {currentUser?.employeeCode || 'FAC'} · {currentUser?.labRoom || 'ISE-LAB-01'} ·{' '}
            <span className="tabular-nums">{assignedBatches.length} assigned batch{assignedBatches.length === 1 ? '' : 'es'}</span>
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex rounded-lg bg-white border border-slate-200 p-1">
            <button
              type="button"
              onClick={() => {
                setScopeMode('assigned');
                if (assignedBatches[0]) {
                  setSelectedSemester(assignedBatches[0].semester);
                  setSelectedBatch(assignedBatches[0].batch);
                }
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                scopeMode === 'assigned'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              My Assigned Batches ({assignedBatches.length})
            </button>
            <button
              type="button"
              onClick={() => setScopeMode('all')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                scopeMode === 'all'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Department (Sem 1–8)
            </button>
          </div>
        </div>
      </div>

      {/* Assigned Quick-Switch Cards OR All Department Semester/Batch Selectors */}
      {scopeMode === 'assigned' ? (
        assignedBatches.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-6 text-center space-y-2">
            <Users2 className="w-6 h-6 text-slate-400 mx-auto" />
            <p className="text-xs font-semibold text-slate-800">No batches assigned to your faculty profile yet.</p>
            <p className="text-xs text-slate-500">
              Assign batches from your Faculty Dashboard or switch to &ldquo;All Department (Sem 1–8)&rdquo; above.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {assignedBatches.map((ab) => {
              const subj = subjects.find((s) => s.id === ab.subjectId);
              const count = students.filter(
                (s) => (s.semester || s.currentSemester || 5) === ab.semester && s.batch === ab.batch
              ).length;
              const isSelected = selectedSemester === ab.semester && selectedBatch === ab.batch;

              return (
                <button
                  key={`${ab.semester}-${ab.batch}`}
                  type="button"
                  onClick={() => {
                    setSelectedSemester(ab.semester);
                    setSelectedBatch(ab.batch);
                  }}
                  className={`text-left p-4 rounded-xl border transition-colors ${
                    isSelected
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-slate-800 border-slate-200 hover:border-blue-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold">
                      Semester {ab.semester} · {ab.batch}
                    </span>
                    <span
                      className={`text-[11px] font-mono font-bold tabular-nums ${
                        isSelected ? 'text-blue-100' : 'text-blue-600'
                      }`}
                    >
                      {count} students
                    </span>
                  </div>
                  <div
                    className={`text-xs mt-1 truncate ${
                      isSelected ? 'text-blue-100' : 'text-slate-500'
                    }`}
                  >
                    {subj ? `${subj.code} · ${subj.name}` : 'Assigned Laboratory Batch'}
                  </div>
                </button>
              );
            })}
          </div>
        )
      ) : (
        <div className="space-y-3">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs text-slate-600 font-mono">Semester:</span>
            <div className="flex flex-wrap rounded-lg bg-white border border-slate-200 p-1 gap-0.5">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                <button
                  key={sem}
                  type="button"
                  onClick={() => setSelectedSemester(sem)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                    selectedSemester === sem
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Sem {sem}
                </button>
              ))}
            </div>
          </div>

          <div className="flex rounded-xl bg-white border border-slate-200 p-1.5 gap-2">
            {(['Batch A', 'Batch B', 'Batch C'] as BatchName[]).map((batch) => {
              const count = students.filter(
                (s) => (s.semester || s.currentSemester || 5) === selectedSemester && s.batch === batch
              ).length;
              const isMine = isCohortAssignedToTeacher(currentUser, selectedSemester, batch);

              return (
                <button
                  key={batch}
                  type="button"
                  onClick={() => setSelectedBatch(batch)}
                  className={`flex-1 py-2 px-4 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-2 ${
                    selectedBatch === batch
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <span>{batch}{isMine ? ' (Assigned)' : ''}</span>
                  <span
                    className={`text-[11px] font-mono tabular-nums ${
                      selectedBatch === batch ? 'text-blue-100' : 'text-slate-500'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Search Input */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative max-w-md w-full">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Search students in Semester ${selectedSemester} ${selectedBatch}...`}
            className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 text-xs focus:outline-hidden focus:border-blue-500"
          />
        </div>
        <div className="text-[11px] font-mono text-slate-600 tabular-nums">
          Showing <span className="text-blue-600 font-bold">{filteredStudents.length}</span> students · Semester {selectedSemester} {selectedBatch}
          {isSelectedCohortAssigned ? ' · Assigned to you' : ' · Department view'}
        </div>
      </div>

      {/* Students Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filteredStudents.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-500">
            No students enrolled under Semester {selectedSemester} · {selectedBatch}.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[10px] font-mono">
                  <th className="py-3 px-4">#</th>
                  <th className="py-3 px-4">Student Name</th>
                  <th className="py-3 px-4">USN</th>
                  <th className="py-3 px-4">Institutional Email</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4 text-center">Batch</th>
                  <th className="py-3 px-4 text-right">Lab Sessions</th>
                  <th className="py-3 px-4 text-center">Live Activity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                {filteredStudents.map((st, idx) => {
                  const sessions = studentLabSessions.filter((s) => s.studentId === st.id);
                  const latestSession = sessions[0];
                  const actStatus = latestSession?.activityStatus;

                  const badgeStyle =
                    actStatus === 'Typing'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : actStatus === 'Compiling'
                      ? 'bg-orange-50 text-orange-700 border-orange-200'
                      : actStatus === 'Idle'
                      ? 'bg-amber-50 text-amber-700 border-amber-200'
                      : actStatus === 'Viewing'
                      ? 'bg-blue-50 text-blue-700 border-blue-200'
                      : actStatus === 'Submitted'
                      ? 'bg-purple-50 text-purple-700 border-purple-200'
                      : 'bg-slate-50 text-slate-500 border-slate-200';

                  return (
                    <tr key={st.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 text-slate-500 tabular-nums">{idx + 1}</td>
                      <td className="py-3 px-4 font-sans font-semibold text-slate-800 flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-full bg-blue-50 border border-blue-200 flex items-center justify-center font-bold text-xs text-blue-700 shrink-0">
                          {st.name.charAt(0)}
                        </div>
                        <span>{st.name}</span>
                      </td>
                      <td className="py-3 px-4 font-bold text-blue-600">{st.usn}</td>
                      <td className="py-3 px-4 text-slate-600">{st.email}</td>
                      <td className="py-3 px-4 font-sans text-slate-700">{st.department}</td>
                      <td className="py-3 px-4 text-center text-slate-700 font-semibold">{st.batch}</td>
                      <td className="py-3 px-4 text-right text-slate-700 tabular-nums">
                        {sessions.length} records
                      </td>
                      <td className="py-3 px-4 text-center">
                        {actStatus ? (
                          <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border font-semibold text-[10px] ${badgeStyle}`}>
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                actStatus === 'Typing'
                                  ? 'bg-emerald-500'
                                  : actStatus === 'Compiling'
                                  ? 'bg-orange-500'
                                  : actStatus === 'Idle'
                                  ? 'bg-amber-500'
                                  : actStatus === 'Viewing'
                                  ? 'bg-blue-500'
                                  : 'bg-purple-500'
                              }`}
                            />
                            <span>{actStatus}</span>
                          </span>
                        ) : (
                          <span className="text-slate-400 text-[10px]">Offline</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
