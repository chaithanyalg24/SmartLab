import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Quiz, QuizAttempt } from '../../types';
import { COLLEGE_CONFIG } from '../../constants/college';
import {
  calculateQuizMarksOutOf5,
  calculateVivaMarksOutOf5,
} from '../../services/marksEvaluationService';
import {
  ClipboardList,
  Clock,
  CheckCircle2,
  Award,
  Play,
  ArrowRight,
  BookOpen,
  AlertCircle,
  Eye,
  X,
  XCircle,
  Lock,
} from 'lucide-react';

export const StudentQuizzes: React.FC = () => {
  const {
    currentUser,
    quizzes,
    quizAttempts,
    labSessions,
    experimentEvaluations,
    quizVivaMarks,
    fetchQuizVivaMarks,
    submitQuizAttempt,
    canStudentExecute,
  } = useApp();

  useEffect(() => {
    void fetchQuizVivaMarks();
  }, [currentUser?.id]);

  const studentSemester = currentUser?.semester || currentUser?.currentSemester || 5;
  const studentBatch = currentUser?.batch || 'Batch A';

  const resolveExperimentActivityMode = (experimentId?: string): 'quiz' | 'viva' => {
    const matchingSessions = labSessions.filter(
      (ls) =>
        !ls.isMakeup &&
        ls.semesterNumber === studentSemester &&
        ls.batch === studentBatch &&
        (!experimentId || ls.experimentId === experimentId)
    );
    const preferredSession =
      matchingSessions.find((ls) => ls.status === 'ongoing') || matchingSessions[0];
    if (preferredSession?.evaluationActivityType) {
      return preferredSession.evaluationActivityType;
    }
    if (experimentId && currentUser?.id) {
      const matchedEval = experimentEvaluations.find(
        (ev) => ev.studentId === currentUser.id && ev.experimentId === experimentId
      );
      if (matchedEval?.selectedActivityType) {
        return matchedEval.selectedActivityType;
      }
    }
    return 'quiz';
  };

  const eligibleQuizzes = quizzes.filter((q) => {
    const semOk = q.semesterNumber === studentSemester;
    const batchOk = q.batch === 'All Batches' || q.batch === studentBatch;
    const publishedOk = q.status !== 'draft';
    const resolvedType = q.assessmentType === 'viva' ? 'viva' : 'quiz';
    const activeMode = resolveExperimentActivityMode(q.experimentId);
    return semOk && batchOk && publishedOk && (resolvedType === 'quiz' || resolvedType === activeMode);
  });

  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [recentOutcome, setRecentOutcome] = useState<{
    attempt: QuizAttempt;
    assessmentType: 'quiz' | 'viva';
    quizTitle: string;
  } | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [reviewingQuizId, setReviewingQuizId] = useState<string | null>(null);

  // Refs prevent stale closures inside the countdown interval
  const activeQuizRef = useRef<Quiz | null>(null);
  const answersRef = useRef<Record<string, number>>({});
  const secondsLeftRef = useRef<number>(0);

  activeQuizRef.current = activeQuiz;
  answersRef.current = answers;
  secondsLeftRef.current = secondsLeft;

  const submitCurrentAssessment = async () => {
    const targetQuiz = activeQuizRef.current;
    if (!targetQuiz || isSubmitting) return;
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const totalSeconds = targetQuiz.durationMinutes * 60;
      const elapsedMinutes = Math.max(
        1,
        Math.round((totalSeconds - secondsLeftRef.current) / 60)
      );
      const attempt = await submitQuizAttempt(
        targetQuiz.id,
        answersRef.current,
        elapsedMinutes
      );
      if (attempt) {
        setRecentOutcome({
          attempt,
          assessmentType: targetQuiz.assessmentType === 'viva' ? 'viva' : 'quiz',
          quizTitle: targetQuiz.title,
        });
        setActiveQuiz(null);
      } else {
        setSubmitError(
          'Unable to submit assessment. It may already have been submitted or closed by faculty.'
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  useEffect(() => {
    if (!activeQuiz) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          void submitCurrentAssessment();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [activeQuiz?.id]);

  const handleStartQuiz = (quiz: Quiz) => {
    setActiveQuiz(quiz);
    setAnswers({});
    setSecondsLeft(quiz.durationMinutes * 60);
    setRecentOutcome(null);
    setSubmitError(null);
  };

  const formatTimer = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  // Interactive Quiz / Viva Taking View
  if (activeQuiz) {
    const answeredCount = Object.keys(answers).length;
    const isViva = activeQuiz.assessmentType === 'viva';
    return (
      <div className="p-6 max-w-4xl mx-auto space-y-6">
        <div className="bg-white border border-blue-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 sticky top-2 z-10 shadow-xl">
          <div>
            <div className="flex items-center gap-2 mb-0.5">
              <span
                className={`px-2 py-0.5 rounded border text-[10px] font-mono font-bold uppercase ${
                  isViva
                    ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                    : 'bg-blue-50 text-blue-700 border-blue-200'
                }`}
              >
                {isViva ? 'VIVA ASSESSMENT (/5)' : 'QUIZ ASSESSMENT (/5)'}
              </span>
              <span className="text-[11px] font-mono text-blue-700">
                {activeQuiz.subjectCode} · Semester {activeQuiz.semesterNumber} ({activeQuiz.batch})
              </span>
            </div>
            <h2 className="text-base font-bold text-slate-900">{activeQuiz.title}</h2>
          </div>

          <div className="flex items-center gap-3">
            <div className="px-3 py-1.5 rounded-lg bg-blue-50/60 border border-blue-200 font-mono text-xs text-blue-700 tabular-nums">
              {answeredCount}/{activeQuiz.questions.length} Answered
            </div>
            <div
              className={`px-3 py-1.5 rounded-lg border font-mono text-xs font-bold flex items-center gap-1.5 tabular-nums ${
                secondsLeft < 60
                  ? 'bg-rose-50 border-rose-300 text-rose-700 animate-pulse'
                  : 'bg-emerald-50 border-emerald-300 text-emerald-700'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>{formatTimer(secondsLeft)}</span>
            </div>
          </div>
        </div>

        {submitError && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
            {submitError}
          </div>
        )}

        <div className="space-y-4">
          {activeQuiz.questions.map((q, idx) => (
            <div key={q.id} className="bg-white border border-blue-100 rounded-xl p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-sm font-semibold text-slate-900">
                  <span className="text-blue-600 font-mono mr-2">Q{idx + 1}.</span>
                  {q.questionText}
                </h3>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-blue-50/60 text-emerald-600 border border-blue-100 shrink-0">
                  {q.marks} Marks
                </span>
              </div>

              {q.codeSnippet && (
                <pre className="p-3 rounded-lg bg-blue-50/60 border border-blue-100 text-xs font-mono text-blue-700 overflow-x-auto">
                  {q.codeSnippet}
                </pre>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                {q.options.map((opt, optIdx) => {
                  const isSelected = answers[q.id] === optIdx;
                  return (
                    <button
                      key={optIdx}
                      type="button"
                      onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                      className={`p-3 rounded-lg border text-left text-xs transition-all flex items-center gap-2.5 ${
                        isSelected
                          ? 'bg-blue-50 border-blue-400 text-blue-900 font-semibold'
                          : 'bg-[#f4f8ff] border-blue-100 text-slate-700 hover:border-blue-200'
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-mono font-bold border shrink-0 ${
                          isSelected
                            ? 'bg-blue-600 border-blue-400 text-white'
                            : 'bg-blue-50/60 border-blue-200 text-slate-600'
                        }`}
                      >
                        {String.fromCharCode(65 + optIdx)}
                      </span>
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            onClick={() => setActiveQuiz(null)}
            className="px-4 py-2 rounded-lg bg-blue-100 hover:bg-blue-200 text-slate-700 text-xs font-semibold"
          >
            Exit Without Submitting
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => void submitCurrentAssessment()}
            className="px-6 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-2 shadow-lg shadow-blue-600/20 disabled:opacity-60"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {isSubmitting
                ? 'Grading...'
                : isViva
                ? 'Submit Viva Answers'
                : 'Submit Quiz Answers'}
            </span>
          </button>
        </div>
      </div>
    );
  }

  const reviewedQuiz = reviewingQuizId
    ? quizzes.find((q) => q.id === reviewingQuizId) || null
    : null;
  const reviewedAttempt = reviewedQuiz
    ? quizAttempts.find((a) => a.quizId === reviewedQuiz.id && a.studentId === currentUser?.id) ||
      null
    : null;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header + Faculty-Controlled Mode Notice */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-blue-600" />
            <span>Laboratory Quizzes &amp; Viva Assessments</span>
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            {COLLEGE_CONFIG.name} · Semester {studentSemester} · {studentBatch} · Auto-synced to /5 Viva or Quiz internal marks
          </p>
        </div>

        <div className="inline-flex items-center gap-2 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-700 self-start sm:self-auto">
          <Lock className="w-3.5 h-3.5 text-blue-600 shrink-0" />
          <span>Mode (Viva / Quiz · 5 Marks) controlled by Faculty per session</span>
        </div>
      </div>

      {/* Instant Graded Feedback Banner */}
      {recentOutcome && (
        <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-300 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Award className="w-8 h-8 text-emerald-600 shrink-0" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {recentOutcome.assessmentType === 'viva'
                  ? 'Viva Submitted & Auto-Graded!'
                  : 'Quiz Submitted & Auto-Graded!'}{' '}
                ({recentOutcome.quizTitle})
              </h3>
              <p className="text-xs text-emerald-700 mt-0.5 tabular-nums">
                You scored{' '}
                <span className="font-bold">
                  {recentOutcome.attempt.score} / {recentOutcome.attempt.totalMarks}
                </span>{' '}
                (
                {recentOutcome.assessmentType === 'viva'
                  ? `${calculateVivaMarksOutOf5(
                      recentOutcome.attempt.score,
                      recentOutcome.attempt.totalMarks
                    )} / 5 Internal Viva Marks`
                  : `${calculateQuizMarksOutOf5(
                      recentOutcome.attempt.score,
                      recentOutcome.attempt.totalMarks
                    )} / 5 Internal Quiz Marks`}
                ) in {recentOutcome.attempt.timeTakenMinutes} minute(s).
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 self-start sm:self-center">
            <button
              type="button"
              onClick={() => setReviewingQuizId(recentOutcome.attempt.quizId)}
              className="px-3 py-1.5 rounded-lg bg-white border border-emerald-300 text-emerald-800 text-xs font-semibold hover:bg-emerald-100"
            >
              Review Answers
            </button>
            <button
              type="button"
              onClick={() => setRecentOutcome(null)}
              className="text-xs text-slate-700 hover:text-slate-900 underline"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Available Quizzes & Viva Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {eligibleQuizzes.length === 0 ? (
          <div className="col-span-full bg-white border border-blue-100 rounded-xl p-10 text-center space-y-2">
            <AlertCircle className="w-7 h-7 text-slate-500 mx-auto" />
            <p className="text-xs text-slate-600">
              No active faculty-assigned Viva or Quiz assessments are currently published for Semester {studentSemester} ({studentBatch}).
            </p>
          </div>
        ) : (
          eligibleQuizzes.map((quiz) => {
            const myAttempt = quizAttempts.find(
              (a) => a.quizId === quiz.id && a.studentId === currentUser?.id
            );
            const isViva = quiz.assessmentType === 'viva';
            const scaledText = myAttempt
              ? isViva
                ? `${calculateVivaMarksOutOf5(myAttempt.score, myAttempt.totalMarks)}/5 Viva`
                : `${calculateQuizMarksOutOf5(myAttempt.score, myAttempt.totalMarks)}/5 Quiz`
              : null;

            const hasOngoingMakeup = quiz.experimentId
              ? labSessions.some(
                  (ls) =>
                    ls.isMakeup &&
                    ls.status === 'ongoing' &&
                    ls.experimentId === quiz.experimentId &&
                    Boolean(currentUser?.id && ls.allowedStudentIds?.includes(currentUser.id))
                )
              : false;
            const matchingRegSession = quiz.experimentId
              ? labSessions.find(
                  (ls) =>
                    !ls.isMakeup &&
                    ls.semesterNumber === studentSemester &&
                    ls.batch === studentBatch &&
                    ls.experimentId === quiz.experimentId
                )
              : undefined;
            const quizAbsentBlocked =
              !hasOngoingMakeup &&
              Boolean(
                matchingRegSession &&
                  canStudentExecute(currentUser, matchingRegSession.id).isAbsentBlocked
              );

            return (
              <div
                key={quiz.id}
                className="bg-white border border-blue-100 rounded-xl p-5 flex flex-col justify-between gap-4 shadow-md"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-mono font-bold">
                      {quiz.subjectCode} · {quiz.batch}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-mono font-bold uppercase ${
                          isViva
                            ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                            : 'bg-blue-50 text-blue-700 border-blue-200'
                        }`}
                      >
                        {isViva ? 'VIVA /5' : 'QUIZ /5'}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-mono font-bold uppercase ${
                          quizAbsentBlocked
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : myAttempt
                            ? 'bg-blue-50 text-blue-700 border-blue-200'
                            : quiz.status === 'active'
                            ? 'bg-emerald-50 text-emerald-600 border-emerald-200'
                            : 'bg-blue-100 text-slate-600 border-blue-200'
                        }`}
                      >
                        {quizAbsentBlocked ? 'Absent Locked' : myAttempt ? 'Completed' : quiz.status}
                      </span>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-slate-900 leading-snug">{quiz.title}</h3>
                    <p className="text-[11px] text-slate-600 mt-0.5 flex items-center gap-1">
                      <BookOpen className="w-3 h-3 text-blue-600" />
                      <span>{quiz.subjectName}</span>
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-2 p-2.5 rounded-lg bg-blue-50/60 border border-blue-100 text-center font-mono">
                    <div>
                      <span className="text-[10px] text-slate-500 block">Questions</span>
                      <span className="text-xs font-bold text-slate-900">{quiz.questions.length}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 block">Duration</span>
                      <span className="text-xs font-bold text-blue-600">{quiz.durationMinutes}m</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 block">Max Marks</span>
                      <span className="text-xs font-bold text-emerald-600">{quiz.totalMarks}</span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-blue-100 flex items-center justify-between gap-2">
                  {quizAbsentBlocked ? (
                    <button
                      type="button"
                      disabled
                      className="w-full py-2 px-4 rounded-lg bg-rose-100 border border-rose-300 text-rose-800 text-xs font-bold flex items-center justify-center gap-2 cursor-not-allowed"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Access Denied (Marked Absent)</span>
                    </button>
                  ) : myAttempt ? (
                    <div className="w-full flex items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-mono font-bold text-emerald-600 tabular-nums block">
                          {myAttempt.score} / {myAttempt.totalMarks} ({scaledText})
                        </span>
                        <span className="text-[10px] text-slate-500 font-mono tabular-nums">
                          {myAttempt.timeTakenMinutes} min taken
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setReviewingQuizId(quiz.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-semibold flex items-center gap-1 shrink-0"
                      >
                        <Eye className="w-3.5 h-3.5 text-blue-600" />
                        <span>Review</span>
                      </button>
                    </div>
                  ) : quiz.status === 'active' ? (
                    <button
                      type="button"
                      onClick={() => handleStartQuiz(quiz)}
                      className="w-full py-2 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>{isViva ? 'Start Viva' : 'Start Quiz'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <span className="text-xs text-slate-500 font-mono">
                      {isViva ? 'Viva Closed by Faculty' : 'Quiz Closed by Faculty'}
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* My Quiz & Viva Combined Marks Summary */}
      {(() => {
        const myMarks = quizVivaMarks.filter((m) => m.studentId === currentUser?.id);
        return (
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  My Quiz &amp; Viva Marks Summary
                </h2>
                <p className="text-xs text-slate-600">
                  Automatic quiz marks combined with faculty-entered manual viva marks
                </p>
              </div>
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                {myMarks.length} record{myMarks.length === 1 ? '' : 's'}
              </span>
            </div>

            {myMarks.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                Complete a published quiz or wait for your faculty to enter viva marks to see your combined total here.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-mono text-slate-600">
                      <th className="py-2.5 px-4 font-semibold">Subject</th>
                      <th className="py-2.5 px-4 font-semibold">Quiz / Assessment</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Quiz (Auto)</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Viva (Manual)</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Total Marks</th>
                      <th className="py-2.5 px-4 font-semibold">Faculty</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {myMarks.map((rec) => (
                      <tr key={rec.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4 font-mono font-semibold text-blue-700">
                          {rec.subjectCode}
                        </td>
                        <td className="py-2.5 px-4 font-medium text-slate-900">
                          {rec.quizTitle}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-700 font-semibold">
                          {rec.quizMarks} / {rec.quizMaxMarks}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-indigo-700 font-semibold">
                          {rec.vivaMarks} / {rec.vivaMaxMarks}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums font-bold text-slate-900">
                          {rec.totalMarks} / {rec.quizMaxMarks + rec.vivaMaxMarks}
                        </td>
                        <td className="py-2.5 px-4 text-slate-600">{rec.facultyName}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        );
      })()}

      {/* Answer & Explanation Review Modal */}
      {reviewedQuiz && reviewedAttempt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">{reviewedQuiz.title} — Answer Review</h2>
                <p className="text-xs text-slate-600 font-mono mt-0.5 tabular-nums">
                  Score: {reviewedAttempt.score}/{reviewedAttempt.totalMarks} ·{' '}
                  {reviewedQuiz.assessmentType === 'viva'
                    ? `${calculateVivaMarksOutOf5(reviewedAttempt.score, reviewedAttempt.totalMarks)}/5 Internal Viva Marks`
                    : `${calculateQuizMarksOutOf5(reviewedAttempt.score, reviewedAttempt.totalMarks)}/5 Internal Quiz Marks`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewingQuizId(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              {reviewedQuiz.questions.map((q, idx) => {
                const chosen = reviewedAttempt.answers[q.id];
                const isCorrect = chosen === q.correctOptionIndex;
                return (
                  <div
                    key={q.id}
                    className={`p-4 rounded-xl border space-y-2.5 ${
                      isCorrect ? 'bg-emerald-50/40 border-emerald-200' : 'bg-rose-50/40 border-rose-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold text-slate-900">
                        Q{idx + 1}. {q.questionText}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-mono text-[10px] font-bold shrink-0 ${
                          isCorrect ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {isCorrect ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                        {isCorrect ? `+${q.marks}` : `0/${q.marks}`}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {q.options.map((opt, optIdx) => {
                        const isAnswer = optIdx === q.correctOptionIndex;
                        const wasChosen = optIdx === chosen;
                        return (
                          <div
                            key={optIdx}
                            className={`px-3 py-2 rounded-lg border text-xs flex items-center justify-between ${
                              isAnswer
                                ? 'bg-emerald-100/70 border-emerald-300 text-emerald-900 font-semibold'
                                : wasChosen
                                ? 'bg-rose-100/70 border-rose-300 text-rose-900 font-semibold'
                                : 'bg-white border-slate-200 text-slate-600'
                            }`}
                          >
                            <span>
                              {String.fromCharCode(65 + optIdx)}. {opt}
                            </span>
                            {isAnswer && <span className="text-[10px] font-mono">Correct</span>}
                            {!isAnswer && wasChosen && <span className="text-[10px] font-mono">Your Pick</span>}
                          </div>
                        );
                      })}
                    </div>

                    {q.explanation && (
                      <p className="text-[11px] text-slate-700 bg-white border border-slate-200 rounded-lg px-3 py-2">
                        <strong>Explanation:</strong> {q.explanation}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

