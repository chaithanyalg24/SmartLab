import {
  AbsenceCategory,
  AuthorizedAbsenceRequest,
  BatchName,
  ConductionRubric5,
  DeductionPolicyConfig,
  EvaluationAuditEntry,
  EvaluationResultStatus,
  Experiment,
  ExperimentAttendanceStatus,
  ExperimentEvaluationRecord,
  MakeupCompletionStatus,
  PermissionRequestStatus,
  SchemeMarksDistribution,
  User,
  UserRole,
} from '../types';

export const MARKS_WEIGHTAGE = {
  EXECUTION_MAX: 18,
  LAB_RECORD_MAX: 7,
  VIVA_MAX: 5,
  QUIZ_MAX: 5,
  VIVA_QUIZ_MAX: 5,
  TOTAL_MAX: 30,
} as const;

export const DEFAULT_RUBRIC_5: ConductionRubric5 = {
  compilationAndExecution: 3,
  testCaseVerification: 5,
  logicalImplementation: 6,
  programCompleteness: 2,
  independentOriginality: 2,
};

export const DEFAULT_MARKS_DISTRIBUTION: SchemeMarksDistribution = {
  totalMarks: 30,
  conductionMax: 18,
  recordMax: 7,
  vivaQuizMax: 5,
};

export const DEFAULT_DEDUCTION_POLICY: DeductionPolicyConfig = {
  countCompilationAttempts: true,
  penalizeCompilationRetries: true,
  freeCompilationAttempts: 6,
  compilationPenaltyPerExtra: 0.5,
  maxCompilationDeduction: 0,
  restrictCopyPaste: true,
  freePasteAttempts: 3,
  pastePenaltyPerExtra: 0.5,
  maxPasteDeduction: 4,
  allowFacultyException: true,
  policySummary:
    'First 6 compilations are free; from the 7th attempt onwards, -0.5 mark is deducted per additional attempt. Copy-paste attempts beyond 3 warnings deduct 0.5 marks/attempt (capped at 4 marks). Coding marks cannot go below 0.',
};

export const DEDUCTION_RULES = {
  FREE_PASTE_ATTEMPTS: 3,
  PASTE_PENALTY_PER_EXTRA: 0.5,
  MAX_PASTE_DEDUCTION: 4,
  FREE_COMPILATION_ATTEMPTS: 6,
  COMPILATION_PENALTY_PER_EXTRA: 0.5,
  MAX_COMPILATION_DEDUCTION: 0,
  DEFAULT_MAKEUP_PENALTY: 2,
} as const;

export function roundTo2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function makeEvaluationId(studentId: string, experimentId: string): string {
  return `${studentId}::${experimentId}`;
}

export function calculatePasteDeductionWithPolicy(
  pasteAttempts: number,
  policy?: Partial<DeductionPolicyConfig>
): number {
  const safeCount = Math.max(0, Math.floor(pasteAttempts || 0));
  const restrict = policy?.restrictCopyPaste ?? DEFAULT_DEDUCTION_POLICY.restrictCopyPaste;
  if (!restrict) return 0;
  const free = Math.max(0, Math.floor(policy?.freePasteAttempts ?? DEFAULT_DEDUCTION_POLICY.freePasteAttempts));
  const perExtra = Math.max(0, Number(policy?.pastePenaltyPerExtra ?? DEFAULT_DEDUCTION_POLICY.pastePenaltyPerExtra));
  const cap = Math.max(0, Number(policy?.maxPasteDeduction ?? DEFAULT_DEDUCTION_POLICY.maxPasteDeduction));
  if (safeCount <= free || perExtra <= 0) return 0;
  const raw = roundTo2((safeCount - free) * perExtra);
  return cap > 0 ? Math.min(cap, raw) : raw;
}

export function calculateCompilationDeductionWithPolicy(
  compilationAttempts: number,
  policy?: Partial<DeductionPolicyConfig>
): number {
  const safeCount = Math.max(0, Math.floor(compilationAttempts || 0));
  const penalize = policy?.penalizeCompilationRetries ?? DEFAULT_DEDUCTION_POLICY.penalizeCompilationRetries;
  if (!penalize) return 0;
  const free = Math.max(
    0,
    Math.floor(policy?.freeCompilationAttempts ?? DEFAULT_DEDUCTION_POLICY.freeCompilationAttempts)
  );
  const perExtra = Math.max(
    0,
    Number(policy?.compilationPenaltyPerExtra ?? DEFAULT_DEDUCTION_POLICY.compilationPenaltyPerExtra)
  );
  const cap = Math.max(
    0,
    Number(policy?.maxCompilationDeduction ?? DEFAULT_DEDUCTION_POLICY.maxCompilationDeduction)
  );
  if (safeCount <= free || perExtra <= 0) return 0;
  const raw = roundTo2((safeCount - free) * perExtra);
  return cap > 0 ? Math.min(cap, raw) : raw;
}

export function calculatePasteDeduction(pasteAttempts: number): number {
  return calculatePasteDeductionWithPolicy(pasteAttempts, DEFAULT_DEDUCTION_POLICY);
}

export function calculateCompilationDeduction(compilationAttempts: number): number {
  return calculateCompilationDeductionWithPolicy(compilationAttempts, DEFAULT_DEDUCTION_POLICY);
}

export function calculateQuizMarksOutOf5(rawScore: number, totalQuizMarks: number, maxMarks = 5): number {
  if (!totalQuizMarks || totalQuizMarks <= 0) return 0;
  return clamp(roundTo2((rawScore / totalQuizMarks) * maxMarks), 0, maxMarks);
}

export function calculateVivaMarksOutOf5(rawScore: number, totalVivaMarks: number, maxMarks = 5): number {
  if (!totalVivaMarks || totalVivaMarks <= 0) return 0;
  return clamp(roundTo2((rawScore / totalVivaMarks) * maxMarks), 0, maxMarks);
}

export function calculateSuggestedExecutionMarks(params: {
  testCasesPassed: number;
  totalTestCases: number;
  accepted: boolean;
  hasCompilationError?: boolean;
  conductionMax?: number;
}): number {
  const maxCond = params.conductionMax ?? MARKS_WEIGHTAGE.EXECUTION_MAX;
  const total = Math.max(1, params.totalTestCases || 1);
  const ratio = clamp(params.testCasesPassed / total, 0, 1);
  if (params.accepted && ratio === 1) {
    return maxCond;
  }
  if (params.hasCompilationError) {
    return clamp(roundTo2(ratio * (maxCond * 0.45)), 0, Math.round(maxCond * 0.55));
  }
  return clamp(roundTo2(ratio * maxCond), 0, maxCond);
}

export function isAuthorizedDeadlineMissed(
  completedDate?: string,
  deadlineDate?: string
): boolean {
  if (!completedDate || !deadlineDate) return false;
  const completedDay = completedDate.slice(0, 10);
  const deadlineDay = deadlineDate.slice(0, 10);
  return completedDay > deadlineDay;
}

export function recalculateEvaluationRecord(
  record: ExperimentEvaluationRecord
): ExperimentEvaluationRecord {
  const dist = record.appliedMarksDistribution || DEFAULT_MARKS_DISTRIBUTION;
  const maxCond = Math.max(1, Number(dist.conductionMax || MARKS_WEIGHTAGE.EXECUTION_MAX));
  const maxRec = Math.max(0, Number(dist.recordMax ?? MARKS_WEIGHTAGE.LAB_RECORD_MAX));
  const maxVQ = Math.max(0, Number(dist.vivaQuizMax ?? MARKS_WEIGHTAGE.VIVA_QUIZ_MAX));
  const maxTotal = Math.max(1, Number(dist.totalMarks || roundTo2(maxCond + maxRec + maxVQ)));

  const policy = {
    ...DEFAULT_DEDUCTION_POLICY,
    ...(record.appliedDeductionPolicy || {}),
  };

  const selectedActivityType: 'viva' | 'quiz' =
    record.selectedActivityType === 'viva' ? 'viva' : 'quiz';
  const labRecordMarks = clamp(roundTo2(record.labRecordMarks || 0), 0, maxRec);
  const vivaMarks = clamp(roundTo2(record.vivaMarks || 0), 0, maxVQ);
  const quizMarks = clamp(roundTo2(record.quizMarks || 0), 0, maxVQ);
  const executionMarks = clamp(roundTo2(record.executionMarks || 0), 0, maxCond);

  const pasteAttempts = Math.max(0, Math.floor(record.pasteAttempts || 0));
  const compilationAttempts = Math.max(0, Math.floor(record.compilationAttempts || 0));
  const pasteDeduction = calculatePasteDeductionWithPolicy(pasteAttempts, policy);
  const compilationDeduction = calculateCompilationDeductionWithPolicy(compilationAttempts, policy);

  let netCodingMarks = Math.max(0, roundTo2(executionMarks - pasteDeduction - compilationDeduction));
  const activeVivaQuizMarks = selectedActivityType === 'viva' ? vivaMarks : quizMarks;

  const configuredMakeupPenalty = clamp(
    roundTo2(record.configuredMakeupPenalty ?? DEDUCTION_RULES.DEFAULT_MAKEUP_PENALTY),
    0,
    maxTotal
  );
  const deadlineMissedPenalty = clamp(roundTo2(record.deadlineMissedPenalty || 0), 0, maxTotal);

  const isAuthorizedAbsence =
    record.permissionStatus === 'Approved Authorized Absence' ||
    record.attendanceStatus === 'Authorized Academic Absence';

  const isMakeupCompleted =
    record.attendanceStatus === 'Make-up Lab Completed' || record.makeupStatus === 'Completed';

  const isPendingResolution =
    !isMakeupCompleted &&
    (record.attendanceStatus === 'Make-up Lab Pending' ||
      record.permissionStatus === 'Pending Approval' ||
      record.makeupStatus === 'Pending' ||
      record.makeupStatus === 'Approved' ||
      (isAuthorizedAbsence &&
        record.makeupStatus !== 'Rejected' &&
        record.makeupStatus !== 'Deadline Missed'));

  const isPermanentAbsentZero =
    !isMakeupCompleted &&
    !isPendingResolution &&
    record.attendanceStatus !== 'Present' &&
    (record.attendanceStatus === 'Regular Absent' ||
      record.permissionStatus === 'Rejected' ||
      record.makeupStatus === 'Rejected');

  let resultStatus: EvaluationResultStatus = 'Evaluated';
  let makeupPenalty = 0;
  let penaltyAppliedOnce = false;
  let rawMarks = roundTo2(executionMarks + labRecordMarks + activeVivaQuizMarks);
  let finalMarks: number | null = 0;

  if (isPendingResolution) {
    resultStatus = 'Pending';
    makeupPenalty = 0;
    penaltyAppliedOnce = false;
    finalMarks = null;
  } else if (isPermanentAbsentZero) {
    resultStatus = 'Absent Zero';
    makeupPenalty = 0;
    penaltyAppliedOnce = false;
    netCodingMarks = 0;
    rawMarks = 0;
    finalMarks = 0;
  } else if (isMakeupCompleted) {
    resultStatus = 'Evaluated';
    if (record.makeupApprovalOption === 'authorized_no_penalty') {
      makeupPenalty = 0;
      penaltyAppliedOnce = false;
    } else if (record.makeupApprovalOption === 'penalty_1') {
      makeupPenalty = 1;
      penaltyAppliedOnce = true;
    } else if (record.makeupApprovalOption === 'penalty_2') {
      makeupPenalty = 2;
      penaltyAppliedOnce = true;
    } else if (isAuthorizedAbsence) {
      const missedDeadline =
        isAuthorizedDeadlineMissed(record.makeupCompletedDate, record.makeupDeadline);
      makeupPenalty = missedDeadline ? deadlineMissedPenalty : 0;
      penaltyAppliedOnce = makeupPenalty > 0;
    } else {
      makeupPenalty = configuredMakeupPenalty;
      penaltyAppliedOnce = makeupPenalty > 0;
    }
    const net = netCodingMarks + labRecordMarks + activeVivaQuizMarks - makeupPenalty;
    finalMarks = clamp(roundTo2(net), 0, maxTotal);
  } else {
    resultStatus = 'Evaluated';
    makeupPenalty = 0;
    penaltyAppliedOnce = false;
    const net = netCodingMarks + labRecordMarks + activeVivaQuizMarks;
    finalMarks = clamp(roundTo2(net), 0, maxTotal);
  }

  const preservedOriginalAttendance: ExperimentAttendanceStatus =
    record.originalAttendanceStatus ||
    (record.attendanceStatus === 'Make-up Lab Completed' ||
    record.attendanceStatus === 'Make-up Lab Pending'
      ? isAuthorizedAbsence
        ? 'Authorized Academic Absence'
        : 'Regular Absent'
      : record.attendanceStatus);

  return {
    ...record,
    appliedMarksDistribution: record.appliedMarksDistribution || dist,
    appliedDeductionPolicy: policy,
    originalAttendanceStatus: preservedOriginalAttendance,
    selectedActivityType,
    recordSubmitted: Boolean(record.recordSubmitted),
    labRecordMarks,
    vivaMarks,
    quizMarks,
    executionMarks,
    pasteAttempts,
    pasteDeduction,
    compilationAttempts,
    compilationDeduction,
    netCodingMarks,
    configuredMakeupPenalty,
    deadlineMissedPenalty,
    makeupPenalty,
    penaltyAppliedOnce,
    rawMarks,
    finalMarks,
    resultStatus,
  };
}

export function createBaseEvaluationRecord(params: {
  student: Pick<User, 'id' | 'name' | 'usn' | 'semester' | 'currentSemester' | 'batch'>;
  experiment: Pick<Experiment, 'id' | 'experimentNumber' | 'title' | 'subjectCode'>;
  labSessionId?: string;
  originalLabDate?: string;
  attendanceStatus?: ExperimentAttendanceStatus;
  absenceCategory?: AbsenceCategory;
  configuredMakeupPenalty?: number;
  selectedActivityType?: 'viva' | 'quiz';
  schemeId?: string;
  schemeName?: string;
  appliedMarksDistribution?: SchemeMarksDistribution;
  appliedRubric5?: ConductionRubric5;
  appliedDeductionPolicy?: DeductionPolicyConfig;
  quizMarks?: number;
  vivaMarks?: number;
}): ExperimentEvaluationRecord {
  const sem = params.student.semester || params.student.currentSemester || 5;
  const batch: BatchName = params.student.batch || 'Batch A';
  const nowIso = new Date().toISOString();

  return recalculateEvaluationRecord({
    id: makeEvaluationId(params.student.id, params.experiment.id),
    schemeId: params.schemeId,
    schemeName: params.schemeName,
    appliedMarksDistribution: params.appliedMarksDistribution,
    appliedRubric5: params.appliedRubric5,
    appliedDeductionPolicy: params.appliedDeductionPolicy,
    studentId: params.student.id,
    studentName: params.student.name,
    usn: params.student.usn || '',
    semesterNumber: sem,
    batch,
    experimentId: params.experiment.id,
    experimentNumber: params.experiment.experimentNumber,
    experimentTitle: params.experiment.title,
    subjectCode: params.experiment.subjectCode,
    labSessionId: params.labSessionId,
    originalLabDate: params.originalLabDate || nowIso.split('T')[0],
    originalAttendanceStatus: params.attendanceStatus || 'Present',
    attendanceStatus: params.attendanceStatus || 'Present',
    absenceCategory: params.absenceCategory || 'None',
    permissionStatus: 'Not Requested',
    makeupStatus: 'None',
    selectedActivityType: params.selectedActivityType || 'quiz',
    recordSubmitted: false,
    labRecordMarks: 0,
    vivaMarks: params.vivaMarks ?? 0,
    quizMarks: params.quizMarks ?? 0,
    executionMarks: 0,
    pasteAttempts: 0,
    pasteDeduction: 0,
    compilationAttempts: 0,
    compilationDeduction: 0,
    deductionReasons: [],
    netCodingMarks: 0,
    configuredMakeupPenalty: params.configuredMakeupPenalty ?? DEDUCTION_RULES.DEFAULT_MAKEUP_PENALTY,
    deadlineMissedPenalty: 0,
    makeupPenalty: 0,
    penaltyAppliedOnce: false,
    rawMarks: 0,
    finalMarks: 0,
    resultStatus: 'Evaluated',
    lastUpdatedAt: nowIso,
    auditTrail: [],
  });
}

export function appendAuditEntry(
  record: ExperimentEvaluationRecord,
  actorName: string,
  actorRole: UserRole | 'system',
  fieldChanged: string,
  previousValue: string,
  newValue: string,
  reason: string
): EvaluationAuditEntry[] {
  if (previousValue === newValue) return record.auditTrail;
  const entry: EvaluationAuditEntry = {
    id: `aud-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    timestamp: new Date().toISOString(),
    actorName,
    actorRole,
    fieldChanged,
    previousValue,
    newValue,
    reason,
  };
  return [entry, ...record.auditTrail.slice(0, 49)];
}

export function applyAuthorizedPermissionDecision(
  record: ExperimentEvaluationRecord,
  request: AuthorizedAbsenceRequest,
  decision: 'Approved Authorized Absence' | 'Rejected',
  facultyName: string,
  facultyRemarks: string,
  deadlineDate?: string,
  scheduledMakeupDate?: string
): ExperimentEvaluationRecord {
  const nowIso = new Date().toISOString();
  const prevSummary = `${record.attendanceStatus} / ${record.permissionStatus}`;

  if (decision === 'Approved Authorized Absence') {
    const updated: ExperimentEvaluationRecord = {
      ...record,
      originalLabDate: request.dateOfAbsence || record.originalLabDate,
      attendanceStatus: 'Authorized Academic Absence',
      absenceCategory: request.category,
      permissionRequestId: request.id,
      permissionStatus: 'Approved Authorized Absence',
      makeupStatus: scheduledMakeupDate ? 'Approved' : 'Pending',
      makeupScheduledDate: scheduledMakeupDate || record.makeupScheduledDate,
      makeupDeadline: deadlineDate || record.makeupDeadline,
      facultyRemarks,
      lastUpdatedAt: nowIso,
      auditTrail: appendAuditEntry(
        record,
        facultyName,
        'teacher',
        'Authorized Absence Approval',
        prevSummary,
        `Authorized Academic Absence (${request.category})`,
        facultyRemarks || `Approved for ${request.eventName}`
      ),
    };
    return recalculateEvaluationRecord(updated);
  }

  // Rejected -> treat student as a regular absentee
  const rejected: ExperimentEvaluationRecord = {
    ...record,
    originalLabDate: request.dateOfAbsence || record.originalLabDate,
    attendanceStatus: 'Regular Absent',
    absenceCategory: 'Regular Absence',
    permissionRequestId: request.id,
    permissionStatus: 'Rejected',
    makeupStatus: record.makeupStatus === 'Pending' ? 'Pending' : 'None',
    facultyRemarks,
    lastUpdatedAt: nowIso,
    auditTrail: appendAuditEntry(
      record,
      facultyName,
      'teacher',
      'Authorized Absence Rejected',
      prevSummary,
      'Regular Absent / Rejected Permission',
      facultyRemarks || 'Permission rejected — treated as Regular Absentee'
    ),
  };
  return recalculateEvaluationRecord(rejected);
}

export function applyMakeupCompletionEvaluation(
  record: ExperimentEvaluationRecord,
  params: {
    completedDate: string;
    labRecordMarks?: number;
    vivaMarks?: number;
    quizMarks?: number;
    executionMarks?: number;
    actorName: string;
    remarks?: string;
    deadlineMissedPenalty?: number;
  }
): ExperimentEvaluationRecord {
  const nowIso = new Date().toISOString();
  const isAuthorized =
    record.permissionStatus === 'Approved Authorized Absence' ||
    record.attendanceStatus === 'Authorized Academic Absence';

  const deadlineMissed = isAuthorized && isAuthorizedDeadlineMissed(params.completedDate, record.makeupDeadline);
  const nextStatus: MakeupCompletionStatus = 'Completed';

  const preservedOriginal: ExperimentAttendanceStatus =
    record.originalAttendanceStatus && record.originalAttendanceStatus !== 'Make-up Lab Completed'
      ? record.originalAttendanceStatus
      : record.attendanceStatus === 'Make-up Lab Completed'
      ? isAuthorized
        ? 'Authorized Academic Absence'
        : 'Regular Absent'
      : record.attendanceStatus === 'Present'
      ? 'Present'
      : isAuthorized
      ? 'Authorized Academic Absence'
      : 'Regular Absent';

  const updated: ExperimentEvaluationRecord = {
    ...record,
    originalAttendanceStatus: preservedOriginal,
    attendanceStatus: 'Make-up Lab Completed',
    makeupStatus: nextStatus,
    makeupCompletedDate: params.completedDate,
    makeupAttendanceRecorded: true,
    labRecordMarks: params.labRecordMarks ?? record.labRecordMarks,
    vivaMarks: params.vivaMarks ?? record.vivaMarks,
    quizMarks: params.quizMarks ?? record.quizMarks,
    executionMarks: params.executionMarks ?? record.executionMarks,
    deadlineMissedPenalty:
      params.deadlineMissedPenalty !== undefined
        ? params.deadlineMissedPenalty
        : deadlineMissed
        ? record.deadlineMissedPenalty
        : 0,
    facultyRemarks: params.remarks ?? record.facultyRemarks,
    lastUpdatedAt: nowIso,
    auditTrail: appendAuditEntry(
      record,
      params.actorName,
      'teacher',
      'Make-up Lab Completed & Evaluated',
      `${record.attendanceStatus} (${record.finalMarks ?? 'Pending'})`,
      isAuthorized
        ? deadlineMissed
          ? 'Make-up Completed (Authorized, Deadline Missed)'
          : 'Make-up Completed (Authorized, 0 Absence Penalty)'
        : `Make-up Completed (Regular Absent, -${record.configuredMakeupPenalty} Penalty)`,
      params.remarks || 'Make-up lab completed and graded'
    ),
  };

  return recalculateEvaluationRecord(updated);
}

export function getDisplayAttendanceLabel(record: ExperimentEvaluationRecord): string {
  if (
    record.attendanceStatus === 'Regular Absent' &&
    (record.makeupStatus === 'Pending' || record.makeupStatus === 'Approved')
  ) {
    return 'Absent – Make-up Pending';
  }
  if (
    (record.attendanceStatus === 'Authorized Academic Absence' ||
      record.attendanceStatus === 'Make-up Lab Completed') &&
    record.permissionStatus === 'Approved Authorized Absence' &&
    record.makeupStatus === 'Completed'
  ) {
    return 'Make-up Lab Completed (Authorized)';
  }
  return record.attendanceStatus;
}

export function getDisplayFinalMarks(record: ExperimentEvaluationRecord): string {
  if (record.resultStatus === 'Pending' || record.finalMarks === null) {
    return 'Pending';
  }
  return `${record.finalMarks} / 30`;
}

export function computeStudentMarksSummary(records: ExperimentEvaluationRecord[]) {
  const evaluated = records.filter((r) => r.resultStatus !== 'Pending' && r.finalMarks !== null);
  const pendingCount = records.filter((r) => r.resultStatus === 'Pending').length;
  const totalEarned = roundTo2(evaluated.reduce((sum, r) => sum + (r.finalMarks || 0), 0));
  const maxPossibleEvaluated = evaluated.length * MARKS_WEIGHTAGE.TOTAL_MAX;
  const totalDeductions = roundTo2(
    records.reduce((sum, r) => sum + r.pasteDeduction + r.compilationDeduction + r.makeupPenalty, 0)
  );
  const averagePercentage =
    maxPossibleEvaluated > 0 ? roundTo2((totalEarned / maxPossibleEvaluated) * 100) : 0;
  const scaledOutOf30 =
    evaluated.length > 0 ? roundTo2((totalEarned / maxPossibleEvaluated) * MARKS_WEIGHTAGE.TOTAL_MAX) : 0;

  return {
    totalExperiments: records.length,
    evaluatedCount: evaluated.length,
    pendingCount,
    totalEarned,
    maxPossibleEvaluated,
    totalDeductions,
    averagePercentage,
    scaledOutOf30,
  };
}
