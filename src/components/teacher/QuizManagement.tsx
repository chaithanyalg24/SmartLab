import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { BatchName, Quiz, QuizQuestion } from '../../types';
import { COLLEGE_CONFIG } from '../../constants/college';
import {
  ClipboardList,
  Plus,
  CheckCircle2,
  Users,
  Trash2,
  Eye,
  Lock,
  PlayCircle,
  FileEdit,
  Award,
  X,
  FileText,
  Wand2,
  AlertTriangle,
} from 'lucide-react';
import { isQuizForTeacher } from '../../utils/facultyScope';
import {
  parseWordDocumentQuizText,
  SAMPLE_WORD_QUIZ_TEMPLATE,
} from '../../utils/wordQuizParser';

export const QuizManagement: React.FC = () => {
  const { currentUser, quizzes, quizAttempts, subjects, experiments, createQuiz, toggleQuizStatus } = useApp();

  const assignedBatches = useMemo(
    () => currentUser?.assignedBatches || [],
    [currentUser?.assignedBatches]
  );

  const [scopeMode, setScopeMode] = useState<'mine' | 'all'>('mine');
  const [typeFilter, setTypeFilter] = useState<'all' | 'quiz' | 'viva'>('all');
  const [filterSemester, setFilterSemester] = useState<number | 'all'>('all');
  const [filterBatch, setFilterBatch] = useState<string>('all');
  const [selectedQuizForResults, setSelectedQuizForResults] = useState<Quiz | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Create Quiz / Viva Form State
  const [title, setTitle] = useState('');
  const [assessmentType, setAssessmentType] = useState<'quiz' | 'viva'>('quiz');
  const [semesterNumber, setSemesterNumber] = useState<number>(assignedBatches[0]?.semester || 5);
  const [batch, setBatch] = useState<BatchName | 'All Batches'>(assignedBatches[0]?.batch || 'Batch A');
  const [subjectId, setSubjectId] = useState<string>(
    assignedBatches[0]?.subjectId || subjects[0]?.id || 'sub-is504'
  );
  const [experimentId, setExperimentId] = useState<string>(experiments[0]?.id || 'exp-01');
  const [durationMinutes, setDurationMinutes] = useState<number>(15);
  const [publishImmediately, setPublishImmediately] = useState<boolean>(true);
  const [questions, setQuestions] = useState<QuizQuestion[]>([
    {
      id: `q-${Date.now()}`,
      questionText: '',
      codeSnippet: '',
      options: ['', '', '', ''],
      correctOptionIndex: 0,
      marks: 5,
      explanation: '',
    },
  ]);

  // Word Document Copy-Paste -> Quiz Template Converter State
  const [showWordConverter, setShowWordConverter] = useState<boolean>(false);
  const [wordRawText, setWordRawText] = useState<string>('');
  const [wordDefaultMarks, setWordDefaultMarks] = useState<number>(5);
  const [wordWarnings, setWordWarnings] = useState<string[]>([]);
  const [wordSuccessBanner, setWordSuccessBanner] = useState<string | null>(null);

  useEffect(() => {
    if (assignedBatches[0]) {
      setSemesterNumber(assignedBatches[0].semester);
      setBatch(assignedBatches[0].batch);
      setSubjectId(assignedBatches[0].subjectId);
    }
  }, [currentUser?.id]);

  const myQuizzesCount = quizzes.filter((q) => isQuizForTeacher(q, currentUser)).length;

  const filteredQuizzes = quizzes.filter((q) => {
    if (scopeMode === 'mine' && !isQuizForTeacher(q, currentUser)) return false;
    const resolvedType = q.assessmentType === 'viva' ? 'viva' : 'quiz';
    if (typeFilter !== 'all' && resolvedType !== typeFilter) return false;
    const semOk = filterSemester === 'all' || q.semesterNumber === filterSemester;
    const batchOk = filterBatch === 'all' || q.batch === filterBatch;
    return semOk && batchOk;
  });

  const handleAddQuestion = () => {
    setQuestions((prev) => [
      ...prev,
      {
        id: `q-${Date.now()}-${prev.length + 1}`,
        questionText: '',
        codeSnippet: '',
        options: ['', '', '', ''],
        correctOptionIndex: 0,
        marks: 5,
        explanation: '',
      },
    ]);
  };

  const handleRemoveQuestion = (qId: string) => {
    if (questions.length <= 1) return;
    setQuestions((prev) => prev.filter((q) => q.id !== qId));
  };

  const handleQuestionChange = (qId: string, field: keyof QuizQuestion, value: unknown) => {
    setQuestions((prev) =>
      prev.map((q) => (q.id === qId ? { ...q, [field]: value } : q))
    );
  };

  const handleOptionChange = (qId: string, optIdx: number, val: string) => {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.id !== qId) return q;
        const nextOpts = [...q.options];
        nextOpts[optIdx] = val;
        return { ...q, options: nextOpts };
      })
    );
  };

  const handleCreateQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    const validQuestions = questions.filter(
      (q) => q.questionText.trim().length > 0 && q.options.every((o) => o.trim().length > 0)
    );
    if (!title.trim() || validQuestions.length === 0 || isSubmitting) return;

    const chosenSubj =
      subjects.find((s) => s.id === subjectId) ||
      subjects.find((s) => s.semesterNumber === semesterNumber) ||
      subjects[0];

    const totalMarks = validQuestions.reduce((acc, q) => acc + (q.marks || 5), 0);
    const chosenExp = experiments.find((ex) => ex.id === experimentId);

    setIsSubmitting(true);
    try {
      await createQuiz({
        title: title.trim(),
        assessmentType,
        subjectCode: chosenSubj?.code || `IS${semesterNumber}04`,
        subjectName: chosenSubj?.name || 'Information Science Laboratory',
        semesterNumber,
        batch,
        experimentId: chosenExp?.id,
        experimentNumber: chosenExp?.experimentNumber,
        durationMinutes,
        totalMarks,
        status: publishImmediately ? 'active' : 'draft',
        questions: validQuestions.map((q) => ({
          ...q,
          codeSnippet: q.codeSnippet?.trim() ? q.codeSnippet : undefined,
          explanation: q.explanation?.trim() ? q.explanation : undefined,
        })),
      });

      setTitle('');
      setWordRawText('');
      setWordWarnings([]);
      setWordSuccessBanner(null);
      setShowWordConverter(false);
      setQuestions([
        {
          id: `q-${Date.now()}`,
          questionText: '',
          codeSnippet: '',
          options: ['', '', '', ''],
          correctOptionIndex: 0,
          marks: 5,
          explanation: '',
        },
      ]);
      setIsCreateOpen(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConvertWordToTemplate = (mode: 'replace' | 'append') => {
    const parsed = parseWordDocumentQuizText(wordRawText, wordDefaultMarks);
    setWordWarnings(parsed.warnings);
    if (parsed.questions.length === 0) {
      setWordSuccessBanner(null);
      return;
    }
    if (parsed.detectedTitle && !title.trim()) {
      setTitle(parsed.detectedTitle);
    }
    if (mode === 'replace') {
      setQuestions(parsed.questions);
    } else {
      setQuestions((prev) => {
        const cleanedPrev = prev.filter(
          (q) => q.questionText.trim().length > 0 || q.options.some((o) => o.trim().length > 0)
        );
        return [...cleanedPrev, ...parsed.questions];
      });
    }
    setWordSuccessBanner(
      `Converted ${parsed.questions.length} question(s) into the quiz template below. Review or edit any question before publishing.`
    );
  };

  const activeResultsAttempts = selectedQuizForResults
    ? quizAttempts.filter((a) => a.quizId === selectedQuizForResults.id)
    : [];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-blue-600" />
            <span>Quiz &amp; Viva Assessment Management</span>
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            {currentUser?.name} · {COLLEGE_CONFIG.name} · Create batch-wise quizzes or viva assessments (5 Marks; faculty selects active mode per lab session)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-lg bg-white border border-slate-200 p-1">
            <button
              type="button"
              onClick={() => setScopeMode('mine')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                scopeMode === 'mine'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              My Quizzes ({myQuizzesCount})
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
              Department Quizzes ({quizzes.length})
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setShowWordConverter(true);
              setIsCreateOpen(true);
            }}
            className="px-3.5 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold transition-colors flex items-center gap-1.5"
          >
            <FileText className="w-4 h-4 text-indigo-600" />
            <span>Paste Word Doc → Quiz Template</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowWordConverter(false);
              setIsCreateOpen(true);
            }}
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Create New Quiz</span>
          </button>
        </div>
      </div>

      {/* Type, Semester & Batch Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-lg bg-slate-50 border border-slate-200 p-1 gap-0.5">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'quiz', label: 'Quizzes (/5)' },
                { id: 'viva', label: 'Viva (/5)' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTypeFilter(t.id)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                  typeFilter === t.id
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-mono text-slate-600">Semester:</span>
            <div className="flex flex-wrap rounded-lg bg-slate-50 border border-slate-200 p-1 gap-0.5">
              <button
                type="button"
                onClick={() => setFilterSemester('all')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                  filterSemester === 'all'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All
              </button>
              {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                <button
                  key={sem}
                  type="button"
                  onClick={() => setFilterSemester(sem)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                    filterSemester === sem
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Sem {sem}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-mono text-slate-600">Batch:</span>
          <select
            value={filterBatch}
            onChange={(e) => setFilterBatch(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 text-xs font-semibold focus:outline-hidden focus:border-blue-500"
          >
            <option value="all">All Filters</option>
            <option value="All Batches">All Batches</option>
            <option value="Batch A">Batch A</option>
            <option value="Batch B">Batch B</option>
            <option value="Batch C">Batch C</option>
          </select>
        </div>
      </div>

      {/* Quiz Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredQuizzes.length === 0 ? (
          <div className="col-span-full bg-white border border-slate-200 rounded-xl p-10 text-center text-xs text-slate-500">
            No quizzes match the selected scope or filter. Click &ldquo;Create New Quiz&rdquo; to publish one for your batch.
          </div>
        ) : (
          filteredQuizzes.map((quiz) => {
            const attempts = quizAttempts.filter((a) => a.quizId === quiz.id);
            const avgScore =
              attempts.length > 0
                ? Math.round(
                    attempts.reduce((sum, a) => sum + (a.score / a.totalMarks) * 100, 0) /
                      attempts.length
                  )
                : 0;
            const isAuthor =
              quiz.createdById === currentUser?.id || quiz.createdBy === currentUser?.name;

            return (
              <div
                key={quiz.id}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono font-bold text-blue-700">
                      Sem {quiz.semesterNumber} · {quiz.batch}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-mono font-bold uppercase ${
                          quiz.assessmentType === 'viva'
                            ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                            : 'bg-blue-50 text-blue-700 border-blue-200'
                        }`}
                      >
                        {quiz.assessmentType === 'viva' ? 'VIVA (/5)' : 'QUIZ (/5)'}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-mono font-bold uppercase ${
                          quiz.status === 'active'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : quiz.status === 'closed'
                            ? 'bg-slate-100 text-slate-600 border-slate-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}
                      >
                        {quiz.status}
                      </span>
                    </div>
                  </div>

                  <div>
                    <span className="text-[11px] font-mono text-slate-500 block">
                      {quiz.subjectCode} · {isAuthor ? 'Created by you' : `By ${quiz.createdBy}`}
                    </span>
                    <h3 className="text-sm font-bold text-slate-900 leading-snug mt-0.5">{quiz.title}</h3>
                    <p className="text-[11px] text-slate-600 mt-0.5">{quiz.subjectName}</p>
                  </div>

                  <div className="grid grid-cols-3 gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-center font-mono">
                    <div>
                      <span className="text-[10px] text-slate-500 block">Questions</span>
                      <span className="text-xs font-bold text-slate-900 tabular-nums">{quiz.questions.length}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 block">Duration</span>
                      <span className="text-xs font-bold text-blue-600 tabular-nums">{quiz.durationMinutes}m</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 block">Marks</span>
                      <span className="text-xs font-bold text-emerald-600 tabular-nums">{quiz.totalMarks}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-600 font-mono tabular-nums">
                    <span className="flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-blue-600" />
                      {attempts.length} Attempt{attempts.length === 1 ? '' : 's'}
                    </span>
                    <span className="flex items-center gap-1">
                      <Award className="w-3.5 h-3.5 text-amber-600" />
                      Avg: {attempts.length > 0 ? `${avgScore}%` : 'N/A'}
                    </span>
                  </div>
                </div>

                {/* Actions */}
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    onClick={() => setSelectedQuizForResults(quiz)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-semibold flex items-center gap-1.5 transition-colors"
                  >
                    <Eye className="w-3.5 h-3.5 text-blue-600" />
                    <span>View Attempts ({attempts.length})</span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    {quiz.status !== 'active' && (
                      <button
                        type="button"
                        onClick={() => void toggleQuizStatus(quiz.id, 'active')}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold flex items-center gap-1"
                      >
                        <PlayCircle className="w-3.5 h-3.5" />
                        <span>Activate</span>
                      </button>
                    )}
                    {quiz.status === 'active' && (
                      <button
                        type="button"
                        onClick={() => void toggleQuizStatus(quiz.id, 'closed')}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold flex items-center gap-1"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>Close</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Quiz Attempts Modal */}
      {selectedQuizForResults && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-3xl bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900">{selectedQuizForResults.title}</h2>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Semester {selectedQuizForResults.semesterNumber} · {selectedQuizForResults.batch} · Total Marks: {selectedQuizForResults.totalMarks}
                </p>
              </div>
              <button
                onClick={() => setSelectedQuizForResults(null)}
                className="text-slate-600 hover:text-slate-900 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto">
              {activeResultsAttempts.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-600">
                  No student has submitted this quiz yet.
                </div>
              ) : (
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-mono uppercase text-slate-600">
                      <th className="py-2.5 px-3">Student Name</th>
                      <th className="py-2.5 px-3">USN</th>
                      <th className="py-2.5 px-3">Batch</th>
                      <th className="py-2.5 px-3 text-right">Score</th>
                      <th className="py-2.5 px-3 text-right">Time Taken</th>
                      <th className="py-2.5 px-3 text-right">Submitted</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                    {activeResultsAttempts.map((att) => (
                      <tr key={att.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-sans font-semibold text-slate-900">{att.studentName}</td>
                        <td className="py-2.5 px-3 text-blue-600 font-bold">{att.usn}</td>
                        <td className="py-2.5 px-3 text-slate-700">{att.batch}</td>
                        <td className="py-2.5 px-3 text-right font-bold text-emerald-700 tabular-nums">
                          {att.score} / {att.totalMarks}
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-700 tabular-nums">{att.timeTakenMinutes} min</td>
                        <td className="py-2.5 px-3 text-right text-slate-600 tabular-nums">
                          {new Date(att.submittedAt).toLocaleString([], {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create Quiz Modal */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-3xl bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <FileEdit className="w-4 h-4 text-blue-600" />
                <span>Create Batch-Wise Programming Quiz</span>
              </h2>
              <button
                onClick={() => setIsCreateOpen(false)}
                className="text-slate-600 hover:text-slate-900 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateQuiz} className="p-6 space-y-5 overflow-y-auto text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    Assessment Type &amp; Internal Mapping
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setAssessmentType('quiz')}
                      className={`py-2 px-3 rounded-lg border text-xs font-semibold transition-colors ${
                        assessmentType === 'quiz'
                          ? 'bg-blue-600 border-blue-600 text-white'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      Quiz (Maps /5 Marks)
                    </button>
                    <button
                      type="button"
                      onClick={() => setAssessmentType('viva')}
                      className={`py-2 px-3 rounded-lg border text-xs font-semibold transition-colors ${
                        assessmentType === 'viva'
                          ? 'bg-indigo-600 border-indigo-600 text-white'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      Viva (Maps /5 Marks)
                    </button>
                  </div>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Title</label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={
                      assessmentType === 'viva'
                        ? 'e.g. Exp #1 Viva: Complexity & Recurrence'
                        : 'e.g. Lab Quiz 2: Recursion & Backtracking'
                    }
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 focus:outline-hidden focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Semester</label>
                  <select
                    value={semesterNumber}
                    onChange={(e) => setSemesterNumber(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 focus:outline-hidden focus:border-blue-500"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                      <option key={s} value={s}>Semester {s}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Target Batch</label>
                  <select
                    value={batch}
                    onChange={(e) => setBatch(e.target.value as BatchName | 'All Batches')}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 focus:outline-hidden focus:border-blue-500"
                  >
                    <option value="All Batches">All Batches (A, B &amp; C)</option>
                    <option value="Batch A">Batch A</option>
                    <option value="Batch B">Batch B</option>
                    <option value="Batch C">Batch C</option>
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Subject</label>
                  <select
                    value={subjectId}
                    onChange={(e) => setSubjectId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 focus:outline-hidden focus:border-blue-500"
                  >
                    {subjects.map((sub) => (
                      <option key={sub.id} value={sub.id}>
                        {sub.code} — {sub.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    {assessmentType === 'viva'
                      ? 'Linked Lab Experiment (Auto /5 Viva Marks)'
                      : 'Linked Lab Experiment (Auto /5 Quiz Marks)'}
                  </label>
                  <select
                    value={experimentId}
                    onChange={(e) => setExperimentId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 focus:outline-hidden focus:border-blue-500"
                  >
                    {experiments.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        Exp #{ex.experimentNumber} ({ex.subjectCode}) — {ex.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="font-semibold text-slate-700 block mb-1">Duration (Minutes)</label>
                  <input
                    type="number"
                    min={5}
                    max={90}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Math.max(5, Number(e.target.value)))}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 focus:outline-hidden focus:border-blue-500"
                  />
                </div>
              </div>

              {/* Word Document Copy-Paste -> Quiz Template Converter */}
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-indigo-600 shrink-0" />
                    <div>
                      <div className="font-bold text-slate-900">
                        Word Document Copy-Paste → Quiz Template Converter
                      </div>
                      <div className="text-[11px] text-slate-600">
                        Copy questions &amp; options from Microsoft Word and paste below to auto-build the structured quiz template.
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowWordConverter((prev) => !prev)}
                    className="px-2.5 py-1 rounded-md bg-white border border-indigo-200 text-indigo-700 font-semibold text-[11px] hover:bg-indigo-50"
                  >
                    {showWordConverter ? 'Hide Converter' : 'Open Word Paste Converter'}
                  </button>
                </div>

                {showWordConverter && (
                  <div className="space-y-3 pt-2 border-t border-indigo-100">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-mono text-slate-600">
                        Supports 1. / Q1. · A) B) C) D) (vertical or inline) · Answer: B / * · Code: · Explanation:
                      </span>
                      <div className="flex items-center gap-2">
                        <label className="text-[11px] text-slate-600 font-medium">
                          Default Marks/Q:
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={25}
                          value={wordDefaultMarks}
                          onChange={(e) => setWordDefaultMarks(Math.max(1, Number(e.target.value)))}
                          className="w-14 px-2 py-1 rounded bg-white border border-slate-200 text-center font-mono text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setWordRawText(SAMPLE_WORD_QUIZ_TEMPLATE);
                            setWordWarnings([]);
                            setWordSuccessBanner(null);
                          }}
                          className="px-2.5 py-1 rounded-md bg-white border border-slate-200 text-slate-700 font-semibold text-[11px] hover:bg-slate-50"
                        >
                          Load Sample Word Format
                        </button>
                      </div>
                    </div>

                    <textarea
                      rows={7}
                      value={wordRawText}
                      onChange={(e) => setWordRawText(e.target.value)}
                      placeholder={`Paste copied questions from MS Word here...\n\nExample:\n1. Time complexity of Binary Search?\nA) O(n)\nB) O(log n)\nC) O(1)\nD) O(n^2)\nAnswer: B`}
                      className="w-full p-3 rounded-lg bg-white border border-indigo-200 font-mono text-[11px] text-slate-800 focus:outline-hidden focus:border-indigo-500"
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={!wordRawText.trim()}
                          onClick={() => handleConvertWordToTemplate('replace')}
                          className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold flex items-center gap-1.5 disabled:opacity-50"
                        >
                          <Wand2 className="w-3.5 h-3.5" />
                          <span>Convert to Quiz Template (Replace)</span>
                        </button>
                        <button
                          type="button"
                          disabled={!wordRawText.trim()}
                          onClick={() => handleConvertWordToTemplate('append')}
                          className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-indigo-200 text-indigo-700 text-[11px] font-semibold flex items-center gap-1.5 disabled:opacity-50"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Append to Existing Questions</span>
                        </button>
                      </div>
                      {wordRawText.trim() && (
                        <button
                          type="button"
                          onClick={() => {
                            setWordRawText('');
                            setWordWarnings([]);
                            setWordSuccessBanner(null);
                          }}
                          className="text-[11px] text-slate-500 hover:text-slate-800 underline"
                        >
                          Clear Text
                        </button>
                      )}
                    </div>

                    {wordSuccessBanner && (
                      <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>{wordSuccessBanner}</span>
                      </div>
                    )}

                    {wordWarnings.length > 0 && (
                      <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-[11px] space-y-1">
                        <div className="font-semibold flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>Parser Notices ({wordWarnings.length}):</span>
                        </div>
                        <ul className="list-disc pl-5 space-y-0.5">
                          {wordWarnings.map((w, i) => (
                            <li key={i}>{w}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Questions Builder */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 text-xs uppercase tracking-wider font-mono">
                    Quiz Template Questions ({questions.length})
                  </span>
                  <button
                    type="button"
                    onClick={handleAddQuestion}
                    className="px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Question</span>
                  </button>
                </div>

                {questions.map((q, qIdx) => (
                  <div key={q.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-mono font-bold text-blue-600">
                        Question {qIdx + 1}
                      </span>
                      <div className="flex items-center gap-2">
                        <label className="text-[11px] text-slate-600">Marks:</label>
                        <input
                          type="number"
                          min={1}
                          max={25}
                          value={q.marks}
                          onChange={(e) => handleQuestionChange(q.id, 'marks', Math.max(1, Number(e.target.value)))}
                          className="w-14 px-2 py-1 rounded bg-white border border-slate-200 text-slate-800 text-xs text-center"
                        />
                        {questions.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveQuestion(q.id)}
                            className="p-1 text-rose-600 hover:text-rose-700"
                            title="Remove question"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <input
                      type="text"
                      required
                      value={q.questionText}
                      onChange={(e) => handleQuestionChange(q.id, 'questionText', e.target.value)}
                      placeholder="Enter question statement..."
                      className="w-full px-3 py-2 rounded-lg bg-white border border-slate-200 text-slate-800 focus:outline-hidden focus:border-blue-500"
                    />

                    <textarea
                      rows={2}
                      value={q.codeSnippet || ''}
                      onChange={(e) => handleQuestionChange(q.id, 'codeSnippet', e.target.value)}
                      placeholder="Optional code snippet (leave blank if none)..."
                      className="w-full px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-blue-700 font-mono text-[11px] focus:outline-hidden focus:border-blue-500"
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {q.options.map((opt, oIdx) => (
                        <div key={oIdx} className="flex items-center gap-2">
                          <input
                            type="radio"
                            name={`correct-${q.id}`}
                            checked={q.correctOptionIndex === oIdx}
                            onChange={() => handleQuestionChange(q.id, 'correctOptionIndex', oIdx)}
                            className="accent-emerald-500"
                            title="Mark as correct option"
                          />
                          <input
                            type="text"
                            required
                            value={opt}
                            onChange={(e) => handleOptionChange(q.id, oIdx, e.target.value)}
                            placeholder={`Option ${String.fromCharCode(65 + oIdx)}`}
                            className="flex-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-800 text-xs focus:outline-hidden focus:border-blue-500"
                          />
                        </div>
                      ))}
                    </div>

                    <input
                      type="text"
                      value={q.explanation || ''}
                      onChange={(e) => handleQuestionChange(q.id, 'explanation', e.target.value)}
                      placeholder="Optional answer explanation shown after submission..."
                      className="w-full px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 text-[11px]"
                    />
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div>
                  <span className="font-bold text-slate-800 block">Publish Quiz Immediately</span>
                  <span className="text-[11px] text-slate-600">
                    Students in Semester {semesterNumber} ({batch}) will receive a notification and can attempt immediately.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={publishImmediately}
                  onChange={(e) => setPublishImmediately(e.target.checked)}
                  className="w-4 h-4 accent-blue-600"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="px-4 py-2 rounded-lg bg-slate-100 text-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold flex items-center gap-1.5 disabled:opacity-60"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {isSubmitting
                      ? 'Saving...'
                      : publishImmediately
                      ? `Publish ${assessmentType === 'viva' ? 'Viva' : 'Quiz'}`
                      : 'Save as Draft'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
