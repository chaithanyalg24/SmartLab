import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { BatchName, User } from '../../types';
import {
  Plus,
  Search,
  Trash2,
  Edit2,
  CheckCircle2,
  Database,
  ShieldCheck,
  X,
  Eye,
} from 'lucide-react';
import { TeacherDashboardInspector } from './TeacherDashboardInspector';

export const TeacherManagement: React.FC = () => {
  const {
    users,
    subjects,
    addTeacher,
    updateTeacher,
    deleteTeacher,
    updateAdminFacultyPermissions,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTeacherId, setEditingTeacherId] = useState<string | null>(null);
  const [syncBanner, setSyncBanner] = useState<{
    type: 'success' | 'warning';
    text: string;
  } | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [employeeCode, setEmployeeCode] = useState('');
  const [designation, setDesignation] = useState('Assistant Professor');
  const [department, setDepartment] = useState('Information Science & Engineering');
  const [labRoom, setLabRoom] = useState('ISE-LAB-01');
  const [password, setPassword] = useState('smartlab2026');

  // Faculty Report & Batch Permission Modal State
  const [permModalTeacher, setPermModalTeacher] = useState<User | null>(null);
  const [permCanAccessReports, setPermCanAccessReports] = useState(true);
  const [permBatches, setPermBatches] = useState<
    Array<{ semester: number; batch: BatchName; subjectId: string }>
  >([]);
  const [addSem, setAddSem] = useState<number>(5);
  const [addBatch, setAddBatch] = useState<BatchName>('Batch A');
  const [addSubjectId, setAddSubjectId] = useState<string>(subjects[0]?.id || 'sub-is504');
  const [inspectingTeacher, setInspectingTeacher] = useState<User | null>(null);

  const teachers = users.filter((u) => u.role === 'teacher');

  const filtered = teachers.filter(
    (t) =>
      t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (t.employeeCode && t.employeeCode.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (t.labRoom && t.labRoom.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const handleOpenAdd = () => {
    setEditingTeacherId(null);
    setName('');
    setEmail('');
    setEmployeeCode(`FAC-ISE-${Math.floor(100 + Math.random() * 900)}`);
    setDesignation('Assistant Professor');
    setDepartment('Information Science & Engineering');
    setLabRoom(`ISE-LAB-0${(teachers.length % 4) + 1}`);
    setPassword('smartlab2026');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (t: User) => {
    setEditingTeacherId(t.id);
    setName(t.name);
    setEmail(t.email);
    setEmployeeCode(t.employeeCode || '');
    setDesignation(t.designation || 'Assistant Professor');
    setDepartment(t.department || 'Information Science & Engineering');
    setLabRoom(t.labRoom || 'ISE-LAB-01');
    setPassword('');
    setIsModalOpen(true);
  };

  const handleOpenPermissions = (t: User) => {
    setPermModalTeacher(t);
    setPermCanAccessReports(t.canAccessDailyReports !== false);
    setPermBatches(t.assignedBatches || []);
    setAddSem(5);
    setAddBatch('Batch A');
    setAddSubjectId(subjects.find((s) => s.semesterNumber === 5)?.id || subjects[0]?.id || 'sub-is504');
  };

  const handleAddPermBatch = () => {
    setPermBatches((prev) => {
      const exists = prev.some(
        (b) => b.semester === addSem && b.batch === addBatch && b.subjectId === addSubjectId
      );
      if (exists) return prev;
      return [...prev, { semester: addSem, batch: addBatch, subjectId: addSubjectId }];
    });
  };

  const handleSavePermissions = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!permModalTeacher) return;
    const res = await updateAdminFacultyPermissions(permModalTeacher.id, {
      canAccessDailyReports: permCanAccessReports,
      assignedBatches: permBatches,
    });
    setPermModalTeacher(null);
    if (res.ok) {
      setSyncBanner({
        type: 'success',
        text: `Updated Daily Lab Activity Report permissions & cohorts for ${permModalTeacher.name}.`,
      });
    } else {
      setSyncBanner({
        type: 'warning',
        text: res.error || 'Failed to update faculty report permissions.',
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingTeacherId) {
      const payload: Partial<User> = {
        name,
        email,
        employeeCode,
        designation,
        department,
        labRoom,
      };
      if (password.trim().length >= 6) {
        payload.password = password.trim();
      }
      await updateTeacher(editingTeacherId, payload);
      setIsModalOpen(false);
      setSyncBanner({
        type: 'success',
        text: `Updated faculty account for ${name} in SmartLab database.`,
      });
    } else {
      const res = await addTeacher({
        name,
        email,
        employeeCode,
        designation,
        department,
        labRoom,
        password: password || 'smartlab2026',
      });
      setIsModalOpen(false);
      if (res.success) {
        setSyncBanner({
          type: 'success',
          text: `${name} registered and saved to SmartLab SQLite database. Can now sign in via Faculty Login.`,
        });
      } else {
        setSyncBanner({
          type: 'warning',
          text: res.errorMessage || res.message || `Failed to register ${name}.`,
        });
      }
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Faculty &amp; Teacher Staff Management</h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Register faculty sign-in accounts, assign laboratory rooms, and manage staff credentials
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          className="py-2 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-colors flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add Faculty Member</span>
        </button>
      </div>

      {syncBanner && (
        <div
          className={`p-3.5 rounded-xl border text-xs space-y-2 ${
            syncBanner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-medium">
              {syncBanner.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <Database className="w-4 h-4 text-amber-700 shrink-0" />
              )}
              <span>{syncBanner.text}</span>
            </div>
            <button
              onClick={() => setSyncBanner(null)}
              className="text-slate-500 hover:text-slate-800 font-bold"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Search Input */}
      <div className="bg-white border border-slate-200 rounded-xl p-3">
        <div className="relative max-w-md">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search faculty by name, employee code, lab room, or email..."
            className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 text-xs focus:outline-hidden focus:border-blue-500"
          />
        </div>
      </div>

      {/* Teachers Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[10px] font-mono">
                <th className="py-3 px-4">Faculty Name</th>
                <th className="py-3 px-4">Employee Code</th>
                <th className="py-3 px-4">Lab Room</th>
                <th className="py-3 px-4">Designation</th>
                <th className="py-3 px-4">Assigned Batches</th>
                <th className="py-3 px-4">Daily Reports</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
              {filtered.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3 px-4 font-sans font-bold text-slate-800 flex items-center gap-2.5">
                    {t.avatar ? (
                      <img
                        src={t.avatar}
                        alt={t.name}
                        className="w-7 h-7 rounded-full object-cover border border-blue-200 shrink-0"
                      />
                    ) : (
                      <div className="w-7 h-7 rounded-full bg-blue-50 border border-blue-200 flex items-center justify-center font-bold text-xs text-blue-700 shrink-0">
                        {t.name.charAt(0)}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => setInspectingTeacher(t)}
                      className="text-left hover:text-blue-700 hover:underline"
                      title="View complete teacher dashboard (assigned batches, student programs, marks)"
                    >
                      {t.name}
                    </button>
                  </td>
                  <td className="py-3 px-4 font-bold text-blue-600">{t.employeeCode}</td>
                  <td className="py-3 px-4 text-slate-700">{t.labRoom || 'ISE-LAB-01'}</td>
                  <td className="py-3 px-4 font-sans text-slate-700">{t.designation}</td>
                  <td className="py-3 px-4 text-slate-700 tabular-nums">
                    {t.assignedBatches && t.assignedBatches.length > 0
                      ? t.assignedBatches.map((b) => `S${b.semester}-${b.batch.replace('Batch ', '')}`).join(', ')
                      : 'Unassigned'}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`px-2 py-0.5 rounded border text-[10px] font-bold ${
                        t.canAccessDailyReports !== false
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border-rose-200'
                      }`}
                    >
                      {t.canAccessDailyReports !== false ? 'Allowed' : 'Restricted'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-600">{t.email}</td>
                  <td className="py-3 px-4 text-center">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setInspectingTeacher(t)}
                        className="px-2 py-1 rounded bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold inline-flex items-center gap-1 text-[10px]"
                        title="Open complete teacher dashboard inspector"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Dashboard</span>
                      </button>
                      <button
                        onClick={() => handleOpenPermissions(t)}
                        className="p-1.5 rounded bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700"
                        title="Manage report permissions & assigned cohorts"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleOpenEdit(t)}
                        className="p-1.5 rounded bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700"
                        title="Edit teacher"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => {
                          if (confirm(`Delete teacher ${t.name}?`)) {
                            void deleteTeacher(t.id);
                          }
                        }}
                        className="p-1.5 rounded bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600"
                        title="Delete teacher"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {editingTeacherId ? 'Edit Faculty Account' : 'Register Faculty Member'}
              </h2>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-600 hover:text-slate-900">
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Full Name with Title</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 text-xs focus:outline-hidden focus:border-blue-500"
                  placeholder="e.g. Dr Girish S C"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Employee Code</label>
                  <input
                    type="text"
                    required
                    value={employeeCode}
                    onChange={(e) => setEmployeeCode(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 font-mono text-xs focus:outline-hidden focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Lab Room</label>
                  <input
                    type="text"
                    required
                    value={labRoom}
                    onChange={(e) => setLabRoom(e.target.value)}
                    placeholder="e.g. ISE-LAB-01"
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 font-mono text-xs focus:outline-hidden focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 text-xs focus:outline-hidden focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    {editingTeacherId ? 'New Password (optional)' : 'Sign-In Password'}
                  </label>
                  <input
                    type="text"
                    required={!editingTeacherId}
                    minLength={editingTeacherId ? undefined : 6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={editingTeacherId ? 'Leave blank to keep existing' : 'Min 6 characters'}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 font-mono text-xs focus:outline-hidden focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Academic Designation</label>
                <input
                  type="text"
                  required
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 text-xs focus:outline-hidden focus:border-blue-500"
                  placeholder="e.g. Associate Professor & Lab In-Charge"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="py-1.5 px-4 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="py-1.5 px-5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold"
                >
                  Save Faculty Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Faculty Report Permissions & Cohort Assignment Modal */}
      {permModalTeacher && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Report Access &amp; Cohort Permissions
                </h2>
                <p className="text-xs text-slate-600">
                  {permModalTeacher.name} ({permModalTeacher.employeeCode})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPermModalTeacher(null)}
                className="text-slate-500 hover:text-slate-900 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSavePermissions} className="p-6 space-y-4 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-slate-900">Daily Lab Activity Report Access</div>
                  <div className="text-[11px] text-slate-600">
                    Controls whether this faculty member can view &amp; export daily student reports for their assigned cohorts.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPermCanAccessReports((v) => !v)}
                  className={`px-3 py-1.5 rounded-lg font-bold border shrink-0 transition-colors ${
                    permCanAccessReports
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-rose-50 text-rose-700 border-rose-200'
                  }`}
                >
                  {permCanAccessReports ? 'Enabled' : 'Restricted'}
                </button>
              </div>

              <div className="space-y-2">
                <label className="font-semibold text-slate-700 block">
                  Authorized Subjects &amp; Batches ({permBatches.length})
                </label>
                <div className="space-y-1.5 max-h-44 overflow-y-auto">
                  {permBatches.length === 0 ? (
                    <p className="text-slate-500 py-3 text-center border border-dashed border-slate-200 rounded-lg">
                      No assigned subjects or batches. Faculty cannot view any cohort reports until assigned.
                    </p>
                  ) : (
                    permBatches.map((item, idx) => {
                      const sub = subjects.find((s) => s.id === item.subjectId);
                      return (
                        <div
                          key={`${item.semester}-${item.batch}-${item.subjectId}-${idx}`}
                          className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 border border-slate-200"
                        >
                          <span>
                            <strong className="text-slate-900">
                              Semester {item.semester} · {item.batch}
                            </strong>{' '}
                            <span className="font-mono text-blue-700">
                              ({sub?.code || item.subjectId})
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setPermBatches((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="text-slate-400 hover:text-rose-600 p-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="grid grid-cols-12 gap-2 pt-2 border-t border-slate-100">
                  <select
                    value={addSem}
                    onChange={(e) => setAddSem(Number(e.target.value))}
                    className="col-span-3 px-2 py-2 rounded-lg bg-slate-50 border border-slate-200 font-mono text-slate-800"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                      <option key={s} value={s}>
                        Sem {s}
                      </option>
                    ))}
                  </select>
                  <select
                    value={addBatch}
                    onChange={(e) => setAddBatch(e.target.value as BatchName)}
                    className="col-span-3 px-2 py-2 rounded-lg bg-slate-50 border border-slate-200 font-mono text-slate-800"
                  >
                    <option value="Batch A">Batch A</option>
                    <option value="Batch B">Batch B</option>
                    <option value="Batch C">Batch C</option>
                  </select>
                  <select
                    value={addSubjectId}
                    onChange={(e) => setAddSubjectId(e.target.value)}
                    className="col-span-4 px-2 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-800"
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.code} (Sem {s.semesterNumber})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleAddPermBatch}
                    className="col-span-2 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold flex items-center justify-center"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPermModalTeacher(null)}
                  className="py-1.5 px-4 rounded-lg bg-slate-100 text-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="py-1.5 px-5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold"
                >
                  Save Permissions
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Complete Teacher Dashboard Inspector Modal */}
      {inspectingTeacher && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-6xl max-h-[90vh] overflow-y-auto rounded-2xl shadow-2xl">
            <TeacherDashboardInspector
              teacher={teachers.find((t) => t.id === inspectingTeacher.id) || inspectingTeacher}
              onClose={() => setInspectingTeacher(null)}
              onManagePermissions={(t) => {
                setInspectingTeacher(null);
                handleOpenPermissions(t);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
