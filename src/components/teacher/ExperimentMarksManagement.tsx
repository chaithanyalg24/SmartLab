import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { COLLEGE_CONFIG } from '../../constants/college';
import {
  AuthorizedAbsenceRequest,
  BatchName,
  ConductionCriteriaConfig,
  ExperimentAttendanceStatus,
  ExperimentEvaluationRecord,
  MakeupApprovalOption,
  RubricComponentBreakdown,
} from '../../types';
import {
  calculateQuizMarksOutOf5,
  computeStudentMarksSummary,
  createBaseEvaluationRecord,
  DEDUCTION_RULES,
  DEFAULT_DEDUCTION_POLICY,
  DEFAULT_MARKS_DISTRIBUTION,
  DEFAULT_RUBRIC_5,
  getDisplayAttendanceLabel,
  getDisplayFinalMarks,
  isAuthorizedDeadlineMissed,
  makeEvaluationId,
  MARKS_WEIGHTAGE,
} from '../../services/marksEvaluationService';
import { isCohortAssignedToTeacher } from '../../utils/facultyScope';
import {
  Award,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  ExternalLink,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  History,
  Info,
  Plus,
  Search,
  Settings,
  ShieldAlert,
  Terminal,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';

type ActiveSubTab = 'grid' | 'permissions' | 'makeup' | 'reports';
type ReportType =
  | 'experiment_wise'
  | 'individual_student'
  | 'attendance'
  | 'deduction_history'
  | 'pending_makeup'
  | 'authorized_absence';

const ATTENDANCE_OPTIONS: ExperimentAttendanceStatus[] = [
  'Present',
  'Regular Absent',
  'Authorized Academic Absence',
  'Make-up Lab Pending',
  'Make-up Lab Completed',
];

function csvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  return `"${str.replace(/"/g, '""')}"`;
}

export const ExperimentMarksManagement: React.FC = () => {
  const {
    currentUser,
    users,
    experiments,
    labSessions,
    labAttendanceSheets,
    quizzes,
    quizAttempts,
    submissions,
    studentLabSessions,
    experimentEvaluations,
    authorizedAbsenceRequests,
    makeupRequests,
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
    reviewAuthorizedAbsenceRequest,
    scheduleMakeupForEvaluation,
    recordMakeupCompletionForEvaluation,
    approveMakeupRequest,
    rejectMakeupRequest,
    activeScheme,
    reviewConductionBreakdown,
  } = useApp();

  const assignedBatches = useMemo(
    () => currentUser?.assignedBatches || [],
    [currentUser?.assignedBatches]
  );
  const hasAssignedBatches = assignedBatches.length > 0;

  const [activeTab, setActiveTab] = useState<ActiveSubTab>('grid');
  const [scopeMode, setScopeMode] = useState<'assigned' | 'all'>(
    hasAssignedBatches ? 'assigned' : 'all'
  );
  const [selectedSemester, setSelectedSemester] = useState<string>(
    assignedBatches[0]?.semester ? String(assignedBatches[0].semester) : '5'
  );
  const [selectedBatch, setSelectedBatch] = useState<string>(
    assignedBatches[0]?.batch || 'Batch A'
  );
  const [selectedExpId, setSelectedExpId] = useState<string>(
    experiments[0]?.id || 'exp-01'
  );
  const [attendanceFilter, setAttendanceFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [initAttendance, setInitAttendance] = useState<ExperimentAttendanceStatus>('Present');
  const [penaltyDraft, setPenaltyDraft] = useState<number>(defaultMakeupPenalty);
  const [showCriteriaModal, setShowCriteriaModal] = useState<boolean>(false);
  const [criteriaDraft, setCriteriaDraft] = useState<ConductionCriteriaConfig>(conductionCriteria);
  const [individualViewRecord, setIndividualViewRecord] =
    useState<ExperimentEvaluationRecord | null>(null);
  const [reviewRubricDraft, setReviewRubricDraft] = useState<RubricComponentBreakdown | null>(null);
  const [reviewWaiveDeductions, setReviewWaiveDeductions] = useState<boolean>(false);
  const [reviewReason, setReviewReason] = useState<string>('');
  const [reviewSaving, setReviewSaving] = useState<boolean>(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [mkApprovalOptions, setMkApprovalOptions] = useState<
    Record<string, MakeupApprovalOption>
  >({});
  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [draftInputs, setDraftInputs] = useState<
    Record<string, { exec?: string; record?: string; viva?: string }>
  >({});

  // Permission Review state
  const [permissionFilter, setPermissionFilter] = useState<string>('all');
  const [permReviewInputs, setPermReviewInputs] = useState<
    Record<string, { remarks: string; deadline: string; scheduledDate: string }>
  >({});
  const [previewDocReq, setPreviewDocReq] = useState<AuthorizedAbsenceRequest | null>(null);

  // Make-up Scheduler state
  const allStudents = useMemo(
    () => users.filter((u) => u.role === 'student'),
    [users]
  );
  const scopedStudents = useMemo(() => {
    if (scopeMode === 'assigned' && hasAssignedBatches) {
      return allStudents.filter((st) =>
        isCohortAssignedToTeacher(
          currentUser,
          st.semester || st.currentSemester || 5,
          st.batch || 'Batch A'
        )
      );
    }
    return allStudents;
  }, [allStudents, scopeMode, hasAssignedBatches, currentUser]);

  const [mkStudentId, setMkStudentId] = useState<string>(
    scopedStudents[0]?.id || allStudents[0]?.id || ''
  );
  const [mkExperimentId, setMkExperimentId] = useState<string>(
    experiments[0]?.id || 'exp-01'
  );
  const [mkScheduledDate, setMkScheduledDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [mkDeadlineDate, setMkDeadlineDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().split('T')[0];
  });
  const [mkPenaltyOverride, setMkPenaltyOverride] = useState<string>('');
  const [mkRemarks, setMkRemarks] = useState<string>('');

  // Telemetry & Audit Modal state
  const [telemetryRecord, setTelemetryRecord] = useState<ExperimentEvaluationRecord | null>(null);
  const [telemetryTab, setTelemetryTab] = useState<'paste' | 'compile' | 'audit'>('paste');

  // Make-up Completion & Grading Modal state
  const [completionModalRecord, setCompletionModalRecord] =
    useState<ExperimentEvaluationRecord | null>(null);
  const [compDate, setCompDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [compRecordMarks, setCompRecordMarks] = useState<number>(7);
  const [compVivaMarks, setCompVivaMarks] = useState<number>(5);
  const [compQuizMarks, setCompQuizMarks] = useState<number>(5);
  const [compExecMarks, setCompExecMarks] = useState<number>(18);
  const [compDeadlinePenalty, setCompDeadlinePenalty] = useState<number>(0);
  const [compApprovalOption, setCompApprovalOption] =
    useState<MakeupApprovalOption>('penalty_2');
  const [compRemarks, setCompRemarks] = useState<string>('');

  // Reports Tab state
  const [reportType, setReportType] = useState<ReportType>('experiment_wise');
  const [reportStudentId, setReportStudentId] = useState<string>(
    scopedStudents[0]?.id || allStudents[0]?.id || ''
  );

  const showNotice = (type: 'success' | 'error', text: string) => {
    setFeedbackBanner({ type, text });
    setTimeout(() => setFeedbackBanner(null), 5000);
  };

  const openIndividualModal = (rec: ExperimentEvaluationRecord) => {
    setIndividualViewRecord(rec);
    const existing5 = rec.rubricBreakdown5 || rec.conductionReport?.rubricBreakdown5;
    const weights5 = rec.appliedRubric5 || activeScheme?.conductionRubric5 || DEFAULT_RUBRIC_5;
    if (existing5) {
      setReviewRubricDraft({
        compilationAndExecution: { ...existing5.compilationAndExecution },
        testCaseVerification: { ...existing5.testCaseVerification },
        logicalImplementation: { ...existing5.logicalImplementation },
        programCompleteness: { ...existing5.programCompleteness },
        independentOriginality: { ...existing5.independentOriginality },
      });
    } else {
      const ratio = Math.max(0, Math.min(1, rec.executionMarks / (rec.appliedMarksDistribution?.conductionMax || 18)));
      setReviewRubricDraft({
        compilationAndExecution: {
          awarded: Math.round(weights5.compilationAndExecution * ratio * 10) / 10,
          max: weights5.compilationAndExecution,
          note: 'Compilation & execution assessment',
        },
        testCaseVerification: {
          awarded: Math.round(weights5.testCaseVerification * ratio * 10) / 10,
          max: weights5.testCaseVerification,
          note: 'Test-case verification assessment',
        },
        logicalImplementation: {
          awarded: Math.round(weights5.logicalImplementation * ratio * 10) / 10,
          max: weights5.logicalImplementation,
          note: 'Algorithmic logic assessment',
        },
        programCompleteness: {
          awarded: Math.round(weights5.programCompleteness * ratio * 10) / 10,
          max: weights5.programCompleteness,
          note: 'Program completeness assessment',
        },
        independentOriginality: {
          awarded: Math.round(weights5.independentOriginality * ratio * 10) / 10,
          max: weights5.independentOriginality,
          note: 'Independent originality assessment',
        },
      });
    }
    setReviewWaiveDeductions(false);
    setReviewReason(rec.facultyOverrideReason || '');
    setReviewError(null);
  };

  // Map latest auto-evaluated online quiz / viva score (/5) per student + experiment
  const autoAttemptScoreByKey = useMemo(() => {
    const map = new Map<string, { quiz5: number; viva5: number; submitted: boolean }>();
    const quizMap = new Map(quizzes.map((q) => [q.id, q]));
    for (const att of quizAttempts) {
      const q = quizMap.get(att.quizId);
      if (!q?.experimentId) continue;
      const key = makeEvaluationId(att.studentId, q.experimentId);
      const prev = map.get(key) || { quiz5: 0, viva5: 0, submitted: false };
      const scaled = calculateQuizMarksOutOf5(att.score, att.totalMarks, MARKS_WEIGHTAGE.VIVA_QUIZ_MAX);
      if (q.assessmentType === 'viva') {
        prev.viva5 = Math.max(prev.viva5, scaled);
      } else {
        prev.quiz5 = Math.max(prev.quiz5, scaled);
        prev.submitted = true;
      }
      map.set(key, prev);
    }
    return map;
  }, [quizzes, quizAttempts]);

  // Filtered Evaluations for Grid
  const scopedEvaluations = useMemo(() => {
    return experimentEvaluations.filter((rec) => {
      if (scopeMode === 'assigned' && hasAssignedBatches) {
        if (!isCohortAssignedToTeacher(currentUser, rec.semesterNumber, rec.batch)) {
          return false;
        }
      }
      return true;
    });
  }, [experimentEvaluations, scopeMode, hasAssignedBatches, currentUser]);

  const rosterAugmentedEvaluations = useMemo(() => {
    if (selectedSemester === 'all' || selectedBatch === 'all' || selectedExpId === 'all') {
      return scopedEvaluations;
    }
    const semNum = Number(selectedSemester);
    const targetBatch = selectedBatch as BatchName;
    if (
      scopeMode === 'assigned' &&
      hasAssignedBatches &&
      !isCohortAssignedToTeacher(currentUser, semNum, targetBatch)
    ) {
      return scopedEvaluations;
    }

    const exp = experiments.find((e) => e.id === selectedExpId);
    if (!exp) return scopedEvaluations;

    const cohortStudents = allStudents.filter(
      (st) =>
        (st.semester || st.currentSemester || 5) === semNum &&
        (st.batch || 'Batch A') === targetBatch
    );
    const existingByStudent = new Map<string, ExperimentEvaluationRecord>();
    for (const rec of scopedEvaluations) {
      if (
        rec.semesterNumber === semNum &&
        rec.batch === targetBatch &&
        rec.experimentId === selectedExpId
      ) {
        existingByStudent.set(rec.studentId, rec);
      }
    }

    const matchingSession = labSessions.find(
      (ls) =>
        !ls.isMakeup &&
        ls.semesterNumber === semNum &&
        ls.batch === targetBatch &&
        ls.experimentId === selectedExpId
    );
    const lockedSheet = labAttendanceSheets.find(
      (sh) =>
        sh.isLocked &&
        sh.semesterNumber === semNum &&
        sh.batch === targetBatch &&
        (sh.experimentId === selectedExpId || (matchingSession && sh.labSessionId === matchingSession.id))
    );
    const cohortMode: 'quiz' | 'viva' =
      matchingSession?.evaluationActivityType ||
      Array.from(existingByStudent.values())[0]?.selectedActivityType ||
      'quiz';

    const synthesized: ExperimentEvaluationRecord[] = [];
    for (const st of cohortStudents) {
      if (existingByStudent.has(st.id)) continue;
      const attEntry = lockedSheet?.entries.find((en) => en.studentId === st.id);
      const autoScores = autoAttemptScoreByKey.get(makeEvaluationId(st.id, exp.id));
      synthesized.push(
        createBaseEvaluationRecord({
          student: st,
          experiment: exp,
          labSessionId: matchingSession?.id,
          attendanceStatus: attEntry?.status === 'Absent' ? 'Regular Absent' : 'Present',
          configuredMakeupPenalty: defaultMakeupPenalty,
          selectedActivityType: cohortMode,
          schemeId: activeScheme?.id,
          schemeName: activeScheme?.name,
          appliedMarksDistribution: activeScheme?.marksDistribution,
          appliedRubric5: activeScheme?.conductionRubric5,
          appliedDeductionPolicy: activeScheme?.deductionPolicy,
          quizMarks: autoScores?.quiz5 ?? 0,
          vivaMarks: autoScores?.viva5 ?? 0,
        })
      );
    }

    return [...scopedEvaluations, ...synthesized];
  }, [
    scopedEvaluations,
    selectedSemester,
    selectedBatch,
    selectedExpId,
    scopeMode,
    hasAssignedBatches,
    currentUser,
    experiments,
    allStudents,
    labSessions,
    labAttendanceSheets,
    autoAttemptScoreByKey,
    defaultMakeupPenalty,
    activeScheme,
  ]);

  const filteredGridEvaluations = useMemo(() => {
    return rosterAugmentedEvaluations
      .filter((rec) => {
        if (selectedSemester !== 'all' && rec.semesterNumber !== Number(selectedSemester)) {
          return false;
        }
        if (selectedBatch !== 'all' && rec.batch !== selectedBatch) {
          return false;
        }
        if (selectedExpId !== 'all' && rec.experimentId !== selectedExpId) {
          return false;
        }
        if (attendanceFilter !== 'all') {
          if (attendanceFilter === 'absent_all') {
            const wasAbsent =
              rec.attendanceStatus === 'Regular Absent' ||
              rec.attendanceStatus === 'Authorized Academic Absence' ||
              rec.attendanceStatus === 'Make-up Lab Pending' ||
              rec.originalAttendanceStatus === 'Regular Absent' ||
              rec.originalAttendanceStatus === 'Authorized Academic Absence';
            if (!wasAbsent) return false;
          } else if (attendanceFilter === 'makeup_pending') {
            if (rec.makeupStatus !== 'Pending' && rec.attendanceStatus !== 'Make-up Lab Pending') {
              return false;
            }
          } else if (attendanceFilter === 'makeup_approved') {
            if (
              rec.makeupStatus !== 'Approved' &&
              rec.makeupStatus !== 'Completed' &&
              rec.attendanceStatus !== 'Make-up Lab Completed'
            ) {
              return false;
            }
          } else if (attendanceFilter === 'makeup_rejected') {
            if (rec.makeupStatus !== 'Rejected' && rec.permissionStatus !== 'Rejected') {
              return false;
            }
          } else if (attendanceFilter === 'paste_violations') {
            if (rec.pasteAttempts <= 0) return false;
          } else if (attendanceFilter === 'compile_exceeded') {
            if (rec.compilationAttempts <= DEDUCTION_RULES.FREE_COMPILATION_ATTEMPTS) return false;
          } else if (rec.attendanceStatus !== attendanceFilter) {
            return false;
          }
        }
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matches =
            rec.studentName.toLowerCase().includes(q) ||
            rec.usn.toLowerCase().includes(q) ||
            rec.experimentTitle.toLowerCase().includes(q) ||
            `exp ${rec.experimentNumber}`.includes(q);
          if (!matches) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const expDiff = a.experimentNumber - b.experimentNumber;
        if (expDiff !== 0) return expDiff;
        return (a.usn || a.studentName).localeCompare(b.usn || b.studentName);
      });
  }, [
    rosterAugmentedEvaluations,
    selectedSemester,
    selectedBatch,
    selectedExpId,
    attendanceFilter,
    searchQuery,
  ]);

  // Scoped Authorized Absence Requests
  const scopedPermissions = useMemo(() => {
    return authorizedAbsenceRequests.filter((req) => {
      if (scopeMode === 'assigned' && hasAssignedBatches) {
        if (!isCohortAssignedToTeacher(currentUser, req.semesterNumber, req.batch)) {
          return false;
        }
      }
      if (permissionFilter !== 'all' && req.status !== permissionFilter) {
        return false;
      }
      return true;
    });
  }, [authorizedAbsenceRequests, scopeMode, hasAssignedBatches, currentUser, permissionFilter]);

  // Scoped Make-up Requests
  const scopedMakeupRequests = useMemo(() => {
    return makeupRequests.filter((req) => {
      if (scopeMode === 'assigned' && hasAssignedBatches) {
        return isCohortAssignedToTeacher(currentUser, req.semesterNumber, req.batch);
      }
      return true;
    });
  }, [makeupRequests, scopeMode, hasAssignedBatches, currentUser]);

  const pendingPermissionsCount = useMemo(
    () =>
      authorizedAbsenceRequests.filter(
        (r) =>
          r.status === 'Pending Approval' &&
          (!hasAssignedBatches ||
            scopeMode === 'all' ||
            isCohortAssignedToTeacher(currentUser, r.semesterNumber, r.batch))
      ).length,
    [authorizedAbsenceRequests, hasAssignedBatches, scopeMode, currentUser]
  );

  const pendingMakeupCount = useMemo(() => {
    const reqCount = scopedMakeupRequests.filter(
      (r) => r.status === 'Pending' || r.status === 'Approved'
    ).length;
    const evalPending = scopedEvaluations.filter(
      (e) =>
        e.attendanceStatus === 'Make-up Lab Pending' ||
        e.attendanceStatus === 'Authorized Academic Absence' ||
        e.resultStatus === 'Pending'
    ).length;
    return Math.max(reqCount, evalPending);
  }, [scopedMakeupRequests, scopedEvaluations]);

  const handleInitializeCohort = async () => {
    const sem = selectedSemester === 'all' ? assignedBatches[0]?.semester || 5 : Number(selectedSemester);
    const batch: BatchName =
      selectedBatch === 'all' ? assignedBatches[0]?.batch || 'Batch A' : (selectedBatch as BatchName);
    const expId = selectedExpId === 'all' ? experiments[0]?.id || 'exp-01' : selectedExpId;

    await initializeCohortExperimentEvaluations(sem, batch, expId, initAttendance);
    const exp = experiments.find((e) => e.id === expId);
    showNotice(
      'success',
      `Initialized roster records for Sem ${sem} · ${batch} · Exp #${exp?.experimentNumber || 1} (${initAttendance}). Existing records were preserved.`
    );
  };

  const handleSaveDefaultPenalty = async () => {
    await updateDefaultMakeupPenalty(penaltyDraft);
    showNotice('success', `Default regular make-up penalty saved as ${penaltyDraft} marks.`);
  };

  const handleSaveConductionCriteria = async (e: React.FormEvent) => {
    e.preventDefault();
    const sum =
      Math.round(
        (criteriaDraft.executionAndCompilation +
          criteriaDraft.programCorrectness +
          criteriaDraft.testCaseResults) *
          100
      ) / 100;
    if (sum !== 18) {
      showNotice(
        'error',
        `Conduction criteria total is ${sum}/18. Weights must sum strictly to 18 marks.`
      );
      return;
    }
    const res = await updateConductionCriteria(criteriaDraft);
    if (!res.ok) {
      showNotice('error', res.error || 'Failed to save conduction criteria.');
      return;
    }
    setShowCriteriaModal(false);
    showNotice(
      'success',
      `Conduction criteria (/18) updated: Execution ${criteriaDraft.executionAndCompilation} + Correctness ${criteriaDraft.programCorrectness} + Tests ${criteriaDraft.testCaseResults} = 18.`
    );
  };

  const handleAttendanceChange = async (
    rec: ExperimentEvaluationRecord,
    nextAttendance: ExperimentAttendanceStatus
  ) => {
    if (nextAttendance === 'Make-up Lab Completed') {
      openCompletionModal(rec);
      return;
    }

    const patch: Partial<ExperimentEvaluationRecord> = {
      attendanceStatus: nextAttendance,
    };

    if (nextAttendance === 'Present') {
      patch.absenceCategory = 'None';
      patch.makeupStatus = 'None';
    } else if (nextAttendance === 'Regular Absent') {
      patch.absenceCategory = 'Regular Absence';
      patch.makeupStatus = 'None';
    } else if (nextAttendance === 'Authorized Academic Absence') {
      patch.permissionStatus = 'Approved Authorized Absence';
      if (patch.absenceCategory === undefined && rec.absenceCategory === 'None') {
        patch.absenceCategory = 'Other Academic Activity';
      }
      if (rec.makeupStatus === 'None' || rec.makeupStatus === 'Rejected') {
        patch.makeupStatus = 'Pending';
      }
    } else if (nextAttendance === 'Make-up Lab Pending') {
      if (rec.absenceCategory === 'None') {
        patch.absenceCategory = 'Regular Absence';
      }
      if (rec.makeupStatus === 'None' || rec.makeupStatus === 'Rejected') {
        patch.makeupStatus = 'Pending';
      }
    }

    await upsertExperimentEvaluation(
      rec.studentId,
      rec.experimentId,
      patch,
      `Faculty changed attendance to ${nextAttendance}`
    );
  };

  const openCompletionModal = (rec: ExperimentEvaluationRecord) => {
    setCompletionModalRecord(rec);
    setCompDate(new Date().toISOString().split('T')[0]);
    setCompRecordMarks(rec.labRecordMarks);
    setCompVivaMarks(rec.vivaMarks);
    setCompQuizMarks(rec.quizMarks);
    setCompExecMarks(rec.executionMarks);
    setCompDeadlinePenalty(rec.deadlineMissedPenalty || 0);
    const defaultOpt: MakeupApprovalOption =
      rec.makeupApprovalOption ||
      (rec.permissionStatus === 'Approved Authorized Absence' ||
      rec.attendanceStatus === 'Authorized Academic Absence'
        ? 'authorized_no_penalty'
        : rec.configuredMakeupPenalty === 1
        ? 'penalty_1'
        : 'penalty_2');
    setCompApprovalOption(defaultOpt);
    setCompRemarks(rec.facultyRemarks || '');
  };

  const handleSubmitMakeupCompletion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completionModalRecord) return;

    const penaltyForOpt =
      compApprovalOption === 'authorized_no_penalty'
        ? 0
        : compApprovalOption === 'penalty_1'
        ? 1
        : 2;

    await recordMakeupCompletionForEvaluation({
      studentId: completionModalRecord.studentId,
      experimentId: completionModalRecord.experimentId,
      completedDate: compDate,
      labRecordMarks: compRecordMarks,
      vivaMarks: compVivaMarks,
      quizMarks: compQuizMarks,
      executionMarks: compExecMarks,
      deadlineMissedPenalty: compDeadlinePenalty,
      makeupApprovalOption: compApprovalOption,
      configuredMakeupPenalty: penaltyForOpt,
      remarks: compRemarks,
    });

    showNotice(
      'success',
      `Make-up lab completed & evaluated for ${completionModalRecord.studentName} (Exp #${completionModalRecord.experimentNumber}) with ${
        penaltyForOpt === 0 ? '0 (Authorized)' : `-${penaltyForOpt}`
      } penalty.`
    );
    setCompletionModalRecord(null);
  };

  const handleScheduleMakeupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mkStudentId || !mkExperimentId) {
      showNotice('error', 'Please select both a student and an experiment.');
      return;
    }

    const parsedPenalty =
      mkPenaltyOverride.trim() === ''
        ? undefined
        : Math.max(0, Math.min(30, Number(mkPenaltyOverride)));

    const res = await scheduleMakeupForEvaluation({
      studentId: mkStudentId,
      experimentId: mkExperimentId,
      scheduledDate: mkScheduledDate,
      deadlineDate: mkDeadlineDate,
      penaltyAmount: parsedPenalty,
      remarks: mkRemarks,
    });

    showNotice(res.success ? 'success' : 'error', res.message);
    if (res.success) {
      setMkRemarks('');
      setMkPenaltyOverride('');
    }
  };

  const getPermInputs = (reqId: string) => {
    const defaultDeadline = (() => {
      const d = new Date();
      d.setDate(d.getDate() + 10);
      return d.toISOString().split('T')[0];
    })();
    return (
      permReviewInputs[reqId] || {
        remarks: '',
        deadline: defaultDeadline,
        scheduledDate: '',
      }
    );
  };

  const updatePermInput = (
    reqId: string,
    field: 'remarks' | 'deadline' | 'scheduledDate',
    value: string
  ) => {
    const current = getPermInputs(reqId);
    setPermReviewInputs((prev) => ({
      ...prev,
      [reqId]: { ...current, [field]: value },
    }));
  };

  // Report Dataset Derivation
  const activeReportRecords = useMemo(() => {
    switch (reportType) {
      case 'individual_student':
        return scopedEvaluations.filter((r) => r.studentId === reportStudentId);
      case 'deduction_history':
        return scopedEvaluations.filter(
          (r) =>
            r.pasteDeduction > 0 ||
            r.compilationDeduction > 0 ||
            r.makeupPenalty > 0 ||
            r.pasteAttempts > 0 ||
            r.compilationAttempts > 0
        );
      case 'pending_makeup':
        return scopedEvaluations.filter(
          (r) =>
            r.attendanceStatus === 'Make-up Lab Pending' ||
            r.makeupStatus === 'Pending' ||
            r.makeupStatus === 'Approved' ||
            (r.attendanceStatus === 'Authorized Academic Absence' &&
              r.makeupStatus !== 'Completed')
        );
      case 'authorized_absence':
        return scopedEvaluations.filter(
          (r) =>
            r.permissionStatus !== 'Not Requested' ||
            r.attendanceStatus === 'Authorized Academic Absence' ||
            (r.absenceCategory !== 'None' && r.absenceCategory !== 'Regular Absence')
        );
      case 'attendance':
      case 'experiment_wise':
      default:
        return filteredGridEvaluations;
    }
  }, [reportType, scopedEvaluations, filteredGridEvaluations, reportStudentId]);

  const individualSummary = useMemo(
    () => computeStudentMarksSummary(activeReportRecords),
    [activeReportRecords]
  );

  const attendanceBreakdown = useMemo(() => {
    const counts: Record<ExperimentAttendanceStatus, number> = {
      Present: 0,
      'Regular Absent': 0,
      'Authorized Academic Absence': 0,
      'Make-up Lab Pending': 0,
      'Make-up Lab Completed': 0,
    };
    activeReportRecords.forEach((r) => {
      counts[r.attendanceStatus] = (counts[r.attendanceStatus] || 0) + 1;
    });
    return counts;
  }, [activeReportRecords]);

  const exportReportCSV = (rowsToExport: ExperimentEvaluationRecord[], label: string) => {
    const meta = [
      `# Institution: ${COLLEGE_CONFIG.name}`,
      `# Department: ${COLLEGE_CONFIG.department}`,
      `# Faculty: ${currentUser?.name || 'Faculty'} (${currentUser?.employeeCode || 'FAC'})`,
      `# Report: ${label}`,
      `# Exported At: ${new Date().toLocaleString()}`,
      '# -------------------------------------------------------------',
    ].join('\n');

    const headers = [
      'Student Name',
      'USN',
      'Semester',
      'Batch',
      'Experiment Number',
      'Experiment Title',
      'Attendance',
      'Absence Category',
      'Permission Status',
      'Make-up Status',
      'Make-up Date',
      'Lab Conduction /18',
      'Net Coding /18',
      'Record /7',
      'Record Status',
      'Active Mode (Viva/Quiz)',
      'Viva/Quiz /5',
      'Paste Attempts',
      'Paste Deduction',
      'Compilation Attempts',
      'Compilation Deduction',
      'Make-up Penalty',
      'Final Marks /30',
    ]
      .map(csvCell)
      .join(',');

    const lines = rowsToExport.map((r) => {
      const mode = r.selectedActivityType === 'viva' ? 'viva' : 'quiz';
      const activeVivaQuiz = mode === 'viva' ? r.vivaMarks : r.quizMarks;
      const netCoding =
        typeof r.netCodingMarks === 'number'
          ? r.netCodingMarks
          : Math.max(0, r.executionMarks - r.pasteDeduction - r.compilationDeduction);
      return [
        r.studentName,
        r.usn,
        r.semesterNumber,
        r.batch,
        `Exp #${r.experimentNumber}`,
        r.experimentTitle,
        getDisplayAttendanceLabel(r),
        r.absenceCategory,
        r.permissionStatus,
        r.makeupStatus,
        r.makeupCompletedDate || r.makeupScheduledDate || '-',
        r.executionMarks,
        netCoding,
        r.labRecordMarks,
        r.recordSubmitted ? 'Submitted' : 'Not Submitted',
        mode === 'viva' ? 'Viva' : 'Quiz',
        activeVivaQuiz,
        r.pasteAttempts,
        r.pasteDeduction,
        r.compilationAttempts,
        r.compilationDeduction,
        r.makeupPenalty,
        getDisplayFinalMarks(r),
      ]
        .map(csvCell)
        .join(',');
    });

    const csvContent = `${meta}\n${headers}\n${lines.join('\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SmartLab_${label.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Telemetry logs for currently inspected record
  const inspectedPasteLogs = useMemo(() => {
    if (!telemetryRecord) return [];
    return pasteActivityLogs.filter(
      (l) =>
        l.studentId === telemetryRecord.studentId &&
        l.experimentId === telemetryRecord.experimentId
    );
  }, [telemetryRecord, pasteActivityLogs]);

  const inspectedCompileLogs = useMemo(() => {
    if (!telemetryRecord) return [];
    return compilationActivityLogs.filter(
      (l) =>
        l.studentId === telemetryRecord.studentId &&
        l.experimentId === telemetryRecord.experimentId
    );
  }, [telemetryRecord, compilationActivityLogs]);

  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-6">
      {/* Header & Global Rules Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Award className="w-5 h-5 text-blue-600" />
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                Automated Experiment Marks &amp; Evaluation (/30)
              </h1>
            </div>
            <p className="text-xs text-slate-600 mt-1">
              {currentUser?.name} · {currentUser?.employeeCode || 'FAC'} · Lab Conduction (/18) + Record (/7) + Viva or Quiz (/5) = 30 Marks · Automated paste, compilation &amp; make-up tracking.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {hasAssignedBatches && (
              <div className="inline-flex rounded-lg bg-slate-100 p-1 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setScopeMode('assigned')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    scopeMode === 'assigned'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  My Cohorts
                </button>
                <button
                  type="button"
                  onClick={() => setScopeMode('all')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    scopeMode === 'all'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  All Department
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setCriteriaDraft(conductionCriteria);
                setShowCriteriaModal(true);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-xs font-semibold text-blue-800 whitespace-nowrap shrink-0"
            >
              <Settings className="w-3.5 h-3.5 text-blue-600" />
              <span>
                Conduction (/18): {conductionCriteria.executionAndCompilation}+
                {conductionCriteria.programCorrectness}+{conductionCriteria.testCaseResults}
              </span>
            </button>

            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200">
              <Settings className="w-3.5 h-3.5 text-slate-500" />
              <span className="text-[11px] font-medium text-slate-700 whitespace-nowrap">
                Default Make-up Penalty:
              </span>
              <input
                type="number"
                min={0}
                max={30}
                step={0.5}
                value={penaltyDraft}
                onChange={(e) => setPenaltyDraft(Math.max(0, Number(e.target.value)))}
                className="w-14 px-2 py-1 rounded border border-slate-200 bg-white text-xs font-mono tabular-nums text-slate-900 focus:outline-hidden focus:border-blue-500"
              />
              <button
                type="button"
                onClick={handleSaveDefaultPenalty}
                className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold whitespace-nowrap shrink-0"
              >
                Apply
              </button>
            </div>
          </div>
        </div>

        {/* Navigation Sub-Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('grid')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 ${
                activeTab === 'grid'
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              <span>Marks &amp; Attendance Grid ({scopedEvaluations.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('permissions')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 ${
                activeTab === 'permissions'
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <FileCheck2 className="w-3.5 h-3.5" />
              <span>Authorized Absences</span>
              {pendingPermissionsCount > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums ${
                    activeTab === 'permissions'
                      ? 'bg-white/20 text-white'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {pendingPermissionsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('makeup')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 ${
                activeTab === 'makeup'
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Make-up Lab Scheduler</span>
              {pendingMakeupCount > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums ${
                    activeTab === 'makeup'
                      ? 'bg-white/20 text-white'
                      : 'bg-blue-100 text-blue-800'
                  }`}
                >
                  {pendingMakeupCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('reports')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 ${
                activeTab === 'reports'
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Reports &amp; CSV Export</span>
            </button>
          </div>

          <div className="flex items-center gap-2 text-[11px] font-mono text-slate-500">
            <Info className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            <span>
              {(() => {
                const pol = activeScheme?.deductionPolicy || DEFAULT_DEDUCTION_POLICY;
                const pasteStr = pol.restrictCopyPaste
                  ? `Paste: 1–${pol.freePasteAttempts} warn (-${pol.pastePenaltyPerExtra}/extra, cap -${pol.maxPasteDeduction})`
                  : 'Paste: Monitored (0 penalty)';
                const compileStr = pol.penalizeCompilationRetries
                  ? `Compiles: 1–${pol.freeCompilationAttempts} free (-${pol.compilationPenaltyPerExtra}/extra)`
                  : 'Compiles: Tracked (0 Retry Penalty)';
                return `${activeScheme?.name || '2025 Scheme'} · ${pasteStr} · ${compileStr}`;
              })()}
            </span>
          </div>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedbackBanner && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center justify-between gap-2 ${
            feedbackBanner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedbackBanner.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <ShieldAlert className="w-4 h-4 shrink-0" />
            )}
            <span>{feedbackBanner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackBanner(null)}
            className="text-[11px] font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* TAB 1: MARKS & ATTENDANCE GRID (18 COLUMNS) */}
      {activeTab === 'grid' && (
        <div className="space-y-4">
          {/* Filters & Cohort Initialization */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 shadow-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
              <div className="lg:col-span-2">
                <label className="text-[11px] font-medium text-slate-600 block mb-1">
                  Search Student / USN / Experiment
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter by Name, USN, or Exp #..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-hidden focus:border-blue-500 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-medium text-slate-600 block mb-1">
                  Semester
                </label>
                <select
                  value={selectedSemester}
                  onChange={(e) => setSelectedSemester(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-900 focus:outline-hidden focus:border-blue-500"
                >
                  <option value="all">All Semesters</option>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                    <option key={sem} value={String(sem)}>
                      Semester {sem}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] font-medium text-slate-600 block mb-1">
                  Batch
                </label>
                <select
                  value={selectedBatch}
                  onChange={(e) => setSelectedBatch(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-900 focus:outline-hidden focus:border-blue-500"
                >
                  <option value="all">All Batches</option>
                  <option value="Batch A">Batch A</option>
                  <option value="Batch B">Batch B</option>
                  <option value="Batch C">Batch C</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] font-medium text-slate-600 block mb-1">
                  Experiment
                </label>
                <select
                  value={selectedExpId}
                  onChange={(e) => setSelectedExpId(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-hidden focus:border-blue-500"
                >
                  <option value="all">All Experiments</option>
                  {experiments.map((exp) => (
                    <option key={exp.id} value={exp.id}>
                      Exp #{exp.experimentNumber}: {exp.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] font-medium text-slate-600 block mb-1">
                  Evaluation Filter
                </label>
                <select
                  value={attendanceFilter}
                  onChange={(e) => setAttendanceFilter(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-hidden focus:border-blue-500"
                >
                  <option value="all">All Students</option>
                  <option value="Present">Present Students</option>
                  <option value="absent_all">Absent Students (Regular / Auth / Orig)</option>
                  <option value="makeup_pending">Makeup Requests Pending</option>
                  <option value="makeup_approved">Approved / Completed Makeups</option>
                  <option value="makeup_rejected">Rejected Makeup Requests</option>
                  <option value="paste_violations">Copy-Paste Violations (&gt;0)</option>
                  <option value="compile_exceeded">Exceeding Compilation Limit (&gt;6)</option>
                  {ATTENDANCE_OPTIONS.filter((st) => st !== 'Present').map((st) => (
                    <option key={st} value={st}>
                      Exact: {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Quick Evaluation View Chips */}
            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'Present', label: 'Present' },
                  { id: 'absent_all', label: 'Absent' },
                  { id: 'makeup_pending', label: 'Makeup Pending' },
                  { id: 'makeup_approved', label: 'Approved Makeup' },
                  { id: 'makeup_rejected', label: 'Rejected Makeup' },
                  { id: 'paste_violations', label: 'Copy-Paste Violations' },
                  { id: 'compile_exceeded', label: 'Compile Limit (>6)' },
                ] as const
              ).map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setAttendanceFilter(chip.id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    attendanceFilter === chip.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-slate-100">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-medium text-slate-700">Batch Roster Quick Init:</span>
                <select
                  value={initAttendance}
                  onChange={(e) => setInitAttendance(e.target.value as ExperimentAttendanceStatus)}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800"
                >
                  <option value="Present">Default: Present</option>
                  <option value="Regular Absent">Default: Regular Absent</option>
                </select>
                <button
                  type="button"
                  onClick={handleInitializeCohort}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Initialize Cohort Evaluation Sheet</span>
                </button>
              </div>

              {(() => {
                const cohortSem =
                  selectedSemester === 'all'
                    ? assignedBatches[0]?.semester || 5
                    : Number(selectedSemester);
                const cohortBatch: BatchName =
                  selectedBatch === 'all'
                    ? assignedBatches[0]?.batch || 'Batch A'
                    : (selectedBatch as BatchName);
                const cohortExpId =
                  selectedExpId === 'all' ? experiments[0]?.id || 'exp-01' : selectedExpId;
                const matchingSession = labSessions.find(
                  (ls) =>
                    !ls.isMakeup &&
                    ls.semesterNumber === cohortSem &&
                    ls.batch === cohortBatch &&
                    ls.experimentId === cohortExpId
                );
                const activeMode: 'quiz' | 'viva' =
                  matchingSession?.evaluationActivityType ||
                  filteredGridEvaluations.find(
                    (e) =>
                      e.semesterNumber === cohortSem &&
                      e.batch === cohortBatch &&
                      e.experimentId === cohortExpId
                  )?.selectedActivityType ||
                  'quiz';
                const expNum =
                  experiments.find((e) => e.id === cohortExpId)?.experimentNumber || 1;

                return (
                  <div className="flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                    <span className="font-medium text-slate-700 whitespace-nowrap">
                      Sem {cohortSem} {cohortBatch} Exp #{expNum} (5M):
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        await updateCohortActivityType({
                          semesterNumber: cohortSem,
                          batch: cohortBatch,
                          experimentId: cohortExpId,
                          activityType: 'quiz',
                          sessionId: matchingSession?.id,
                        });
                        showNotice(
                          'success',
                          `Set Sem ${cohortSem} · ${cohortBatch} · Exp #${expNum} to Conduct Quiz – 5 Marks.`
                        );
                      }}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        activeMode === 'quiz'
                          ? 'bg-blue-600 text-white'
                          : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      Conduct Quiz – 5 Marks
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await updateCohortActivityType({
                          semesterNumber: cohortSem,
                          batch: cohortBatch,
                          experimentId: cohortExpId,
                          activityType: 'viva',
                          sessionId: matchingSession?.id,
                        });
                        showNotice(
                          'success',
                          `Set Sem ${cohortSem} · ${cohortBatch} · Exp #${expNum} to Conduct Viva – 5 Marks.`
                        );
                      }}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        activeMode === 'viva'
                          ? 'bg-indigo-600 text-white'
                          : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      Conduct Viva – 5 Marks
                    </button>
                  </div>
                );
              })()}

              <button
                type="button"
                onClick={() =>
                  exportReportCSV(filteredGridEvaluations, 'Marks_Attendance_Grid')
                }
                disabled={filteredGridEvaluations.length === 0}
                className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5 text-blue-600" />
                <span>Export Filtered CSV ({filteredGridEvaluations.length})</span>
              </button>
            </div>
          </div>

          {/* 17-Column Faculty Evaluation Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-[11px] text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-mono uppercase tracking-wider text-slate-600">
                    <th className="py-3 px-3 whitespace-nowrap">Student Name</th>
                    <th className="py-3 px-3 whitespace-nowrap">USN</th>
                    <th className="py-3 px-3 whitespace-nowrap">Exp #</th>
                    <th className="py-3 px-3 whitespace-nowrap">Attendance</th>
                    <th className="py-3 px-3 whitespace-nowrap">Absence Category</th>
                    <th className="py-3 px-3 whitespace-nowrap">Permission Status</th>
                    <th className="py-3 px-3 whitespace-nowrap">Make-up Status</th>
                    <th className="py-3 px-3 whitespace-nowrap">Make-up Date</th>
                    <th className="py-3 px-2.5 text-center whitespace-nowrap">Lab Conduction /18</th>
                    <th className="py-3 px-2.5 text-center whitespace-nowrap">Record /7 &amp; Status</th>
                    <th className="py-3 px-2.5 text-center whitespace-nowrap">Viva / Quiz (/5)</th>
                    <th className="py-3 px-2.5 text-center whitespace-nowrap">Paste Att.</th>
                    <th className="py-3 px-2.5 text-right whitespace-nowrap">Paste Ded.</th>
                    <th className="py-3 px-2.5 text-center whitespace-nowrap">Comp. Att.</th>
                    <th className="py-3 px-2.5 text-right whitespace-nowrap">Comp. Ded.</th>
                    <th className="py-3 px-2.5 text-right whitespace-nowrap">Make-up Pen.</th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">Final Marks /30</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredGridEvaluations.length === 0 ? (
                    <tr>
                      <td colSpan={17} className="py-12 px-6 text-center text-xs text-slate-500">
                        No evaluation records match these filters yet. Records appear automatically as students run/submit code or take quizzes, or click{' '}
                        <strong className="text-slate-700">Initialize Cohort Evaluation Sheet</strong> above to generate the grade sheet for this batch &amp; experiment.
                      </td>
                    </tr>
                  ) : (
                    filteredGridEvaluations.map((rec) => {
                      const displayLabel = getDisplayAttendanceLabel(rec);
                      const isLockedZero = rec.resultStatus === 'Absent Zero';
                      const isPending = rec.resultStatus === 'Pending';

                      return (
                        <tr key={rec.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-2.5 px-3 font-semibold text-slate-900 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => openIndividualModal(rec)}
                              className="text-left hover:text-blue-700 hover:underline cursor-pointer"
                              title="Open individual student evaluation & 5-component breakdown"
                            >
                              {rec.studentName}
                            </button>
                            <div className="text-[10px] font-normal text-slate-500 font-mono">
                              Sem {rec.semesterNumber} · {rec.batch}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 font-mono font-semibold text-blue-700 whitespace-nowrap">
                            {rec.usn}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap" title={rec.experimentTitle}>
                            <div className="font-mono font-bold text-slate-800">
                              Exp #{rec.experimentNumber}
                            </div>
                            <div className="text-[10px] text-slate-500 max-w-[140px] truncate">
                              {rec.experimentTitle}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <select
                              value={rec.attendanceStatus}
                              onChange={(e) =>
                                handleAttendanceChange(
                                  rec,
                                  e.target.value as ExperimentAttendanceStatus
                                )
                              }
                              className={`px-2 py-1 rounded border text-[11px] font-medium focus:outline-hidden focus:border-blue-500 ${
                                rec.attendanceStatus === 'Present' ||
                                rec.attendanceStatus === 'Make-up Lab Completed'
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                  : rec.attendanceStatus === 'Authorized Academic Absence' ||
                                    rec.attendanceStatus === 'Make-up Lab Pending'
                                  ? 'bg-amber-50 border-amber-200 text-amber-800'
                                  : 'bg-rose-50 border-rose-200 text-rose-800'
                              }`}
                            >
                              {ATTENDANCE_OPTIONS.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                            {displayLabel === 'Absent – Make-up Pending' && (
                              <div className="text-[10px] text-amber-700 font-mono mt-0.5">
                                {displayLabel}
                              </div>
                            )}
                            {rec.originalAttendanceStatus &&
                              rec.originalAttendanceStatus !== rec.attendanceStatus && (
                                <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                                  Orig: {rec.originalAttendanceStatus}
                                </div>
                              )}
                          </td>
                          <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                            {rec.absenceCategory}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span
                              className={`font-medium ${
                                rec.permissionStatus === 'Approved Authorized Absence'
                                  ? 'text-emerald-700'
                                  : rec.permissionStatus === 'Pending Approval'
                                  ? 'text-amber-700'
                                  : rec.permissionStatus === 'Rejected'
                                  ? 'text-rose-700'
                                  : 'text-slate-500'
                              }`}
                            >
                              {rec.permissionStatus}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <div className="font-mono text-slate-700">{rec.makeupStatus}</div>
                            {(rec.attendanceStatus === 'Regular Absent' ||
                              rec.attendanceStatus === 'Make-up Lab Pending' ||
                              rec.attendanceStatus === 'Authorized Academic Absence') && (
                              <button
                                type="button"
                                onClick={() => openCompletionModal(rec)}
                                className="text-[10px] text-blue-600 hover:underline font-semibold"
                              >
                                Record &amp; Grade Make-up
                              </button>
                            )}
                          </td>
                          <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                            <div>
                              {rec.makeupCompletedDate || rec.makeupScheduledDate || '-'}
                            </div>
                            {rec.makeupDeadline && (
                              <div className="text-[10px] text-slate-400">
                                Due {rec.makeupDeadline}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-2 text-center">
                            {(() => {
                              const draft = draftInputs[rec.id]?.exec;
                              const displayVal = draft !== undefined ? draft : String(rec.executionMarks);
                              const commitExec = async (rawStr: string) => {
                                const trimmed = rawStr.trim();
                                setDraftInputs((prev) => {
                                  const next = { ...prev };
                                  if (next[rec.id]) {
                                    const copy = { ...next[rec.id] };
                                    delete copy.exec;
                                    if (Object.keys(copy).length === 0) delete next[rec.id];
                                    else next[rec.id] = copy;
                                  }
                                  return next;
                                });
                                if (trimmed === '') return;
                                const parsed = Math.max(
                                  0,
                                  Math.min(MARKS_WEIGHTAGE.EXECUTION_MAX, Number(trimmed))
                                );
                                if (!Number.isFinite(parsed) || parsed === rec.executionMarks) return;
                                await upsertExperimentEvaluation(rec.studentId, rec.experimentId, {
                                  executionMarks: parsed,
                                });
                              };
                              return (
                                <input
                                  type="number"
                                  min={0}
                                  max={MARKS_WEIGHTAGE.EXECUTION_MAX}
                                  step={0.5}
                                  disabled={isLockedZero}
                                  value={displayVal}
                                  onChange={(e) =>
                                    setDraftInputs((prev) => ({
                                      ...prev,
                                      [rec.id]: { ...prev[rec.id], exec: e.target.value },
                                    }))
                                  }
                                  onBlur={(e) => void commitExec(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      void commitExec((e.target as HTMLInputElement).value);
                                      (e.target as HTMLInputElement).blur();
                                    }
                                  }}
                                  className="w-14 px-1.5 py-1 rounded border border-slate-200 bg-white text-center font-mono tabular-nums text-slate-900 disabled:bg-slate-100 disabled:text-slate-400 focus:outline-hidden focus:border-blue-500"
                                />
                              );
                            })()}
                            {(rec.pasteDeduction > 0 || rec.compilationDeduction > 0) && (
                              <div className="text-[10px] font-mono text-slate-500 mt-0.5 tabular-nums">
                                Net:{' '}
                                {typeof rec.netCodingMarks === 'number'
                                  ? rec.netCodingMarks
                                  : Math.max(
                                      0,
                                      rec.executionMarks -
                                        rec.pasteDeduction -
                                        rec.compilationDeduction
                                    )}
                                /18
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-2 text-center whitespace-nowrap">
                            {(() => {
                              const draft = draftInputs[rec.id]?.record;
                              const displayVal = draft !== undefined ? draft : String(rec.labRecordMarks);
                              const commitRecord = async (rawStr: string) => {
                                const trimmed = rawStr.trim();
                                setDraftInputs((prev) => {
                                  const next = { ...prev };
                                  if (next[rec.id]) {
                                    const copy = { ...next[rec.id] };
                                    delete copy.record;
                                    if (Object.keys(copy).length === 0) delete next[rec.id];
                                    else next[rec.id] = copy;
                                  }
                                  return next;
                                });
                                if (trimmed === '') return;
                                const parsed = Math.max(
                                  0,
                                  Math.min(MARKS_WEIGHTAGE.LAB_RECORD_MAX, Number(trimmed))
                                );
                                if (!Number.isFinite(parsed) || parsed === rec.labRecordMarks) return;
                                await upsertExperimentEvaluation(
                                  rec.studentId,
                                  rec.experimentId,
                                  { labRecordMarks: parsed },
                                  `Assigned manual Record marks (${parsed}/7)`
                                );
                              };
                              return (
                                <div className="flex flex-col items-center gap-1">
                                  <div className="flex items-center gap-1">
                                    <input
                                      type="number"
                                      min={0}
                                      max={MARKS_WEIGHTAGE.LAB_RECORD_MAX}
                                      step={0.5}
                                      disabled={isLockedZero}
                                      value={displayVal}
                                      onChange={(e) =>
                                        setDraftInputs((prev) => ({
                                          ...prev,
                                          [rec.id]: { ...prev[rec.id], record: e.target.value },
                                        }))
                                      }
                                      onBlur={(e) => void commitRecord(e.target.value)}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                          void commitRecord((e.target as HTMLInputElement).value);
                                          (e.target as HTMLInputElement).blur();
                                        }
                                      }}
                                      className="w-12 px-1 py-1 rounded border border-slate-200 bg-white text-center font-mono tabular-nums text-slate-900 disabled:bg-slate-100 disabled:text-slate-400 focus:outline-hidden focus:border-blue-500"
                                    />
                                    <button
                                      type="button"
                                      disabled={isLockedZero}
                                      onClick={() => {
                                        const nextSub = !rec.recordSubmitted;
                                        const numericDraft =
                                          draft !== undefined && draft.trim() !== ''
                                            ? Math.max(0, Math.min(MARKS_WEIGHTAGE.LAB_RECORD_MAX, Number(draft)))
                                            : rec.labRecordMarks;
                                        void markRecordSubmitted(
                                          rec.studentId,
                                          rec.experimentId,
                                          nextSub,
                                          nextSub && numericDraft === 0 ? 7 : numericDraft
                                        );
                                      }}
                                      title={
                                        rec.recordSubmitted
                                          ? 'Physical record verified as Submitted (click to revert)'
                                          : 'Verify physical record and mark as submitted'
                                      }
                                      className={`px-2 py-1 rounded border text-[10px] font-semibold transition-colors disabled:opacity-50 ${
                                        rec.recordSubmitted
                                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                                          : 'bg-blue-600 border-blue-600 text-white hover:bg-blue-700'
                                      }`}
                                    >
                                      {rec.recordSubmitted ? 'Submitted ✓' : 'Mark as Submitted'}
                                    </button>
                                  </div>
                                  <span
                                    className={`text-[9px] font-mono uppercase ${
                                      rec.recordSubmitted ? 'text-emerald-700' : 'text-slate-400'
                                    }`}
                                  >
                                    {rec.recordSubmitted ? 'Submitted' : 'Manual /7'}
                                  </span>
                                </div>
                              );
                            })()}
                          </td>
                          <td className="py-2.5 px-2 text-center whitespace-nowrap">
                            {(() => {
                              const mode = rec.selectedActivityType === 'viva' ? 'viva' : 'quiz';
                              const autoScores = autoAttemptScoreByKey.get(rec.id);
                              const effectiveQuizScore =
                                rec.quizMarks > 0 ? rec.quizMarks : autoScores?.quiz5 ?? 0;
                              const vivaDraft = draftInputs[rec.id]?.viva;
                              const vivaDisplay =
                                vivaDraft !== undefined ? vivaDraft : String(rec.vivaMarks);

                              const commitViva = async (rawStr: string) => {
                                const trimmed = rawStr.trim();
                                setDraftInputs((prev) => {
                                  const next = { ...prev };
                                  if (next[rec.id]) {
                                    const copy = { ...next[rec.id] };
                                    delete copy.viva;
                                    if (Object.keys(copy).length === 0) delete next[rec.id];
                                    else next[rec.id] = copy;
                                  }
                                  return next;
                                });
                                if (trimmed === '') return;
                                const parsed = Math.max(
                                  0,
                                  Math.min(MARKS_WEIGHTAGE.VIVA_QUIZ_MAX, Number(trimmed))
                                );
                                if (!Number.isFinite(parsed) || parsed === rec.vivaMarks) return;
                                await upsertExperimentEvaluation(
                                  rec.studentId,
                                  rec.experimentId,
                                  { vivaMarks: parsed },
                                  `Assigned manual Viva marks (${parsed}/5)`
                                );
                              };

                              return (
                                <div className="flex flex-col items-center gap-1">
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      disabled={isLockedZero}
                                      onClick={() =>
                                        upsertExperimentEvaluation(
                                          rec.studentId,
                                          rec.experimentId,
                                          { selectedActivityType: mode === 'viva' ? 'quiz' : 'viva' },
                                          `Faculty switched active 5-mark mode to ${
                                            mode === 'viva' ? 'Quiz' : 'Viva'
                                          }`
                                        )
                                      }
                                      title="Click to switch between Viva (Manual /5) and Quiz (Auto-Allotted /5)"
                                      className={`px-1.5 py-0.5 rounded border text-[9px] font-mono font-bold uppercase ${
                                        mode === 'viva'
                                          ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                                          : 'bg-blue-50 border-blue-200 text-blue-700'
                                      }`}
                                    >
                                      {mode === 'viva' ? 'Viva' : 'Quiz'}
                                    </button>
                                    {mode === 'viva' ? (
                                      <input
                                        type="number"
                                        min={0}
                                        max={MARKS_WEIGHTAGE.VIVA_QUIZ_MAX}
                                        step={0.5}
                                        disabled={isLockedZero}
                                        value={vivaDisplay}
                                        onChange={(e) =>
                                          setDraftInputs((prev) => ({
                                            ...prev,
                                            [rec.id]: { ...prev[rec.id], viva: e.target.value },
                                          }))
                                        }
                                        onBlur={(e) => void commitViva(e.target.value)}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') {
                                            void commitViva((e.target as HTMLInputElement).value);
                                            (e.target as HTMLInputElement).blur();
                                          }
                                        }}
                                        className="w-12 px-1 py-1 rounded border border-indigo-200 bg-white text-center font-mono tabular-nums text-slate-900 disabled:bg-slate-100 disabled:text-slate-400 focus:outline-hidden focus:border-indigo-500"
                                      />
                                    ) : (
                                      <span
                                        className="w-12 px-1 py-1 rounded border border-blue-200 bg-blue-50/70 text-center font-mono font-bold tabular-nums text-blue-800 inline-block"
                                        title="Auto-allotted directly from online quiz evaluation"
                                      >
                                        {effectiveQuizScore}
                                      </span>
                                    )}
                                  </div>
                                  <span className="text-[9px] font-mono text-slate-500">
                                    {mode === 'viva'
                                      ? 'Manual Viva /5'
                                      : effectiveQuizScore > 0 || autoScores?.submitted
                                      ? 'Auto-Allotted /5'
                                      : 'Awaiting Quiz'}
                                  </span>
                                </div>
                              );
                            })()}
                          </td>
                          <td className="py-2.5 px-2 text-center font-mono tabular-nums">
                            <button
                              type="button"
                              onClick={() => {
                                setTelemetryRecord(rec);
                                setTelemetryTab('paste');
                              }}
                              className={`px-2 py-0.5 rounded border text-[11px] hover:underline ${
                                rec.pasteAttempts > DEDUCTION_RULES.FREE_PASTE_ATTEMPTS
                                  ? 'bg-rose-50 border-rose-200 text-rose-700 font-semibold'
                                  : 'bg-slate-50 border-slate-200 text-slate-700'
                              }`}
                              title="View timestamped paste activity logs"
                            >
                              {rec.pasteAttempts}
                            </button>
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono tabular-nums text-rose-700">
                            {rec.pasteDeduction > 0 ? `-${rec.pasteDeduction}` : '0'}
                          </td>
                          <td className="py-2.5 px-2 text-center font-mono tabular-nums">
                            <button
                              type="button"
                              onClick={() => {
                                setTelemetryRecord(rec);
                                setTelemetryTab('compile');
                              }}
                              className={`px-2 py-0.5 rounded border text-[11px] hover:underline ${
                                rec.compilationAttempts > DEDUCTION_RULES.FREE_COMPILATION_ATTEMPTS
                                  ? 'bg-amber-50 border-amber-200 text-amber-800 font-semibold'
                                  : 'bg-slate-50 border-slate-200 text-slate-700'
                              }`}
                              title="View timestamped compilation logs"
                            >
                              {rec.compilationAttempts}
                            </button>
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono tabular-nums text-rose-700">
                            {rec.compilationDeduction > 0 ? `-${rec.compilationDeduction}` : '0'}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-700">
                            <div className={rec.makeupPenalty > 0 ? 'text-rose-700 font-semibold' : ''}>
                              {rec.makeupPenalty > 0 ? `-${rec.makeupPenalty}` : '0'}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-2">
                              <span
                                className={`font-mono font-bold tabular-nums ${
                                  isPending
                                    ? 'text-amber-700'
                                    : isLockedZero
                                    ? 'text-rose-700'
                                    : 'text-slate-900'
                                }`}
                              >
                                {getDisplayFinalMarks(rec)}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setTelemetryRecord(rec);
                                  setTelemetryTab('audit');
                                }}
                                title="View evaluation audit log"
                                className="p-1 rounded hover:bg-slate-100 text-slate-500 hover:text-slate-900"
                              >
                                <History className="w-3.5 h-3.5" />
                              </button>
                            </div>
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
      )}

      {/* TAB 2: AUTHORIZED ACADEMIC ABSENCE PERMISSIONS */}
      {activeTab === 'permissions' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Authorized Academic Absence Permission Queue
              </h2>
              <p className="text-xs text-slate-600">
                Review student requests for VTU activities, competitions, hackathons, technical seminars, and workshops. Approved requests carry 0 absence penalty within deadline; rejected requests revert to Regular Absent.
              </p>
            </div>
            <select
              value={permissionFilter}
              onChange={(e) => setPermissionFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800"
            >
              <option value="all">All Requests</option>
              <option value="Pending Approval">Pending Approval</option>
              <option value="Approved Authorized Absence">Approved Authorized Absence</option>
              <option value="Rejected">Rejected</option>
            </select>
          </div>

          {scopedPermissions.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-xs text-slate-500 shadow-xs">
              No authorized absence permission requests found for the current filter.
            </div>
          ) : (
            <div className="space-y-3">
              {scopedPermissions.map((req) => {
                const inputs = getPermInputs(req.id);
                return (
                  <div
                    key={req.id}
                    className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-xs"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-bold text-slate-900 text-sm">
                            {req.studentName}
                          </span>
                          <span className="font-mono font-semibold text-blue-700">
                            {req.usn}
                          </span>
                          <span className="text-slate-400">·</span>
                          <span className="font-mono text-slate-600">
                            Sem {req.semesterNumber} {req.batch}
                          </span>
                          <span className="text-slate-400">·</span>
                          <span className="font-semibold text-slate-800">
                            {req.category}
                          </span>
                        </div>

                        <div className="text-xs text-slate-700">
                          <strong>Exp #{req.experimentNumber}:</strong> {req.experimentTitle} ({req.subjectCode}) ·{' '}
                          <span className="font-mono">Absence Date: {req.dateOfAbsence}</span>
                        </div>

                        <div className="text-xs text-slate-800">
                          <strong>Event:</strong> {req.eventName} — {req.reason}
                        </div>
                        <p className="text-xs text-slate-600">{req.eventDescription}</p>
                        {req.remarks && (
                          <p className="text-[11px] text-slate-500 italic">
                            Student Remarks: {req.remarks}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-col items-start lg:items-end gap-2 shrink-0">
                        <span
                          className={`px-2.5 py-1 rounded border text-[11px] font-semibold ${
                            req.status === 'Approved Authorized Absence'
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                              : req.status === 'Rejected'
                              ? 'bg-rose-50 border-rose-200 text-rose-800'
                              : 'bg-amber-50 border-amber-200 text-amber-800'
                          }`}
                        >
                          {req.status}
                        </span>

                        {req.attachmentName && (
                          <button
                            type="button"
                            onClick={() => setPreviewDocReq(req)}
                            className="px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-blue-700 flex items-center gap-1.5"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>Inspect Document ({req.attachmentName})</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {req.status === 'Pending Approval' ? (
                      <div className="pt-3 border-t border-slate-100 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                        <div className="md:col-span-4">
                          <label className="text-[11px] font-medium text-slate-600 block mb-1">
                            Faculty Remarks
                          </label>
                          <input
                            type="text"
                            value={inputs.remarks}
                            onChange={(e) =>
                              updatePermInput(req.id, 'remarks', e.target.value)
                            }
                            placeholder="Verified VTU circular / approval note..."
                            className="w-full px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-hidden focus:border-blue-500"
                          />
                        </div>
                        <div className="md:col-span-3">
                          <label className="text-[11px] font-medium text-slate-600 block mb-1">
                            Completion Deadline
                          </label>
                          <input
                            type="date"
                            value={inputs.deadline}
                            onChange={(e) =>
                              updatePermInput(req.id, 'deadline', e.target.value)
                            }
                            className="w-full px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-900 focus:outline-hidden focus:border-blue-500"
                          />
                        </div>
                        <div className="md:col-span-2">
                          <label className="text-[11px] font-medium text-slate-600 block mb-1">
                            Make-up Date (Optional)
                          </label>
                          <input
                            type="date"
                            value={inputs.scheduledDate}
                            onChange={(e) =>
                              updatePermInput(req.id, 'scheduledDate', e.target.value)
                            }
                            className="w-full px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-900 focus:outline-hidden focus:border-blue-500"
                          />
                        </div>
                        <div className="md:col-span-3 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              await reviewAuthorizedAbsenceRequest(
                                req.id,
                                'Approved Authorized Absence',
                                inputs.remarks || `Approved (${req.category})`,
                                inputs.deadline,
                                inputs.scheduledDate || undefined
                              );
                              showNotice(
                                'success',
                                `Approved Authorized Absence for ${req.studentName} (Exp #${req.experimentNumber}).`
                              );
                            }}
                            className="flex-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1 whitespace-nowrap"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Approve</span>
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await reviewAuthorizedAbsenceRequest(
                                req.id,
                                'Rejected',
                                inputs.remarks || 'Rejected — treated as Regular Absentee.'
                              );
                              showNotice(
                                'success',
                                `Rejected permission for ${req.studentName}; treated as Regular Absent.`
                              );
                            }}
                            className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center justify-center gap-1 whitespace-nowrap"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 font-mono">
                        <span>
                          Reviewed by <strong>{req.reviewedBy || 'Faculty'}</strong>
                          {req.facultyRemarks ? ` · "${req.facultyRemarks}"` : ''}
                        </span>
                        {req.approvedDeadline && (
                          <span>Approved Deadline: {req.approvedDeadline}</span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: MAKE-UP LAB SCHEDULER & EVALUATION */}
      {activeTab === 'makeup' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Direct Make-up Lab Scheduler */}
          <form
            onSubmit={handleScheduleMakeupSubmit}
            className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-xs"
          >
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Schedule Make-up Lab Opportunity
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Assign a make-up date and deadline for any missed experiment. Regular absentees use the configured {defaultMakeupPenalty}-mark deduction; Authorized absentees receive 0 penalty within deadline.
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-medium text-slate-700 block mb-1">
                  Student
                </label>
                <select
                  value={mkStudentId}
                  onChange={(e) => setMkStudentId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-hidden focus:border-blue-500"
                >
                  {scopedStudents.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name} ({st.usn}) · Sem {st.semester || st.currentSemester || 5} {st.batch}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-slate-700 block mb-1">
                  Missed Experiment
                </label>
                <select
                  value={mkExperimentId}
                  onChange={(e) => setMkExperimentId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-hidden focus:border-blue-500"
                >
                  {experiments.map((exp) => (
                    <option key={exp.id} value={exp.id}>
                      Exp #{exp.experimentNumber}: {exp.title} ({exp.subjectCode})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1">
                    Make-up Lab Date
                  </label>
                  <input
                    type="date"
                    required
                    value={mkScheduledDate}
                    onChange={(e) => setMkScheduledDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-900 focus:outline-hidden focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1">
                    Completion Deadline
                  </label>
                  <input
                    type="date"
                    required
                    value={mkDeadlineDate}
                    onChange={(e) => setMkDeadlineDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-900 focus:outline-hidden focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-slate-700 block mb-1">
                  Penalty Override (Optional, defaults to {defaultMakeupPenalty} for Regular / 0 for Authorized)
                </label>
                <input
                  type="number"
                  min={0}
                  max={30}
                  step={0.5}
                  value={mkPenaltyOverride}
                  onChange={(e) => setMkPenaltyOverride(e.target.value)}
                  placeholder={`Default (${defaultMakeupPenalty})`}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-900 focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-slate-700 block mb-1">
                  Faculty Remarks / Instructions
                </label>
                <textarea
                  rows={2}
                  value={mkRemarks}
                  onChange={(e) => setMkRemarks(e.target.value)}
                  placeholder="Slot room details or instructions for completing the experiment..."
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-hidden focus:border-blue-500"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <Calendar className="w-4 h-4" />
              <span>Schedule &amp; Unlock Make-up Lab</span>
            </button>
          </form>

          {/* Right: Pending Requests & Record Completion */}
          <div className="lg:col-span-7 space-y-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 shadow-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">
                  Student Make-up Requests &amp; Pending Completions
                </h3>
                <span className="text-xs font-mono text-slate-500 tabular-nums">
                  {scopedMakeupRequests.length} request(s)
                </span>
              </div>

              {scopedMakeupRequests.length === 0 ? (
                <div className="p-8 rounded-xl border border-dashed border-slate-200 bg-slate-50 text-center text-xs text-slate-500">
                  No student make-up requests yet. You can schedule one directly on the left.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {scopedMakeupRequests.map((req) => {
                    const matchedEval = experimentEvaluations.find(
                      (e) =>
                        e.studentId === req.studentId &&
                        e.experimentId === req.experimentId
                    );
                    return (
                      <div
                        key={req.id}
                        className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="font-bold text-slate-900">{req.studentName}</span>{' '}
                            <span className="font-mono text-blue-700 font-semibold">
                              ({req.usn})
                            </span>{' '}
                            <span className="text-slate-500">
                              · Sem {req.semesterNumber} {req.batch}
                            </span>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${
                              req.status === 'Completed'
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                : req.status === 'Approved'
                                ? 'bg-blue-50 border-blue-200 text-blue-800'
                                : req.status === 'Rejected'
                                ? 'bg-rose-50 border-rose-200 text-rose-800'
                                : 'bg-amber-50 border-amber-200 text-amber-800'
                            }`}
                          >
                            {req.status}
                          </span>
                        </div>

                        <div className="text-slate-700">
                          <strong>{req.experimentName}</strong> ({req.subjectCode}) · Missed:{' '}
                          <span className="font-mono">{req.missedLabDate}</span>
                          {req.completionDeadline && (
                            <span className="ml-2 font-mono text-slate-500">
                              · Due: {req.completionDeadline}
                            </span>
                          )}
                        </div>
                        <p className="text-slate-600 text-[11px]">{req.reason}</p>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {req.status === 'Pending' && (() => {
                            const selectedOpt: MakeupApprovalOption =
                              mkApprovalOptions[req.id] || 'penalty_2';
                            const optPenalty: 0 | 1 | 2 =
                              selectedOpt === 'authorized_no_penalty'
                                ? 0
                                : selectedOpt === 'penalty_1'
                                ? 1
                                : 2;
                            return (
                              <>
                                <select
                                  value={selectedOpt}
                                  onChange={(e) =>
                                    setMkApprovalOptions((prev) => ({
                                      ...prev,
                                      [req.id]: e.target.value as MakeupApprovalOption,
                                    }))
                                  }
                                  className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-[11px] font-semibold text-slate-800"
                                >
                                  <option value="authorized_no_penalty">
                                    Option A: Authorized (0 Penalty)
                                  </option>
                                  <option value="penalty_1">
                                    Option B: Make-up (-1 Mark Deduction)
                                  </option>
                                  <option value="penalty_2">
                                    Option B: Make-up (-2 Marks Deduction)
                                  </option>
                                </select>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await approveMakeupRequest(
                                      req.id,
                                      `Approved (${
                                        optPenalty === 0
                                          ? 'Authorized Request - 0 Penalty'
                                          : `-${optPenalty} Mark Deduction`
                                      })`,
                                      mkScheduledDate,
                                      mkDeadlineDate,
                                      optPenalty,
                                      selectedOpt
                                    );
                                    showNotice(
                                      'success',
                                      `Approved make-up request for ${req.studentName} (${
                                        optPenalty === 0 ? '0 Penalty' : `-${optPenalty} Marks`
                                      }).`
                                    );
                                  }}
                                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold"
                                >
                                  Approve &amp; Unlock
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await rejectMakeupRequest(
                                      req.id,
                                      'Make-up request declined by faculty.'
                                    );
                                    showNotice(
                                      'success',
                                      `Declined make-up request for ${req.studentName}.`
                                    );
                                  }}
                                  className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold"
                                >
                                  Reject (0 Marks)
                                </button>
                              </>
                            );
                          })()}

                          {(req.status === 'Approved' || req.status === 'Pending') &&
                            matchedEval && (
                              <button
                                type="button"
                                onClick={() => openCompletionModal(matchedEval)}
                                className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold flex items-center gap-1"
                              >
                                <UserCheck className="w-3.5 h-3.5" />
                                <span>Record Attendance &amp; Evaluate (/30)</span>
                              </button>
                            )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: REPORTS & CSV EXPORT (6 REPORTS) */}
      {activeTab === 'reports' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4 shadow-xs">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Automated Evaluation Reports &amp; CSV Export
                </h2>
                <p className="text-xs text-slate-600">
                  Switch across all 6 institutional reports and export complete student mark sheets.
                </p>
              </div>
              <button
                type="button"
                onClick={() => exportReportCSV(activeReportRecords, reportType)}
                disabled={activeReportRecords.length === 0}
                className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50 self-start lg:self-auto whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Active Report CSV ({activeReportRecords.length})</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'experiment_wise', label: '1. Experiment-wise Report' },
                  { id: 'individual_student', label: '2. Individual Student Report' },
                  { id: 'attendance', label: '3. Attendance Report' },
                  { id: 'deduction_history', label: '4. Deduction History' },
                  { id: 'pending_makeup', label: '5. Pending Make-up Labs' },
                  { id: 'authorized_absence', label: '6. Authorized Absence Report' },
                ] as Array<{ id: ReportType; label: string }>
              ).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setReportType(r.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    reportType === r.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>

            {reportType === 'individual_student' && (
              <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-slate-700">Student:</span>
                  <select
                    value={reportStudentId}
                    onChange={(e) => setReportStudentId(e.target.value)}
                    className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900"
                  >
                    {scopedStudents.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.name} ({st.usn})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums">
                  <span>
                    Evaluated: <strong>{individualSummary.evaluatedCount}</strong> / {individualSummary.totalExperiments}
                  </span>
                  <span>
                    Total Earned:{' '}
                    <strong className="text-blue-700">
                      {individualSummary.totalEarned} / {individualSummary.maxPossibleEvaluated}
                    </strong>
                  </span>
                  <span>
                    Deductions:{' '}
                    <strong className="text-rose-700">-{individualSummary.totalDeductions}</strong>
                  </span>
                  <span>
                    Average: <strong className="text-emerald-700">{individualSummary.averagePercentage}%</strong>
                  </span>
                </div>
              </div>
            )}

            {reportType === 'attendance' && (
              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums">
                {ATTENDANCE_OPTIONS.map((st) => (
                  <span key={st} className="text-slate-700">
                    {st}: <strong className="text-slate-900">{attendanceBreakdown[st]}</strong>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-mono uppercase tracking-wider text-slate-600">
                    <th className="py-3 px-3">Student Name</th>
                    <th className="py-3 px-3">USN</th>
                    <th className="py-3 px-3">Experiment</th>
                    <th className="py-3 px-3">Attendance</th>
                    <th className="py-3 px-3">Category / Permission</th>
                    <th className="py-3 px-3">Make-up</th>
                    <th className="py-3 px-2.5 text-right">Cond /18</th>
                    <th className="py-3 px-2.5 text-right">Rec /7</th>
                    <th className="py-3 px-2.5 text-right">Viva/Quiz /5</th>
                    <th className="py-3 px-2.5 text-right">Paste Ded.</th>
                    <th className="py-3 px-2.5 text-right">Comp Ded.</th>
                    <th className="py-3 px-2.5 text-right">Make-up Pen.</th>
                    <th className="py-3 px-3 text-right">Final /30</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                  {activeReportRecords.length === 0 ? (
                    <tr>
                      <td colSpan={13} className="py-10 px-4 text-center font-sans text-xs text-slate-500">
                        No records found for this report view.
                      </td>
                    </tr>
                  ) : (
                    activeReportRecords.map((rec) => {
                      const mode = rec.selectedActivityType === 'viva' ? 'Viva' : 'Quiz';
                      const activeScore = mode === 'Viva' ? rec.vivaMarks : rec.quizMarks;
                      return (
                      <tr key={rec.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3 font-sans font-semibold text-slate-900">
                          {rec.studentName}
                        </td>
                        <td className="py-2.5 px-3 text-blue-700 font-semibold">{rec.usn}</td>
                        <td className="py-2.5 px-3 font-sans text-slate-700">
                          Exp #{rec.experimentNumber}: {rec.experimentTitle}
                        </td>
                        <td className="py-2.5 px-3 font-sans text-slate-700">
                          {getDisplayAttendanceLabel(rec)}
                        </td>
                        <td className="py-2.5 px-3 font-sans text-slate-600">
                          {rec.absenceCategory} · {rec.permissionStatus}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">
                          {rec.makeupStatus}
                          {rec.makeupCompletedDate || rec.makeupScheduledDate
                            ? ` (${rec.makeupCompletedDate || rec.makeupScheduledDate})`
                            : ''}
                        </td>
                        <td className="py-2.5 px-2.5 text-right tabular-nums">{rec.executionMarks}</td>
                        <td className="py-2.5 px-2.5 text-right tabular-nums">
                          {rec.labRecordMarks} ({rec.recordSubmitted ? 'Sub' : 'No'})
                        </td>
                        <td className="py-2.5 px-2.5 text-right tabular-nums">
                          {activeScore} ({mode})
                        </td>
                        <td className="py-2.5 px-2.5 text-right tabular-nums text-rose-700">
                          {rec.pasteDeduction > 0 ? `-${rec.pasteDeduction}` : '0'} ({rec.pasteAttempts})
                        </td>
                        <td className="py-2.5 px-2.5 text-right tabular-nums text-rose-700">
                          {rec.compilationDeduction > 0 ? `-${rec.compilationDeduction}` : '0'} ({rec.compilationAttempts})
                        </td>
                        <td className="py-2.5 px-2.5 text-right tabular-nums text-rose-700">
                          {rec.makeupPenalty > 0 ? `-${rec.makeupPenalty}` : '0'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-slate-900 tabular-nums">
                          {getDisplayFinalMarks(rec)}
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
      )}

      {/* MODAL 1: TELEMETRY & AUDIT LOG MODAL */}
      {telemetryRecord && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden shadow-lg">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Activity &amp; Audit History — {telemetryRecord.studentName} ({telemetryRecord.usn})
                </h3>
                <p className="text-xs text-slate-500">
                  Exp #{telemetryRecord.experimentNumber}: {telemetryRecord.experimentTitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTelemetryRecord(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-4 pt-3 border-b border-slate-100 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTelemetryTab('paste')}
                className={`px-3 py-1.5 rounded-t-lg text-xs font-semibold border-b-2 ${
                  telemetryTab === 'paste'
                    ? 'border-blue-600 text-blue-700'
                    : 'border-transparent text-slate-600'
                }`}
              >
                External Pastes ({telemetryRecord.pasteAttempts})
              </button>
              <button
                type="button"
                onClick={() => setTelemetryTab('compile')}
                className={`px-3 py-1.5 rounded-t-lg text-xs font-semibold border-b-2 ${
                  telemetryTab === 'compile'
                    ? 'border-blue-600 text-blue-700'
                    : 'border-transparent text-slate-600'
                }`}
              >
                Compilations ({telemetryRecord.compilationAttempts})
              </button>
              <button
                type="button"
                onClick={() => setTelemetryTab('audit')}
                className={`px-3 py-1.5 rounded-t-lg text-xs font-semibold border-b-2 ${
                  telemetryTab === 'audit'
                    ? 'border-blue-600 text-blue-700'
                    : 'border-transparent text-slate-600'
                }`}
              >
                Audit Trail ({telemetryRecord.auditTrail.length})
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-2.5 text-xs">
              {telemetryTab === 'paste' && (
                <>
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 font-mono text-[11px] flex justify-between">
                    <span>Total External Paste Attempts: {telemetryRecord.pasteAttempts}</span>
                    <span className="text-rose-700 font-semibold">
                      Deduction: -{telemetryRecord.pasteDeduction}
                    </span>
                  </div>
                  {inspectedPasteLogs.length === 0 ? (
                    <p className="text-slate-500 py-4 text-center">
                      No external paste events logged for this experiment. Internal editor copy/paste is excluded.
                    </p>
                  ) : (
                    inspectedPasteLogs.map((log) => (
                      <div
                        key={log.id}
                        className="p-3 rounded-lg border border-slate-200 space-y-1"
                      >
                        <div className="flex items-center justify-between font-mono text-[11px] text-slate-600">
                          <span>{new Date(log.timestamp).toLocaleString()}</span>
                          <span>
                            {log.lineCount} lines · {log.charCount} chars
                          </span>
                        </div>
                        <pre className="p-2 rounded bg-slate-50 text-[11px] font-mono text-slate-800 overflow-x-auto">
                          {log.snippetPreview}
                        </pre>
                      </div>
                    ))
                  )}
                </>
              )}

              {telemetryTab === 'compile' && (
                <>
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 font-mono text-[11px] flex justify-between">
                    <span>Total Compilations: {telemetryRecord.compilationAttempts}</span>
                    <span className="text-rose-700 font-semibold">
                      Deduction: -{telemetryRecord.compilationDeduction}
                    </span>
                  </div>
                  {inspectedCompileLogs.length === 0 ? (
                    <p className="text-slate-500 py-4 text-center">
                      No compilation events logged for this experiment yet.
                    </p>
                  ) : (
                    inspectedCompileLogs.map((log) => (
                      <div
                        key={log.id}
                        className="p-3 rounded-lg border border-slate-200 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2">
                          <Terminal className="w-3.5 h-3.5 text-slate-500" />
                          <div>
                            <div className="font-mono font-semibold text-slate-800">
                              {log.actionType.toUpperCase()} ({log.language})
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono">
                              {new Date(log.timestamp).toLocaleString()}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${
                            log.success
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                              : 'bg-rose-50 border-rose-200 text-rose-700'
                          }`}
                        >
                          {log.success ? 'Success' : log.errorSummary || 'Failed'}
                        </span>
                      </div>
                    ))
                  )}
                </>
              )}

              {telemetryTab === 'audit' && (
                <>
                  {telemetryRecord.auditTrail.length === 0 ? (
                    <p className="text-slate-500 py-4 text-center">
                      No manual edits recorded in audit trail yet.
                    </p>
                  ) : (
                    telemetryRecord.auditTrail.map((aud) => (
                      <div
                        key={aud.id}
                        className="p-3 rounded-lg border border-slate-200 space-y-1"
                      >
                        <div className="flex items-center justify-between font-mono text-[11px]">
                          <span className="font-semibold text-slate-900">
                            {aud.fieldChanged}: {aud.previousValue} → {aud.newValue}
                          </span>
                          <span className="text-slate-500">
                            {new Date(aud.timestamp).toLocaleString()}
                          </span>
                        </div>
                        <div className="text-slate-600">
                          By <strong>{aud.actorName}</strong> ({aud.actorRole}) · {aud.reason}
                        </div>
                      </div>
                    ))
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: MAKE-UP COMPLETION & EVALUATION MODAL */}
      {completionModalRecord && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitMakeupCompletion}
            className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg p-5 space-y-4 shadow-lg"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Record Make-up Completion &amp; Evaluate (/30)
                </h3>
                <p className="text-xs text-slate-600">
                  {completionModalRecord.studentName} ({completionModalRecord.usn}) · Exp #
                  {completionModalRecord.experimentNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCompletionModalRecord(null)}
                className="p-1 rounded hover:bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {(() => {
              const isAuth =
                completionModalRecord.permissionStatus === 'Approved Authorized Absence' ||
                completionModalRecord.attendanceStatus === 'Authorized Academic Absence';
              const overdue =
                isAuth &&
                isAuthorizedDeadlineMissed(compDate, completionModalRecord.makeupDeadline);
              return (
                <div
                  className={`p-3 rounded-lg border text-xs ${
                    isAuth
                      ? overdue
                        ? 'bg-amber-50 border-amber-200 text-amber-800'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-blue-50 border-blue-200 text-blue-800'
                  }`}
                >
                  {isAuth
                    ? overdue
                      ? `Authorized Absence — completion date (${compDate}) exceeds approved deadline (${completionModalRecord.makeupDeadline}). Optional deadline-missed penalty can be applied below.`
                      : `Authorized Academic Absence (${completionModalRecord.absenceCategory}) — 0 absence penalty applies when completed within deadline.`
                    : `Regular Absentee Make-up — ${completionModalRecord.configuredMakeupPenalty}-mark late completion penalty applies once to the final /30 score.`}
                </div>
              );
            })()}

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="font-medium text-slate-700 block mb-1">
                  Make-up Completion Date
                </label>
                <input
                  type="date"
                  required
                  value={compDate}
                  onChange={(e) => setCompDate(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 font-mono text-slate-900"
                />
              </div>

              {(completionModalRecord.permissionStatus === 'Approved Authorized Absence' ||
                completionModalRecord.attendanceStatus === 'Authorized Academic Absence') && (
                <div>
                  <label className="font-medium text-slate-700 block mb-1">
                    Deadline-Missed Penalty (if overdue)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    step={0.5}
                    value={compDeadlinePenalty}
                    onChange={(e) => setCompDeadlinePenalty(Math.max(0, Number(e.target.value)))}
                    className="w-full px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 font-mono text-slate-900"
                  />
                </div>
              )}

              <div>
                <label className="font-medium text-slate-700 block mb-1">
                  Lab Conduction &amp; Coding (/18)
                </label>
                <input
                  type="number"
                  min={0}
                  max={MARKS_WEIGHTAGE.EXECUTION_MAX}
                  step={0.5}
                  value={compExecMarks}
                  onChange={(e) => setCompExecMarks(Number(e.target.value))}
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 font-mono text-slate-900"
                />
              </div>

              <div>
                <label className="font-medium text-slate-700 block mb-1">Lab Record (/7)</label>
                <input
                  type="number"
                  min={0}
                  max={MARKS_WEIGHTAGE.LAB_RECORD_MAX}
                  step={0.5}
                  value={compRecordMarks}
                  onChange={(e) => setCompRecordMarks(Number(e.target.value))}
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 font-mono text-slate-900"
                />
              </div>

              {completionModalRecord.selectedActivityType === 'viva' ? (
                <div>
                  <label className="font-medium text-slate-700 block mb-1">
                    Viva (/5) [Active Mode]
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={MARKS_WEIGHTAGE.VIVA_QUIZ_MAX}
                    step={0.5}
                    value={compVivaMarks}
                    onChange={(e) => setCompVivaMarks(Number(e.target.value))}
                    className="w-full px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 font-mono text-slate-900"
                  />
                </div>
              ) : (
                <div>
                  <label className="font-medium text-slate-700 block mb-1">
                    Quiz (/5) [Active Mode]
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={MARKS_WEIGHTAGE.VIVA_QUIZ_MAX}
                    step={0.5}
                    value={compQuizMarks}
                    onChange={(e) => setCompQuizMarks(Number(e.target.value))}
                    className="w-full px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 font-mono text-slate-900"
                  />
                </div>
              )}
              <div>
                <label className="font-medium text-slate-700 block mb-1">
                  Make-up Approval &amp; Penalty Policy
                </label>
                <select
                  value={compApprovalOption}
                  onChange={(e) =>
                    setCompApprovalOption(e.target.value as MakeupApprovalOption)
                  }
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 font-semibold"
                >
                  <option value="authorized_no_penalty">
                    Option A: Authorized Request (0 Penalty)
                  </option>
                  <option value="penalty_1">Option B: -1 Mark Deduction</option>
                  <option value="penalty_2">Option B: -2 Marks Deduction</option>
                </select>
              </div>
            </div>

            <div className="text-xs">
              <label className="font-medium text-slate-700 block mb-1">Evaluation Remarks</label>
              <input
                type="text"
                value={compRemarks}
                onChange={(e) => setCompRemarks(e.target.value)}
                placeholder="Completed program execution & viva satisfactorily"
                className="w-full px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-900"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setCompletionModalRecord(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Save Attendance &amp; Compute /30</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 3: SUPPORTING DOCUMENT PREVIEW MODAL */}
      {previewDocReq && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden shadow-lg">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Supporting Document — {previewDocReq.attachmentName}
                </h3>
                <p className="text-xs text-slate-500">
                  {previewDocReq.studentName} ({previewDocReq.usn}) · {previewDocReq.category}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDocReq(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 flex-1 overflow-y-auto bg-slate-50 flex flex-col items-center justify-center min-h-[300px]">
              {previewDocReq.attachmentDataUrl ? (
                previewDocReq.attachmentType?.startsWith('image/') ? (
                  <img
                    src={previewDocReq.attachmentDataUrl}
                    alt={previewDocReq.attachmentName || 'Supporting Document'}
                    className="max-h-[60vh] rounded-lg border border-slate-200 object-contain"
                  />
                ) : (
                  <iframe
                    src={previewDocReq.attachmentDataUrl}
                    title={previewDocReq.attachmentName || 'Supporting PDF'}
                    className="w-full h-[60vh] rounded-lg border border-slate-200 bg-white"
                  />
                )
              ) : (
                <div className="text-center text-xs text-slate-600 space-y-1">
                  <FileText className="w-8 h-8 text-slate-400 mx-auto" />
                  <p>Filename attached: {previewDocReq.attachmentName}</p>
                  <p className="text-slate-500">Inline binary preview unavailable for this entry.</p>
                </div>
              )}
            </div>

            {previewDocReq.attachmentDataUrl && (
              <div className="p-3 border-t border-slate-200 bg-white flex justify-end">
                <a
                  href={previewDocReq.attachmentDataUrl}
                  download={previewDocReq.attachmentName || 'supporting-letter'}
                  className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Download Supporting Letter</span>
                </a>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL 4: CONDUCTION CRITERIA (/18) CONFIGURATOR MODAL */}
      {showCriteriaModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveConductionCriteria}
            className="bg-white border border-slate-200 rounded-2xl w-full max-w-md p-5 space-y-4 shadow-lg"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Configure Lab Conduction Criteria (Total = 18 Marks)
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Adjust sub-criteria weights for coding evaluation. Combined sum must equal strictly 18 marks.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCriteriaModal(false)}
                className="p-1 rounded hover:bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-medium text-slate-700 block mb-1">
                  Execution &amp; Independent Compilation
                </label>
                <input
                  type="number"
                  min={0}
                  max={18}
                  step={0.5}
                  value={criteriaDraft.executionAndCompilation}
                  onChange={(e) =>
                    setCriteriaDraft((p) => ({
                      ...p,
                      executionAndCompilation: Math.max(0, Number(e.target.value)),
                    }))
                  }
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 font-mono text-slate-900"
                />
              </div>

              <div>
                <label className="font-medium text-slate-700 block mb-1">
                  Program Correctness &amp; Algorithmic Logic
                </label>
                <input
                  type="number"
                  min={0}
                  max={18}
                  step={0.5}
                  value={criteriaDraft.programCorrectness}
                  onChange={(e) =>
                    setCriteriaDraft((p) => ({
                      ...p,
                      programCorrectness: Math.max(0, Number(e.target.value)),
                    }))
                  }
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 font-mono text-slate-900"
                />
              </div>

              <div>
                <label className="font-medium text-slate-700 block mb-1">
                  Test Case Verification &amp; Output Accuracy
                </label>
                <input
                  type="number"
                  min={0}
                  max={18}
                  step={0.5}
                  value={criteriaDraft.testCaseResults}
                  onChange={(e) =>
                    setCriteriaDraft((p) => ({
                      ...p,
                      testCaseResults: Math.max(0, Number(e.target.value)),
                    }))
                  }
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 font-mono text-slate-900"
                />
              </div>

              {(() => {
                const totalWeight =
                  Math.round(
                    (criteriaDraft.executionAndCompilation +
                      criteriaDraft.programCorrectness +
                      criteriaDraft.testCaseResults) *
                      100
                  ) / 100;
                const isValid = totalWeight === 18;
                return (
                  <div
                    className={`p-2.5 rounded-lg border font-mono text-xs flex items-center justify-between ${
                      isValid
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-rose-50 border-rose-200 text-rose-800'
                    }`}
                  >
                    <span>Configured Conduction Sum:</span>
                    <strong>{totalWeight} / 18</strong>
                  </div>
                );
              })()}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowCriteriaModal(false)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
              >
                Save Conduction Criteria (18M)
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 5: INDIVIDUAL STUDENT EVALUATION VIEW MODAL */}
      {individualViewRecord && (() => {
        const liveRecord =
          experimentEvaluations.find((e) => e.id === individualViewRecord.id) ||
          individualViewRecord;
        const matchedSubmission =
          (liveRecord.lastSubmissionId
            ? submissions.find((s) => s.id === liveRecord.lastSubmissionId)
            : undefined) ||
          submissions
            .filter(
              (s) =>
                s.studentId === liveRecord.studentId &&
                (s.experimentId === liveRecord.experimentId ||
                  s.experimentName === liveRecord.experimentTitle)
            )
            .sort(
              (a, b) =>
                new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
            )[0];
        const matchedLabSession = studentLabSessions.find(
          (s) =>
            s.studentId === liveRecord.studentId &&
            (s.experimentName === liveRecord.experimentTitle ||
              s.labSessionId === liveRecord.labSessionId)
        );
        const report = liveRecord.conductionReport || matchedSubmission?.conductionReport;
        const submittedCode =
          liveRecord.lastSubmittedCode ||
          matchedSubmission?.code ||
          matchedLabSession?.currentCode ||
          '';
        const testCaseResults =
          matchedSubmission?.testCaseResults || report?.testCaseResults || [];

        return (
          <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
            <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden shadow-lg">
              <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Individual Student Evaluation — {liveRecord.studentName} ({liveRecord.usn})
                  </h3>
                  <p className="text-xs text-slate-600">
                    Exp #{liveRecord.experimentNumber}: {liveRecord.experimentTitle} · Sem{' '}
                    {liveRecord.semesterNumber} {liveRecord.batch}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIndividualViewRecord(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-500"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 overflow-y-auto space-y-4 text-xs">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-[10px] text-slate-500 uppercase block">Conduction (/18)</span>
                    <strong className="text-sm text-slate-900">
                      {liveRecord.executionMarks} / 18
                    </strong>
                    <span className="block text-[10px] text-slate-500 mt-0.5">
                      Net: {liveRecord.netCodingMarks ?? liveRecord.executionMarks}/18
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-[10px] text-slate-500 uppercase block">Record (/7)</span>
                    <strong className="text-sm text-slate-900">
                      {liveRecord.labRecordMarks} / 7
                    </strong>
                    <span className="block text-[10px] text-slate-600 mt-0.5">
                      {liveRecord.recordSubmitted ? 'Submitted' : 'Not Submitted'}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-[10px] text-slate-500 uppercase block">
                      {liveRecord.selectedActivityType === 'viva' ? 'Viva (/5)' : 'Quiz (/5)'}
                    </span>
                    <strong className="text-sm text-slate-900">
                      {liveRecord.selectedActivityType === 'viva'
                        ? liveRecord.vivaMarks
                        : liveRecord.quizMarks}{' '}
                      / 5
                    </strong>
                    <span className="block text-[10px] text-slate-500 mt-0.5">
                      Mode: {liveRecord.selectedActivityType === 'viva' ? 'Viva' : 'Quiz'}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-blue-50 border border-blue-200">
                    <span className="text-[10px] text-blue-700 uppercase block">Final Score</span>
                    <strong className="text-base text-blue-900">
                      {getDisplayFinalMarks(liveRecord)}
                    </strong>
                    <span className="block text-[10px] text-blue-700 mt-0.5">
                      {liveRecord.resultStatus}
                    </span>
                  </div>
                </div>

                {/* Intelligent Program Evaluation Inspection */}
                <div className="p-4 rounded-xl bg-[#f4f8ff] border border-blue-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-blue-100 pb-2">
                    <div className="font-bold text-slate-900 flex items-center gap-1.5">
                      <Terminal className="w-4 h-4 text-blue-600" />
                      <span>Intelligent Conduction Evaluation &amp; Test Suite Inspection</span>
                    </div>
                    {report && (
                      <span className="font-mono font-bold text-blue-800 bg-white px-2.5 py-0.5 rounded border border-blue-200">
                        Awarded: {report.totalConductionMarks} / 18
                      </span>
                    )}
                  </div>

                  {report ? (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 font-mono text-[11px]">
                        <div className="p-2 rounded-lg bg-white border border-blue-100">
                          <span className="text-[10px] text-slate-500 uppercase block">Compilation</span>
                          <strong
                            className={
                              report.compilationStatus === 'Passed'
                                ? 'text-emerald-700'
                                : 'text-rose-700'
                            }
                          >
                            {report.compilationStatus}
                          </strong>
                        </div>
                        <div className="p-2 rounded-lg bg-white border border-blue-100">
                          <span className="text-[10px] text-slate-500 uppercase block">Execution Result</span>
                          <strong
                            className={
                              report.executionStatus === 'Executed'
                                ? 'text-emerald-700'
                                : 'text-rose-700'
                            }
                          >
                            {report.executionStatus}
                          </strong>
                        </div>
                        <div className="p-2 rounded-lg bg-white border border-blue-100">
                          <span className="text-[10px] text-slate-500 uppercase block">Logical Correctness</span>
                          <strong
                            className={
                              report.logicalCorrectnessStatus === 'Correct'
                                ? 'text-emerald-700'
                                : report.logicalCorrectnessStatus === 'Partial'
                                ? 'text-amber-700'
                                : 'text-rose-700'
                            }
                          >
                            {report.logicalCorrectnessStatus}
                          </strong>
                        </div>
                        <div className="p-2 rounded-lg bg-white border border-blue-100">
                          <span className="text-[10px] text-slate-500 uppercase block">Code Completeness</span>
                          <strong
                            className={
                              report.codeCompletenessStatus === 'Complete'
                                ? 'text-emerald-700'
                                : report.codeCompletenessStatus === 'Partial'
                                ? 'text-amber-700'
                                : 'text-rose-700'
                            }
                          >
                            {report.codeCompletenessStatus}
                          </strong>
                        </div>
                        <div className="p-2 rounded-lg bg-white border border-blue-100">
                          <span className="text-[10px] text-slate-500 uppercase block">Test Cases Executed</span>
                          <strong className="text-slate-900">
                            {report.testCasesPassed} / {report.testCasesExecuted} Passed
                          </strong>
                        </div>
                      </div>

                      <div className="p-2.5 rounded-lg bg-white border border-blue-100 text-[11px] text-slate-700 space-y-1">
                        <div><strong>Compilation:</strong> {report.compilationDetails}</div>
                        <div><strong>Logic Assessment:</strong> {report.logicalDetails}</div>
                        <div><strong>Completeness:</strong> {report.completenessDetails}</div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 font-mono text-[11px] bg-white p-2.5 rounded-lg border border-blue-100">
                        <span>
                          Exec &amp; Compile: <strong>{report.criteriaBreakdown.executionAndCompilation.awarded}</strong> / {report.criteriaBreakdown.executionAndCompilation.max}
                        </span>
                        <span>
                          Correctness: <strong>{report.criteriaBreakdown.programCorrectness.awarded}</strong> / {report.criteriaBreakdown.programCorrectness.max}
                        </span>
                        <span>
                          Test Cases: <strong>{report.criteriaBreakdown.testCaseResults.awarded}</strong> / {report.criteriaBreakdown.testCaseResults.max}
                        </span>
                      </div>

                      {(liveRecord.rubricBreakdown5 || report.rubricBreakdown5) && (() => {
                        const r5 = (liveRecord.rubricBreakdown5 || report.rubricBreakdown5)!;
                        return (
                          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 font-mono text-[10px] bg-white p-2.5 rounded-lg border border-blue-200">
                            <div>
                              <span className="text-slate-500 block">Compile &amp; Exec</span>
                              <strong className="text-slate-900">
                                {r5.compilationAndExecution.awarded} / {r5.compilationAndExecution.max}
                              </strong>
                            </div>
                            <div>
                              <span className="text-slate-500 block">Test Cases</span>
                              <strong className="text-slate-900">
                                {r5.testCaseVerification.awarded} / {r5.testCaseVerification.max}
                              </strong>
                            </div>
                            <div>
                              <span className="text-slate-500 block">Logical Impl.</span>
                              <strong className="text-slate-900">
                                {r5.logicalImplementation.awarded} / {r5.logicalImplementation.max}
                              </strong>
                            </div>
                            <div>
                              <span className="text-slate-500 block">Completeness</span>
                              <strong className="text-slate-900">
                                {r5.programCompleteness.awarded} / {r5.programCompleteness.max}
                              </strong>
                            </div>
                            <div>
                              <span className="text-slate-500 block">Originality</span>
                              <strong className="text-slate-900">
                                {r5.independentOriginality.awarded} / {r5.independentOriginality.max}
                              </strong>
                            </div>
                          </div>
                        );
                      })()}

                      {report.missingRequirements.length > 0 && (
                        <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-[11px]">
                          <strong>Missing Program Requirements:</strong> {report.missingRequirements.join(' · ')}
                        </div>
                      )}

                      {(report.deductionReasons.length > 0 || (liveRecord.deductionReasons && liveRecord.deductionReasons.length > 0)) && (
                        <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-900 text-[11px] space-y-0.5">
                          <strong>Evaluation Deduction Reasons ({liveRecord.schemeName || activeScheme?.name || '2025 Scheme'}):</strong>
                          <ul className="list-disc pl-4 space-y-0.5">
                            {(liveRecord.deductionReasons && liveRecord.deductionReasons.length > 0
                              ? liveRecord.deductionReasons
                              : report.deductionReasons
                            ).map((reason, idx) => (
                              <li key={idx}>{reason}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="p-3 rounded-lg bg-white border border-blue-100 text-slate-600 text-[11px] space-y-1">
                      <div>
                        No automated code submission report recorded yet for this experiment.
                      </div>
                      <div className="font-mono text-[10px] text-slate-500">
                        Scheme: {liveRecord.schemeName || activeScheme?.name || '2025 Scheme'} · Max Distribution: {(liveRecord.appliedMarksDistribution || DEFAULT_MARKS_DISTRIBUTION).conductionMax} Cond + {(liveRecord.appliedMarksDistribution || DEFAULT_MARKS_DISTRIBUTION).recordMax} Rec + {(liveRecord.appliedMarksDistribution || DEFAULT_MARKS_DISTRIBUTION).vivaQuizMax} Viva/Quiz
                      </div>
                    </div>
                  )}

                  {testCaseResults.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="font-semibold text-slate-800">
                        Test Case Results ({testCaseResults.filter((t) => t.passed).length} / {testCaseResults.length} Passed):
                      </div>
                      <div className="max-h-48 overflow-y-auto rounded-lg border border-blue-100 bg-white">
                        <table className="w-full text-left border-collapse font-mono text-[11px]">
                          <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase text-slate-600">
                            <tr>
                              <th className="py-1.5 px-2.5">#</th>
                              <th className="py-1.5 px-2.5">Input</th>
                              <th className="py-1.5 px-2.5">Expected Output</th>
                              <th className="py-1.5 px-2.5">Actual Output</th>
                              <th className="py-1.5 px-2.5 text-right">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {testCaseResults.map((tc, idx) => (
                              <tr key={tc.testCaseId || idx}>
                                <td className="py-1.5 px-2.5 text-slate-500">TC {idx + 1}</td>
                                <td className="py-1.5 px-2.5 text-slate-700 whitespace-pre-wrap">{tc.input || '(none)'}</td>
                                <td className="py-1.5 px-2.5 text-emerald-700 whitespace-pre-wrap">{tc.expectedOutput}</td>
                                <td className="py-1.5 px-2.5 text-slate-800 whitespace-pre-wrap">
                                  <div>{tc.actualOutput || '(empty)'}</div>
                                  {tc.errorDetails && !tc.passed && (
                                    <div className="text-[10px] text-rose-700 mt-0.5 whitespace-pre-wrap">
                                      {tc.errorDetails}
                                    </div>
                                  )}
                                </td>
                                <td className="py-1.5 px-2.5 text-right">
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                      tc.passed
                                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                        : 'bg-rose-50 text-rose-700 border border-rose-200'
                                    }`}
                                  >
                                    {tc.passed ? 'PASS' : 'FAIL'}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {submittedCode && (
                    <div className="space-y-1">
                      <div className="font-semibold text-slate-800">
                        Submitted Source Code ({matchedSubmission?.programmingLanguage || matchedLabSession?.programmingLanguage || 'code'}):
                      </div>
                      <pre className="p-3 rounded-lg bg-slate-900 text-slate-100 font-mono text-[11px] overflow-x-auto max-h-48 leading-relaxed">
                        {submittedCode}
                      </pre>
                    </div>
                  )}

                  {/* Faculty Review / Override 5-Component Conduction Breakdown & Waive Deductions */}
                  {reviewRubricDraft && (
                    <div className="pt-3 border-t border-blue-200 space-y-3 bg-white p-3.5 rounded-xl border">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-bold text-slate-900 block">
                            Faculty Review, 5-Component Override &amp; Deduction Waiver
                          </span>
                          <span className="text-[11px] text-slate-500">
                            Adjust individual rubric components or waive automated deductions with a documented reason.
                          </span>
                        </div>
                        {liveRecord.facultyReviewedBy && (
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                            Reviewed by {liveRecord.facultyReviewedBy}
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                        {(
                          [
                            ['compilationAndExecution', 'Compile & Exec'],
                            ['testCaseVerification', 'Test Cases'],
                            ['logicalImplementation', 'Logical Impl.'],
                            ['programCompleteness', 'Completeness'],
                            ['independentOriginality', 'Originality'],
                          ] as const
                        ).map(([key, label]) => (
                          <div key={key}>
                            <label className="text-[10px] font-medium text-slate-600 block mb-0.5">
                              {label} (/{reviewRubricDraft[key].max})
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={reviewRubricDraft[key].max}
                              step={0.5}
                              disabled={liveRecord.resultStatus === 'Absent Zero'}
                              value={reviewRubricDraft[key].awarded}
                              onChange={(e) => {
                                const val = Math.max(
                                  0,
                                  Math.min(reviewRubricDraft[key].max, Number(e.target.value))
                                );
                                setReviewRubricDraft((prev) =>
                                  prev ? { ...prev, [key]: { ...prev[key], awarded: val } } : prev
                                );
                              }}
                              className="w-full px-2 py-1 rounded border border-slate-300 bg-slate-50 font-mono text-slate-900 disabled:opacity-50"
                            />
                          </div>
                        ))}
                      </div>

                      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                        <label className="flex items-center gap-2 text-slate-700 font-medium cursor-pointer shrink-0">
                          <input
                            type="checkbox"
                            disabled={liveRecord.resultStatus === 'Absent Zero'}
                            checked={reviewWaiveDeductions}
                            onChange={(e) => setReviewWaiveDeductions(e.target.checked)}
                          />
                          <span>Waive Paste / Compile Deductions</span>
                        </label>

                        <input
                          type="text"
                          value={reviewReason}
                          onChange={(e) => setReviewReason(e.target.value)}
                          disabled={liveRecord.resultStatus === 'Absent Zero'}
                          placeholder="Mandatory faculty review / override reason (e.g. Verified live viva logic)"
                          className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 text-slate-900"
                        />

                        <button
                          type="button"
                          disabled={reviewSaving || liveRecord.resultStatus === 'Absent Zero'}
                          onClick={async () => {
                            if (!reviewReason.trim()) {
                              setReviewError('Please enter a faculty review / override reason.');
                              return;
                            }
                            setReviewError(null);
                            setReviewSaving(true);
                            try {
                              const sum5 =
                                Math.round(
                                  (reviewRubricDraft.compilationAndExecution.awarded +
                                    reviewRubricDraft.testCaseVerification.awarded +
                                    reviewRubricDraft.logicalImplementation.awarded +
                                    reviewRubricDraft.programCompleteness.awarded +
                                    reviewRubricDraft.independentOriginality.awarded) *
                                    10
                                ) / 10;
                              const res = await reviewConductionBreakdown(
                                liveRecord.studentId,
                                liveRecord.experimentId,
                                {
                                  executionMarks: sum5,
                                  rubricBreakdown5: reviewRubricDraft,
                                  waiveDeductions: reviewWaiveDeductions,
                                  facultyOverrideReason: reviewReason.trim(),
                                }
                              );
                              if (!res.ok) {
                                setReviewError(res.error || 'Failed to save faculty review.');
                              } else {
                                showNotice(
                                  'success',
                                  `Saved faculty review for ${liveRecord.studentName} (${sum5}/18 conduction).`
                                );
                              }
                            } finally {
                              setReviewSaving(false);
                            }
                          }}
                          className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold whitespace-nowrap disabled:opacity-50"
                        >
                          {reviewSaving ? 'Saving...' : 'Save Faculty Review'}
                        </button>
                      </div>

                      {reviewError && (
                        <div className="text-[11px] text-rose-700 font-semibold">{reviewError}</div>
                      )}
                      {liveRecord.facultyOverrideReason && (
                        <div className="text-[11px] font-mono text-slate-600">
                          Last Override Note: &quot;{liveRecord.facultyOverrideReason}&quot;
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl border border-slate-200 space-y-1">
                    <div className="font-semibold text-slate-800">Attendance &amp; Make-up Traceability</div>
                    <div className="text-slate-600">
                      Original Lab Attendance:{' '}
                      <strong>
                        {liveRecord.originalAttendanceStatus || liveRecord.attendanceStatus}
                      </strong>{' '}
                      ({liveRecord.originalLabDate})
                    </div>
                    <div className="text-slate-600">
                      Current Status: <strong>{getDisplayAttendanceLabel(liveRecord)}</strong>
                    </div>
                    <div className="text-slate-600">
                      Make-up Status: <strong>{liveRecord.makeupStatus}</strong> · Penalty:{' '}
                      <strong className="text-rose-700">-{liveRecord.makeupPenalty}</strong>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl border border-slate-200 space-y-1">
                    <div className="font-semibold text-slate-800">Automated Telemetry &amp; Deductions</div>
                    <div className="text-slate-600">
                      Copy-Paste Violations: <strong>{liveRecord.pasteAttempts}</strong> (Deduction:{' '}
                      <strong className="text-rose-700">-{liveRecord.pasteDeduction}</strong>)
                    </div>
                    <div className="text-slate-600">
                      Compilation Attempts: <strong>{liveRecord.compilationAttempts}</strong> (Deduction:{' '}
                      <strong className="text-rose-700">-{liveRecord.compilationDeduction}</strong>)
                    </div>
                    {liveRecord.facultyRemarks && (
                      <div className="text-slate-600">
                        Remarks: <em>{liveRecord.facultyRemarks}</em>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="p-3 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = liveRecord;
                    setIndividualViewRecord(null);
                    setTelemetryRecord(target);
                    setTelemetryTab('audit');
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  View Full Paste / Compile / Audit Logs
                </button>
                <button
                  type="button"
                  onClick={() => setIndividualViewRecord(null)}
                  className="px-4 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
