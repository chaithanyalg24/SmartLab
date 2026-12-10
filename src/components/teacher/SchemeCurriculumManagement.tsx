import React, { useMemo, useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import {
  AcademicScheme,
  BatchName,
  ConductionRubric5,
  DeductionPolicyConfig,
  Experiment,
  SchemeMarksDistribution,
  Subject,
  SupportedLanguage,
  TestCase,
} from '../../types';
import {
  DEFAULT_DEDUCTION_POLICY,
  DEFAULT_MARKS_DISTRIBUTION,
  DEFAULT_RUBRIC_5,
} from '../../services/marksEvaluationService';
import {
  BookOpen,
  CheckCircle2,
  Edit3,
  Layers,
  Plus,
  Send,
  ShieldCheck,
  Sliders,
  Trash2,
  Users,
  X,
  AlertCircle,
} from 'lucide-react';

type ActivePane = 'schemes' | 'curriculum' | 'assign';

export const SchemeCurriculumManagement: React.FC = () => {
  const {
    currentUser,
    users,
    academicSchemes,
    activeScheme,
    subjects,
    experiments,
    createAcademicScheme,
    updateAcademicScheme,
    activateAcademicScheme,
    saveFacultySubject,
    saveFacultyExperiment,
    deleteFacultyExperiment,
    assignLabProgram,
  } = useApp();

  const [activePane, setActivePane] = useState<ActivePane>('schemes');
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const showBanner = (type: 'success' | 'error', text: string) => {
    setBanner({ type, text });
    setTimeout(() => setBanner(null), 6000);
  };

  // ==================== PANE 1: ACADEMIC SCHEME MANAGER ====================
  const [editingSchemeId, setEditingSchemeId] = useState<string | null>(null);
  const [showSchemeForm, setShowSchemeForm] = useState<boolean>(false);
  const [schemeName, setSchemeName] = useState<string>('');
  const [schemeYear, setSchemeYear] = useState<number>(2026);
  const [schemeDept, setSchemeDept] = useState<string>('ISE');
  const [schemeDesc, setSchemeDesc] = useState<string>('');
  const [schemeDist, setSchemeDist] = useState<SchemeMarksDistribution>({
    ...DEFAULT_MARKS_DISTRIBUTION,
  });
  const [schemeRubric, setSchemeRubric] = useState<ConductionRubric5>({ ...DEFAULT_RUBRIC_5 });
  const [schemePolicy, setSchemePolicy] = useState<DeductionPolicyConfig>({
    ...DEFAULT_DEDUCTION_POLICY,
  });
  const [activateOnCreate, setActivateOnCreate] = useState<boolean>(false);
  const [isSavingScheme, setIsSavingScheme] = useState<boolean>(false);

  const openCreateScheme = () => {
    setEditingSchemeId(null);
    setSchemeName(`VTU ${new Date().getFullYear()} Scheme`);
    setSchemeYear(new Date().getFullYear());
    setSchemeDept('ISE');
    setSchemeDesc('Outcome-based VTU laboratory evaluation scheme with 5-component conduction rubric.');
    setSchemeDist({ ...DEFAULT_MARKS_DISTRIBUTION });
    setSchemeRubric({ ...DEFAULT_RUBRIC_5 });
    setSchemePolicy({ ...DEFAULT_DEDUCTION_POLICY });
    setActivateOnCreate(false);
    setShowSchemeForm(true);
  };

  const openEditScheme = (s: AcademicScheme) => {
    setEditingSchemeId(s.id);
    setSchemeName(s.name);
    setSchemeYear(s.year);
    setSchemeDept('ISE');
    setSchemeDesc(s.description || '');
    setSchemeDist({ ...s.marksDistribution });
    setSchemeRubric({ ...s.conductionRubric5 });
    setSchemePolicy({ ...s.deductionPolicy });
    setActivateOnCreate(s.isActive);
    setShowSchemeForm(true);
  };

  const rubricSum = useMemo(
    () =>
      Math.round(
        (schemeRubric.compilationAndExecution +
          schemeRubric.testCaseVerification +
          schemeRubric.logicalImplementation +
          schemeRubric.programCompleteness +
          schemeRubric.independentOriginality) *
          100
      ) / 100,
    [schemeRubric]
  );

  const computedTotalMarks = useMemo(
    () =>
      Math.round((schemeDist.conductionMax + schemeDist.recordMax + schemeDist.vivaQuizMax) * 100) /
      100,
    [schemeDist]
  );

  const handleSaveScheme = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schemeName.trim()) {
      showBanner('error', 'Scheme name is required.');
      return;
    }
    if (Math.abs(rubricSum - schemeDist.conductionMax) > 0.01) {
      showBanner(
        'error',
        `5-component rubric sum (${rubricSum}) must equal Conduction Max (${schemeDist.conductionMax}).`
      );
      return;
    }
    setIsSavingScheme(true);
    try {
      const payload = {
        name: schemeName.trim(),
        year: Number(schemeYear),
        description: schemeDesc.trim(),
        marksDistribution: {
          ...schemeDist,
          totalMarks: computedTotalMarks,
        },
        conductionRubric5: schemeRubric,
        deductionPolicy: schemePolicy,
      };
      const res = editingSchemeId
        ? await updateAcademicScheme(editingSchemeId, payload)
        : await createAcademicScheme({ ...payload, activateImmediately: activateOnCreate });
      if (!res.ok) {
        showBanner('error', res.error || 'Failed to save scheme.');
      } else {
        showBanner(
          'success',
          editingSchemeId
            ? `Updated "${payload.name}". Historical evaluated records remain preserved.`
            : `Created "${payload.name}"${activateOnCreate ? ' and activated it' : ''}.`
        );
        setShowSchemeForm(false);
      }
    } finally {
      setIsSavingScheme(false);
    }
  };

  const handleActivateScheme = async (scheme: AcademicScheme) => {
    const res = await activateAcademicScheme(scheme.id);
    if (!res.ok) {
      showBanner('error', res.error || 'Unable to activate scheme.');
      return;
    }
    showBanner(
      'success',
      `Activated "${scheme.name}". All past student grades and prior scheme records remain preserved.`
    );
  };

  // ==================== PANE 2: SUBJECT & LAB PROGRAM MANAGEMENT ====================
  const [filterSchemeId, setFilterSchemeId] = useState<string>(
    activeScheme?.id || academicSchemes[0]?.id || 'schm-2025'
  );
  const [filterDept, setFilterDept] = useState<string>('ALL');
  const [filterSemester, setFilterSemester] = useState<number>(5);

  useEffect(() => {
    if (activeScheme?.id && !academicSchemes.some((s) => s.id === filterSchemeId)) {
      setFilterSchemeId(activeScheme.id);
    }
  }, [activeScheme?.id, academicSchemes, filterSchemeId]);

  const filteredSubjects = useMemo(
    () =>
      subjects.filter((sub) => {
        const schemeOk = !sub.schemeId || sub.schemeId === filterSchemeId;
        const semOk = sub.semesterNumber === filterSemester;
        const deptOk =
          filterDept === 'ALL' || sub.department.toUpperCase() === filterDept.toUpperCase();
        return schemeOk && semOk && deptOk;
      }),
    [subjects, filterSchemeId, filterSemester, filterDept]
  );

  const filteredExperiments = useMemo(() => {
    const subjCodes = new Set(filteredSubjects.map((s) => s.code));
    return experiments.filter((exp) => {
      if (exp.schemeId) {
        if (exp.schemeId !== filterSchemeId) return false;
      }
      return subjCodes.size > 0 ? subjCodes.has(exp.subjectCode) : true;
    });
  }, [experiments, filteredSubjects, filterSchemeId]);

  // Subject Modal / Inline Form
  const [showSubjectForm, setShowSubjectForm] = useState<boolean>(false);
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [subjCode, setSubjCode] = useState<string>('');
  const [subjName, setSubjName] = useState<string>('');
  const [subjCredits, setSubjCredits] = useState<number>(2);
  const [subjDept, setSubjDept] = useState<string>('ISE');
  const [subjSem, setSubjSem] = useState<number>(5);

  const openCreateSubject = () => {
    setEditingSubjectId(null);
    setSubjCode(`BCSL${filterSemester}04`);
    setSubjName('');
    setSubjCredits(2);
    setSubjDept(filterDept === 'ALL' ? 'ISE' : filterDept);
    setSubjSem(filterSemester);
    setShowSubjectForm(true);
  };

  const openEditSubject = (sub: Subject) => {
    setEditingSubjectId(sub.id);
    setSubjCode(sub.code);
    setSubjName(sub.name);
    setSubjCredits(sub.credits);
    setSubjDept(sub.department);
    setSubjSem(sub.semesterNumber);
    setShowSubjectForm(true);
  };

  const handleSaveSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjCode.trim() || !subjName.trim()) {
      showBanner('error', 'Subject code and name are required.');
      return;
    }
    const res = await saveFacultySubject({
      id: editingSubjectId || undefined,
      code: subjCode.trim().toUpperCase(),
      name: subjName.trim(),
      semesterNumber: subjSem,
      department: subjDept.trim() || 'ISE',
      credits: Number(subjCredits) || 2,
      schemeId: filterSchemeId,
    });
    if (!res.ok) {
      showBanner('error', res.error || 'Failed to save subject.');
    } else {
      showBanner('success', `Saved subject ${subjCode.toUpperCase()} — ${subjName.trim()}.`);
      setShowSubjectForm(false);
    }
  };

  // Experiment Form
  const [showExpForm, setShowExpForm] = useState<boolean>(false);
  const [editingExpId, setEditingExpId] = useState<string | null>(null);
  const [expSubjectCode, setExpSubjectCode] = useState<string>(subjects[0]?.code || 'IS504');
  const [expNumber, setExpNumber] = useState<number>(1);
  const [expTitle, setExpTitle] = useState<string>('');
  const [expLang, setExpLang] = useState<SupportedLanguage>('python');
  const [expDifficulty, setExpDifficulty] = useState<'Easy' | 'Medium' | 'Hard'>('Medium');
  const [expDesc, setExpDesc] = useState<string>('');
  const [expStatement, setExpStatement] = useState<string>('');
  const [expInputFmt, setExpInputFmt] = useState<string>('');
  const [expOutputFmt, setExpOutputFmt] = useState<string>('');
  const [expConstraints, setExpConstraints] = useState<string>('');
  const [expStarterCode, setExpStarterCode] = useState<string>('');
  const [expTestCases, setExpTestCases] = useState<TestCase[]>([
    { id: 'tc-new-1', input: '', expectedOutput: '', isHidden: false, explanation: 'Normal case' },
    { id: 'tc-new-2', input: '', expectedOutput: '', isHidden: true, explanation: 'Boundary case' },
  ]);
  const [overrideProgramRubric, setOverrideProgramRubric] = useState<boolean>(false);
  const [expRubric, setExpRubric] = useState<ConductionRubric5>({ ...DEFAULT_RUBRIC_5 });

  const openCreateExp = () => {
    const defaultSubj = filteredSubjects[0]?.code || subjects[0]?.code || 'IS504';
    const nextNum =
      experiments.filter((e) => e.subjectCode === defaultSubj).length + 1;
    setEditingExpId(null);
    setExpSubjectCode(defaultSubj);
    setExpNumber(nextNum);
    setExpTitle('');
    setExpLang('python');
    setExpDifficulty('Medium');
    setExpDesc('');
    setExpStatement('');
    setExpInputFmt('Standard input lines');
    setExpOutputFmt('Expected formatted output');
    setExpConstraints('Time limit: 2.0s');
    setExpStarterCode('# Write your solution here\n');
    setExpTestCases([
      { id: `tc-${Date.now()}-1`, input: '', expectedOutput: '', isHidden: false, explanation: 'Sample test case' },
      { id: `tc-${Date.now()}-2`, input: '', expectedOutput: '', isHidden: true, explanation: 'Edge / boundary test case' },
    ]);
    const scheme = academicSchemes.find((s) => s.id === filterSchemeId) || activeScheme;
    setOverrideProgramRubric(false);
    setExpRubric({ ...(scheme?.conductionRubric5 || DEFAULT_RUBRIC_5) });
    setShowExpForm(true);
  };

  const openEditExp = (exp: Experiment) => {
    setEditingExpId(exp.id);
    setExpSubjectCode(exp.subjectCode);
    setExpNumber(exp.experimentNumber);
    setExpTitle(exp.title);
    setExpLang(exp.programmingLanguage);
    setExpDifficulty('Medium');
    setExpDesc(exp.description || '');
    setExpStatement(exp.problemStatement || '');
    setExpInputFmt(exp.inputFormat || '');
    setExpOutputFmt(exp.outputFormat || '');
    setExpConstraints(Array.isArray(exp.constraints) ? exp.constraints.join('\n') : '');
    setExpStarterCode(exp.starterCode || '');
    setExpTestCases(
      exp.testCases.length > 0
        ? exp.testCases.map((tc) => ({ ...tc }))
        : [{ id: `tc-${Date.now()}`, input: '', expectedOutput: '', isHidden: false }]
    );
    const scheme = academicSchemes.find((s) => s.id === (exp.schemeId || filterSchemeId)) || activeScheme;
    setOverrideProgramRubric(Boolean(exp.rubric5));
    setExpRubric({ ...(exp.rubric5 || scheme?.conductionRubric5 || DEFAULT_RUBRIC_5) });
    setShowExpForm(true);
  };

  const handleSaveExp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expTitle.trim() || !expStatement.trim()) {
      showBanner('error', 'Program title and problem statement are required.');
      return;
    }
    const validTestCases = expTestCases.filter(
      (tc) => tc.expectedOutput.trim().length > 0 || tc.input.trim().length > 0
    );
    if (validTestCases.length === 0) {
      showBanner('error', 'Add at least one test case with expected output.');
      return;
    }
    const matchedSub = subjects.find((s) => s.code === expSubjectCode);
    const parsedConstraints = expConstraints
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    const res = await saveFacultyExperiment({
      id: editingExpId || undefined,
      schemeId: filterSchemeId,
      subjectId: matchedSub?.id || 'sub-is504',
      subjectCode: expSubjectCode,
      experimentNumber: Number(expNumber) || 1,
      title: expTitle.trim(),
      programmingLanguage: expLang,
      description: expDesc.trim() || expTitle.trim(),
      problemStatement: expStatement.trim(),
      inputFormat: expInputFmt.trim(),
      outputFormat: expOutputFmt.trim(),
      constraints: parsedConstraints,
      starterCode: expStarterCode,
      testCases: validTestCases,
      rubric5: overrideProgramRubric ? expRubric : undefined,
    });
    if (!res.ok) {
      showBanner('error', res.error || 'Failed to save lab program.');
    } else {
      showBanner('success', `Saved Lab Program Exp #${expNumber}: ${expTitle.trim()}.`);
      setShowExpForm(false);
    }
  };

  const handleDeleteExp = async (exp: Experiment) => {
    const res = await deleteFacultyExperiment(exp.id);
    if (!res.ok) {
      showBanner('error', res.error || 'Could not delete experiment.');
    } else {
      showBanner('success', `Removed "${exp.title}" from curriculum.`);
    }
  };

  // ==================== PANE 3: TARGETED PROGRAM ASSIGNMENT ====================
  const [assignExpId, setAssignExpId] = useState<string>(experiments[0]?.id || 'exp-01');
  const [assignSem, setAssignSem] = useState<number>(
    currentUser?.assignedBatches?.[0]?.semester || 5
  );
  const [assignBatch, setAssignBatch] = useState<BatchName>(
    currentUser?.assignedBatches?.[0]?.batch || 'Batch A'
  );
  const [assignScope, setAssignScope] = useState<'cohort' | 'individual'>('cohort');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [assignActivityMode, setAssignActivityMode] = useState<'quiz' | 'viva'>('quiz');
  const [assignRestrictPaste, setAssignRestrictPaste] = useState<boolean>(true);
  const [assignDuration, setAssignDuration] = useState<number>(120);
  const [assignLaunchNow, setAssignLaunchNow] = useState<boolean>(false);
  const [assignInstructions, setAssignInstructions] = useState<string>('');
  const [studentSearch, setStudentSearch] = useState<string>('');

  const cohortStudents = useMemo(
    () =>
      users
        .filter(
          (u) =>
            u.role === 'student' &&
            (u.semester || u.currentSemester || 5) === assignSem &&
            (u.batch || 'Batch A') === assignBatch
        )
        .filter((u) => {
          if (!studentSearch.trim()) return true;
          const q = studentSearch.toLowerCase();
          return u.name.toLowerCase().includes(q) || (u.usn || '').toLowerCase().includes(q);
        }),
    [users, assignSem, assignBatch, studentSearch]
  );

  const toggleStudentSelection = (id: string) => {
    setSelectedStudentIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleAssignProgram = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignExpId) {
      showBanner('error', 'Select a lab program to assign.');
      return;
    }
    if (assignScope === 'individual' && selectedStudentIds.length === 0) {
      showBanner('error', 'Select at least one student for individual assignment.');
      return;
    }
    const res = await assignLabProgram({
      experimentId: assignExpId,
      semesterNumber: assignSem,
      batch: assignBatch,
      assignScope,
      allowedStudentIds: assignScope === 'individual' ? selectedStudentIds : undefined,
      evaluationActivityType: assignActivityMode,
      isCopyPasteRestricted: assignRestrictPaste,
      durationMinutes: assignDuration,
      instructions: assignInstructions.trim() || undefined,
      launchImmediately: assignLaunchNow,
    });
    if (!res.ok) {
      showBanner('error', res.error || 'Failed to assign program.');
    } else {
      const targetText =
        assignScope === 'cohort'
          ? `entire Sem ${assignSem} ${assignBatch}`
          : `${selectedStudentIds.length} selected student(s) in Sem ${assignSem} ${assignBatch}`;
      showBanner(
        'success',
        `Assigned program to ${targetText}${assignLaunchNow ? ' and launched live session' : ''}.`
      );
      setAssignInstructions('');
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Layers className="w-5 h-5 text-blue-600" />
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                VTU Academic Schemes, Subjects &amp; Lab Programs
              </h1>
              {activeScheme && (
                <span className="px-2.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-mono font-bold">
                  Active: {activeScheme.name} ({activeScheme.marksDistribution.totalMarks}M)
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600">
              Manage VTU schemes (2022, 2025, 2026+), configure transparent 5-component conduction rubrics and deduction rules, author multi-test-case programs, and assign labs to a batch or specific students.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActivePane('schemes')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                activePane === 'schemes'
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              1. Schemes ({academicSchemes.length})
            </button>
            <button
              type="button"
              onClick={() => setActivePane('curriculum')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                activePane === 'curriculum'
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              2. Subjects &amp; Programs ({experiments.length})
            </button>
            <button
              type="button"
              onClick={() => setActivePane('assign')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                activePane === 'assign'
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              3. Assign to Batch / Students
            </button>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200 text-xs text-blue-900 flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
          <span>
            <strong>Historical Record Preservation:</strong> Activating or modifying an academic scheme only governs new sessions and future evaluations. All previously evaluated student records retain their original scheme name, marks distribution, rubric weights, and deduction audit snapshot.
          </span>
        </div>
      </section>

      {banner && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center justify-between gap-2 ${
            banner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {banner.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{banner.text}</span>
          </div>
          <button type="button" onClick={() => setBanner(null)} className="underline text-[11px]">
            Dismiss
          </button>
        </div>
      )}

      {/* ==================== PANE 1: ACADEMIC SCHEMES ==================== */}
      {activePane === 'schemes' && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">
              Configured VTU Academic Schemes ({academicSchemes.length})
            </h2>
            <button
              type="button"
              onClick={openCreateScheme}
              className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add New Scheme</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {academicSchemes.map((sch) => {
              const linkedSubjects = subjects.filter((s) => s.schemeId === sch.id).length;
              const linkedPrograms = experiments.filter((e) => e.schemeId === sch.id).length;
              return (
                <div
                  key={sch.id}
                  className={`bg-white rounded-2xl p-5 border space-y-4 shadow-xs flex flex-col justify-between ${
                    sch.isActive ? 'border-emerald-400 ring-1 ring-emerald-200' : 'border-slate-200'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-bold text-slate-900">{sch.name}</h3>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                            {sch.year} · VTU
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-1">{sch.description}</p>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase border shrink-0 ${
                          sch.isActive
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-slate-50 text-slate-500 border-slate-200'
                        }`}
                      >
                        {sch.isActive ? 'Active' : 'Archived / Ready'}
                      </span>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 font-mono text-xs space-y-1.5">
                      <div className="flex items-center justify-between font-bold text-slate-900">
                        <span>Total Lab Marks</span>
                        <span className="tabular-nums">{sch.marksDistribution.totalMarks} Marks</span>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5 text-[11px] text-slate-700">
                        <div>Cond: {sch.marksDistribution.conductionMax}</div>
                        <div>Rec: {sch.marksDistribution.recordMax}</div>
                        <div>Viva/Quiz: {sch.marksDistribution.vivaQuizMax}</div>
                      </div>
                    </div>

                    <div className="space-y-1 text-[11px] text-slate-700">
                      <div className="font-semibold text-slate-900">
                        5-Component Conduction Rubric (/{sch.marksDistribution.conductionMax}):
                      </div>
                      <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 font-mono text-[10px] text-slate-600">
                        <span>Compile &amp; Exec: {sch.conductionRubric5.compilationAndExecution}M</span>
                        <span>Test Cases: {sch.conductionRubric5.testCaseVerification}M</span>
                        <span>Logic: {sch.conductionRubric5.logicalImplementation}M</span>
                        <span>Completeness: {sch.conductionRubric5.programCompleteness}M</span>
                        <span>Originality: {sch.conductionRubric5.independentOriginality}M</span>
                      </div>
                    </div>

                    <div className="p-2.5 rounded-lg bg-[#f4f8ff] border border-blue-100 text-[11px] space-y-0.5 text-slate-700">
                      <div>
                        <strong>Compilation Retries:</strong>{' '}
                        {sch.deductionPolicy.penalizeCompilationRetries
                          ? `> ${sch.deductionPolicy.freeCompilationAttempts} (-${sch.deductionPolicy.compilationPenaltyPerExtra}/extra${
                              sch.deductionPolicy.maxCompilationDeduction > 0
                                ? `, cap -${sch.deductionPolicy.maxCompilationDeduction}`
                                : ''
                            })`
                          : 'Tracked · 0 Arbitrary Penalty'}
                      </div>
                      <div>
                        <strong>Copy-Paste Policy:</strong>{' '}
                        {sch.deductionPolicy.restrictCopyPaste
                          ? `1–${sch.deductionPolicy.freePasteAttempts} warn, -${sch.deductionPolicy.pastePenaltyPerExtra}/extra (cap -${sch.deductionPolicy.maxPasteDeduction})`
                          : 'Monitoring Only'}
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                      {linkedSubjects} subj · {linkedPrograms} programs
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditScheme(sch)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setFilterSchemeId(sch.id);
                          setActivePane('curriculum');
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-xs font-semibold text-blue-700"
                      >
                        Subjects
                      </button>
                      {!sch.isActive && (
                        <button
                          type="button"
                          onClick={() => void handleActivateScheme(sch)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                        >
                          Activate
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ==================== PANE 2: SUBJECTS & LAB PROGRAMS ==================== */}
      {activePane === 'curriculum' && (
        <section className="space-y-5">
          {/* Scheme / Dept / Semester Filter Bar */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end shadow-xs">
            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                Academic Scheme
              </label>
              <select
                value={filterSchemeId}
                onChange={(e) => setFilterSchemeId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900"
              >
                {academicSchemes.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} {s.isActive ? '(Active)' : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                Department
              </label>
              <select
                value={filterDept}
                onChange={(e) => setFilterDept(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900"
              >
                <option value="ALL">All Departments</option>
                <option value="ISE">ISE</option>
                <option value="CSE">CSE</option>
                <option value="AIML">AIML</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                Semester
              </label>
              <select
                value={filterSemester}
                onChange={(e) => setFilterSemester(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-900"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                  <option key={sem} value={sem}>
                    Semester {sem}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={openCreateSubject}
                className="flex-1 py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Subject</span>
              </button>
              <button
                type="button"
                onClick={openCreateExp}
                className="flex-1 py-2 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Program</span>
              </button>
            </div>
          </div>

          {/* Subjects Grid */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 shadow-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-blue-600" />
                <span>
                  Subjects for Semester {filterSemester} ({filteredSubjects.length})
                </span>
              </h3>
            </div>
            {filteredSubjects.length === 0 ? (
              <div className="p-6 rounded-xl border border-dashed border-slate-200 bg-slate-50 text-center text-xs text-slate-500">
                No subjects configured for this scheme and semester yet. Click &quot;Add Subject&quot; to create one.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredSubjects.map((sub) => (
                  <div
                    key={sub.id}
                    className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-start justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 font-mono">
                        <span className="font-bold text-blue-700">{sub.code}</span>
                        <span className="text-[10px] text-slate-500">
                          Sem {sub.semesterNumber} · {sub.department} · {sub.credits} Cr
                        </span>
                      </div>
                      <div className="font-semibold text-slate-900 truncate">{sub.name}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openEditSubject(sub)}
                      className="p-1.5 rounded-lg hover:bg-white border border-transparent hover:border-slate-200 text-slate-600"
                      title="Edit subject"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Lab Programs List */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 shadow-xs">
            <h3 className="text-sm font-bold text-slate-900">
              Lab Programs &amp; Test Suites ({filteredExperiments.length})
            </h3>
            {filteredExperiments.length === 0 ? (
              <div className="p-8 rounded-xl border border-dashed border-slate-200 bg-slate-50 text-center text-xs text-slate-500">
                No lab programs found for this filter. Click &quot;Add Program&quot; above.
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredExperiments.map((exp) => (
                  <div
                    key={exp.id}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 font-mono">
                        <span className="px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-blue-700 font-bold">
                          {exp.subjectCode} · Exp #{exp.experimentNumber}
                        </span>
                        <span className="uppercase text-[10px] px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700">
                          {exp.programmingLanguage}
                        </span>
                        <span className="text-[11px] text-slate-500 tabular-nums">
                          {exp.testCases.length} Test Cases ({exp.testCases.filter((t) => t.isHidden).length} hidden)
                        </span>
                        {exp.rubric5 && (
                          <span className="text-[10px] text-indigo-700 font-semibold">
                            Custom 5-Part Rubric
                          </span>
                        )}
                      </div>
                      <div className="font-bold text-sm text-slate-900">{exp.title}</div>
                      <p className="text-slate-600 line-clamp-2">{exp.description || exp.problemStatement}</p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setAssignExpId(exp.id);
                          setActivePane('assign');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1"
                      >
                        <Send className="w-3 h-3" />
                        <span>Assign</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditExp(exp)}
                        className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteExp(exp)}
                        className="p-1.5 rounded-lg bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-200 text-slate-500 hover:text-rose-700"
                        title="Delete program"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* ==================== PANE 3: ASSIGN TO BATCH OR SPECIFIC STUDENTS ==================== */}
      {activePane === 'assign' && (
        <form
          onSubmit={handleAssignProgram}
          className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5 shadow-xs"
        >
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-600" />
              <span>Assign Lab Program to Whole Batch or Individual Students</span>
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Select a program and choose whether it is accessible to every student in the cohort or restricted exclusively to checked students.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="lg:col-span-2">
              <label className="font-semibold text-slate-700 block mb-1">Lab Program</label>
              <select
                value={assignExpId}
                onChange={(e) => setAssignExpId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 font-medium"
              >
                {experiments.map((exp) => (
                  <option key={exp.id} value={exp.id}>
                    {exp.subjectCode} · Exp #{exp.experimentNumber}: {exp.title} ({exp.programmingLanguage.toUpperCase()})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Semester</label>
              <select
                value={assignSem}
                onChange={(e) => {
                  setAssignSem(Number(e.target.value));
                  setSelectedStudentIds([]);
                }}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 font-mono text-slate-900"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                  <option key={s} value={s}>
                    Semester {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Batch</label>
              <select
                value={assignBatch}
                onChange={(e) => {
                  setAssignBatch(e.target.value as BatchName);
                  setSelectedStudentIds([]);
                }}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 font-mono text-slate-900"
              >
                <option value="Batch A">Batch A</option>
                <option value="Batch B">Batch B</option>
                <option value="Batch C">Batch C</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs items-end">
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Assignment Scope</label>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setAssignScope('cohort')}
                  className={`py-1.5 rounded-md font-semibold text-[11px] ${
                    assignScope === 'cohort' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Whole Batch
                </button>
                <button
                  type="button"
                  onClick={() => setAssignScope('individual')}
                  className={`py-1.5 rounded-md font-semibold text-[11px] ${
                    assignScope === 'individual'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  Specific Students
                </button>
              </div>
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">5-Mark Mode</label>
              <select
                value={assignActivityMode}
                onChange={(e) => setAssignActivityMode(e.target.value as 'quiz' | 'viva')}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-900"
              >
                <option value="quiz">Quiz (5 Marks)</option>
                <option value="viva">Viva (5 Marks)</option>
              </select>
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Duration (Mins)</label>
              <input
                type="number"
                min={15}
                max={240}
                value={assignDuration}
                onChange={(e) => setAssignDuration(Math.max(15, Number(e.target.value)))}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 font-mono text-slate-900"
              />
            </div>

            <div className="flex flex-col gap-1.5 pb-1">
              <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={assignRestrictPaste}
                  onChange={(e) => setAssignRestrictPaste(e.target.checked)}
                />
                <span>Restrict Editor Copy-Paste</span>
              </label>
              <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={assignLaunchNow}
                  onChange={(e) => setAssignLaunchNow(e.target.checked)}
                />
                <span>Launch as Ongoing Immediately</span>
              </label>
            </div>
          </div>

          {assignScope === 'individual' && (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900">
                  Select Target Students in Sem {assignSem} · {assignBatch} ({selectedStudentIds.length} selected)
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    placeholder="Filter by name or USN..."
                    className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setSelectedStudentIds(cohortStudents.map((s) => s.id))}
                    className="text-xs font-semibold text-blue-600 hover:underline"
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedStudentIds([])}
                    className="text-xs font-semibold text-slate-500 hover:underline"
                  >
                    Clear
                  </button>
                </div>
              </div>

              {cohortStudents.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No students enrolled in Semester {assignSem} · {assignBatch}.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-60 overflow-y-auto">
                  {cohortStudents.map((st) => {
                    const checked = selectedStudentIds.includes(st.id);
                    return (
                      <label
                        key={st.id}
                        className={`p-2.5 rounded-lg border text-xs flex items-center gap-2.5 cursor-pointer transition-colors ${
                          checked
                            ? 'bg-blue-50 border-blue-300 text-blue-900'
                            : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleStudentSelection(st.id)}
                        />
                        <div className="min-w-0">
                          <div className="font-semibold truncate">{st.name}</div>
                          <div className="font-mono text-[10px] text-slate-500">{st.usn}</div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div className="text-xs">
            <label className="font-semibold text-slate-700 block mb-1">
              Lab Instructions for Assigned Students (Optional)
            </label>
            <input
              type="text"
              value={assignInstructions}
              onChange={(e) => setAssignInstructions(e.target.value)}
              placeholder="e.g. Complete all edge test cases and submit before 04:00 PM."
              className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-900"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-2"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Assign Lab Program</span>
            </button>
          </div>
        </form>
      )}

      {/* ==================== MODAL: CREATE / EDIT SCHEME ==================== */}
      {showSchemeForm && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveScheme}
            className="bg-white border border-slate-200 rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden shadow-xl"
          >
            <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-blue-600" />
                  <span>{editingSchemeId ? 'Edit VTU Academic Scheme' : 'Create VTU Academic Scheme'}</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Configure marks distribution, 5-component conduction rubric, and transparent deduction rules.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSchemeForm(false)}
                className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Scheme Name</label>
                  <input
                    type="text"
                    required
                    value={schemeName}
                    onChange={(e) => setSchemeName(e.target.value)}
                    placeholder="2026 Scheme"
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 font-semibold"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Academic Year</label>
                  <input
                    type="number"
                    required
                    min={2015}
                    max={2040}
                    value={schemeYear}
                    onChange={(e) => setSchemeYear(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Department</label>
                  <input
                    type="text"
                    value={schemeDept}
                    onChange={(e) => setSchemeDept(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Description</label>
                <input
                  type="text"
                  value={schemeDesc}
                  onChange={(e) => setSchemeDesc(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-900"
                />
              </div>

              {/* Marks Split */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between font-bold text-slate-900">
                  <span>Marks Distribution</span>
                  <span className="font-mono text-blue-700 tabular-nums">
                    Total = {computedTotalMarks} Marks
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="font-medium text-slate-700 block mb-1">Lab Conduction Max</label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      step={0.5}
                      value={schemeDist.conductionMax}
                      onChange={(e) =>
                        setSchemeDist((p) => ({ ...p, conductionMax: Math.max(1, Number(e.target.value)) }))
                      }
                      className="w-full px-3 py-1.5 rounded-lg bg-white border border-slate-200 font-mono"
                    />
                  </div>
                  <div>
                    <label className="font-medium text-slate-700 block mb-1">Record Max</label>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      step={0.5}
                      value={schemeDist.recordMax}
                      onChange={(e) =>
                        setSchemeDist((p) => ({ ...p, recordMax: Math.max(0, Number(e.target.value)) }))
                      }
                      className="w-full px-3 py-1.5 rounded-lg bg-white border border-slate-200 font-mono"
                    />
                  </div>
                  <div>
                    <label className="font-medium text-slate-700 block mb-1">Viva / Quiz Max</label>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      step={0.5}
                      value={schemeDist.vivaQuizMax}
                      onChange={(e) =>
                        setSchemeDist((p) => ({ ...p, vivaQuizMax: Math.max(0, Number(e.target.value)) }))
                      }
                      className="w-full px-3 py-1.5 rounded-lg bg-white border border-slate-200 font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* 5-Component Conduction Rubric */}
              <div className="p-4 rounded-xl bg-[#f4f8ff] border border-blue-200 space-y-3">
                <div className="flex items-center justify-between font-bold text-slate-900">
                  <span>5-Component Conduction Breakdown</span>
                  <span
                    className={`font-mono tabular-nums ${
                      Math.abs(rubricSum - schemeDist.conductionMax) <= 0.01
                        ? 'text-emerald-700'
                        : 'text-rose-700'
                    }`}
                  >
                    Sum: {rubricSum} / {schemeDist.conductionMax}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  <div>
                    <label className="text-[11px] font-medium text-slate-700 block mb-1">
                      Compile &amp; Exec
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={0.5}
                      value={schemeRubric.compilationAndExecution}
                      onChange={(e) =>
                        setSchemeRubric((r) => ({
                          ...r,
                          compilationAndExecution: Math.max(0, Number(e.target.value)),
                        }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-blue-200 font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-slate-700 block mb-1">
                      Test Cases
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={0.5}
                      value={schemeRubric.testCaseVerification}
                      onChange={(e) =>
                        setSchemeRubric((r) => ({
                          ...r,
                          testCaseVerification: Math.max(0, Number(e.target.value)),
                        }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-blue-200 font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-slate-700 block mb-1">
                      Logical Impl.
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={0.5}
                      value={schemeRubric.logicalImplementation}
                      onChange={(e) =>
                        setSchemeRubric((r) => ({
                          ...r,
                          logicalImplementation: Math.max(0, Number(e.target.value)),
                        }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-blue-200 font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-slate-700 block mb-1">
                      Completeness
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={0.5}
                      value={schemeRubric.programCompleteness}
                      onChange={(e) =>
                        setSchemeRubric((r) => ({
                          ...r,
                          programCompleteness: Math.max(0, Number(e.target.value)),
                        }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-blue-200 font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-slate-700 block mb-1">
                      Originality
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={0.5}
                      value={schemeRubric.independentOriginality}
                      onChange={(e) =>
                        setSchemeRubric((r) => ({
                          ...r,
                          independentOriginality: Math.max(0, Number(e.target.value)),
                        }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-blue-200 font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Transparent Deduction Policy */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="font-bold text-slate-900">
                  Compilation &amp; Copy-Paste Deduction Policy
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={schemePolicy.countCompilationAttempts}
                      onChange={(e) =>
                        setSchemePolicy((p) => ({
                          ...p,
                          countCompilationAttempts: e.target.checked,
                        }))
                      }
                    />
                    <span>Track Compilation Attempts (Analytics)</span>
                  </label>
                  <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={schemePolicy.penalizeCompilationRetries}
                      onChange={(e) =>
                        setSchemePolicy((p) => ({
                          ...p,
                          penalizeCompilationRetries: e.target.checked,
                        }))
                      }
                    />
                    <span>Deduct Marks on Excess Compilation Retries</span>
                  </label>
                  <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={schemePolicy.restrictCopyPaste}
                      onChange={(e) =>
                        setSchemePolicy((p) => ({ ...p, restrictCopyPaste: e.target.checked }))
                      }
                    />
                    <span>Restrict &amp; Penalize Copy-Paste</span>
                  </label>
                  <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={schemePolicy.allowFacultyException}
                      onChange={(e) =>
                        setSchemePolicy((p) => ({ ...p, allowFacultyException: e.target.checked }))
                      }
                    />
                    <span>Allow Faculty Exception / Waiver</span>
                  </label>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="text-[11px] font-medium text-slate-600 block mb-1">
                      Free Paste Warnings
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={schemePolicy.freePasteAttempts}
                      onChange={(e) =>
                        setSchemePolicy((p) => ({
                          ...p,
                          freePasteAttempts: Math.max(0, Number(e.target.value)),
                        }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-slate-600 block mb-1">
                      Paste Penalty / Extra
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={0.5}
                      value={schemePolicy.pastePenaltyPerExtra}
                      onChange={(e) =>
                        setSchemePolicy((p) => ({
                          ...p,
                          pastePenaltyPerExtra: Math.max(0, Number(e.target.value)),
                        }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-slate-600 block mb-1">
                      Max Paste Deduction Cap
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={0.5}
                      value={schemePolicy.maxPasteDeduction}
                      onChange={(e) =>
                        setSchemePolicy((p) => ({
                          ...p,
                          maxPasteDeduction: Math.max(0, Number(e.target.value)),
                        }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 font-mono"
                    />
                  </div>
                </div>

                {schemePolicy.penalizeCompilationRetries && (
                  <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-slate-200">
                    <div>
                      <label className="text-[11px] font-medium text-slate-600 block mb-1">
                        Free Compiles
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={schemePolicy.freeCompilationAttempts}
                        onChange={(e) =>
                          setSchemePolicy((p) => ({
                            ...p,
                            freeCompilationAttempts: Math.max(1, Number(e.target.value)),
                          }))
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-slate-600 block mb-1">
                        Compile Penalty / Extra
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={0.5}
                        value={schemePolicy.compilationPenaltyPerExtra}
                        onChange={(e) =>
                          setSchemePolicy((p) => ({
                            ...p,
                            compilationPenaltyPerExtra: Math.max(0, Number(e.target.value)),
                          }))
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-slate-600 block mb-1">
                        Max Compile Deduction
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={0.5}
                        value={schemePolicy.maxCompilationDeduction}
                        onChange={(e) =>
                          setSchemePolicy((p) => ({
                            ...p,
                            maxCompilationDeduction: Math.max(0, Number(e.target.value)),
                          }))
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 font-mono"
                      />
                    </div>
                  </div>
                )}
              </div>

              {!editingSchemeId && (
                <label className="flex items-center gap-2 text-slate-700 font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activateOnCreate}
                    onChange={(e) => setActivateOnCreate(e.target.checked)}
                  />
                  <span>Activate this scheme immediately upon creation</span>
                </label>
              )}
            </div>

            <div className="p-4 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSchemeForm(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingScheme}
                className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold disabled:opacity-50"
              >
                {isSavingScheme ? 'Saving...' : editingSchemeId ? 'Save Scheme Changes' : 'Create Scheme'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: ADD / EDIT SUBJECT ==================== */}
      {showSubjectForm && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveSubject}
            className="bg-white border border-slate-200 rounded-2xl w-full max-w-md p-5 space-y-4 shadow-xl text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {editingSubjectId ? 'Edit Subject' : 'Add Subject to Scheme'}
              </h3>
              <button
                type="button"
                onClick={() => setShowSubjectForm(false)}
                className="p-1 rounded hover:bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Subject Code</label>
                <input
                  type="text"
                  required
                  value={subjCode}
                  onChange={(e) => setSubjCode(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 font-mono"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Semester</label>
                <select
                  value={subjSem}
                  onChange={(e) => setSubjSem(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 font-mono"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                    <option key={s} value={s}>
                      Sem {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Subject Name</label>
              <input
                type="text"
                required
                value={subjName}
                onChange={(e) => setSubjName(e.target.value)}
                placeholder="e.g. Full-Stack & Cloud Engineering Lab"
                className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Department</label>
                <input
                  type="text"
                  value={subjDept}
                  onChange={(e) => setSubjDept(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Credits</label>
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={subjCredits}
                  onChange={(e) => setSubjCredits(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 font-mono"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowSubjectForm(false)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 text-slate-700 font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold"
              >
                Save Subject
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: CREATE / EDIT LAB PROGRAM ==================== */}
      {showExpForm && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveExp}
            className="bg-white border border-slate-200 rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden shadow-xl text-xs"
          >
            <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h3 className="text-sm font-bold text-slate-900">
                {editingExpId ? 'Edit Lab Program' : 'Create Lab Program & Test Cases'}
              </h3>
              <button
                type="button"
                onClick={() => setShowExpForm(false)}
                className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Subject</label>
                  <select
                    value={expSubjectCode}
                    onChange={(e) => setExpSubjectCode(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 font-mono"
                  >
                    {subjects.map((sub) => (
                      <option key={sub.id} value={sub.code}>
                        {sub.code} ({sub.name})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Experiment #</label>
                  <input
                    type="number"
                    min={1}
                    value={expNumber}
                    onChange={(e) => setExpNumber(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 font-mono"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Language</label>
                  <select
                    value={expLang}
                    onChange={(e) => setExpLang(e.target.value as SupportedLanguage)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 font-mono"
                  >
                    <option value="python">Python 3.11</option>
                    <option value="c">C (GCC)</option>
                    <option value="java">Java 17</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Difficulty</label>
                  <select
                    value={expDifficulty}
                    onChange={(e) => setExpDifficulty(e.target.value as 'Easy' | 'Medium' | 'Hard')}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200"
                  >
                    <option value="Easy">Easy</option>
                    <option value="Medium">Medium</option>
                    <option value="Hard">Hard</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Program Title</label>
                <input
                  type="text"
                  required
                  value={expTitle}
                  onChange={(e) => setExpTitle(e.target.value)}
                  placeholder="e.g. Binary Search & Complexity Analyzer"
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 font-semibold"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Problem Statement</label>
                <textarea
                  rows={3}
                  required
                  value={expStatement}
                  onChange={(e) => setExpStatement(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Input Format</label>
                  <input
                    type="text"
                    value={expInputFmt}
                    onChange={(e) => setExpInputFmt(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Output Format</label>
                  <input
                    type="text"
                    value={expOutputFmt}
                    onChange={(e) => setExpOutputFmt(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Starter Code</label>
                <textarea
                  rows={4}
                  value={expStarterCode}
                  onChange={(e) => setExpStarterCode(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 text-slate-100 font-mono text-[11px]"
                />
              </div>

              {/* Multi-Test-Case Builder */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">
                    Test Cases ({expTestCases.length}) — Normal, Boundary &amp; Hidden Cases
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setExpTestCases((prev) => [
                        ...prev,
                        {
                          id: `tc-${Date.now()}-${prev.length + 1}`,
                          input: '',
                          expectedOutput: '',
                          isHidden: prev.length >= 1,
                          explanation: '',
                        },
                      ])
                    }
                    className="px-2.5 py-1 rounded-lg bg-blue-600 text-white text-[11px] font-semibold flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add Test Case</span>
                  </button>
                </div>

                <div className="space-y-2.5">
                  {expTestCases.map((tc, idx) => (
                    <div
                      key={tc.id}
                      className="p-3 rounded-lg bg-white border border-slate-200 grid grid-cols-1 sm:grid-cols-12 gap-2 items-start"
                    >
                      <div className="sm:col-span-4">
                        <label className="text-[10px] font-mono text-slate-500 block mb-0.5">
                          TC #{idx + 1} Input (STDIN)
                        </label>
                        <textarea
                          rows={2}
                          value={tc.input}
                          onChange={(e) =>
                            setExpTestCases((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, input: e.target.value } : item
                              )
                            )
                          }
                          className="w-full px-2 py-1 rounded border border-slate-200 font-mono text-[11px]"
                        />
                      </div>
                      <div className="sm:col-span-5">
                        <label className="text-[10px] font-mono text-slate-500 block mb-0.5">
                          Expected Output (STDOUT)
                        </label>
                        <textarea
                          rows={2}
                          value={tc.expectedOutput}
                          onChange={(e) =>
                            setExpTestCases((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, expectedOutput: e.target.value } : item
                              )
                            )
                          }
                          className="w-full px-2 py-1 rounded border border-slate-200 font-mono text-[11px]"
                        />
                      </div>
                      <div className="sm:col-span-3 flex flex-col gap-1.5 pt-3">
                        <label className="flex items-center gap-1.5 text-[11px] text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={tc.isHidden}
                            onChange={(e) =>
                              setExpTestCases((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, isHidden: e.target.checked } : item
                                )
                              )
                            }
                          />
                          <span>Hidden Test Case</span>
                        </label>
                        {expTestCases.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpTestCases((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="text-[11px] text-rose-600 hover:underline text-left"
                          >
                            Remove Case
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Optional Per-Program Rubric Override */}
              <div className="p-3.5 rounded-xl bg-[#f4f8ff] border border-blue-200 space-y-2">
                <label className="flex items-center gap-2 font-semibold text-slate-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={overrideProgramRubric}
                    onChange={(e) => setOverrideProgramRubric(e.target.checked)}
                  />
                  <span>Override 5-Component Conduction Rubric for this Lab Program</span>
                </label>
                {overrideProgramRubric && (
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1">
                    {(
                      [
                        ['compilationAndExecution', 'Compile & Exec'],
                        ['testCaseVerification', 'Test Cases'],
                        ['logicalImplementation', 'Logic'],
                        ['programCompleteness', 'Completeness'],
                        ['independentOriginality', 'Originality'],
                      ] as const
                    ).map(([key, label]) => (
                      <div key={key}>
                        <label className="text-[10px] font-medium text-slate-600 block mb-0.5">
                          {label}
                        </label>
                        <input
                          type="number"
                          min={0}
                          step={0.5}
                          value={expRubric[key]}
                          onChange={(e) =>
                            setExpRubric((r) => ({ ...r, [key]: Math.max(0, Number(e.target.value)) }))
                          }
                          className="w-full px-2 py-1 rounded bg-white border border-blue-200 font-mono"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="p-4 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowExpForm(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 bg-white font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold"
              >
                Save Lab Program
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
