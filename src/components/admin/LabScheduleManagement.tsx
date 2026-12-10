import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { BatchName } from '../../types';
import { COLLEGE_CONFIG } from '../../constants/college';
import { Plus, Trash2, X } from 'lucide-react';

export const LabScheduleManagement: React.FC = () => {
  const {
    schedules,
    addScheduleSlot,
    deleteScheduleSlot,
    currentRole,
    subjects,
    users,
  } = useApp();

  const [selectedDay, setSelectedDay] = useState<string>('All');
  const [showAddModal, setShowAddModal] = useState(false);

  const teachers = users.filter((u) => u.role === 'teacher');
  const [day, setDay] = useState('Monday');
  const [timeSlot, setTimeSlot] = useState('09:00 - 12:00');
  const [semesterNumber, setSemesterNumber] = useState(5);
  const [batch, setBatch] = useState<BatchName>('Batch A');
  const [subjectCode, setSubjectCode] = useState(subjects[0]?.code || 'IS504');
  const [teacherName, setTeacherName] = useState(teachers[0]?.name || 'Dr Girish S C');
  const [room, setRoom] = useState('ISE-LAB-01');
  const [formError, setFormError] = useState<string | null>(null);

  const days = ['All', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const filtered = schedules.filter((s) => selectedDay === 'All' || s.day === selectedDay);

  const handleAddSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const res = await addScheduleSlot({
      day,
      timeSlot: timeSlot.trim(),
      semesterNumber: Number(semesterNumber),
      batch,
      subjectCode: subjectCode.trim().toUpperCase(),
      teacherName: teacherName.trim(),
      room: room.trim(),
    });
    if (!res.success) {
      setFormError(res.message || 'Failed to add timetable slot.');
      return;
    }
    setShowAddModal(false);
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Master Laboratory Timetable &amp; Schedules</h1>
          <p className="text-xs text-slate-600 mt-0.5">
            {COLLEGE_CONFIG.name} · Weekly batch-wise lab timetables allocating Semesters, Batches A/B/C, and room terminals
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {days.map((d) => (
            <button
              key={d}
              onClick={() => setSelectedDay(d)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                selectedDay === d
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-blue-50/60 border border-blue-100 text-slate-600 hover:text-slate-900'
              }`}
            >
              {d}
            </button>
          ))}

          {currentRole === 'admin' && (
            <button
              onClick={() => setShowAddModal(true)}
              className="py-1.5 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors flex items-center gap-1 shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Timetable Slot</span>
            </button>
          )}
        </div>
      </div>

      {/* Timetable Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filtered.map((slot) => (
          <div
            key={slot.id}
            className="bg-white border border-blue-100 rounded-2xl p-5 space-y-4 shadow-md"
          >
            <div className="flex items-center justify-between border-b border-blue-100 pb-2 gap-2">
              <span className="text-xs font-bold text-slate-900 font-mono">{slot.day}</span>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 font-bold">
                  {slot.timeSlot}
                </span>
                {currentRole === 'admin' && (
                  <button
                    type="button"
                    onClick={() => {
                      if (confirm(`Delete ${slot.day} ${slot.timeSlot} (${slot.subjectCode}) timetable slot?`)) {
                        void deleteScheduleSlot(slot.id);
                      }
                    }}
                    className="p-1 rounded bg-slate-50 hover:bg-rose-50 text-slate-500 hover:text-rose-600"
                    title="Delete schedule slot"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono font-bold text-blue-600">{slot.subjectCode}</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="text-xs font-bold text-slate-800">
                  Semester {slot.semesterNumber} ({slot.batch})
                </span>
              </div>
              <p className="text-xs text-slate-600">Terminal Facility: {slot.room}</p>
            </div>

            <div className="pt-2 border-t border-blue-100 flex items-center justify-between text-[11px] text-slate-500 font-mono">
              <span>Teacher: {slot.teacherName}</span>
              <span className="text-emerald-600 font-bold">Scheduled</span>
            </div>
          </div>
        ))}
      </div>

      {/* Add Timetable Slot Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-md bg-white border border-blue-200 rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-blue-100 pb-2">
              <h3 className="font-bold text-slate-900 text-base">Add Laboratory Timetable Slot</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-slate-500 hover:text-slate-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                {formError}
              </div>
            )}

            <form onSubmit={handleAddSlot} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Day</label>
                  <select
                    value={day}
                    onChange={(e) => setDay(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-blue-50/60 border border-blue-200 text-slate-800 text-xs"
                  >
                    {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Time Slot</label>
                  <input
                    type="text"
                    required
                    value={timeSlot}
                    onChange={(e) => setTimeSlot(e.target.value)}
                    placeholder="09:00 - 12:00"
                    className="w-full px-3 py-2 rounded-lg bg-blue-50/60 border border-blue-200 text-slate-800 font-mono text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Semester</label>
                  <select
                    value={semesterNumber}
                    onChange={(e) => setSemesterNumber(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-lg bg-blue-50/60 border border-blue-200 text-slate-800 font-mono text-xs"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                      <option key={s} value={s}>Sem {s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Batch</label>
                  <select
                    value={batch}
                    onChange={(e) => setBatch(e.target.value as BatchName)}
                    className="w-full px-2.5 py-2 rounded-lg bg-blue-50/60 border border-blue-200 text-slate-800 font-mono text-xs"
                  >
                    <option value="Batch A">Batch A</option>
                    <option value="Batch B">Batch B</option>
                    <option value="Batch C">Batch C</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Subject</label>
                  <select
                    value={subjectCode}
                    onChange={(e) => setSubjectCode(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg bg-blue-50/60 border border-blue-200 text-slate-800 font-mono text-xs"
                  >
                    {subjects.map((sub) => (
                      <option key={sub.id} value={sub.code}>{sub.code}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Assigned Faculty</label>
                  <select
                    value={teacherName}
                    onChange={(e) => setTeacherName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-blue-50/60 border border-blue-200 text-slate-800 text-xs"
                  >
                    {teachers.map((t) => (
                      <option key={t.id} value={t.name}>{t.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Lab Room</label>
                  <input
                    type="text"
                    required
                    value={room}
                    onChange={(e) => setRoom(e.target.value)}
                    placeholder="ISE-LAB-01"
                    className="w-full px-3 py-2 rounded-lg bg-blue-50/60 border border-blue-200 text-slate-800 font-mono text-xs"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="py-1.5 px-3 rounded-lg bg-blue-100 text-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="py-1.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
                >
                  Save Schedule Slot
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
