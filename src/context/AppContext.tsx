import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import {
  AcademicIntegrityAlert,
  AcademicScheme,
  ActivityLog,
  AuthorizedAbsenceCategory,
  AuthorizedAbsenceRequest,
  Batch,
  BatchName,
  ClipboardEventRecord,
  CompilationActivityLog,
  ConductionCriteriaConfig,
  ConductionEvaluationReport,
  DailyLabActivityReport,
  DailyLabBatchSummary,
  Experiment,
  ExperimentAttendanceStatus,
  ExperimentEvaluationRecord,
  FacultyNotificationItem,
  LabAttendanceSheet,
  LabSession,
  MakeupApprovalOption,
  MakeupLabRequest,
  PasteActivityLog,
  Quiz,
  QuizAttempt,
  QuizVivaMarkRecord,
  RubricComponentBreakdown,
  ScheduleSlot,
  Semester,
  StudentExecutionLog,
  StudentLabHistoryRecord,
  StudentLabSession,
  StudentNotificationItem,
  Subject,
  Submission,
  SupportedLanguage,
  TestCaseResult,
  User,
  UserRole,
} from '../types';
import { apiRequest, clearSessionToken, setSessionToken } from '../services/apiClient';
import {
  activateAcademicSchemeApi,
  assignLabProgramApi,
  createAcademicSchemeApi,
  deleteFacultyExperimentApi,
  reviewConductionBreakdownApi,
  saveFacultyExperimentApi,
  saveFacultySubjectApi,
  submitProgramOnServer,
  updateAcademicSchemeApi,
} from '../services/judge0Service';
import { findStudentAbsentBlock } from '../services/attendanceVerificationService';
import { DEDUCTION_RULES } from '../services/marksEvaluationService';
import { CodeComparisonResult } from '../services/similarityService';

export interface RegisterUserInput {
  name: string;
  email: string;
  password?: string;
  role: 'student' | 'teacher';
  usn?: string;
  semester?: number;
  batch?: BatchName;
  department: string;
  employeeCode?: string;
  designation?: string;
  labRoom?: string;
  assignedBatches?: Array<{ semester: number; batch: BatchName; subjectId: string }>;
  autoSignIn?: boolean;
}

export interface RegisterUserResult {
  success: boolean;
  syncedToSupabase: boolean;
  needsRlsPolicy?: boolean;
  message: string;
  errorMessage?: string;
  user?: User;
}

export interface LoginResult {
  success: boolean;
  error?: string;
  user?: User;
}

interface BootstrapPayload {
  user: User;
  users: User[];
  academicSchemes?: AcademicScheme[];
  activeScheme?: AcademicScheme;
  semesters: Semester[];
  batches: Batch[];
  subjects: Subject[];
  experiments: Experiment[];
  labSessions: LabSession[];
  studentLabSessions: StudentLabSession[];
  clipboardEvents: ClipboardEventRecord[];
  activityLogs: ActivityLog[];
  submissions: Submission[];
  integrityAlerts: AcademicIntegrityAlert[];
  studentNotifications: StudentNotificationItem[];
  facultyNotifications: FacultyNotificationItem[];
  quizzes: Quiz[];
  quizAttempts: QuizAttempt[];
  makeupRequests: MakeupLabRequest[];
  experimentEvaluations: ExperimentEvaluationRecord[];
  authorizedAbsenceRequests: AuthorizedAbsenceRequest[];
  pasteActivityLogs: PasteActivityLog[];
  compilationActivityLogs: CompilationActivityLog[];
  defaultMakeupPenalty: number;
  conductionCriteria: ConductionCriteriaConfig;
  labAttendanceSheets: LabAttendanceSheet[];
  studentExecutionLogs: StudentExecutionLog[];
  schedules: ScheduleSlot[];
  quizVivaMarks?: QuizVivaMarkRecord[];
  studentLabHistory?: StudentLabHistoryRecord[];
}

interface AppContextType {
  currentUser: User | null;
  currentRole: UserRole;
  isBootstrapping: boolean;
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  users: User[];
  academicSchemes: AcademicScheme[];
  activeScheme: AcademicScheme | null;
  semesters: Semester[];
  batches: Batch[];
  subjects: Subject[];
  experiments: Experiment[];
  labSessions: LabSession[];
  studentLabSessions: StudentLabSession[];
  clipboardEvents: ClipboardEventRecord[];
  activityLogs: ActivityLog[];
  submissions: Submission[];
  schedules: ScheduleSlot[];
  activeNavTab: string;
  setActiveNavTab: (tab: string) => void;
  activeLabSessionId: string | null;
  setActiveLabSessionId: (id: string | null) => void;
  activeLabSessions: LabSession[];
  activeBatchSession: LabSession | null;
  sessionRemainingSeconds: number;
  sessionStartTime: string;
  sessionEndTime: string;
  totalSessionMinutes: number;
  isLabTimerRunning: boolean;
  studentLabTimerSeconds: number;
  isSimulationActive: boolean;
  toggleSimulation: () => void;
  canStudentExecute: (
    user?: User | null,
    targetLabSessionId?: string | null,
    targetExperimentId?: string | null
  ) => {
    allowed: boolean;
    reason?: string;
    activeBatchSession: LabSession | null;
    isMakeupAccess?: boolean;
    isAbsentBlocked?: boolean;
    absentDetails?: LabAttendanceSheet;
  };
  startBatchLabSession: (params: {
    semesterNumber: number;
    batch: BatchName;
    durationMinutes?: number;
    subjectId?: string;
    experimentId?: string;
    programmingLanguage?: SupportedLanguage;
    title?: string;
    isCopyPasteRestricted?: boolean;
    evaluationActivityType?: 'viva' | 'quiz';
  }) => Promise<{ success: boolean; message: string; session?: LabSession }>;
  endBatchLabSession: (sessionId?: string) => Promise<void>;
  toggleSessionCopyPaste: (sessionId: string, restricted: boolean) => Promise<void>;
  updateSessionActivityType: (sessionId: string, activityType: 'viva' | 'quiz') => Promise<void>;
  integrityAlerts: AcademicIntegrityAlert[];
  handlePasteEvent: (
    pastedText: string,
    linesCount: number,
    charsCount: number,
    options?: { sourceType?: 'external' | 'internal'; experimentId?: string }
  ) => Promise<CodeComparisonResult | null>;
  reviewIntegrityAlert: (alertId: string, decision: string, remarks: string) => Promise<void>;
  dismissIntegrityAlert: (alertId: string, reason: string) => Promise<void>;
  experimentEvaluations: ExperimentEvaluationRecord[];
  authorizedAbsenceRequests: AuthorizedAbsenceRequest[];
  pasteActivityLogs: PasteActivityLog[];
  compilationActivityLogs: CompilationActivityLog[];
  defaultMakeupPenalty: number;
  updateDefaultMakeupPenalty: (penalty: number) => Promise<void>;
  conductionCriteria: ConductionCriteriaConfig;
  updateConductionCriteria: (
    criteria: ConductionCriteriaConfig
  ) => Promise<{ ok: boolean; error?: string; conductionCriteria?: ConductionCriteriaConfig }>;
  upsertExperimentEvaluation: (
    studentId: string,
    experimentId: string,
    patch: Partial<ExperimentEvaluationRecord>,
    auditReason?: string
  ) => Promise<void>;
  markRecordSubmitted: (
    studentId: string,
    experimentId: string,
    submitted: boolean,
    labRecordMarks?: number
  ) => Promise<void>;
  updateCohortActivityType: (params: {
    semesterNumber: number;
    batch: BatchName;
    experimentId: string;
    activityType: 'viva' | 'quiz';
    sessionId?: string;
  }) => Promise<void>;
  initializeCohortExperimentEvaluations: (
    semesterNumber: number,
    batch: BatchName,
    experimentId: string,
    defaultAttendance?: ExperimentAttendanceStatus
  ) => Promise<void>;
  submitAuthorizedAbsenceRequest: (input: {
    experimentId: string;
    dateOfAbsence: string;
    category: AuthorizedAbsenceCategory;
    reason: string;
    eventName: string;
    eventDescription: string;
    attachmentName?: string;
    attachmentType?: string;
    attachmentDataUrl?: string;
    remarks?: string;
  }) => Promise<{ success: boolean; message: string; request?: AuthorizedAbsenceRequest }>;
  reviewAuthorizedAbsenceRequest: (
    requestId: string,
    decision: 'Approved Authorized Absence' | 'Rejected',
    facultyRemarks: string,
    deadlineDate?: string,
    scheduledMakeupDate?: string
  ) => Promise<void>;
  scheduleMakeupForEvaluation: (params: {
    studentId: string;
    experimentId: string;
    scheduledDate: string;
    deadlineDate: string;
    penaltyAmount?: number;
    remarks?: string;
  }) => Promise<{ success: boolean; message: string }>;
  recordMakeupCompletionForEvaluation: (params: {
    studentId: string;
    experimentId: string;
    completedDate: string;
    labRecordMarks?: number;
    vivaMarks?: number;
    quizMarks?: number;
    executionMarks?: number;
    deadlineMissedPenalty?: number;
    makeupApprovalOption?: MakeupApprovalOption;
    configuredMakeupPenalty?: number;
    remarks?: string;
  }) => Promise<void>;
  labAttendanceSheets: LabAttendanceSheet[];
  studentExecutionLogs: StudentExecutionLog[];
  submitLabAttendance: (params: {
    date: string;
    labSessionId: string;
    semesterNumber: number;
    batch: BatchName;
    experimentId: string;
    entries: Array<{ studentId: string; studentName: string; usn: string; status: 'Present' | 'Absent' }>;
  }) => Promise<{ success: boolean; message: string; sheet?: LabAttendanceSheet }>;
  updateSubmittedAttendance: (params: {
    sheetId: string;
    entries: Array<{ studentId: string; studentName: string; usn: string; status: 'Present' | 'Absent' }>;
    reason: string;
  }) => Promise<{ success: boolean; message: string; sheet?: LabAttendanceSheet }>;
  getStudentAbsentStatus: (
    student: User | null | undefined,
    labSessionId?: string | null,
    experimentId?: string
  ) => { blocked: boolean; sheet?: LabAttendanceSheet; reason?: string };
  studentNotifications: StudentNotificationItem[];
  facultyNotifications: FacultyNotificationItem[];
  markStudentNotificationAsRead: (id: string) => Promise<void>;
  markAllStudentNotificationsAsRead: () => Promise<void>;
  deleteStudentNotification: (id: string) => Promise<void>;
  clearStudentNotifications: () => Promise<void>;
  acknowledgeStudentIntegrityWarning: (notificationId: string) => Promise<void>;
  markFacultyNotificationAsRead: (id: string) => Promise<void>;
  markAllFacultyNotificationsAsRead: () => Promise<void>;
  clearFacultyNotifications: () => Promise<void>;
  quizzes: Quiz[];
  quizAttempts: QuizAttempt[];
  createQuiz: (quiz: Omit<Quiz, 'id' | 'createdAt' | 'createdBy'>) => Promise<void>;
  toggleQuizStatus: (quizId: string, status: 'active' | 'draft' | 'closed') => Promise<void>;
  submitQuizAttempt: (
    quizId: string,
    answers: Record<string, number>,
    timeTakenMinutes: number
  ) => Promise<QuizAttempt | null>;
  makeupRequests: MakeupLabRequest[];
  requestMakeupLab: (params: {
    experimentId: string;
    missedLabDate: string;
    reason: string;
    preferredSlot: string;
  }) => Promise<{ success: boolean; message: string }>;
  approveMakeupRequest: (
    requestId: string,
    facultyRemarks?: string,
    scheduledMakeupDate?: string,
    completionDeadline?: string,
    penaltyAmount?: number,
    approvalOption?: MakeupApprovalOption
  ) => Promise<void>;
  rejectMakeupRequest: (requestId: string, facultyRemarks?: string) => Promise<void>;
  login: (identifier: string, role: UserRole, password?: string) => Promise<LoginResult>;
  registerUser: (input: RegisterUserInput) => Promise<RegisterUserResult>;
  logout: () => Promise<void>;
  switchDemoUser: (userId: string) => void;
  updateTeacherAssignedBatches: (
    teacherId: string,
    assignedBatches: Array<{ semester: number; batch: BatchName; subjectId: string }>,
    labRoom?: string
  ) => Promise<void>;
  startLab: (labSessionId: string) => Promise<void>;
  trackEditorInteraction: (
    isMeaningfulAction?: boolean,
    experimentId?: string,
    language?: SupportedLanguage
  ) => void;
  flushActivityHeartbeat: (params: {
    activityStatus: StudentLabSession['activityStatus'];
    deltaActiveSeconds: number;
    deltaIdleSeconds: number;
    deltaTypingSeconds: number;
    experimentId?: string;
    language?: SupportedLanguage;
  }) => Promise<void>;
  trackPageNavigation: (pageName: string) => void;
  setStudentCompiling: (isCompiling: boolean) => void;
  syncExecutionResult: (payload: {
    studentLabSession?: StudentLabSession | null;
    experimentEvaluation?: ExperimentEvaluationRecord | null;
    compilationLog?: CompilationActivityLog | null;
    executionLog?: StudentExecutionLog | null;
  }) => void;
  runLabSubmission: (params: {
    code: string;
    language: SupportedLanguage;
    labSessionId: string;
    experimentId: string;
  }) => Promise<{
    ok: boolean;
    error?: string;
    submission?: Submission;
    testCaseResults?: TestCaseResult[];
    conductionReport?: ConductionEvaluationReport;
  }>;
  recordCodeRun: (
    success: boolean,
    isError: boolean,
    actionType?: 'run' | 'submit',
    errorSummary?: string
  ) => void;
  recordClipboardAttempt: (
    action: 'copy' | 'paste' | 'cut',
    experimentId?: string
  ) => Promise<{ attemptCount: number; deductionApplied: number; warningText: string } | null>;
  updateActiveCode: (
    code: string,
    experimentId?: string,
    language?: SupportedLanguage
  ) => void;
  submitLabProgram: (code: string, status: any, score: number, execTime: number, memoryKb: number) => void;
  createLabSession: (session: Partial<LabSession>) => Promise<void>;
  updateLabSessionStatus: (
    sessionId: string,
    status: 'scheduled' | 'ongoing' | 'completed'
  ) => Promise<{ success: boolean; message?: string }>;
  gradeLabSession: (sessionId: string, score: number, feedback: string) => Promise<void>;
  approveStudentMarks: (sessionId: string, approvedScore: number, feedback: string) => Promise<void>;
  runAiEvaluationForSession: (sessionId: string) => Promise<void>;
  addStudent: (data: Partial<User>) => Promise<RegisterUserResult>;
  updateStudent: (id: string, data: Partial<User>) => Promise<void>;
  deleteStudent: (id: string) => Promise<void>;
  addTeacher: (data: Partial<User>) => Promise<RegisterUserResult>;
  updateTeacher: (id: string, data: Partial<User>) => Promise<void>;
  deleteTeacher: (id: string) => Promise<void>;
  addSubject: (data: Partial<Subject>) => Promise<void>;
  addExperiment: (data: Partial<Experiment>) => Promise<void>;
  addSemester: (semNumber: number, academicYear: string) => Promise<void>;
  addScheduleSlot: (slot: Omit<ScheduleSlot, 'id'>) => Promise<{ success: boolean; message?: string }>;
  deleteScheduleSlot: (id: string) => Promise<void>;
  logActivity: (action: string, details: string, severity?: 'info' | 'success' | 'warning' | 'alert') => void;
  resetAllData: () => Promise<void>;
  refreshBootstrap: () => Promise<boolean>;
  createAcademicScheme: (
    payload: Partial<AcademicScheme> & { activateImmediately?: boolean }
  ) => Promise<{ ok: boolean; error?: string; scheme?: AcademicScheme }>;
  updateAcademicScheme: (
    id: string,
    payload: Partial<AcademicScheme>
  ) => Promise<{ ok: boolean; error?: string; scheme?: AcademicScheme }>;
  activateAcademicScheme: (
    id: string
  ) => Promise<{ ok: boolean; error?: string; scheme?: AcademicScheme }>;
  saveFacultySubject: (
    payload: Partial<Subject> & { id?: string }
  ) => Promise<{ ok: boolean; error?: string; subject?: Subject }>;
  saveFacultyExperiment: (
    payload: Partial<Experiment> & { id?: string }
  ) => Promise<{ ok: boolean; error?: string; experiment?: Experiment }>;
  deleteFacultyExperiment: (id: string) => Promise<{ ok: boolean; error?: string }>;
  assignLabProgram: (payload: {
    experimentId: string;
    semesterNumber: number;
    batch: BatchName;
    assignScope: 'cohort' | 'individual';
    allowedStudentIds?: string[];
    evaluationActivityType?: 'viva' | 'quiz';
    isCopyPasteRestricted?: boolean;
    startDate?: string;
    startTime?: string;
    endTime?: string;
    durationMinutes?: number;
    instructions?: string;
    launchImmediately?: boolean;
  }) => Promise<{ ok: boolean; error?: string; session?: LabSession; assignedCount?: number }>;
  reviewConductionBreakdown: (
    studentId: string,
    experimentId: string,
    payload: {
      executionMarks?: number;
      rubricBreakdown5?: RubricComponentBreakdown;
      waiveDeductions?: boolean;
      facultyOverrideReason: string;
      facultyRemarks?: string;
    }
  ) => Promise<{ ok: boolean; error?: string; evaluation?: ExperimentEvaluationRecord }>;
  fetchDailyLabActivityReports: (filters: {
    semester: number;
    batch: BatchName;
    subjectId: string;
    date: string;
    labSessionId?: string;
  }) => Promise<{
    ok: boolean;
    error?: string;
    reports?: DailyLabActivityReport[];
    summary?: DailyLabBatchSummary;
    labSessions?: LabSession[];
    availableDates?: string[];
  }>;
  updateAdminFacultyPermissions: (
    teacherId: string,
    payload: {
      canAccessDailyReports?: boolean;
      assignedBatches?: Array<{ semester: number; batch: BatchName; subjectId: string }>;
      labRoom?: string;
    }
  ) => Promise<{ ok: boolean; error?: string; user?: User }>;
  quizVivaMarks: QuizVivaMarkRecord[];
  studentLabHistory: StudentLabHistoryRecord[];
  fetchQuizVivaMarks: (filters?: {
    semester?: number;
    batch?: BatchName;
    subjectId?: string;
    quizId?: string;
  }) => Promise<{ ok: boolean; error?: string; records?: QuizVivaMarkRecord[]; resolvedQuizId?: string }>;
  updateManualVivaMarks: (
    studentId: string,
    payload: {
      subjectId?: string;
      quizId?: string;
      experimentId?: string;
      vivaMarks: number;
      vivaMaxMarks?: number;
    }
  ) => Promise<{ ok: boolean; error?: string; record?: QuizVivaMarkRecord }>;
  updateBulkManualVivaMarks: (
    entries: Array<{
      studentId: string;
      subjectId?: string;
      quizId?: string;
      experimentId?: string;
      vivaMarks: number;
      vivaMaxMarks?: number;
    }>
  ) => Promise<{ ok: boolean; error?: string; records?: QuizVivaMarkRecord[] }>;
  fetchLabHistory: (filters?: {
    semester?: number;
    batch?: string;
    subjectId?: string;
    studentId?: string;
    date?: string;
    status?: string;
  }) => Promise<{ ok: boolean; error?: string; records?: StudentLabHistoryRecord[] }>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);
const THEME_STORAGE_KEY = 'smartlab_gsss_v7_theme';

function upsertById<T extends { id: string }>(list: T[], item: T, prepend = true): T[] {
  const idx = list.findIndex((x) => x.id === item.id);
  if (idx === -1) return prepend ? [item, ...list] : [...list, item];
  const copy = [...list];
  copy[idx] = item;
  return copy;
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const stored = localStorage.getItem(THEME_STORAGE_KEY);
      if (stored === 'light' || stored === 'dark') return stored;
    } catch {}
    return 'light';
  });

  useEffect(() => {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  const toggleTheme = () => setTheme((p) => (p === 'dark' ? 'light' : 'dark'));

  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [academicSchemes, setAcademicSchemes] = useState<AcademicScheme[]>([]);
  const [activeScheme, setActiveScheme] = useState<AcademicScheme | null>(null);
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [experiments, setExperiments] = useState<Experiment[]>([]);
  const [labSessions, setLabSessions] = useState<LabSession[]>([]);
  const [studentLabSessions, setStudentLabSessions] = useState<StudentLabSession[]>([]);
  const [clipboardEvents, setClipboardEvents] = useState<ClipboardEventRecord[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [integrityAlerts, setIntegrityAlerts] = useState<AcademicIntegrityAlert[]>([]);
  const [studentNotifications, setStudentNotifications] = useState<StudentNotificationItem[]>([]);
  const [facultyNotifications, setFacultyNotifications] = useState<FacultyNotificationItem[]>([]);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [quizAttempts, setQuizAttempts] = useState<QuizAttempt[]>([]);
  const [makeupRequests, setMakeupRequests] = useState<MakeupLabRequest[]>([]);
  const [experimentEvaluations, setExperimentEvaluations] = useState<ExperimentEvaluationRecord[]>([]);
  const [authorizedAbsenceRequests, setAuthorizedAbsenceRequests] = useState<AuthorizedAbsenceRequest[]>([]);
  const [pasteActivityLogs, setPasteActivityLogs] = useState<PasteActivityLog[]>([]);
  const [compilationActivityLogs, setCompilationActivityLogs] = useState<CompilationActivityLog[]>([]);
  const [defaultMakeupPenalty, setDefaultMakeupPenalty] = useState<number>(DEDUCTION_RULES.DEFAULT_MAKEUP_PENALTY);
  const [conductionCriteria, setConductionCriteria] = useState<ConductionCriteriaConfig>({
    executionAndCompilation: 6,
    programCorrectness: 6,
    testCaseResults: 6,
  });
  const [labAttendanceSheets, setLabAttendanceSheets] = useState<LabAttendanceSheet[]>([]);
  const [studentExecutionLogs, setStudentExecutionLogs] = useState<StudentExecutionLog[]>([]);
  const [schedules, setSchedules] = useState<ScheduleSlot[]>([]);
  const [quizVivaMarks, setQuizVivaMarks] = useState<QuizVivaMarkRecord[]>([]);
  const [studentLabHistory, setStudentLabHistory] = useState<StudentLabHistoryRecord[]>([]);

  const [activeNavTab, setActiveNavTab] = useState<string>('dashboard');
  const [activeLabSessionId, setActiveLabSessionId] = useState<string | null>(null);
  const [isSimulationActive, setIsSimulationActive] = useState<boolean>(false);
  const toggleSimulation = () => setIsSimulationActive((p) => !p);

  const currentRole: UserRole = currentUser?.role || 'student';

  const applyBootstrap = useCallback((payload: BootstrapPayload) => {
    setCurrentUser(payload.user);
    setUsers(payload.users || []);
    if (payload.academicSchemes) setAcademicSchemes(payload.academicSchemes);
    if (payload.activeScheme) {
      setActiveScheme(payload.activeScheme);
    } else if (payload.academicSchemes?.length) {
      setActiveScheme(payload.academicSchemes.find((s) => s.isActive) || payload.academicSchemes[0]);
    }
    setSemesters(payload.semesters || []);
    setBatches(payload.batches || []);
    setSubjects(payload.subjects || []);
    setExperiments(payload.experiments || []);
    setLabSessions(payload.labSessions || []);
    setStudentLabSessions(payload.studentLabSessions || []);
    setClipboardEvents(payload.clipboardEvents || []);
    setActivityLogs(payload.activityLogs || []);
    setSubmissions(payload.submissions || []);
    setIntegrityAlerts(payload.integrityAlerts || []);
    setStudentNotifications(payload.studentNotifications || []);
    setFacultyNotifications(payload.facultyNotifications || []);
    setQuizzes(payload.quizzes || []);
    setQuizAttempts(payload.quizAttempts || []);
    setMakeupRequests(payload.makeupRequests || []);
    setExperimentEvaluations(payload.experimentEvaluations || []);
    setAuthorizedAbsenceRequests(payload.authorizedAbsenceRequests || []);
    setPasteActivityLogs(payload.pasteActivityLogs || []);
    setCompilationActivityLogs(payload.compilationActivityLogs || []);
    setDefaultMakeupPenalty(
      typeof payload.defaultMakeupPenalty === 'number'
        ? payload.defaultMakeupPenalty
        : DEDUCTION_RULES.DEFAULT_MAKEUP_PENALTY
    );
    if (payload.conductionCriteria) {
      setConductionCriteria(payload.conductionCriteria);
    }
    setLabAttendanceSheets(payload.labAttendanceSheets || []);
    setStudentExecutionLogs(payload.studentExecutionLogs || []);
    setSchedules(payload.schedules || []);
    setQuizVivaMarks(payload.quizVivaMarks || []);
    setStudentLabHistory(payload.studentLabHistory || []);
  }, []);

  const loadDirectory = useCallback(async () => {
    const dir = await apiRequest<{
      teachers: User[];
      students: User[];
      subjects: Subject[];
      semesters: Semester[];
    }>('/api/auth/directory');
    if (dir.ok) {
      setUsers([...(dir.data.teachers || []), ...(dir.data.students || [])]);
      setSubjects(dir.data.subjects || []);
      setSemesters(dir.data.semesters || []);
    }
  }, []);

  const refreshBootstrap = useCallback(async (): Promise<boolean> => {
    const res = await apiRequest<BootstrapPayload>('/api/bootstrap');
    if (res.ok && res.data?.user) {
      applyBootstrap(res.data);
      return true;
    } else {
      if (res.status === 401) clearSessionToken();
      setCurrentUser(null);
      await loadDirectory();
      return false;
    }
  }, [applyBootstrap, loadDirectory]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const me = await apiRequest<{ user: User | null }>('/api/auth/me');
        if (!active) return;
        if (me.ok && me.data?.user) {
          await refreshBootstrap();
        } else {
          if (me.ok || me.status === 401) {
            clearSessionToken();
          }
          await loadDirectory();
        }
      } catch {
        // Ensure bootstrapping never leaves an unhandled promise rejection
      } finally {
        if (active) setIsBootstrapping(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadDirectory, refreshBootstrap]);

  // Keep student lab access & attendance lock state synced live without manual page reload
  useEffect(() => {
    if (!currentUser || currentUser.role !== 'student') return;
    const syncTimer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshBootstrap();
      }
    }, 20000);
    return () => clearInterval(syncTimer);
  }, [currentUser?.id, currentUser?.role, refreshBootstrap]);

  // Derived active sessions
  const activeLabSessions = labSessions.filter((ls) => ls.status === 'ongoing');

  const activeBatchSession: LabSession | null = (() => {
    if (!currentUser) return null;
    if (currentUser.role === 'teacher') {
      const own = activeLabSessions.find((ls) => ls.teacherId === currentUser.id);
      if (own) return own;
      const assigned = currentUser.assignedBatches || [];
      return (
        activeLabSessions.find((ls) =>
          assigned.some((ab) => ab.semester === ls.semesterNumber && ab.batch === ls.batch)
        ) || null
      );
    }
    if (currentUser.role === 'student') {
      const sem = currentUser.semester || currentUser.currentSemester || 5;
      const batch = currentUser.batch || 'Batch A';
      return (
        activeLabSessions.find(
          (ls) =>
            !ls.isMakeup &&
            ls.semesterNumber === sem &&
            ls.batch === batch &&
            (!ls.allowedStudentIds ||
              ls.allowedStudentIds.length === 0 ||
              ls.allowedStudentIds.includes(currentUser.id))
        ) ||
        activeLabSessions.find(
          (ls) => ls.isMakeup && ls.allowedStudentIds?.includes(currentUser.id)
        ) ||
        null
      );
    }
    return activeLabSessions[0] || null;
  })();

  useEffect(() => {
    if (!currentUser) {
      setActiveLabSessionId(null);
      return;
    }
    if (activeBatchSession && !activeLabSessionId) {
      setActiveLabSessionId(activeBatchSession.id);
    }
  }, [currentUser, activeBatchSession, activeLabSessionId]);

  const currentStudentSession =
    currentUser?.role === 'student' && activeLabSessionId
      ? studentLabSessions.find(
          (s) => s.studentId === currentUser.id && s.labSessionId === activeLabSessionId
        ) || null
      : null;

  const totalSessionMinutes = activeBatchSession?.durationMinutes || 120;
  const sessionStartTime = activeBatchSession?.startTime || '09:00';
  const sessionEndTime = activeBatchSession?.endTime || '11:00';
  const isLabTimerRunning = Boolean(activeBatchSession && activeBatchSession.status === 'ongoing');

  const [sessionRemainingSeconds, setSessionRemainingSeconds] = useState<number>(7200);

  useEffect(() => {
    if (!activeBatchSession) {
      setSessionRemainingSeconds(7200);
      return;
    }
    const durSec = (activeBatchSession.durationMinutes || 120) * 60;
    const startedMs = activeBatchSession.startedAt
      ? new Date(activeBatchSession.startedAt).getTime()
      : Date.now();
    const updateTick = () => {
      const elapsed = Math.max(0, Math.floor((Date.now() - startedMs) / 1000));
      setSessionRemainingSeconds(Math.max(0, durSec - elapsed));
    };
    updateTick();
    const timer = setInterval(updateTick, 1000);
    return () => clearInterval(timer);
  }, [activeBatchSession]);

  const studentLabTimerSeconds = currentStudentSession?.remainingSeconds ?? sessionRemainingSeconds;

  const getStudentAbsentStatus = (
    student: User | null | undefined,
    labSessionId?: string | null,
    experimentId?: string
  ) => {
    const targetSession = labSessionId
      ? labSessions.find((s) => s.id === labSessionId) || null
      : activeBatchSession;
    return findStudentAbsentBlock({
      student,
      labSession: targetSession,
      experimentId: experimentId || targetSession?.experimentId,
      attendanceSheets: labAttendanceSheets,
    });
  };

  const canStudentExecute = (
    user?: User | null,
    targetLabSessionId?: string | null,
    targetExperimentId?: string | null
  ) => {
    const target = user ?? currentUser;
    if (!target) {
      return { allowed: false, reason: 'Please sign in first.', activeBatchSession: null };
    }
    if (target.role !== 'student') {
      return { allowed: true, activeBatchSession };
    }

    const sem = target.semester || target.currentSemester || 5;
    const batch = target.batch || 'Batch A';

    let matchedSession: LabSession | null = null;
    let isMakeupAccess = false;

    if (targetLabSessionId) {
      const specific = labSessions.find((s) => s.id === targetLabSessionId);
      if (!specific) {
        return {
          allowed: false,
          reason: 'Target laboratory session was not found.',
          activeBatchSession: null,
        };
      }
      if (specific.isMakeup) {
        if (!specific.allowedStudentIds?.includes(target.id)) {
          return {
            allowed: false,
            reason: 'Access denied: this make-up session is not assigned to your USN.',
            activeBatchSession: null,
          };
        }
        if (specific.status !== 'ongoing') {
          return {
            allowed: false,
            reason: 'Make-up laboratory session is not currently active.',
            activeBatchSession: null,
          };
        }
        if (targetExperimentId && targetExperimentId !== specific.experimentId) {
          return {
            allowed: false,
            reason: 'Access denied: make-up laboratory session only authorizes its assigned experiment.',
            activeBatchSession: specific,
          };
        }
        matchedSession = specific;
        isMakeupAccess = true;
      } else {
        if (
          specific.allowedStudentIds &&
          specific.allowedStudentIds.length > 0 &&
          !specific.allowedStudentIds.includes(target.id)
        ) {
          return {
            allowed: false,
            reason: 'Access denied: this laboratory program is assigned to selected students only.',
            activeBatchSession: null,
          };
        }
        const regAbsent = findStudentAbsentBlock({
          student: target,
          labSession: specific,
          experimentId: targetExperimentId || specific.experimentId,
          attendanceSheets: labAttendanceSheets,
        });
        if (regAbsent.blocked) {
          return {
            allowed: false,
            reason: regAbsent.reason,
            activeBatchSession: specific,
            isAbsentBlocked: true,
            absentDetails: regAbsent.sheet,
          };
        }
        if (specific.status !== 'ongoing' || specific.semesterNumber !== sem || specific.batch !== batch) {
          return {
            allowed: false,
            reason: `Laboratory session "${specific.title}" is not currently active for your batch.`,
            activeBatchSession: null,
          };
        }
        matchedSession = specific;
      }
    } else {
      matchedSession =
        activeLabSessions.find(
          (s) =>
            !s.isMakeup &&
            s.semesterNumber === sem &&
            s.batch === batch &&
            (!s.allowedStudentIds ||
              s.allowedStudentIds.length === 0 ||
              s.allowedStudentIds.includes(target.id))
        ) || null;

      if (matchedSession) {
        const regAbsent = findStudentAbsentBlock({
          student: target,
          labSession: matchedSession,
          experimentId: matchedSession.experimentId,
          attendanceSheets: labAttendanceSheets,
        });
        if (regAbsent.blocked) {
          return {
            allowed: false,
            reason: regAbsent.reason,
            activeBatchSession: matchedSession,
            isAbsentBlocked: true,
            absentDetails: regAbsent.sheet,
          };
        }
      } else {
        const makeup = activeLabSessions.find(
          (s) => s.isMakeup && s.allowedStudentIds?.includes(target.id)
        );
        if (makeup) {
          matchedSession = makeup;
          isMakeupAccess = true;
        } else {
          const absentBlock = findStudentAbsentBlock({
            student: target,
            labSession: null,
            attendanceSheets: labAttendanceSheets,
          });
          if (absentBlock.blocked) {
            return {
              allowed: false,
              reason: absentBlock.reason,
              activeBatchSession: null,
              isAbsentBlocked: true,
              absentDetails: absentBlock.sheet,
            };
          }
        }
      }
    }

    if (!matchedSession) {
      return {
        allowed: false,
        reason: `No active laboratory session is currently running for Semester ${sem} (${batch}).`,
        activeBatchSession: null,
      };
    }

    return { allowed: true, activeBatchSession: matchedSession, isMakeupAccess };
  };

  // --- Auth Actions ---
  const login = async (identifier: string, role: UserRole, password?: string): Promise<LoginResult> => {
    const res = await apiRequest<{
      user?: User;
      sessionToken?: string;
      bootstrap?: BootstrapPayload;
      error?: string;
    }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, role, password }),
    });
    if (!res.ok || !res.data?.user) {
      return { success: false, error: res.error || 'Authentication failed.' };
    }
    if (res.data.sessionToken) {
      setSessionToken(res.data.sessionToken);
    }
    if (res.data.bootstrap?.user) {
      applyBootstrap(res.data.bootstrap);
    } else {
      const ok = await refreshBootstrap();
      if (!ok) {
        clearSessionToken();
        return { success: false, error: 'Unable to establish authenticated session. Please try again.' };
      }
    }
    setActiveNavTab('dashboard');
    return { success: true, user: res.data.user };
  };

  const registerUser = async (input: RegisterUserInput): Promise<RegisterUserResult> => {
    const res = await apiRequest<{
      success?: boolean;
      user?: User;
      sessionToken?: string;
      message?: string;
      error?: string;
    }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(input),
    });

    if (!res.ok || !res.data?.user) {
      return {
        success: false,
        syncedToSupabase: false,
        message: res.error || 'Registration failed.',
        errorMessage: res.error,
      };
    }

    if (input.autoSignIn !== false) {
      if (res.data.sessionToken) {
        setSessionToken(res.data.sessionToken);
      }
      await refreshBootstrap();
      setActiveNavTab('dashboard');
    } else {
      await loadDirectory();
    }

    return {
      success: true,
      syncedToSupabase: true,
      message: res.data.message || 'Account registered successfully.',
      user: res.data.user,
    };
  };

  const logout = async () => {
    await apiRequest('/api/auth/logout', { method: 'POST' });
    clearSessionToken();
    setCurrentUser(null);
    setActiveLabSessionId(null);
    setActiveNavTab('dashboard');
    await loadDirectory();
  };

  const switchDemoUser = (_userId: string) => {
    void logout();
  };

  const updateTeacherAssignedBatches = async (
    teacherId: string,
    assignedBatches: Array<{ semester: number; batch: BatchName; subjectId: string }>,
    labRoom?: string
  ) => {
    const res = await apiRequest<{ user: User }>('/api/teacher/batches', {
      method: 'PUT',
      body: JSON.stringify({ teacherId, assignedBatches, labRoom }),
    });
    if (res.ok && res.data?.user) {
      setUsers((prev) => upsertById(prev, res.data.user, false));
      if (currentUser?.id === res.data.user.id) {
        setCurrentUser(res.data.user);
      }
    }
  };

  // --- Lab Workspace & Execution Sync ---
  const pendingCodeRef = useRef<string | null>(null);
  const pendingDraftMetaRef = useRef<{ experimentId?: string; language?: SupportedLanguage }>({});
  const interactionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const startLab = async (labSessionId: string) => {
    setActiveLabSessionId(labSessionId);
    setActiveNavTab('editor');
    const res = await apiRequest<{
      studentLabSession?: StudentLabSession;
      experimentEvaluation?: ExperimentEvaluationRecord;
      isAbsentBlocked?: boolean;
    }>('/api/lab/start', {
      method: 'POST',
      body: JSON.stringify({ labSessionId }),
    });
    if (res.ok) {
      if (res.data.studentLabSession) {
        setStudentLabSessions((prev) => upsertById(prev, res.data.studentLabSession!));
      }
      if (res.data.experimentEvaluation) {
        setExperimentEvaluations((prev) => upsertById(prev, res.data.experimentEvaluation!));
      }
      void fetchLabHistory();
    } else if (res.status === 403) {
      void refreshBootstrap();
    }
  };

  const flushInteraction = useCallback(
    async (
      activityStatus: StudentLabSession['activityStatus'],
      deltaActive = 0,
      recordCodeModification = false,
      explicitExperimentId?: string,
      explicitLanguage?: SupportedLanguage
    ) => {
      if (!currentUser || currentUser.role !== 'student' || !activeLabSessionId) return;
      const targetLs = labSessions.find((s) => s.id === activeLabSessionId) || null;
      const expId =
        explicitExperimentId || pendingDraftMetaRef.current.experimentId || targetLs?.experimentId;
      const lang =
        explicitLanguage || pendingDraftMetaRef.current.language || targetLs?.programmingLanguage;
      const absentCheck = findStudentAbsentBlock({
        student: currentUser,
        labSession: targetLs,
        experimentId: expId,
        attendanceSheets: labAttendanceSheets,
      });
      if (absentCheck.blocked) return;

      const res = await apiRequest<{ studentLabSession?: StudentLabSession }>('/api/lab/interaction', {
        method: 'POST',
        body: JSON.stringify({
          labSessionId: activeLabSessionId,
          experimentId: expId,
          language: lang,
          currentCode: pendingCodeRef.current ?? undefined,
          activityStatus,
          deltaActiveSeconds: deltaActive,
          deltaTypingSeconds: recordCodeModification ? deltaActive : 0,
          remainingSeconds: sessionRemainingSeconds,
          recordCodeModification,
        }),
      });
      if (res.ok && res.data?.studentLabSession) {
        setStudentLabSessions((prev) => upsertById(prev, res.data.studentLabSession!));
      } else if (res.status === 403) {
        void refreshBootstrap();
      }
    },
    [currentUser, activeLabSessionId, sessionRemainingSeconds, labSessions, labAttendanceSheets, refreshBootstrap]
  );

  const flushActivityHeartbeat = useCallback(
    async (params: {
      activityStatus: StudentLabSession['activityStatus'];
      deltaActiveSeconds: number;
      deltaIdleSeconds: number;
      deltaTypingSeconds: number;
      experimentId?: string;
      language?: SupportedLanguage;
    }) => {
      if (!currentUser || currentUser.role !== 'student' || !activeLabSessionId) return;
      const targetLs = labSessions.find((s) => s.id === activeLabSessionId) || null;
      const expId =
        params.experimentId || pendingDraftMetaRef.current.experimentId || targetLs?.experimentId;
      const lang =
        params.language || pendingDraftMetaRef.current.language || targetLs?.programmingLanguage;
      const absentCheck = findStudentAbsentBlock({
        student: currentUser,
        labSession: targetLs,
        experimentId: expId,
        attendanceSheets: labAttendanceSheets,
      });
      if (absentCheck.blocked) return;

      const res = await apiRequest<{ studentLabSession?: StudentLabSession }>('/api/lab/interaction', {
        method: 'POST',
        body: JSON.stringify({
          labSessionId: activeLabSessionId,
          experimentId: expId,
          language: lang,
          currentCode: pendingCodeRef.current ?? undefined,
          activityStatus: params.activityStatus,
          deltaActiveSeconds: params.deltaActiveSeconds,
          deltaIdleSeconds: params.deltaIdleSeconds,
          deltaTypingSeconds: params.deltaTypingSeconds,
          remainingSeconds: sessionRemainingSeconds,
          recordCodeModification: false,
        }),
      });
      if (res.ok && res.data?.studentLabSession) {
        setStudentLabSessions((prev) => upsertById(prev, res.data.studentLabSession!));
      } else if (res.status === 403) {
        void refreshBootstrap();
      }
    },
    [currentUser, activeLabSessionId, sessionRemainingSeconds, labSessions, labAttendanceSheets, refreshBootstrap]
  );

  const trackEditorInteraction = (
    isMeaningfulAction = false,
    experimentId?: string,
    language?: SupportedLanguage
  ) => {
    if (!currentUser || currentUser.role !== 'student' || !activeLabSessionId) return;
    if (canStudentExecute(currentUser, activeLabSessionId, experimentId).isAbsentBlocked) return;
    if (experimentId) pendingDraftMetaRef.current.experimentId = experimentId;
    if (language) pendingDraftMetaRef.current.language = language;
    if (interactionTimerRef.current) clearTimeout(interactionTimerRef.current);
    interactionTimerRef.current = setTimeout(() => {
      void flushInteraction('Typing', isMeaningfulAction ? 3 : 1, isMeaningfulAction, experimentId, language);
    }, 1200);
  };

  const fetchDailyLabActivityReports: AppContextType['fetchDailyLabActivityReports'] = async (
    filters
  ) => {
    const qs = new URLSearchParams({
      semester: String(filters.semester),
      batch: filters.batch,
      subjectId: filters.subjectId,
      date: filters.date,
    });
    if (filters.labSessionId && filters.labSessionId !== 'all') {
      qs.set('labSessionId', filters.labSessionId);
    }
    const res = await apiRequest<{
      reports?: DailyLabActivityReport[];
      summary?: DailyLabBatchSummary;
      labSessions?: LabSession[];
      availableDates?: string[];
      error?: string;
    }>(`/api/reports/daily-activity?${qs.toString()}`);
    if (!res.ok) {
      return { ok: false, error: res.error || 'Failed to load Daily Lab Activity Reports.' };
    }
    return {
      ok: true,
      reports: res.data.reports || [],
      summary: res.data.summary,
      labSessions: res.data.labSessions || [],
      availableDates: res.data.availableDates || [],
    };
  };

  const updateAdminFacultyPermissions: AppContextType['updateAdminFacultyPermissions'] = async (
    teacherId,
    payload
  ) => {
    const res = await apiRequest<{ user?: User; error?: string }>(
      `/api/admin/faculty-permissions/${encodeURIComponent(teacherId)}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      }
    );
    if (!res.ok || !res.data?.user) {
      return { ok: false, error: res.error || 'Failed to update faculty permissions.' };
    }
    setUsers((prev) => upsertById(prev, res.data.user!, false));
    if (currentUser?.id === res.data.user.id) {
      setCurrentUser(res.data.user);
    }
    return { ok: true, user: res.data.user };
  };

  const fetchQuizVivaMarks: AppContextType['fetchQuizVivaMarks'] = async (filters) => {
    const qs = new URLSearchParams();
    if (filters?.semester !== undefined) qs.set('semester', String(filters.semester));
    if (filters?.batch) qs.set('batch', filters.batch);
    if (filters?.subjectId) qs.set('subjectId', filters.subjectId);
    if (filters?.quizId) qs.set('quizId', filters.quizId);
    const url = qs.toString() ? `/api/marks/quiz-viva?${qs.toString()}` : '/api/marks/quiz-viva';
    const res = await apiRequest<{
      records?: QuizVivaMarkRecord[];
      resolvedQuizId?: string;
      error?: string;
    }>(url);
    if (!res.ok) {
      return { ok: false, error: res.error || 'Failed to load combined Quiz & Viva marks.' };
    }
    const recs = res.data.records || [];
    if (!filters) {
      setQuizVivaMarks(recs);
    }
    return { ok: true, records: recs, resolvedQuizId: res.data.resolvedQuizId };
  };

  const updateManualVivaMarks: AppContextType['updateManualVivaMarks'] = async (
    studentId,
    payload
  ) => {
    const res = await apiRequest<{
      success?: boolean;
      record?: QuizVivaMarkRecord;
      experimentEvaluation?: ExperimentEvaluationRecord | null;
      error?: string;
    }>(`/api/marks/quiz-viva/${encodeURIComponent(studentId)}/viva`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    if (!res.ok || !res.data?.record) {
      return { ok: false, error: res.error || 'Failed to update manual viva marks.' };
    }
    setQuizVivaMarks((prev) => upsertById(prev, res.data.record!));
    if (res.data.experimentEvaluation) {
      setExperimentEvaluations((prev) => upsertById(prev, res.data.experimentEvaluation!, false));
    }
    return { ok: true, record: res.data.record };
  };

  const updateBulkManualVivaMarks: AppContextType['updateBulkManualVivaMarks'] = async (
    entries
  ) => {
    const res = await apiRequest<{
      success?: boolean;
      records?: QuizVivaMarkRecord[];
      evaluations?: ExperimentEvaluationRecord[];
      error?: string;
    }>('/api/marks/quiz-viva/bulk', {
      method: 'PUT',
      body: JSON.stringify({ entries }),
    });
    if (!res.ok || !res.data?.records) {
      return { ok: false, error: res.error || 'Failed to save manual viva marks.' };
    }
    setQuizVivaMarks((prev) => {
      let next = prev;
      for (const rec of res.data.records!) {
        next = upsertById(next, rec);
      }
      return next;
    });
    if (res.data.evaluations?.length) {
      setExperimentEvaluations((prev) => {
        let next = prev;
        for (const ev of res.data.evaluations!) {
          next = upsertById(next, ev, false);
        }
        return next;
      });
    }
    return { ok: true, records: res.data.records };
  };

  const fetchLabHistory: AppContextType['fetchLabHistory'] = async (filters) => {
    const qs = new URLSearchParams();
    if (filters?.semester !== undefined) qs.set('semester', String(filters.semester));
    if (filters?.batch && filters.batch !== 'all') qs.set('batch', filters.batch);
    if (filters?.subjectId && filters.subjectId !== 'all') qs.set('subjectId', filters.subjectId);
    if (filters?.studentId && filters.studentId !== 'all') qs.set('studentId', filters.studentId);
    if (filters?.date) qs.set('date', filters.date);
    if (filters?.status && filters.status !== 'all') qs.set('status', filters.status);
    const url = qs.toString() ? `/api/lab-history?${qs.toString()}` : '/api/lab-history';
    const res = await apiRequest<{ records?: StudentLabHistoryRecord[]; error?: string }>(url);
    if (!res.ok) {
      return { ok: false, error: res.error || 'Failed to load Student Lab History.' };
    }
    const recs = res.data.records || [];
    if (!filters || (!filters.batch && !filters.subjectId && !filters.studentId && !filters.date && !filters.status)) {
      setStudentLabHistory(recs);
    }
    return { ok: true, records: recs };
  };

  const trackPageNavigation = (_pageName: string) => {
    // No-op lightweight UI tracker
  };

  const setStudentCompiling = (isCompiling: boolean) => {
    if (!currentUser || currentUser.role !== 'student' || !activeLabSessionId) return;
    if (canStudentExecute(currentUser, activeLabSessionId).isAbsentBlocked) return;
    setStudentLabSessions((prev) =>
      prev.map((s) =>
        s.studentId === currentUser.id && s.labSessionId === activeLabSessionId
          ? { ...s, activityStatus: isCompiling ? 'Compiling' : 'Typing' }
          : s
      )
    );
  };

  const updateActiveCode = (
    code: string,
    experimentId?: string,
    language?: SupportedLanguage
  ) => {
    if (currentUser?.role === 'student' && canStudentExecute(currentUser, activeLabSessionId, experimentId).isAbsentBlocked) {
      return;
    }
    pendingCodeRef.current = code;
    if (experimentId) pendingDraftMetaRef.current.experimentId = experimentId;
    if (language) pendingDraftMetaRef.current.language = language;
    if (!currentUser || currentUser.role !== 'student' || !activeLabSessionId) return;
    const targetLs = labSessions.find((s) => s.id === activeLabSessionId);
    const expKey = experimentId || targetLs?.experimentId;
    setStudentLabSessions((prev) =>
      prev.map((s) => {
        if (s.studentId !== currentUser.id || s.labSessionId !== activeLabSessionId) return s;
        const nextDrafts = expKey
          ? {
              ...(s.draftsByExperiment || {}),
              [expKey]: {
                code,
                language: language || s.programmingLanguage,
                updatedAt: new Date().toISOString(),
              },
            }
          : s.draftsByExperiment;
        return {
          ...s,
          currentCode: !expKey || expKey === targetLs?.experimentId ? code : s.currentCode,
          draftsByExperiment: nextDrafts,
        };
      })
    );
  };

  const syncExecutionResult = (payload: {
    studentLabSession?: StudentLabSession | null;
    experimentEvaluation?: ExperimentEvaluationRecord | null;
    compilationLog?: CompilationActivityLog | null;
    executionLog?: StudentExecutionLog | null;
  }) => {
    if (payload.studentLabSession) {
      setStudentLabSessions((prev) => upsertById(prev, payload.studentLabSession!));
    }
    if (payload.experimentEvaluation) {
      setExperimentEvaluations((prev) => upsertById(prev, payload.experimentEvaluation!));
    }
    if (payload.compilationLog) {
      setCompilationActivityLogs((prev) => [payload.compilationLog!, ...prev]);
    }
    if (payload.executionLog) {
      setStudentExecutionLogs((prev) => [payload.executionLog!, ...prev]);
    }
  };

  const runLabSubmission = async (params: {
    code: string;
    language: SupportedLanguage;
    labSessionId: string;
    experimentId: string;
  }) => {
    const res = await submitProgramOnServer(params);
    if (!res.ok) {
      // Refresh execution logs in case server recorded a blocked_absent attempt
      void refreshBootstrap();
      return { ok: false, error: res.error || 'Submission failed.' };
    }
    if (res.submission) {
      setSubmissions((prev) => [res.submission!, ...prev]);
    }
    if (res.studentLabSession) {
      setStudentLabSessions((prev) => upsertById(prev, res.studentLabSession!));
    }
    if (res.experimentEvaluation) {
      setExperimentEvaluations((prev) => upsertById(prev, res.experimentEvaluation!));
    }
    if (res.facultyNotification) {
      setFacultyNotifications((prev) => [res.facultyNotification!, ...prev]);
    }
    if (res.compilationLog) {
      setCompilationActivityLogs((prev) => [res.compilationLog!, ...prev]);
    }
    if (res.executionLog) {
      setStudentExecutionLogs((prev) => [res.executionLog!, ...prev]);
    }
    void fetchLabHistory();
    return {
      ok: true,
      submission: res.submission,
      testCaseResults: res.testCaseResults,
      conductionReport: res.conductionReport,
    };
  };

  const recordCodeRun = () => {
    // Server /api/execute and /api/submit record compilation attempts atomically.
  };

  const recordClipboardAttempt = async (
    action: 'copy' | 'paste' | 'cut',
    experimentId?: string
  ): Promise<{ attemptCount: number; deductionApplied: number; warningText: string } | null> => {
    if (!currentUser || currentUser.role !== 'student') return null;
    const targetSessionId = activeLabSessionId || activeBatchSession?.id;
    if (canStudentExecute(currentUser, targetSessionId).isAbsentBlocked) return null;
    const res = await apiRequest<{
      attemptCount?: number;
      deductionApplied?: number;
      warningText?: string;
      clipboardEvent?: ClipboardEventRecord;
      studentLabSession?: StudentLabSession;
      experimentEvaluation?: ExperimentEvaluationRecord;
      pasteLog?: PasteActivityLog;
      alert?: AcademicIntegrityAlert;
      studentNotification?: StudentNotificationItem;
      facultyNotification?: FacultyNotificationItem;
    }>('/api/lab/paste', {
      method: 'POST',
      body: JSON.stringify({
        pastedText: '',
        linesCount: 1,
        charsCount: 0,
        sourceType: 'external',
        labSessionId: targetSessionId,
        experimentId,
        action,
      }),
    });
    if (!res.ok) {
      void refreshBootstrap();
      return null;
    }
    if (res.data.clipboardEvent) {
      setClipboardEvents((prev) => [res.data.clipboardEvent!, ...prev]);
    }
    if (res.data.studentLabSession) {
      setStudentLabSessions((prev) => upsertById(prev, res.data.studentLabSession!));
    }
    if (res.data.experimentEvaluation) {
      setExperimentEvaluations((prev) => upsertById(prev, res.data.experimentEvaluation!));
    }
    if (res.data.pasteLog) {
      setPasteActivityLogs((prev) => [res.data.pasteLog!, ...prev]);
    }
    if (res.data.alert) {
      setIntegrityAlerts((prev) => upsertById(prev, res.data.alert!));
    }
    if (res.data.studentNotification) {
      setStudentNotifications((prev) => [res.data.studentNotification!, ...prev]);
    }
    if (res.data.facultyNotification) {
      setFacultyNotifications((prev) => [res.data.facultyNotification!, ...prev]);
    }
    return {
      attemptCount: res.data.attemptCount ?? res.data.experimentEvaluation?.pasteAttempts ?? 1,
      deductionApplied:
        res.data.deductionApplied ?? res.data.experimentEvaluation?.pasteDeduction ?? 0,
      warningText:
        res.data.warningText ||
        `Blocked ${action.toUpperCase()} attempt inside lab editor.`,
    };
  };

  const submitLabProgram = () => {
    // Superseded by runLabSubmission()
  };

  const handlePasteEvent = async (
    pastedText: string,
    linesCount: number,
    charsCount: number,
    options?: { sourceType?: 'external' | 'internal'; experimentId?: string }
  ): Promise<CodeComparisonResult | null> => {
    if (!currentUser || currentUser.role !== 'student') return null;
    const targetSessionId = activeLabSessionId || activeBatchSession?.id;
    if (canStudentExecute(currentUser, targetSessionId).isAbsentBlocked) return null;
    const res = await apiRequest<{
      analysis?: CodeComparisonResult;
      clipboardEvent?: ClipboardEventRecord;
      studentLabSession?: StudentLabSession;
      experimentEvaluation?: ExperimentEvaluationRecord;
      pasteLog?: PasteActivityLog;
      alert?: AcademicIntegrityAlert;
      studentNotification?: StudentNotificationItem;
      facultyNotification?: FacultyNotificationItem;
    }>('/api/lab/paste', {
      method: 'POST',
      body: JSON.stringify({
        pastedText,
        linesCount,
        charsCount,
        sourceType: options?.sourceType || 'external',
        labSessionId: targetSessionId,
        experimentId: options?.experimentId,
      }),
    });

    if (!res.ok) {
      void refreshBootstrap();
      return null;
    }
    if (res.data.clipboardEvent) {
      setClipboardEvents((prev) => [res.data.clipboardEvent!, ...prev]);
    }
    if (res.data.studentLabSession) {
      setStudentLabSessions((prev) => upsertById(prev, res.data.studentLabSession!));
    }
    if (res.data.experimentEvaluation) {
      setExperimentEvaluations((prev) => upsertById(prev, res.data.experimentEvaluation!));
    }
    if (res.data.pasteLog) {
      setPasteActivityLogs((prev) => [res.data.pasteLog!, ...prev]);
    }
    if (res.data.alert) {
      setIntegrityAlerts((prev) => upsertById(prev, res.data.alert!));
    }
    if (res.data.studentNotification) {
      setStudentNotifications((prev) => [res.data.studentNotification!, ...prev]);
    }
    if (res.data.facultyNotification) {
      setFacultyNotifications((prev) => [res.data.facultyNotification!, ...prev]);
    }
    return res.data.analysis || null;
  };

  const reviewIntegrityAlert = async (alertId: string, decision: string, remarks: string) => {
    const res = await apiRequest<{ alert: AcademicIntegrityAlert }>(`/api/integrity/${alertId}/review`, {
      method: 'POST',
      body: JSON.stringify({ decision, remarks }),
    });
    if (res.ok && res.data?.alert) {
      setIntegrityAlerts((prev) => upsertById(prev, res.data.alert));
    }
  };

  const dismissIntegrityAlert = async (alertId: string, reason: string) => {
    const res = await apiRequest<{ alert: AcademicIntegrityAlert }>(`/api/integrity/${alertId}/dismiss`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
    if (res.ok && res.data?.alert) {
      setIntegrityAlerts((prev) => upsertById(prev, res.data.alert));
    }
  };

  // --- Evaluation & Marks (/30) ---
  const updateDefaultMakeupPenalty = async (penalty: number) => {
    const res = await apiRequest<{ defaultMakeupPenalty: number }>('/api/settings/makeup-penalty', {
      method: 'PUT',
      body: JSON.stringify({ penalty }),
    });
    if (res.ok && typeof res.data?.defaultMakeupPenalty === 'number') {
      setDefaultMakeupPenalty(res.data.defaultMakeupPenalty);
    }
  };

  const updateConductionCriteria = async (
    criteria: ConductionCriteriaConfig
  ): Promise<{ ok: boolean; error?: string; conductionCriteria?: ConductionCriteriaConfig }> => {
    const res = await apiRequest<{ conductionCriteria?: ConductionCriteriaConfig; error?: string }>(
      '/api/settings/conduction-criteria',
      {
        method: 'PUT',
        body: JSON.stringify(criteria),
      }
    );
    if (!res.ok || !res.data?.conductionCriteria) {
      return { ok: false, error: res.error || 'Failed to save conduction criteria.' };
    }
    setConductionCriteria(res.data.conductionCriteria);
    return { ok: true, conductionCriteria: res.data.conductionCriteria };
  };

  const initializeCohortExperimentEvaluations = async (
    semesterNumber: number,
    batch: BatchName,
    experimentId: string,
    defaultAttendance: ExperimentAttendanceStatus = 'Present'
  ) => {
    const res = await apiRequest<{ evaluations: ExperimentEvaluationRecord[] }>(
      '/api/evaluations/initialize-cohort',
      {
        method: 'POST',
        body: JSON.stringify({ semesterNumber, batch, experimentId, defaultAttendance }),
      }
    );
    if (res.ok && res.data?.evaluations) {
      setExperimentEvaluations(res.data.evaluations);
    }
  };

  const upsertExperimentEvaluation = async (
    studentId: string,
    experimentId: string,
    patch: Partial<ExperimentEvaluationRecord>,
    auditReason = 'Updated evaluation record'
  ) => {
    const res = await apiRequest<{ evaluation: ExperimentEvaluationRecord }>(
      `/api/evaluations/${encodeURIComponent(studentId)}/${encodeURIComponent(experimentId)}`,
      {
        method: 'PUT',
        body: JSON.stringify({ patch, auditReason }),
      }
    );
    if (res.ok && res.data?.evaluation) {
      setExperimentEvaluations((prev) => upsertById(prev, res.data.evaluation));
      void fetchLabHistory();
    }
  };

  const markRecordSubmitted = async (
    studentId: string,
    experimentId: string,
    submitted: boolean,
    labRecordMarks?: number
  ) => {
    const res = await apiRequest<{ evaluation?: ExperimentEvaluationRecord }>(
      `/api/evaluations/${encodeURIComponent(studentId)}/${encodeURIComponent(experimentId)}/record-submit`,
      {
        method: 'POST',
        body: JSON.stringify({ submitted, labRecordMarks }),
      }
    );
    if (res.ok && res.data?.evaluation) {
      setExperimentEvaluations((prev) => upsertById(prev, res.data.evaluation!));
      void fetchLabHistory();
    }
  };

  const updateCohortActivityType = async (params: {
    semesterNumber: number;
    batch: BatchName;
    experimentId: string;
    activityType: 'viva' | 'quiz';
    sessionId?: string;
  }) => {
    const res = await apiRequest<{
      sessions?: LabSession[];
      evaluations?: ExperimentEvaluationRecord[];
    }>('/api/evaluations/activity-type', {
      method: 'POST',
      body: JSON.stringify(params),
    });
    if (res.ok) {
      if (res.data.sessions) {
        setLabSessions((prev) => {
          let next = prev;
          for (const s of res.data.sessions!) {
            next = upsertById(next, s);
          }
          return next;
        });
      }
      if (res.data.evaluations) {
        setExperimentEvaluations((prev) => {
          let next = prev;
          for (const ev of res.data.evaluations!) {
            next = upsertById(next, ev);
          }
          return next;
        });
      }
    }
  };

  const submitAuthorizedAbsenceRequest = async (input: {
    experimentId: string;
    dateOfAbsence: string;
    category: AuthorizedAbsenceCategory;
    reason: string;
    eventName: string;
    eventDescription: string;
    attachmentName?: string;
    attachmentType?: string;
    attachmentDataUrl?: string;
    remarks?: string;
  }) => {
    const res = await apiRequest<{
      success?: boolean;
      message?: string;
      error?: string;
      request?: AuthorizedAbsenceRequest;
      experimentEvaluation?: ExperimentEvaluationRecord;
      facultyNotification?: FacultyNotificationItem;
    }>('/api/permissions', {
      method: 'POST',
      body: JSON.stringify(input),
    });

    if (!res.ok) {
      return { success: false, message: res.error || 'Failed to submit permission request.' };
    }
    if (res.data.request) {
      setAuthorizedAbsenceRequests((prev) => [res.data.request!, ...prev]);
    }
    if (res.data.experimentEvaluation) {
      setExperimentEvaluations((prev) => upsertById(prev, res.data.experimentEvaluation!));
    }
    if (res.data.facultyNotification) {
      setFacultyNotifications((prev) => [res.data.facultyNotification!, ...prev]);
    }
    return {
      success: true,
      message: res.data.message || 'Authorized absence request submitted.',
      request: res.data.request,
    };
  };

  const reviewAuthorizedAbsenceRequest = async (
    requestId: string,
    decision: 'Approved Authorized Absence' | 'Rejected',
    facultyRemarks: string,
    deadlineDate?: string,
    scheduledMakeupDate?: string
  ) => {
    const res = await apiRequest<{
      request: AuthorizedAbsenceRequest;
      experimentEvaluation?: ExperimentEvaluationRecord;
      studentNotification?: StudentNotificationItem;
    }>(`/api/permissions/${encodeURIComponent(requestId)}/review`, {
      method: 'POST',
      body: JSON.stringify({ decision, facultyRemarks, deadlineDate, scheduledMakeupDate }),
    });
    if (res.ok) {
      if (res.data.request) {
        setAuthorizedAbsenceRequests((prev) => upsertById(prev, res.data.request));
      }
      if (res.data.experimentEvaluation) {
        setExperimentEvaluations((prev) => upsertById(prev, res.data.experimentEvaluation!));
      }
      if (res.data.studentNotification) {
        setStudentNotifications((prev) => [res.data.studentNotification!, ...prev]);
      }
    }
  };

  const scheduleMakeupForEvaluation = async (params: {
    studentId: string;
    experimentId: string;
    scheduledDate: string;
    deadlineDate: string;
    penaltyAmount?: number;
    remarks?: string;
  }) => {
    const res = await apiRequest<{ evaluation: ExperimentEvaluationRecord; error?: string }>(
      '/api/evaluations/schedule-makeup',
      {
        method: 'POST',
        body: JSON.stringify(params),
      }
    );
    if (!res.ok) {
      return { success: false, message: res.error || 'Failed to schedule make-up lab.' };
    }
    if (res.data.evaluation) {
      setExperimentEvaluations((prev) => upsertById(prev, res.data.evaluation));
    }
    return { success: true, message: 'Make-up lab scheduled.' };
  };

  const recordMakeupCompletionForEvaluation = async (params: {
    studentId: string;
    experimentId: string;
    completedDate: string;
    labRecordMarks?: number;
    vivaMarks?: number;
    quizMarks?: number;
    executionMarks?: number;
    deadlineMissedPenalty?: number;
    makeupApprovalOption?: MakeupApprovalOption;
    configuredMakeupPenalty?: number;
    remarks?: string;
  }) => {
    const res = await apiRequest<{ evaluation: ExperimentEvaluationRecord }>(
      '/api/evaluations/complete-makeup',
      {
        method: 'POST',
        body: JSON.stringify(params),
      }
    );
    if (res.ok && res.data?.evaluation) {
      setExperimentEvaluations((prev) => upsertById(prev, res.data.evaluation));
      void fetchLabHistory();
    }
  };

  // --- Faculty Attendance ---
  const submitLabAttendance = async (params: {
    date: string;
    labSessionId: string;
    semesterNumber: number;
    batch: BatchName;
    experimentId: string;
    entries: Array<{ studentId: string; studentName: string; usn: string; status: 'Present' | 'Absent' }>;
  }) => {
    const res = await apiRequest<{
      success?: boolean;
      message?: string;
      error?: string;
      sheet?: LabAttendanceSheet;
      evaluations?: ExperimentEvaluationRecord[];
    }>('/api/attendance/submit', {
      method: 'POST',
      body: JSON.stringify(params),
    });

    if (!res.ok) {
      return { success: false, message: res.error || 'Failed to lock attendance.', sheet: res.data?.sheet };
    }
    if (res.data.sheet) {
      setLabAttendanceSheets((prev) => upsertById(prev, res.data.sheet!));
    }
    if (res.data.evaluations) {
      setExperimentEvaluations((prev) => {
        let next = prev;
        for (const ev of res.data.evaluations!) {
          next = upsertById(next, ev);
        }
        return next;
      });
    }
    void fetchLabHistory();
    return {
      success: true,
      message: res.data.message || 'Attendance submitted & locked.',
      sheet: res.data.sheet,
    };
  };

  const updateSubmittedAttendance = async (params: {
    sheetId: string;
    entries: Array<{ studentId: string; studentName: string; usn: string; status: 'Present' | 'Absent' }>;
    reason: string;
  }) => {
    const res = await apiRequest<{
      success?: boolean;
      message?: string;
      error?: string;
      sheet?: LabAttendanceSheet;
      evaluations?: ExperimentEvaluationRecord[];
    }>(`/api/attendance/${encodeURIComponent(params.sheetId)}`, {
      method: 'PUT',
      body: JSON.stringify({ entries: params.entries, reason: params.reason }),
    });
    if (!res.ok) {
      return { success: false, message: res.error || 'Failed to edit locked attendance.' };
    }
    if (res.data.sheet) {
      setLabAttendanceSheets((prev) => upsertById(prev, res.data.sheet!));
    }
    if (res.data.evaluations) {
      setExperimentEvaluations((prev) => {
        let next = prev;
        for (const ev of res.data.evaluations!) {
          next = upsertById(next, ev);
        }
        return next;
      });
    }
    void fetchLabHistory();
    return {
      success: true,
      message: res.data.message || 'Locked attendance updated.',
      sheet: res.data.sheet,
    };
  };

  // --- Notifications ---
  const markStudentNotificationAsRead = async (id: string) => {
    setStudentNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    await apiRequest(`/api/notifications/student/${encodeURIComponent(id)}/read`, { method: 'PATCH' });
  };

  const markAllStudentNotificationsAsRead = async () => {
    setStudentNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    await apiRequest('/api/notifications/student/read-all', { method: 'POST' });
  };

  const deleteStudentNotification = async (id: string) => {
    setStudentNotifications((prev) => prev.filter((n) => n.id !== id));
    await apiRequest(`/api/notifications/student/${encodeURIComponent(id)}`, { method: 'DELETE' });
  };

  const clearStudentNotifications = async () => {
    setStudentNotifications([]);
    await apiRequest('/api/notifications/student', { method: 'DELETE' });
  };

  const acknowledgeStudentIntegrityWarning = async (notificationId: string) => {
    setStudentNotifications((prev) =>
      prev.map((n) =>
        n.id === notificationId ? { ...n, isRead: true, warningStatus: 'Acknowledged' } : n
      )
    );
    await apiRequest(`/api/notifications/student/${encodeURIComponent(notificationId)}/acknowledge`, {
      method: 'POST',
    });
  };

  const markFacultyNotificationAsRead = async (id: string) => {
    setFacultyNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    await apiRequest(`/api/notifications/faculty/${encodeURIComponent(id)}/read`, { method: 'PATCH' });
  };

  const markAllFacultyNotificationsAsRead = async () => {
    setFacultyNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    await apiRequest('/api/notifications/faculty/read-all', { method: 'POST' });
  };

  const clearFacultyNotifications = async () => {
    setFacultyNotifications([]);
    await apiRequest('/api/notifications/faculty', { method: 'DELETE' });
  };

  // --- Quizzes & Viva ---
  const createQuiz = async (quiz: Omit<Quiz, 'id' | 'createdAt' | 'createdBy'>) => {
    const res = await apiRequest<{ quiz: Quiz }>('/api/quizzes', {
      method: 'POST',
      body: JSON.stringify(quiz),
    });
    if (res.ok && res.data?.quiz) {
      setQuizzes((prev) => [res.data.quiz, ...prev]);
    }
  };

  const toggleQuizStatus = async (quizId: string, status: 'active' | 'draft' | 'closed') => {
    const res = await apiRequest<{ quiz: Quiz }>(`/api/quizzes/${encodeURIComponent(quizId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    if (res.ok && res.data?.quiz) {
      setQuizzes((prev) => upsertById(prev, res.data.quiz));
    }
  };

  const submitQuizAttempt = async (
    quizId: string,
    answers: Record<string, number>,
    timeTakenMinutes: number
  ): Promise<QuizAttempt | null> => {
    const res = await apiRequest<{
      attempt: QuizAttempt;
      quizVivaMark?: QuizVivaMarkRecord;
      experimentEvaluation?: ExperimentEvaluationRecord;
      quizWithAnswers?: Quiz;
    }>(`/api/quizzes/${encodeURIComponent(quizId)}/attempt`, {
      method: 'POST',
      body: JSON.stringify({ answers, timeTakenMinutes }),
    });
    if (!res.ok || !res.data?.attempt) return null;

    setQuizAttempts((prev) => [res.data.attempt, ...prev]);
    if (res.data.quizVivaMark) {
      setQuizVivaMarks((prev) => upsertById(prev, res.data.quizVivaMark!));
    }
    if (res.data.experimentEvaluation) {
      setExperimentEvaluations((prev) => upsertById(prev, res.data.experimentEvaluation!));
    }
    if (res.data.quizWithAnswers) {
      setQuizzes((prev) => upsertById(prev, res.data.quizWithAnswers!));
    }
    return res.data.attempt;
  };

  // --- Makeup Requests ---
  const requestMakeupLab = async (params: {
    experimentId: string;
    missedLabDate: string;
    reason: string;
    preferredSlot: string;
  }) => {
    const res = await apiRequest<{
      success?: boolean;
      message?: string;
      error?: string;
      makeupRequest?: MakeupLabRequest;
      experimentEvaluation?: ExperimentEvaluationRecord;
      facultyNotification?: FacultyNotificationItem;
    }>('/api/makeup', {
      method: 'POST',
      body: JSON.stringify(params),
    });
    if (!res.ok) {
      return { success: false, message: res.error || 'Failed to request make-up lab.' };
    }
    if (res.data.makeupRequest) {
      setMakeupRequests((prev) => [res.data.makeupRequest!, ...prev]);
    }
    if (res.data.experimentEvaluation) {
      setExperimentEvaluations((prev) => upsertById(prev, res.data.experimentEvaluation!));
    }
    if (res.data.facultyNotification) {
      setFacultyNotifications((prev) => [res.data.facultyNotification!, ...prev]);
    }
    return { success: true, message: res.data.message || 'Make-up request submitted.' };
  };

  const approveMakeupRequest = async (
    requestId: string,
    facultyRemarks?: string,
    scheduledMakeupDate?: string,
    completionDeadline?: string,
    penaltyAmount?: number,
    approvalOption?: MakeupApprovalOption
  ) => {
    const res = await apiRequest<{
      makeupRequest?: MakeupLabRequest;
      labSession?: LabSession;
      experimentEvaluation?: ExperimentEvaluationRecord;
      studentNotification?: StudentNotificationItem;
    }>(`/api/makeup/${encodeURIComponent(requestId)}/approve`, {
      method: 'POST',
      body: JSON.stringify({
        facultyRemarks,
        scheduledMakeupDate,
        completionDeadline,
        penaltyAmount,
        approvalOption,
      }),
    });
    if (res.ok) {
      if (res.data.makeupRequest) {
        setMakeupRequests((prev) => upsertById(prev, res.data.makeupRequest!));
      }
      if (res.data.labSession) {
        setLabSessions((prev) => upsertById(prev, res.data.labSession!));
      }
      if (res.data.experimentEvaluation) {
        setExperimentEvaluations((prev) => upsertById(prev, res.data.experimentEvaluation!));
      }
      if (res.data.studentNotification) {
        setStudentNotifications((prev) => [res.data.studentNotification!, ...prev]);
      }
    }
  };

  const rejectMakeupRequest = async (requestId: string, facultyRemarks?: string) => {
    const res = await apiRequest<{
      makeupRequest?: MakeupLabRequest;
      experimentEvaluation?: ExperimentEvaluationRecord;
    }>(`/api/makeup/${encodeURIComponent(requestId)}/reject`, {
      method: 'POST',
      body: JSON.stringify({ facultyRemarks }),
    });
    if (res.ok) {
      if (res.data.makeupRequest) {
        setMakeupRequests((prev) => upsertById(prev, res.data.makeupRequest!));
      }
      if (res.data.experimentEvaluation) {
        setExperimentEvaluations((prev) => upsertById(prev, res.data.experimentEvaluation!));
      }
    }
  };

  // --- Teacher Session & Monitoring Actions ---
  const startBatchLabSession = async (params: {
    semesterNumber: number;
    batch: BatchName;
    durationMinutes?: number;
    subjectId?: string;
    experimentId?: string;
    programmingLanguage?: SupportedLanguage;
    title?: string;
    isCopyPasteRestricted?: boolean;
    evaluationActivityType?: 'viva' | 'quiz';
  }) => {
    const res = await apiRequest<{
      success?: boolean;
      message?: string;
      error?: string;
      session?: LabSession;
      studentLabSessions?: StudentLabSession[];
    }>('/api/sessions/start-batch', {
      method: 'POST',
      body: JSON.stringify(params),
    });
    if (!res.ok || !res.data?.session) {
      return { success: false, message: res.error || 'Failed to start batch session.' };
    }
    await refreshBootstrap();
    setActiveLabSessionId(res.data.session.id);
    return {
      success: true,
      message: res.data.message || 'Batch session started.',
      session: res.data.session,
    };
  };

  const endBatchLabSession = async (sessionId?: string) => {
    const targetId = sessionId || activeBatchSession?.id;
    if (!targetId) return;
    const res = await apiRequest<{ session?: LabSession }>(
      `/api/sessions/${encodeURIComponent(targetId)}/end`,
      { method: 'POST' }
    );
    if (res.ok && res.data?.session) {
      setLabSessions((prev) => upsertById(prev, res.data.session!));
      void fetchLabHistory();
    }
  };

  const toggleSessionCopyPaste = async (sessionId: string, restricted: boolean) => {
    const res = await apiRequest<{ session?: LabSession }>(
      `/api/sessions/${encodeURIComponent(sessionId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ isCopyPasteRestricted: restricted }),
      }
    );
    if (res.ok && res.data?.session) {
      setLabSessions((prev) => upsertById(prev, res.data.session!));
    }
  };

  const updateSessionActivityType = async (sessionId: string, activityType: 'viva' | 'quiz') => {
    const res = await apiRequest<{
      session?: LabSession;
      evaluations?: ExperimentEvaluationRecord[];
    }>(`/api/sessions/${encodeURIComponent(sessionId)}/activity-type`, {
      method: 'PATCH',
      body: JSON.stringify({ evaluationActivityType: activityType }),
    });
    if (res.ok) {
      if (res.data.session) {
        setLabSessions((prev) => upsertById(prev, res.data.session!));
      }
      if (res.data.evaluations) {
        setExperimentEvaluations((prev) => {
          let next = prev;
          for (const ev of res.data.evaluations!) {
            next = upsertById(next, ev);
          }
          return next;
        });
      }
    }
  };

  const createLabSession = async (session: Partial<LabSession>) => {
    const res = await apiRequest<{ session?: LabSession }>('/api/sessions', {
      method: 'POST',
      body: JSON.stringify(session),
    });
    if (res.ok && res.data?.session) {
      setLabSessions((prev) => [res.data.session!, ...prev]);
    }
  };

  const updateLabSessionStatus = async (
    sessionId: string,
    status: 'scheduled' | 'ongoing' | 'completed'
  ) => {
    const res = await apiRequest<{ success?: boolean; session?: LabSession; error?: string }>(
      `/api/sessions/${encodeURIComponent(sessionId)}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }
    );
    if (!res.ok) {
      return { success: false, message: res.error || 'Failed to update session status.' };
    }
    if (res.data?.session) {
      setLabSessions((prev) => upsertById(prev, res.data.session!));
      void fetchLabHistory();
    }
    return { success: true };
  };

  const gradeLabSession = async (sessionId: string, score: number, feedback: string) => {
    const res = await apiRequest<{ studentLabSession?: StudentLabSession }>(
      `/api/monitoring/${encodeURIComponent(sessionId)}/grade`,
      {
        method: 'POST',
        body: JSON.stringify({ score, feedback }),
      }
    );
    if (res.ok && res.data?.studentLabSession) {
      setStudentLabSessions((prev) => upsertById(prev, res.data.studentLabSession!));
    }
  };

  const approveStudentMarks = async (sessionId: string, approvedScore: number, feedback: string) => {
    const res = await apiRequest<{
      studentLabSession?: StudentLabSession;
      experimentEvaluation?: ExperimentEvaluationRecord;
    }>(`/api/monitoring/${encodeURIComponent(sessionId)}/approve`, {
      method: 'POST',
      body: JSON.stringify({ approvedScore, feedback }),
    });
    if (res.ok) {
      if (res.data.studentLabSession) {
        setStudentLabSessions((prev) => upsertById(prev, res.data.studentLabSession!));
      }
      if (res.data.experimentEvaluation) {
        setExperimentEvaluations((prev) => upsertById(prev, res.data.experimentEvaluation!));
      }
      void fetchLabHistory();
    }
  };

  const runAiEvaluationForSession = async (sessionId: string) => {
    const res = await apiRequest<{ studentLabSession?: StudentLabSession }>(
      `/api/monitoring/${encodeURIComponent(sessionId)}/ai-evaluate`,
      { method: 'POST' }
    );
    if (res.ok && res.data?.studentLabSession) {
      setStudentLabSessions((prev) => upsertById(prev, res.data.studentLabSession!));
    }
  };

  // --- Admin Management ---
  const addStudent = async (data: Partial<User>): Promise<RegisterUserResult> => {
    const res = await apiRequest<{
      success?: boolean;
      user?: User;
      message?: string;
      error?: string;
    }>('/api/admin/students', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    if (!res.ok || !res.data?.user) {
      return {
        success: false,
        syncedToSupabase: false,
        message: res.error || 'Failed to add student.',
        errorMessage: res.error,
      };
    }
    setUsers((prev) => [...prev, res.data.user!]);
    return {
      success: true,
      syncedToSupabase: true,
      message: res.data.message || 'Student added.',
      user: res.data.user,
    };
  };

  const updateStudent = async (id: string, data: Partial<User>) => {
    const res = await apiRequest<{ user?: User }>(`/api/admin/students/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    if (res.ok && res.data?.user) {
      setUsers((prev) => upsertById(prev, res.data.user!, false));
    }
  };

  const deleteStudent = async (id: string) => {
    const res = await apiRequest(`/api/admin/students/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      setUsers((prev) => prev.filter((u) => u.id !== id));
    }
  };

  const addTeacher = async (data: Partial<User>): Promise<RegisterUserResult> => {
    const res = await apiRequest<{
      success?: boolean;
      user?: User;
      message?: string;
      error?: string;
    }>('/api/admin/teachers', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    if (!res.ok || !res.data?.user) {
      return {
        success: false,
        syncedToSupabase: false,
        message: res.error || 'Failed to add faculty member.',
        errorMessage: res.error,
      };
    }
    setUsers((prev) => [...prev, res.data.user!]);
    return {
      success: true,
      syncedToSupabase: true,
      message: res.data.message || 'Faculty added.',
      user: res.data.user,
    };
  };

  const updateTeacher = async (id: string, data: Partial<User>) => {
    const res = await apiRequest<{ user?: User }>(`/api/admin/teachers/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    if (res.ok && res.data?.user) {
      setUsers((prev) => upsertById(prev, res.data.user!, false));
    }
  };

  const deleteTeacher = async (id: string) => {
    const res = await apiRequest(`/api/admin/teachers/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      setUsers((prev) => prev.filter((u) => u.id !== id));
    }
  };

  const addSubject = async (data: Partial<Subject>) => {
    const res = await apiRequest<{ subject?: Subject }>('/api/admin/subjects', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    if (res.ok && res.data?.subject) {
      setSubjects((prev) => [...prev, res.data.subject!]);
    }
  };

  const addExperiment = async (data: Partial<Experiment>) => {
    const res = await apiRequest<{ experiment?: Experiment }>('/api/admin/experiments', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    if (res.ok && res.data?.experiment) {
      setExperiments((prev) => [...prev, res.data.experiment!]);
    }
  };

  const addSemester = async (semNumber: number, academicYear: string) => {
    const res = await apiRequest<{ semester?: Semester; batches?: Batch[] }>('/api/admin/semesters', {
      method: 'POST',
      body: JSON.stringify({ semesterNumber: semNumber, academicYear }),
    });
    if (res.ok) {
      if (res.data.semester) setSemesters((prev) => [...prev, res.data.semester!]);
      if (res.data.batches) setBatches((prev) => [...prev, ...res.data.batches!]);
    }
  };

  const addScheduleSlot = async (slot: Omit<ScheduleSlot, 'id'>) => {
    const res = await apiRequest<{ schedule?: ScheduleSlot; error?: string }>('/api/admin/schedules', {
      method: 'POST',
      body: JSON.stringify(slot),
    });
    if (!res.ok || !res.data?.schedule) {
      return { success: false, message: res.error || 'Failed to add timetable slot.' };
    }
    setSchedules((prev) => [...prev, res.data.schedule!]);
    return { success: true };
  };

  const deleteScheduleSlot = async (id: string) => {
    const res = await apiRequest(`/api/admin/schedules/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      setSchedules((prev) => prev.filter((s) => s.id !== id));
    }
  };

  const logActivity = (_action: string, _details: string, _severity?: 'info' | 'success' | 'warning' | 'alert') => {
    // Activity logs are recorded authoritatively on the backend per action
  };

  const resetAllData = async () => {
    if (currentUser?.role === 'admin') {
      const res = await apiRequest<BootstrapPayload & { sessionToken?: string }>('/api/system/reset', {
        method: 'POST',
      });
      if (res.ok && res.data?.user) {
        if (res.data.sessionToken) {
          setSessionToken(res.data.sessionToken);
        }
        applyBootstrap(res.data);
      }
    } else {
      await refreshBootstrap();
    }
  };

  const createAcademicScheme = async (
    payload: Partial<AcademicScheme> & { activateImmediately?: boolean }
  ) => {
    const res = await createAcademicSchemeApi(payload);
    if (!res.ok || !res.data?.scheme) {
      return { ok: false, error: res.error || 'Failed to create scheme.' };
    }
    if (res.data.schemes) setAcademicSchemes(res.data.schemes);
    if (res.data.activeScheme) setActiveScheme(res.data.activeScheme);
    return { ok: true, scheme: res.data.scheme };
  };

  const updateAcademicScheme = async (id: string, payload: Partial<AcademicScheme>) => {
    const res = await updateAcademicSchemeApi(id, payload);
    if (!res.ok || !res.data?.scheme) {
      return { ok: false, error: res.error || 'Failed to update scheme.' };
    }
    if (res.data.schemes) setAcademicSchemes(res.data.schemes);
    if (res.data.activeScheme) setActiveScheme(res.data.activeScheme);
    return { ok: true, scheme: res.data.scheme };
  };

  const activateAcademicScheme = async (id: string) => {
    const res = await activateAcademicSchemeApi(id);
    if (!res.ok || !res.data?.scheme) {
      return { ok: false, error: res.error || 'Failed to activate scheme.' };
    }
    if (res.data.schemes) setAcademicSchemes(res.data.schemes);
    setActiveScheme(res.data.activeScheme || res.data.scheme);
    return { ok: true, scheme: res.data.scheme };
  };

  const saveFacultySubject = async (payload: Partial<Subject> & { id?: string }) => {
    const res = await saveFacultySubjectApi(payload);
    if (!res.ok || !res.data?.subject) {
      return { ok: false, error: res.error || 'Failed to save subject.' };
    }
    if (res.data.subjects) setSubjects(res.data.subjects);
    return { ok: true, subject: res.data.subject };
  };

  const saveFacultyExperiment = async (payload: Partial<Experiment> & { id?: string }) => {
    const res = await saveFacultyExperimentApi(payload);
    if (!res.ok || !res.data?.experiment) {
      return { ok: false, error: res.error || 'Failed to save lab program.' };
    }
    if (res.data.experiments) setExperiments(res.data.experiments);
    return { ok: true, experiment: res.data.experiment };
  };

  const deleteFacultyExperiment = async (id: string) => {
    const res = await deleteFacultyExperimentApi(id);
    if (!res.ok) {
      return { ok: false, error: res.error || 'Failed to delete lab program.' };
    }
    if (res.data?.experiments) {
      setExperiments(res.data.experiments);
    } else {
      setExperiments((prev) => prev.filter((e) => e.id !== id));
    }
    return { ok: true };
  };

  const assignLabProgram = async (payload: {
    experimentId: string;
    semesterNumber: number;
    batch: BatchName;
    assignScope: 'cohort' | 'individual';
    allowedStudentIds?: string[];
    evaluationActivityType?: 'viva' | 'quiz';
    isCopyPasteRestricted?: boolean;
    startDate?: string;
    startTime?: string;
    endTime?: string;
    durationMinutes?: number;
    instructions?: string;
    launchImmediately?: boolean;
  }) => {
    const res = await assignLabProgramApi(payload);
    if (!res.ok || !res.data?.session) {
      return { ok: false, error: res.error || 'Failed to assign lab program.' };
    }
    setLabSessions((prev) => upsertById(prev, res.data.session!));
    if (Array.isArray(res.data.evaluations)) {
      setExperimentEvaluations((prev) => {
        let next = prev;
        for (const ev of res.data.evaluations!) {
          next = upsertById(next, ev, false);
        }
        return next;
      });
    }
    return { ok: true, session: res.data.session, assignedCount: res.data.assignedCount };
  };

  const reviewConductionBreakdown = async (
    studentId: string,
    experimentId: string,
    payload: {
      executionMarks?: number;
      rubricBreakdown5?: RubricComponentBreakdown;
      waiveDeductions?: boolean;
      facultyOverrideReason: string;
      facultyRemarks?: string;
    }
  ) => {
    const res = await reviewConductionBreakdownApi(studentId, experimentId, payload);
    if (!res.ok || !res.data?.evaluation) {
      return { ok: false, error: res.error || 'Failed to submit faculty review.' };
    }
    setExperimentEvaluations((prev) => upsertById(prev, res.data.evaluation!, false));
    return { ok: true, evaluation: res.data.evaluation };
  };

  return (
    <AppContext.Provider
      value={{
        currentUser,
        currentRole,
        isBootstrapping,
        theme,
        toggleTheme,
        users,
        academicSchemes,
        activeScheme,
        semesters,
        batches,
        subjects,
        experiments,
        labSessions,
        studentLabSessions,
        clipboardEvents,
        activityLogs,
        submissions,
        schedules,
        activeNavTab,
        setActiveNavTab,
        activeLabSessionId,
        setActiveLabSessionId,
        activeLabSessions,
        activeBatchSession,
        sessionRemainingSeconds,
        sessionStartTime,
        sessionEndTime,
        totalSessionMinutes,
        isLabTimerRunning,
        studentLabTimerSeconds,
        isSimulationActive,
        toggleSimulation,
        canStudentExecute,
        startBatchLabSession,
        endBatchLabSession,
        toggleSessionCopyPaste,
        updateSessionActivityType,
        integrityAlerts,
        handlePasteEvent,
        reviewIntegrityAlert,
        dismissIntegrityAlert,
        experimentEvaluations,
        authorizedAbsenceRequests,
        pasteActivityLogs,
        compilationActivityLogs,
        defaultMakeupPenalty,
        updateDefaultMakeupPenalty,
        conductionCriteria,
        updateConductionCriteria,
        upsertExperimentEvaluation,
        markRecordSubmitted,
        updateCohortActivityType,
        initializeCohortExperimentEvaluations,
        submitAuthorizedAbsenceRequest,
        reviewAuthorizedAbsenceRequest,
        scheduleMakeupForEvaluation,
        recordMakeupCompletionForEvaluation,
        labAttendanceSheets,
        studentExecutionLogs,
        submitLabAttendance,
        updateSubmittedAttendance,
        getStudentAbsentStatus,
        studentNotifications,
        facultyNotifications,
        markStudentNotificationAsRead,
        markAllStudentNotificationsAsRead,
        deleteStudentNotification,
        clearStudentNotifications,
        acknowledgeStudentIntegrityWarning,
        markFacultyNotificationAsRead,
        markAllFacultyNotificationsAsRead,
        clearFacultyNotifications,
        quizzes,
        quizAttempts,
        createQuiz,
        toggleQuizStatus,
        submitQuizAttempt,
        makeupRequests,
        requestMakeupLab,
        approveMakeupRequest,
        rejectMakeupRequest,
        login,
        registerUser,
        logout,
        switchDemoUser,
        updateTeacherAssignedBatches,
        startLab,
        trackEditorInteraction,
        flushActivityHeartbeat,
        trackPageNavigation,
        setStudentCompiling,
        syncExecutionResult,
        runLabSubmission,
        recordCodeRun,
        recordClipboardAttempt,
        updateActiveCode,
        submitLabProgram,
        createLabSession,
        updateLabSessionStatus,
        gradeLabSession,
        approveStudentMarks,
        runAiEvaluationForSession,
        addStudent,
        updateStudent,
        deleteStudent,
        addTeacher,
        updateTeacher,
        deleteTeacher,
        addSubject,
        addExperiment,
        addSemester,
        addScheduleSlot,
        deleteScheduleSlot,
        logActivity,
        resetAllData,
        refreshBootstrap,
        createAcademicScheme,
        updateAcademicScheme,
        activateAcademicScheme,
        saveFacultySubject,
        saveFacultyExperiment,
        deleteFacultyExperiment,
        assignLabProgram,
        reviewConductionBreakdown,
        fetchDailyLabActivityReports,
        updateAdminFacultyPermissions,
        quizVivaMarks,
        studentLabHistory,
        fetchQuizVivaMarks,
        updateManualVivaMarks,
        updateBulkManualVivaMarks,
        fetchLabHistory,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
