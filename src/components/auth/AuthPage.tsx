import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { BatchName, User, UserRole } from '../../types';
import { COLLEGE_CONFIG } from '../../constants/college';
import {
  Code2,
  Lock,
  Mail,
  User as UserIcon,
  GraduationCap,
  Users,
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  UserPlus,
  LogIn,
  Loader2,
  Eye,
  EyeOff,
  Building2,
  Plus,
  X,
} from 'lucide-react';

export const AuthPage: React.FC = () => {
  const { login, registerUser, users, subjects } = useApp();

  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [selectedRole, setSelectedRole] = useState<UserRole>('teacher');

  // Sign In Form states (defaults to first faculty account for fast evaluation, with full password verification)
  const [identifier, setIdentifier] = useState('girish.sc@gsss.edu.in');
  const [password, setPassword] = useState('smartlab2026');
  const [showPassword, setShowPassword] = useState(false);

  // Register Form states
  const [regRole, setRegRole] = useState<'student' | 'teacher'>('teacher');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regUsn, setRegUsn] = useState('');
  const [regSemester, setRegSemester] = useState<number>(5);
  const [regBatch, setRegBatch] = useState<BatchName>('Batch A');
  const [regDepartment, setRegDepartment] = useState('Information Science & Engineering');
  const [regEmployeeCode, setRegEmployeeCode] = useState('');
  const [regDesignation, setRegDesignation] = useState('Assistant Professor');
  const [regLabRoom, setRegLabRoom] = useState('ISE-LAB-01');
  const [regAssignedBatches, setRegAssignedBatches] = useState<
    Array<{ semester: number; batch: BatchName; subjectId: string }>
  >([{ semester: 5, batch: 'Batch A', subjectId: 'sub-is504' }]);
  const [draftSem, setDraftSem] = useState<number>(3);
  const [draftBatch, setDraftBatch] = useState<BatchName>('Batch A');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Errors & feedback
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [authError, setAuthError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [pendingSignIn, setPendingSignIn] = useState<{
    email: string;
    role: UserRole;
    password?: string;
  } | null>(null);

  const facultyList = users.filter((u) => u.role === 'teacher');
  const studentList = users.filter((u) => u.role === 'student');

  const handleRoleChange = (role: UserRole) => {
    setSelectedRole(role);
    setErrors({});
    setAuthError(null);
    if (role === 'student') {
      const firstStudent = studentList[0];
      setIdentifier(firstStudent?.usn || '4GW24IS010');
      setPassword('smartlab2026');
    } else if (role === 'teacher') {
      const firstTeacher = facultyList[0];
      setIdentifier(firstTeacher?.email || 'girish.sc@gsss.edu.in');
      setPassword('smartlab2026');
    } else {
      setIdentifier('admin.rajesh@gsss.edu.in');
      setPassword('smartlab2026');
    }
  };

  const handleSelectStudentAccount = (student: User) => {
    setSelectedRole('student');
    setMode('login');
    setIdentifier(student.usn || '');
    setPassword('smartlab2026');
    setErrors({});
    setAuthError(null);
  };

  const handleSelectFacultyAccount = (teacher: User) => {
    setSelectedRole('teacher');
    setMode('login');
    setIdentifier(teacher.email);
    setPassword('smartlab2026');
    setErrors({});
    setAuthError(null);
  };

  const handleAddDraftBatch = () => {
    const exists = regAssignedBatches.some(
      (b) => b.semester === draftSem && b.batch === draftBatch
    );
    if (exists) return;
    const matchingSubject =
      subjects.find((s) => s.semesterNumber === draftSem) || subjects[0];
    setRegAssignedBatches((prev) => [
      ...prev,
      {
        semester: draftSem,
        batch: draftBatch,
        subjectId: matchingSubject?.id || 'sub-is504',
      },
    ]);
  };

  const handleRemoveDraftBatch = (sem: number, batch: BatchName) => {
    setRegAssignedBatches((prev) =>
      prev.filter((b) => !(b.semester === sem && b.batch === batch))
    );
  };

  const validateEmail = (val: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    if (!identifier.trim()) {
      newErrors.identifier =
        selectedRole === 'teacher'
          ? 'Institutional email or Employee ID is required.'
          : selectedRole === 'student'
          ? 'Your University Seat Number (USN) is required.'
          : 'Administrator email is required.';
    } else if (selectedRole === 'student' && identifier.includes('@')) {
      newErrors.identifier =
        'Individual verification required: enter your USN (e.g. 4GW24IS010), not email.';
    } else if (selectedRole === 'admin' && !validateEmail(identifier)) {
      newErrors.identifier = 'Please provide a valid institutional email address.';
    }

    if (!password) {
      newErrors.password = 'Password is required.';
    } else if (password.length < 6) {
      newErrors.password = 'Password must be at least 6 characters.';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      setAuthError(null);
      return;
    }

    setErrors({});
    setIsLoggingIn(true);
    try {
      const result = await login(identifier, selectedRole, password);
      if (!result.success) {
        setAuthError(result.error || 'Authentication failed. Please check your credentials.');
      } else {
        setAuthError(null);
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    if (!regName.trim() || regName.trim().length < 2) {
      newErrors.regName = 'Full legal name is required.';
    }
    if (!regEmail.trim() || !validateEmail(regEmail)) {
      newErrors.regEmail = 'Please enter a valid institutional email.';
    }
    if (!regPassword || regPassword.length < 6) {
      newErrors.regPassword = 'Password must be at least 6 characters.';
    }
    if (regRole === 'student' && !regUsn.trim()) {
      newErrors.regUsn = 'University USN is required (e.g. 4GW24IS015).';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});
    setAuthError(null);
    setSuccessMsg(null);
    setIsSubmitting(true);

    try {
      const result = await registerUser({
        name: regName,
        email: regEmail,
        password: regPassword,
        role: regRole,
        usn: regUsn,
        semester: regSemester,
        batch: regBatch,
        department: regDepartment,
        employeeCode: regEmployeeCode,
        designation: regDesignation,
        labRoom: regLabRoom,
        assignedBatches: regRole === 'teacher' ? regAssignedBatches : undefined,
        autoSignIn: false,
      });

      if (!result.success) {
        setAuthError(result.errorMessage || result.message);
        return;
      }

      const signedIdentifier =
        regRole === 'student'
          ? (result.user?.usn || regUsn.trim().toUpperCase())
          : regEmail.trim().toLowerCase();
      setPendingSignIn({ email: signedIdentifier, role: regRole, password: regPassword });
      setSuccessMsg(result.message || 'Account created and saved to SmartLab database.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f4f8ff] flex items-center justify-center p-4 sm:p-6 lg:p-10">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Panel: Institutional Brand & Multi-Teacher Faculty Directory */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 flex flex-col justify-between shadow-xs">
          <div className="space-y-5">
            {/* Brand Header */}
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-blue-600 flex items-center justify-center shrink-0">
                <Code2 className="w-6 h-6 text-white" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-blue-600 font-mono">
                  {COLLEGE_CONFIG.shortName}
                </div>
                <h1 className="text-xl font-bold tracking-tight text-slate-900">
                  SmartLab Faculty &amp; Lab Portal
                </h1>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {COLLEGE_CONFIG.name} · {COLLEGE_CONFIG.department}
                </p>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-5">
              {selectedRole === 'teacher' ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-slate-900">
                      Demo Faculty Sign-In Directory
                    </h2>
                    <span className="text-xs font-mono text-slate-500 tabular-nums">
                      {facultyList.length} Demo Accounts
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Each faculty member signs in to an isolated workspace scoped to their assigned batches, lab room, quizzes, and live sessions.
                  </p>

                  {/* Registered Faculty Accounts List */}
                  <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                    {facultyList.map((teacher) => {
                      const isSelected =
                        identifier.trim().toLowerCase() === teacher.email.toLowerCase() ||
                        (teacher.employeeCode &&
                          identifier.trim().toLowerCase() === teacher.employeeCode.toLowerCase());
                      const batchSummary =
                        teacher.assignedBatches && teacher.assignedBatches.length > 0
                          ? teacher.assignedBatches
                              .map((ab) => `Sem ${ab.semester} ${ab.batch.replace('Batch ', '')}`)
                              .join(' · ')
                          : 'No batches assigned yet';

                      return (
                        <button
                          key={teacher.id}
                          type="button"
                          onClick={() => handleSelectFacultyAccount(teacher)}
                          className={`w-full text-left p-3 rounded-xl border transition-colors flex items-center gap-3 ${
                            isSelected
                              ? 'bg-blue-50/70 border-blue-400'
                              : 'bg-slate-50/70 border-slate-200 hover:bg-slate-50 hover:border-slate-300'
                          }`}
                        >
                          {teacher.avatar ? (
                            <img
                              src={teacher.avatar}
                              alt={teacher.name}
                              referrerPolicy="no-referrer"
                              className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-lg bg-blue-100 text-blue-700 font-bold text-sm flex items-center justify-center shrink-0">
                              {teacher.name.charAt(0)}
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-slate-900 truncate">
                                {teacher.name}
                              </span>
                              <span className="text-[11px] font-mono text-blue-700 shrink-0">
                                {teacher.employeeCode || 'FAC-ISE'}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-600 truncate mt-0.5">
                              {teacher.designation || 'Faculty'} · {teacher.labRoom || 'ISE-LAB'}
                            </div>
                            <div className="text-[11px] font-mono text-slate-500 truncate mt-0.5">
                              {batchSummary}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : selectedRole === 'student' ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-slate-900">
                      Demo Student Accounts (USN Verification)
                    </h2>
                    <span className="text-xs font-mono text-slate-500 tabular-nums">
                      {studentList.length} Demo Students
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Every student must sign in strictly using their own USN and password. Code modifications, runs, and submissions are logged exclusively under the signed-in student&apos;s USN.
                  </p>
                  <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                    {studentList.slice(0, 6).map((st) => {
                      const isSelected =
                        Boolean(st.usn) &&
                        identifier.trim().toLowerCase() === st.usn!.toLowerCase();
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => handleSelectStudentAccount(st)}
                          className={`w-full text-left p-3 rounded-xl border transition-colors space-y-1 ${
                            isSelected
                              ? 'bg-blue-50/70 border-blue-400'
                              : 'bg-slate-50/70 border-slate-200 hover:bg-slate-50 hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-slate-900 truncate">
                              {st.name}
                            </span>
                            <span className="text-[11px] font-mono font-bold text-blue-700 shrink-0">
                              {st.usn}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-600">
                            Semester {st.semester || st.currentSemester || 5} · {st.batch || 'Batch A'} · {st.department}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <h2 className="text-sm font-semibold text-slate-900">
                    System Administrator Console
                  </h2>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Manage department faculty accounts, student enrollments, semester batch allocations, curriculum experiments, and lab timetables.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleRoleChange('admin')}
                    className="w-full text-left p-3.5 rounded-xl bg-slate-50 border border-slate-200 hover:border-slate-300 transition-colors space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900">Prof. Rajesh Verma</span>
                      <span className="text-[11px] font-mono text-rose-700">ADM-SYS-001</span>
                    </div>
                    <div className="text-[11px] text-slate-600">
                      Head of Academic Computing · Central Computing Facility
                    </div>
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4 mt-5 text-[11px] text-slate-500 space-y-0.5">
            <div className="font-medium text-slate-700">{COLLEGE_CONFIG.labFacility}</div>
            <div>
              {COLLEGE_CONFIG.affiliation} · Demo password for all seeded accounts:{' '}
              <span className="font-mono font-semibold text-slate-700">smartlab2026</span>
            </div>
          </div>
        </div>

        {/* Right Panel: Sign-In / Registration / Recovery Card */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs flex flex-col justify-center">
          {/* Primary Mode Switcher */}
          {mode !== 'forgot' && (
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 mb-6">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setErrors({});
                  setAuthError(null);
                  setSuccessMsg(null);
                }}
                className={`py-2 px-4 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                  mode === 'login'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setErrors({});
                  setAuthError(null);
                  setSuccessMsg(null);
                }}
                className={`py-2 px-4 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                  mode === 'register'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Register Account</span>
              </button>
            </div>
          )}

          {authError && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
          )}

          {successMsg && (
            <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs space-y-2">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{successMsg}</span>
              </div>
              {pendingSignIn && (
                <button
                  type="button"
                  onClick={() => {
                    void login(pendingSignIn.email, pendingSignIn.role, pendingSignIn.password);
                  }}
                  className="w-full py-2 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors"
                >
                  Open SmartLab Workspace
                </button>
              )}
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={handleLoginSubmit} className="space-y-5">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {selectedRole === 'teacher'
                    ? 'Faculty Portal Login'
                    : selectedRole === 'student'
                    ? 'Student Portal Login'
                    : 'Administrator Login'}
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  {selectedRole === 'teacher'
                    ? 'Sign in with your faculty email or Employee ID to open your personal teaching workspace.'
                    : selectedRole === 'student'
                    ? 'Sign in strictly using your own University Seat Number (USN) and password.'
                    : 'Sign in with your administrator credentials.'}
                </p>
              </div>

              {/* Role Selection Tabs: Faculty, Student, Admin */}
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-2">
                  Portal Role
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => handleRoleChange('teacher')}
                    className={`py-2.5 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                      selectedRole === 'teacher'
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <Users className="w-4 h-4" />
                    <span>Faculty</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleRoleChange('student')}
                    className={`py-2.5 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                      selectedRole === 'student'
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <GraduationCap className="w-4 h-4" />
                    <span>Student</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleRoleChange('admin')}
                    className={`py-2.5 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                      selectedRole === 'admin'
                        ? 'bg-slate-900 border-slate-900 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>Admin</span>
                  </button>
                </div>
              </div>

              {/* Email / USN / Faculty ID */}
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                  {selectedRole === 'teacher'
                    ? 'Faculty Email or Employee ID'
                    : selectedRole === 'student'
                    ? 'Student University Seat Number (USN)'
                    : 'Administrator Email'}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    className={`w-full pl-9 pr-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:outline-hidden focus:border-blue-500 focus:bg-white ${
                      selectedRole === 'student' ? 'font-mono uppercase' : ''
                    }`}
                    placeholder={
                      selectedRole === 'teacher'
                        ? 'girish.sc@gsss.edu.in or TCH-ISE-012'
                        : selectedRole === 'student'
                        ? '4GW24IS010'
                        : 'admin.rajesh@gsss.edu.in'
                    }
                  />
                </div>
                {errors.identifier && (
                  <p className="text-[11px] text-rose-600 mt-1 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" />
                    {errors.identifier}
                  </p>
                )}
              </div>

              {/* Password */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-slate-700">Password</label>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setErrors({});
                      setAuthError(null);
                      setSuccessMsg(null);
                    }}
                    className="text-xs text-blue-600 hover:underline"
                  >
                    Password help?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-9 pr-9 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:outline-hidden focus:border-blue-500 focus:bg-white"
                    placeholder="Enter password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-700 p-0.5"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-[11px] text-rose-600 mt-1 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" />
                    {errors.password}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isLoggingIn}
                className="w-full py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold text-xs transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
              >
                {isLoggingIn ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Verifying Credentials...</span>
                  </>
                ) : (
                  <>
                    <span>
                      {selectedRole === 'teacher'
                        ? 'Sign In to Faculty Dashboard'
                        : selectedRole === 'admin'
                        ? 'Sign In to Admin Console'
                        : 'Sign In to Student Portal'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          ) : mode === 'register' ? (
            /* Registration Form (Faculty or Student) */
            <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                  Register Account Type
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setRegRole('teacher');
                      setErrors({});
                    }}
                    className={`py-2 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                      regRole === 'teacher'
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <Users className="w-4 h-4" />
                    <span>Faculty / Teacher</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRegRole('student');
                      setErrors({});
                    }}
                    className={`py-2 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                      regRole === 'student'
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <GraduationCap className="w-4 h-4" />
                    <span>Student</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1">
                    Full Name
                  </label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:outline-hidden focus:border-blue-500"
                      placeholder={
                        regRole === 'student' ? 'e.g. Ananya Sharma' : 'e.g. Prof. Kavitha M'
                      }
                    />
                  </div>
                  {errors.regName && (
                    <p className="text-[11px] text-rose-600 mt-1">{errors.regName}</p>
                  )}
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1">
                    Institutional Email
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="email"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:outline-hidden focus:border-blue-500"
                      placeholder="name@gsss.edu.in"
                    />
                  </div>
                  {errors.regEmail && (
                    <p className="text-[11px] text-rose-600 mt-1">{errors.regEmail}</p>
                  )}
                </div>
              </div>

              {regRole === 'student' ? (
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-xs font-medium text-slate-700 block mb-1">USN</label>
                    <input
                      type="text"
                      value={regUsn}
                      onChange={(e) => setRegUsn(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 font-mono text-xs focus:outline-hidden focus:border-blue-500 uppercase"
                      placeholder="4GW24IS015"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-700 block mb-1">Semester</label>
                    <select
                      value={regSemester}
                      onChange={(e) => setRegSemester(Number(e.target.value))}
                      className="w-full px-2 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:outline-hidden focus:border-blue-500 font-mono"
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                        <option key={s} value={s}>
                          Sem {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-700 block mb-1">Batch</label>
                    <select
                      value={regBatch}
                      onChange={(e) => setRegBatch(e.target.value as BatchName)}
                      className="w-full px-2 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:outline-hidden focus:border-blue-500 font-mono"
                    >
                      <option value="Batch A">Batch A</option>
                      <option value="Batch B">Batch B</option>
                      <option value="Batch C">Batch C</option>
                    </select>
                  </div>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="text-xs font-medium text-slate-700 block mb-1">
                        Employee ID
                      </label>
                      <input
                        type="text"
                        value={regEmployeeCode}
                        onChange={(e) => setRegEmployeeCode(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 font-mono text-xs focus:outline-hidden focus:border-blue-500 uppercase"
                        placeholder="TCH-ISE-104"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-slate-700 block mb-1">
                        Designation
                      </label>
                      <input
                        type="text"
                        value={regDesignation}
                        onChange={(e) => setRegDesignation(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:outline-hidden focus:border-blue-500"
                        placeholder="Assistant Professor"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-slate-700 block mb-1">
                        Lab Room
                      </label>
                      <div className="relative">
                        <Building2 className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                        <input
                          type="text"
                          value={regLabRoom}
                          onChange={(e) => setRegLabRoom(e.target.value)}
                          className="w-full pl-7 pr-2 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 font-mono text-xs focus:outline-hidden focus:border-blue-500 uppercase"
                          placeholder="ISE-LAB-01"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Assigned Teaching Batches Picker */}
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-800">
                        Assigned Teaching Batches
                      </span>
                      <span className="text-[11px] font-mono text-slate-500">
                        {regAssignedBatches.length} selected
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {regAssignedBatches.map((item) => (
                        <span
                          key={`${item.semester}-${item.batch}`}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-slate-200 text-[11px] font-mono text-slate-800"
                        >
                          <span>
                            Sem {item.semester} · {item.batch}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveDraftBatch(item.semester, item.batch)}
                            className="text-slate-400 hover:text-rose-600"
                            aria-label="Remove batch"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <select
                        value={draftSem}
                        onChange={(e) => setDraftSem(Number(e.target.value))}
                        className="px-2 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-mono text-slate-800"
                      >
                        {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                          <option key={s} value={s}>
                            Sem {s}
                          </option>
                        ))}
                      </select>
                      <select
                        value={draftBatch}
                        onChange={(e) => setDraftBatch(e.target.value as BatchName)}
                        className="px-2 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-mono text-slate-800"
                      >
                        <option value="Batch A">Batch A</option>
                        <option value="Batch B">Batch B</option>
                        <option value="Batch C">Batch C</option>
                      </select>
                      <button
                        type="button"
                        onClick={handleAddDraftBatch}
                        className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Batch</span>
                      </button>
                    </div>
                  </div>
                </>
              )}

              {errors.regUsn && (
                <p className="text-[11px] text-rose-600 -mt-1">{errors.regUsn}</p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1">
                    Department
                  </label>
                  <select
                    value={regDepartment}
                    onChange={(e) => setRegDepartment(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:outline-hidden focus:border-blue-500"
                  >
                    <option value="Information Science & Engineering">
                      Information Science &amp; Engineering
                    </option>
                    <option value="Computer Science & Engineering">
                      Computer Science &amp; Engineering
                    </option>
                    <option value="Artificial Intelligence & Data Science">
                      Artificial Intelligence &amp; Data Science
                    </option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="password"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:outline-hidden focus:border-blue-500"
                      placeholder="Minimum 6 characters"
                    />
                  </div>
                  {errors.regPassword && (
                    <p className="text-[11px] text-rose-600 mt-1">{errors.regPassword}</p>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold text-xs transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Saving Account...</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4" />
                    <span>
                      {regRole === 'teacher'
                        ? 'Create Faculty Account & Save'
                        : 'Create Student Account & Save'}
                    </span>
                  </>
                )}
              </button>
            </form>
          ) : (
            /* Honest Password Recovery Notice */
            <div className="space-y-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">Department Password Reset</h2>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  SmartLab authenticates directly against the department SQLite credential store and does not send external email reset tokens.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 text-xs text-slate-700 space-y-2">
                <p className="font-semibold text-slate-900">How to reset a forgotten password:</p>
                <ul className="list-disc pl-4 space-y-1">
                  <li>
                    <strong>Students &amp; Faculty:</strong> Contact the Lab Administrator (<strong>Prof. Rajesh Verma</strong> · <span className="font-mono">admin.rajesh@gsss.edu.in</span>) to update your account password from the Admin Console.
                  </li>
                  <li>
                    <strong>Demo Accounts:</strong> All seeded Student, Faculty, and Admin demo accounts use password <span className="font-mono font-bold text-blue-700">smartlab2026</span>.
                  </li>
                </ul>
              </div>

              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setErrors({});
                }}
                className="w-full py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs transition-colors"
              >
                Back to Sign In
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
