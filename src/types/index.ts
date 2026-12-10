export type UserRole = 'student' | 'teacher' | 'admin';

export type BatchName = 'Batch A' | 'Batch B' | 'Batch C';

export interface User {
  id: string;
  name: string;
  studentName?: string; // Explicit field for MySQL student record compatibility
  email: string;
  role: UserRole;
  avatar?: string;
  department: string;
  createdAt: string;
  // Specific to student (Separate fields for MySQL schema):
  usn?: string; // Permanent USN based on admission year (e.g. 4GW24IS010)
  admissionYear?: number; // Permanent admission year (e.g. 2024)
  currentSemester?: number; // 1 to 8
  semester?: number; // Backward compatibility alias
  academicYear?: string; // e.g. "2026-2027"
  batch?: BatchName;
  password?: string;
  // Specific to teacher:
  employeeCode?: string;
  designation?: string;
  labRoom?: string;
  specialization?: string;
  assignedBatches?: Array<{ semester: number; batch: BatchName; subjectId: string }>;
  canAccessDailyReports?: boolean;
}

export type SupportedLanguage = 'c' | 'python' | 'java';

export interface LanguageConfig {
  id: SupportedLanguage;
  name: string;
  monacoLang: string;
  judge0Id: number;
  version: string;
  extension: string;
  defaultBoilerplate: string;
}

export interface Semester {
  id: string;
  number: number; // 1 to 8
  academicYear: string; // e.g. "2026-2027"
  isActive: boolean;
}

export interface Batch {
  id: string;
  semesterId: string;
  semesterNumber: number;
  name: BatchName;
  capacity: number;
  assignedTeacherId?: string;
}

export interface ConductionRubric5 {
  compilationAndExecution: number; // Default 3
  testCaseVerification: number; // Default 5
  logicalImplementation: number; // Default 6
  programCompleteness: number; // Default 2
  independentOriginality: number; // Default 2
}

export interface DeductionPolicyConfig {
  countCompilationAttempts: boolean;
  penalizeCompilationRetries: boolean; // false = debugging retries never penalize marks
  freeCompilationAttempts: number;
  compilationPenaltyPerExtra: number;
  maxCompilationDeduction: number;
  restrictCopyPaste: boolean;
  freePasteAttempts: number;
  pastePenaltyPerExtra: number;
  maxPasteDeduction: number;
  allowFacultyException: boolean;
  policySummary?: string;
}

export interface SchemeMarksDistribution {
  totalMarks: number; // Default 30
  conductionMax: number; // Default 18
  recordMax: number; // Default 7
  vivaQuizMax: number; // Default 5
}

export interface AcademicScheme {
  id: string;
  name: string; // e.g., "2022 Scheme", "2025 Scheme", "2026 Scheme"
  year: number;
  description: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  marksDistribution: SchemeMarksDistribution;
  conductionRubric5: ConductionRubric5;
  deductionPolicy: DeductionPolicyConfig;
}

export interface Subject {
  id: string;
  schemeId?: string;
  code: string; // e.g. "CS504"
  name: string; // e.g. "Python Programming & Scripting Laboratory"
  semesterNumber: number;
  department: string;
  credits: number;
  primaryLanguage: SupportedLanguage;
}

export interface TestCase {
  id: string;
  input: string;
  expectedOutput: string;
  isHidden: boolean;
  explanation?: string;
}

export interface TestCaseResult {
  testCaseId: string;
  index: number;
  passed: boolean;
  input: string;
  expectedOutput: string;
  actualOutput: string;
  executionTime: number;
  memoryKb: number;
  errorDetails?: string;
  isHidden: boolean;
}

export interface ExperimentRequirementConstruct {
  label: string;
  pattern: string;
  flags?: string;
}

export interface ExperimentRequirements {
  requiresInputRead: boolean;
  minLoops?: number;
  minConditionals?: number;
  requiredConstructs?: ExperimentRequirementConstruct[];
}

export interface Experiment {
  id: string;
  schemeId?: string;
  subjectId: string;
  subjectCode: string;
  experimentNumber: number;
  title: string;
  description: string;
  problemStatement: string;
  inputFormat: string;
  outputFormat: string;
  constraints: string[];
  programmingLanguage: SupportedLanguage;
  testCases: TestCase[];
  starterCode: string;
  maxMarks: number;
  rubric5?: ConductionRubric5;
  deductionPolicy?: DeductionPolicyConfig;
  requirements?: ExperimentRequirements;
}

export interface LabSession {
  id: string;
  schemeId?: string;
  title: string;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  semesterNumber: number;
  batch: BatchName;
  experimentId: string;
  experimentName: string;
  programmingLanguage: SupportedLanguage;
  teacherId: string;
  teacherName: string;
  startDate: string;
  startTime: string;
  endTime: string;
  instructions: string;
  isCopyPasteRestricted: boolean;
  evaluationActivityType?: 'viva' | 'quiz';
  status: 'scheduled' | 'ongoing' | 'completed';
  durationMinutes?: number; // Default 120 minutes
  startedAt?: string;
  endedAt?: string;
  createdAt: string;
  isMakeup?: boolean;
  allowedStudentIds?: string[];
}

export type StudentActivityStatus = 'Typing' | 'Compiling' | 'Idle' | 'Viewing' | 'Absent' | 'Submitted';

export interface AiEvaluationCriterion {
  criteriaName: string;
  marksAwarded: number;
  maxMarks: number;
  explanation: string;
}

export interface AiEvaluationResult {
  activeParticipation: AiEvaluationCriterion; // Max 6
  problemUnderstanding: AiEvaluationCriterion; // Max 6
  codeImplementation: AiEvaluationCriterion; // Max 9
  testCaseResults: AiEvaluationCriterion; // Max 6
  assignmentCompletion: AiEvaluationCriterion; // Max 3
  totalSuggestedScore: number; // Max 30
  overallExplanation: string;
  codeQualitySummary: string;
  evaluatedAt: string;
}

export interface StudentLabSession {
  id: string;
  studentId: string;
  studentName: string;
  usn: string;
  semesterNumber: number;
  batch: BatchName;
  labSessionId: string;
  experimentName: string;
  subjectName: string;
  programmingLanguage: SupportedLanguage;
  sessionStartTime: string;
  sessionEndTime?: string;
  loginTime: string;
  logoutTime?: string;
  totalDurationSeconds: number;
  activeTimeSeconds: number;
  idleTimeSeconds: number;
  compilationAttempts: number;
  successfulCompilations: number;
  failedCompilations: number;
  programExecutions: number;
  executionErrors: number;
  clipboardViolationCount: number;
  lastInteractionTime: string;
  status: 'active' | 'idle' | 'completed';
  activityStatus: StudentActivityStatus;
  sessionDurationMinutes: number; // Default 120
  remainingSeconds: number;
  testCasesPassed: number;
  totalTestCases: number;
  submissionCount: number;
  assignmentStatus: 'Completed' | 'In Progress' | 'Not Started' | 'Overdue';
  currentCode: string;
  draftsByExperiment?: Record<
    string,
    { code: string; language: SupportedLanguage; updatedAt: string }
  >;
  score?: number;
  feedback?: string;
  aiEvaluation?: AiEvaluationResult;
  facultyApprovedScore?: number;
  facultyFeedback?: string;
  isFacultyApproved?: boolean;
  facultyApprovedAt?: string;
  isSimulated?: boolean;
}

export interface ClipboardEventRecord {
  id: string;
  studentId: string;
  studentName: string;
  usn: string;
  labSessionId: string;
  experimentName: string;
  action: 'copy' | 'paste' | 'cut';
  blocked: boolean;
  timestamp: string;
  details: string;
}

export interface ConductionCriterionScore {
  awarded: number;
  max: number;
  note: string;
}

export interface RubricComponentBreakdown {
  compilationAndExecution: ConductionCriterionScore;
  testCaseVerification: ConductionCriterionScore;
  logicalImplementation: ConductionCriterionScore;
  programCompleteness: ConductionCriterionScore;
  independentOriginality: ConductionCriterionScore;
}

export interface ConductionEvaluationReport {
  compilationStatus: 'Passed' | 'Failed';
  compilationDetails: string;
  executionStatus: 'Executed' | 'Runtime Error' | 'Not Executed';
  logicalCorrectnessStatus: 'Correct' | 'Partial' | 'Incorrect / Hardcoded';
  logicalDetails: string;
  codeCompletenessStatus: 'Complete' | 'Partial' | 'Incomplete';
  completenessDetails: string;
  outputCorrectnessStatus: 'All Matched' | 'Partially Matched' | 'Mismatched' | 'Not Evaluated';
  requirementsSatisfied: boolean;
  missingRequirements: string[];
  testCasesExecuted: number;
  testCasesPassed: number;
  testCaseResults: TestCaseResult[];
  criteriaBreakdown: {
    executionAndCompilation: ConductionCriterionScore;
    programCorrectness: ConductionCriterionScore;
    testCaseResults: ConductionCriterionScore;
  };
  rubricBreakdown5?: RubricComponentBreakdown;
  totalConductionMarks: number;
  deductionReasons: string[];
  evaluatedAt: string;
}

export interface Submission {
  id: string;
  schemeId?: string;
  schemeName?: string;
  studentLabSessionId?: string;
  labSessionId: string;
  experimentId?: string;
  studentId: string;
  studentName: string;
  usn: string;
  semesterNumber: number;
  batch: BatchName;
  experimentName: string;
  programmingLanguage: SupportedLanguage;
  code: string;
  status: 'Accepted' | 'Wrong Answer' | 'Compilation Error' | 'Runtime Error' | 'Time Limit Exceeded';
  score: number;
  maxScore: number;
  executionTime: number;
  memoryKb: number;
  submittedAt: string;
  feedback?: string;
  testCaseResults?: TestCaseResult[];
  conductionReport?: ConductionEvaluationReport;
  conductionDeductionReasons?: string[];
}

export interface ActivityLog {
  id: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  usn?: string;
  action: string;
  details: string;
  timestamp: string;
  severity: 'info' | 'success' | 'warning' | 'alert';
}

export interface Judge0Config {
  baseUrl: string;
  apiKey: string;
  isMockEnabled: boolean;
}

export type IntegrityRiskLevel = 'Low' | 'Medium' | 'High';

export interface AcademicIntegrityAlert {
  id: string;
  studentId: string;
  studentName: string;
  usn: string;
  semesterNumber: number;
  batch: string;
  labSessionId: string;
  assignmentName: string;
  pastedCode: string;
  linesPasted: number;
  charactersPasted: number;
  timestamp: string;
  similarityScore: number; // 0 to 100
  riskLevel: IntegrityRiskLevel;
  matchedStudentName?: string;
  matchedStudentUsn?: string;
  matchedCode?: string;
  matchedSourceDescription: string;
  structuralMetrics: {
    tokenOverlapPercentage: number;
    controlFlowMatchPercentage: number;
    identicalBlockLength: number;
  };
  status: 'Pending Review' | 'Reviewed' | 'Dismissed False Positive' | 'Action Taken';
  facultyRemarks?: string;
  facultyDecision?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  teacherId?: string;
  isSimulated?: boolean;
}

export type NotificationCategory = 'assignment' | 'lab' | 'announcement' | 'integrity';

export interface StudentNotificationItem {
  id: string;
  studentId?: string; // Target student ID or all
  title: string;
  description: string;
  category: NotificationCategory;
  subCategory?: string;
  timestamp: string;
  isRead: boolean;
  priority: 'normal' | 'important' | 'urgent';
  // Contextual data
  assignmentName?: string;
  copyPasteDetails?: string;
  warningStatus?: 'Active Warning' | 'Acknowledged';
  integrityAlertId?: string;
  actionUrl?: string;
}

export interface FacultyNotificationItem {
  id: string;
  title: string;
  description: string;
  category: 'integrity' | 'submission' | 'session' | 'announcement';
  timestamp: string;
  isRead: boolean;
  priority: 'normal' | 'important' | 'urgent';
  studentName?: string;
  usn?: string;
  assignmentName?: string;
  riskLevel?: IntegrityRiskLevel;
  similarityScore?: number;
  integrityAlertId?: string;
  teacherId?: string;
  semesterNumber?: number;
  batch?: string;
  isSimulated?: boolean;
}

export interface QuizQuestion {
  id: string;
  questionText: string;
  codeSnippet?: string;
  options: string[];
  correctOptionIndex: number;
  marks: number;
  explanation?: string;
}

export interface Quiz {
  id: string;
  title: string;
  assessmentType?: 'quiz' | 'viva';
  subjectCode: string;
  subjectName: string;
  semesterNumber: number;
  batch: BatchName | 'All Batches';
  experimentId?: string;
  experimentNumber?: number;
  durationMinutes: number;
  totalMarks: number;
  status: 'active' | 'draft' | 'closed';
  createdBy: string;
  createdById?: string;
  createdAt: string;
  questions: QuizQuestion[];
}

export interface QuizAttempt {
  id: string;
  quizId: string;
  studentId: string;
  studentName: string;
  usn: string;
  semesterNumber: number;
  batch: BatchName;
  answers: Record<string, number>;
  score: number;
  totalMarks: number;
  submittedAt: string;
  timeTakenMinutes: number;
}

export type ExperimentAttendanceStatus =
  | 'Present'
  | 'Regular Absent'
  | 'Authorized Academic Absence'
  | 'Make-up Lab Pending'
  | 'Make-up Lab Completed';

export type AuthorizedAbsenceCategory =
  | 'VTU Activity'
  | 'VTU Competition'
  | 'Hackathon'
  | 'Technical Seminar'
  | 'Workshop'
  | 'College Approved Event'
  | 'Other Academic Activity';

export type AbsenceCategory = 'None' | 'Regular Absence' | AuthorizedAbsenceCategory;

export type PermissionRequestStatus =
  | 'Not Requested'
  | 'Pending Approval'
  | 'Approved Authorized Absence'
  | 'Rejected';

export type MakeupCompletionStatus =
  | 'None'
  | 'Pending'
  | 'Approved'
  | 'Completed'
  | 'Rejected'
  | 'Deadline Missed';

export type EvaluationResultStatus = 'Evaluated' | 'Pending' | 'Absent Zero';

export interface AuthorizedAbsenceRequest {
  id: string;
  studentId: string;
  studentName: string;
  usn: string;
  semesterNumber: number;
  batch: BatchName;
  experimentId: string;
  experimentNumber: number;
  experimentTitle: string;
  subjectCode: string;
  dateOfAbsence: string;
  category: AuthorizedAbsenceCategory;
  reason: string;
  eventName: string;
  eventDescription: string;
  attachmentName?: string;
  attachmentType?: string;
  attachmentDataUrl?: string;
  remarks?: string;
  status: 'Pending Approval' | 'Approved Authorized Absence' | 'Rejected';
  requestedAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
  facultyRemarks?: string;
  approvedDeadline?: string;
  makeupScheduledDate?: string;
}

export interface PasteActivityLog {
  id: string;
  studentId: string;
  experimentId: string;
  labSessionId: string;
  timestamp: string;
  sourceType: 'external' | 'internal';
  lineCount: number;
  charCount: number;
  snippetPreview: string;
  countedForPenalty: boolean;
}

export interface CompilationActivityLog {
  id: string;
  studentId: string;
  experimentId: string;
  labSessionId: string;
  timestamp: string;
  language: SupportedLanguage;
  actionType: 'run' | 'submit';
  success: boolean;
  errorSummary?: string;
}

export interface EvaluationAuditEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: UserRole | 'system';
  fieldChanged: string;
  previousValue: string;
  newValue: string;
  reason: string;
}

export interface ConductionCriteriaConfig {
  executionAndCompilation: number;
  programCorrectness: number;
  testCaseResults: number;
}

export type MakeupApprovalOption = 'authorized_no_penalty' | 'penalty_1' | 'penalty_2';

export interface ExperimentEvaluationRecord {
  id: string; // deterministic key: `${studentId}::${experimentId}`
  schemeId?: string; // Preserved snapshot of academic scheme at evaluation time
  schemeName?: string;
  appliedMarksDistribution?: SchemeMarksDistribution;
  appliedRubric5?: ConductionRubric5;
  appliedDeductionPolicy?: DeductionPolicyConfig;
  studentId: string;
  studentName: string;
  usn: string;
  semesterNumber: number;
  batch: BatchName;
  experimentId: string;
  experimentNumber: number;
  experimentTitle: string;
  subjectCode: string;
  labSessionId?: string;
  originalLabDate: string;
  originalAttendanceStatus?: ExperimentAttendanceStatus;
  attendanceStatus: ExperimentAttendanceStatus;
  absenceCategory: AbsenceCategory;
  permissionRequestId?: string;
  permissionStatus: PermissionRequestStatus;
  makeupRequestId?: string;
  makeupStatus: MakeupCompletionStatus;
  makeupApprovalOption?: MakeupApprovalOption;
  makeupScheduledDate?: string;
  makeupDeadline?: string;
  makeupCompletedDate?: string;
  makeupAttendanceRecorded?: boolean;
  // Faculty-Selected Viva or Quiz Mode (Mutually Exclusive, 5 Marks)
  selectedActivityType?: 'viva' | 'quiz';
  // Physical Record Submission Verification (Faculty Only)
  recordSubmitted?: boolean;
  recordSubmittedAt?: string;
  recordVerifiedBy?: string;
  // Component Marks (Max 30 Total: Conduction & Coding 18 + Record 7 + Viva or Quiz 5)
  labRecordMarks: number; // Max 7 (or scheme recordMax)
  vivaMarks: number; // Max 5 (used when selectedActivityType === 'viva')
  quizMarks: number; // Max 5 (used when selectedActivityType === 'quiz')
  executionMarks: number; // Max 18 (Lab Conduction & Coding Evaluation)
  // Automated Telemetry & Deductions (Applied to Coding Evaluation, floored at 0)
  pasteAttempts: number;
  pasteDeduction: number;
  compilationAttempts: number;
  compilationDeduction: number;
  deductionReasons?: string[];
  netCodingMarks?: number; // max(0, executionMarks - pasteDeduction - compilationDeduction)
  // Penalty Tracking (Non-doubling)
  configuredMakeupPenalty: number; // Default 2 for Regular Absentee
  deadlineMissedPenalty: number; // Optional penalty when Authorized Absentee misses approved deadline
  makeupPenalty: number; // Effective single-applied penalty
  penaltyAppliedOnce: boolean;
  // Computed Summary
  rawMarks: number; // Execution + LabRecord + Active(Viva or Quiz) (0..30)
  finalMarks: number | null; // null when Pending, 0 when Absent Zero, 0..30 when Evaluated
  resultStatus: EvaluationResultStatus;
  facultyRemarks?: string;
  facultyOverrideReason?: string;
  facultyReviewedBy?: string;
  facultyReviewedAt?: string;
  conductionApproved?: boolean;
  lastUpdatedAt: string;
  lastSubmittedCode?: string;
  lastSubmissionId?: string;
  conductionReport?: ConductionEvaluationReport;
  rubricBreakdown5?: RubricComponentBreakdown;
  auditTrail: EvaluationAuditEntry[];
}

export interface MakeupLabRequest {
  id: string;
  studentId: string;
  studentName: string;
  usn: string;
  semesterNumber: number;
  batch: BatchName;
  experimentId: string;
  experimentName: string;
  subjectCode: string;
  subjectName: string;
  programmingLanguage: SupportedLanguage;
  missedLabDate: string;
  reason: string;
  preferredSlot: string;
  status: 'Pending' | 'Approved' | 'Rejected' | 'Completed';
  requestedAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
  facultyRemarks?: string;
  makeupLabSessionId?: string;
  scheduledMakeupDate?: string;
  completionDeadline?: string;
  absenceCategory?: AbsenceCategory;
  approvalOption?: MakeupApprovalOption;
  approvedPenalty?: 0 | 1 | 2;
}

export interface AttendanceEditLog {
  id: string;
  editedAt: string;
  editedById: string;
  editedByName: string;
  editedByCode?: string;
  reason: string;
  changesSummary: string;
}

export interface LabAttendanceEntry {
  studentId: string;
  studentName: string;
  usn: string;
  status: 'Present' | 'Absent';
  updatedAt: string;
}

export interface LabAttendanceSheet {
  id: string;
  date: string; // YYYY-MM-DD
  labSessionId: string;
  labSessionTitle: string;
  semesterNumber: number;
  batch: BatchName;
  experimentId: string;
  experimentNumber: number;
  experimentTitle: string;
  subjectCode: string;
  facultyId: string;
  facultyName: string;
  facultyEmployeeCode?: string;
  entries: LabAttendanceEntry[];
  isLocked: boolean;
  submittedAt: string;
  lastModifiedAt: string;
  editHistory: AttendanceEditLog[];
}

export type StudentExecutionActionType =
  | 'code_modified'
  | 'compilation'
  | 'execution'
  | 'submission'
  | 'blocked_absent';

export interface StudentExecutionLog {
  id: string;
  studentId: string;
  studentName: string;
  usn: string;
  semesterNumber: number;
  batch: BatchName;
  labSessionId: string;
  experimentId: string;
  experimentNumber: number;
  experimentTitle: string;
  actionType: StudentExecutionActionType;
  language: SupportedLanguage;
  timestamp: string;
  success: boolean;
  details: string;
  codeLength?: number;
  verdict?: string;
}

export interface ScheduleSlot {
  id: string;
  day: string;
  timeSlot: string;
  semesterNumber: number;
  batch: BatchName;
  subjectCode: string;
  teacherName: string;
  room: string;
}

export interface DailyLabRunEntry {
  id: string;
  runNumber: number;
  actionType: 'run' | 'submit';
  experimentId: string;
  experimentTitle: string;
  language: SupportedLanguage;
  timestamp: string;
  status:
    | 'Accepted'
    | 'Executed'
    | 'Wrong Answer'
    | 'Compilation Error'
    | 'Runtime Error'
    | 'Time Limit Exceeded'
    | 'Blocked';
  isCorrectOutput: boolean;
  errorMessage?: string;
  executionTimeSeconds?: number;
  testCasesPassed?: number;
  totalTestCases?: number;
  outputSnippet?: string;
}

export interface DailyQuestionStatus {
  experimentId: string;
  experimentNumber: number;
  experimentTitle: string;
  status: 'Completed' | 'In Progress' | 'Pending';
  bestScore?: number;
  runAttempts: number;
  firstCorrectRunNumber?: number | null;
}

export interface DailyLabActivityReport {
  id: string;
  labDate: string;
  semesterNumber: number;
  batch: BatchName;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  labSessionId: string;
  labName: string;
  studentId: string;
  studentName: string;
  usn: string;
  loginTime: string | null;
  logoutTime: string | null;
  activeCodingTimeSeconds: number;
  idleTimeSeconds: number;
  typingEditingTimeSeconds: number;
  programsWrittenCount: number;
  programsModifiedCount: number;
  writtenExperimentIds: string[];
  modifiedExperimentIds: string[];
  codeModificationEvents: number;
  totalRunAttempts: number;
  runOnlyAttempts: number;
  submitAttempts: number;
  successfulCompilations: number;
  failedCompilations: number;
  executionHistory: DailyLabRunEntry[];
  firstCorrectRunNumber: number | null;
  firstCorrectRunTimestamp: string | null;
  completedQuestions: DailyQuestionStatus[];
  pendingQuestions: DailyQuestionStatus[];
  conductionMarks: number;
  recordMarks: number;
  vivaOrQuizMarks: number;
  selectedActivityType: 'viva' | 'quiz';
  deductionMarks: number;
  finalMarks: number | null;
  maxMarks: number;
  resultStatus: EvaluationResultStatus | 'Not Recorded';
  performanceStatus:
    | 'Excellent'
    | 'Good'
    | 'Average'
    | 'Needs Improvement'
    | 'Not Evaluated'
    | 'Absent';
  attendanceStatus: ExperimentAttendanceStatus | 'Not Marked';
  lastUpdatedAt: string;
}

export interface DailyLabBatchSummary {
  labDate: string;
  semesterNumber: number;
  batch: BatchName;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  labSessionId: string;
  labName: string;
  totalStudents: number;
  presentOrActiveStudents: number;
  absentStudents: number;
  completedStudents: number;
  averageActiveMinutes: number;
  averageIdleMinutes: number;
  averageTypingMinutes: number;
  totalRunAttempts: number;
  averageFirstCorrectRun: number | null;
  averageMarks: number | null;
  highestMarks: number | null;
  generatedAt: string;
}

export interface QuizVivaMarkRecord {
  id: string; // `${studentId}::${subjectId}::${quizId}`
  studentId: string;
  studentName: string;
  usn: string;
  facultyId: string;
  facultyName: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  semesterNumber: number;
  batch: BatchName;
  quizId: string;
  quizTitle: string;
  quizAttemptId?: string;
  experimentId?: string;
  quizMarks: number;
  quizMaxMarks: number;
  vivaMarks: number;
  vivaMaxMarks: number;
  totalMarks: number; // quizMarks + vivaMarks
  quizSubmittedAt?: string;
  vivaUpdatedAt?: string;
  updatedAt: string;
}

export type StudentLabHistoryStatus = 'Completed' | 'Pending' | 'Missed';

export interface StudentLabHistoryRecord {
  id: string; // `${studentId}::${labSessionId}`
  studentId: string;
  studentName: string;
  usn: string;
  semesterNumber: number;
  batch: BatchName;
  facultyId: string;
  facultyName: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  labSessionId: string;
  labName: string;
  experimentId: string;
  experimentName: string;
  labDate: string;
  startTime: string | null;
  completionTime: string | null;
  status: StudentLabHistoryStatus;
  marks: number | null;
  maxMarks: number;
  updatedAt: string;
}
