import React, { useState, useEffect, useRef } from 'react';
import Editor from '@monaco-editor/react';
import { useApp } from '../../context/AppContext';
import {
  ConductionEvaluationReport,
  SupportedLanguage,
  TestCaseResult,
} from '../../types';
import { SUPPORTED_LANGUAGES } from '../../data/mockData';
import { executeCode } from '../../services/judge0Service';
import {
  DEFAULT_DEDUCTION_POLICY,
  DEFAULT_MARKS_DISTRIBUTION,
} from '../../services/marksEvaluationService';
import {
  Play,
  Send,
  RotateCcw,
  Trash2,
  Clock,
  Cpu,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  FileText,
  ShieldAlert,
  ShieldCheck,
  Lock,
  ArrowLeft,
  Terminal,
  Sliders,
  X,
} from 'lucide-react';

interface OnlineCodeEditorProps {
  onOpenJudge0Modal: () => void;
}

export const OnlineCodeEditor: React.FC<OnlineCodeEditorProps> = ({ onOpenJudge0Modal }) => {
  const {
    currentUser,
    labSessions,
    experiments,
    studentLabSessions,
    experimentEvaluations,
    activeLabSessionId,
    setActiveLabSessionId,
    setActiveNavTab,
    trackEditorInteraction,
    flushActivityHeartbeat,
    syncExecutionResult,
    runLabSubmission,
    recordClipboardAttempt,
    updateActiveCode,
    studentLabTimerSeconds,
    handlePasteEvent,
    canStudentExecute,
    setStudentCompiling,
    activeBatchSession,
    activeScheme,
  } = useApp();

  // Find active session
  const currentLabSession =
    labSessions.find((ls) => ls.id === activeLabSessionId) || labSessions[0];

  const [selectedExperimentId, setSelectedExperimentId] = useState<string>(
    currentLabSession?.experimentId || experiments[0]?.id || ''
  );

  // Build accessible predefined question list (Make-up sessions stay pinned to their assigned experiment)
  const availableQuestions = experiments
    .filter((exp) => {
      if (currentLabSession?.isMakeup) {
        return exp.id === currentLabSession.experimentId;
      }
      return true;
    })
    .slice()
    .sort((a, b) => {
      const aPrimary = a.id === currentLabSession?.experimentId ? 0 : 1;
      const bPrimary = b.id === currentLabSession?.experimentId ? 0 : 1;
      if (aPrimary !== bPrimary) return aPrimary - bPrimary;
      const aSub = a.subjectCode === currentLabSession?.subjectCode ? 0 : 1;
      const bSub = b.subjectCode === currentLabSession?.subjectCode ? 0 : 1;
      if (aSub !== bSub) return aSub - bSub;
      return a.experimentNumber - b.experimentNumber;
    });

  const currentExperiment =
    experiments.find((e) => e.id === selectedExperimentId) ||
    experiments.find((e) => e.id === currentLabSession?.experimentId) ||
    availableQuestions[0];

  const currentStudentSession = studentLabSessions.find(
    (s) => s.studentId === currentUser?.id && s.labSessionId === currentLabSession?.id
  );
  const currentExpEvaluation = experimentEvaluations.find(
    (ev) => ev.studentId === currentUser?.id && ev.experimentId === currentExperiment?.id
  );

  const executionGate = canStudentExecute(
    currentUser,
    currentLabSession?.id,
    currentExperiment?.id
  );

  const editorRef = useRef<any>(null);
  const draftCodeMapRef = useRef<Record<string, string>>({});
  const lastInternalClipboardRef = useRef<{ text: string; copiedAt: number } | null>(null);
  const lastBlockedAttemptRef = useRef<{ action: string; at: number }>({ action: '', at: 0 });
  const isCopyPasteRestricted = currentLabSession?.isCopyPasteRestricted ?? true;
  const isCopyPasteRestrictedRef = useRef<boolean>(isCopyPasteRestricted);
  const isStudentRef = useRef<boolean>(currentUser?.role === 'student');
  const currentExperimentIdRef = useRef<string | undefined>(currentExperiment?.id);

  // Student Warning Notification Modal (Academic Integrity Alert)
  const [studentWarningModal, setStudentWarningModal] = useState<{
    isOpen: boolean;
    assignmentName: string;
    linesPasted: number;
    charsPasted: number;
    timestamp: string;
    riskLevel: string;
    similarityScore: number;
  } | null>(null);

  // Problem Question Modal
  const [isProblemModalOpen, setIsProblemModalOpen] = useState(false);

  // Editor states
  const [selectedLanguage, setSelectedLanguage] = useState<SupportedLanguage>(
    currentExperiment?.programmingLanguage ||
      currentLabSession?.programmingLanguage ||
      'python'
  );
  const selectedLanguageRef = useRef<SupportedLanguage>(selectedLanguage);
  const lastActivityAtRef = useRef<number>(Date.now());
  const lastTypingAtRef = useRef<number>(0);
  const accumActiveRef = useRef<number>(0);
  const accumIdleRef = useRef<number>(0);
  const accumTypingRef = useRef<number>(0);

  useEffect(() => {
    isCopyPasteRestrictedRef.current = isCopyPasteRestricted;
    isStudentRef.current = currentUser?.role === 'student';
    currentExperimentIdRef.current = currentExperiment?.id;
    selectedLanguageRef.current = selectedLanguage;
  }, [isCopyPasteRestricted, currentUser?.role, currentExperiment?.id, selectedLanguage]);

  // Real active coding, typing, and idle timer heartbeat (flushes every 15s & on exit)
  useEffect(() => {
    if (currentUser?.role !== 'student' || !executionGate.allowed || !currentLabSession?.id) {
      return;
    }
    const markInteractive = () => {
      lastActivityAtRef.current = Date.now();
    };
    window.addEventListener('mousemove', markInteractive, { passive: true });
    window.addEventListener('mousedown', markInteractive, { passive: true });
    window.addEventListener('keydown', markInteractive, { passive: true });

    const secondTicker = setInterval(() => {
      const now = Date.now();
      if (document.visibilityState === 'hidden') {
        accumIdleRef.current += 1;
        return;
      }
      if (now - lastTypingAtRef.current <= 5000) {
        accumTypingRef.current += 1;
        accumActiveRef.current += 1;
      } else if (now - lastActivityAtRef.current <= 120000) {
        accumActiveRef.current += 1;
      } else {
        accumIdleRef.current += 1;
      }
    }, 1000);

    const flushAccumulated = () => {
      const a = accumActiveRef.current;
      const i = accumIdleRef.current;
      const t = accumTypingRef.current;
      if (a === 0 && i === 0 && t === 0) return;
      accumActiveRef.current = 0;
      accumIdleRef.current = 0;
      accumTypingRef.current = 0;
      const status =
        t > 0 ? 'Typing' : i > a ? 'Idle' : 'Viewing';
      void flushActivityHeartbeat({
        activityStatus: status,
        deltaActiveSeconds: a,
        deltaIdleSeconds: i,
        deltaTypingSeconds: t,
        experimentId: currentExperimentIdRef.current,
        language: selectedLanguageRef.current,
      });
    };

    const flushTicker = setInterval(flushAccumulated, 15000);
    return () => {
      clearInterval(secondTicker);
      clearInterval(flushTicker);
      window.removeEventListener('mousemove', markInteractive);
      window.removeEventListener('mousedown', markInteractive);
      window.removeEventListener('keydown', markInteractive);
      flushAccumulated();
    };
  }, [currentUser?.role, executionGate.allowed, currentLabSession?.id, flushActivityHeartbeat]);

  const [code, setCode] = useState<string>(
    currentStudentSession?.currentCode ||
      currentExperiment?.starterCode ||
      SUPPORTED_LANGUAGES[selectedLanguage].defaultBoilerplate
  );

  // Right Terminal Panel states
  const [stdin, setStdin] = useState<string>('');
  const [stdout, setStdout] = useState<string>('');
  const [stderr, setStderr] = useState<string>('');
  const [compileOutput, setCompileOutput] = useState<string>('');
  const [executionEngineNotice, setExecutionEngineNotice] = useState<string>('');

  // Status & Metrics
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [executionStatus, setExecutionStatus] = useState<string>('Ready');
  const [executionTime, setExecutionTime] = useState<string | null>(null);
  const [memoryUsage, setMemoryUsage] = useState<number | null>(null);
  const [clipboardAlert, setClipboardAlert] = useState<{
    message: string;
    isPenalty: boolean;
    attemptCount: number;
    deductionApplied: number;
  } | null>(null);

  // Right Terminal Tab: 'terminal' | 'testcases'
  const [activeTerminalTab, setActiveTerminalTab] = useState<'terminal' | 'testcases'>('terminal');

  // Submit test cases & intelligent conduction report results
  const [submissionResults, setSubmissionResults] = useState<TestCaseResult[] | null>(null);
  const [conductionReport, setConductionReport] = useState<ConductionEvaluationReport | null>(null);

  const clearEvaluationOutputs = (nextStatus = 'Ready') => {
    setStdout('');
    setStderr('');
    setCompileOutput('');
    setSubmissionResults(null);
    setConductionReport(null);
    setExecutionTime(null);
    setMemoryUsage(null);
    setExecutionStatus(nextStatus);
  };

  const getDraftKey = (expId?: string, lang?: SupportedLanguage) =>
    `${currentUser?.id || 'anon'}::${currentLabSession?.id || 'default'}::${
      expId || currentExperiment?.id || 'none'
    }::${lang || selectedLanguage}`;

  const loadDraftOrTemplate = (
    expId: string,
    lang: SupportedLanguage
  ): string => {
    if (executionGate.isAbsentBlocked) return '';
    const key = getDraftKey(expId, lang);
    if (draftCodeMapRef.current[key] !== undefined) {
      return draftCodeMapRef.current[key];
    }
    const serverExpDraft = currentStudentSession?.draftsByExperiment?.[expId];
    if (serverExpDraft && serverExpDraft.language === lang && serverExpDraft.code) {
      return serverExpDraft.code;
    }
    if (
      expId === currentLabSession?.experimentId &&
      currentStudentSession?.currentCode &&
      lang === currentLabSession.programmingLanguage
    ) {
      return currentStudentSession.currentCode;
    }
    try {
      const savedLocal = localStorage.getItem(`smartlab_draft_${key}`);
      if (savedLocal !== null) return savedLocal;
    } catch {
      // ignore storage errors
    }
    const targetExp = experiments.find((e) => e.id === expId);
    if (targetExp && targetExp.programmingLanguage === lang && targetExp.starterCode) {
      return targetExp.starterCode;
    }
    return SUPPORTED_LANGUAGES[lang].defaultBoilerplate;
  };

  // When lab session switches, reset question & language to that session's assigned experiment
  useEffect(() => {
    if (currentLabSession) {
      setSelectedExperimentId(currentLabSession.experimentId);
      setSelectedLanguage(currentLabSession.programmingLanguage);
      clearEvaluationOutputs('Ready');
    }
  }, [currentLabSession?.id]);

  // Sync draft/starter code and STDIN when selected question or language changes
  useEffect(() => {
    if (!currentExperiment) return;
    if (executionGate.isAbsentBlocked) {
      setCode('');
      setStdin('');
      clearEvaluationOutputs('Absent Locked');
      return;
    }
    const nextCode = loadDraftOrTemplate(currentExperiment.id, selectedLanguage);
    setCode(nextCode);
    setStdin(currentExperiment.testCases?.[0]?.input || '');
  }, [currentExperiment?.id, selectedLanguage, executionGate.isAbsentBlocked]);

  const handleSelectQuestion = (nextExpId: string) => {
    if (executionGate.isAbsentBlocked || nextExpId === currentExperiment?.id) return;
    const targetExp = experiments.find((e) => e.id === nextExpId);
    clearEvaluationOutputs('Ready');
    setActiveTerminalTab('terminal');
    setSelectedExperimentId(nextExpId);
    if (targetExp) {
      setSelectedLanguage(targetExp.programmingLanguage);
    }
  };

  const handleSelectLanguage = (nextLang: SupportedLanguage) => {
    if (executionGate.isAbsentBlocked || nextLang === selectedLanguage) return;
    clearEvaluationOutputs('Ready');
    setSelectedLanguage(nextLang);
  };

  const triggerBlockedClipboard = (action: 'copy' | 'paste' | 'cut') => {
    const now = Date.now();
    if (
      lastBlockedAttemptRef.current.action === action &&
      now - lastBlockedAttemptRef.current.at < 200
    ) {
      return;
    }
    lastBlockedAttemptRef.current = { action, at: now };

    const optimisticNext = (currentExpEvaluation?.pasteAttempts || 0) + 1;
    const optimisticDed = Math.max(0, optimisticNext - 3) * 0.5;
    setClipboardAlert({
      attemptCount: optimisticNext,
      deductionApplied: optimisticDed,
      isPenalty: optimisticNext > 3,
      message:
        optimisticNext <= 3
          ? `Warning ${optimisticNext}/3: ${action.toUpperCase()} is blocked inside Monaco Editor. From the 4th attempt onwards, -0.5 marks will be deducted per attempt.`
          : `Copy-Paste Violation #${optimisticNext}: ${action.toUpperCase()} blocked and -0.5 mark deducted (Total paste deduction: -${optimisticDed} marks).`,
    });

    void recordClipboardAttempt(action, currentExperimentIdRef.current).then((res) => {
      if (res) {
        setClipboardAlert({
          attemptCount: res.attemptCount,
          deductionApplied: res.deductionApplied,
          isPenalty: res.attemptCount > 3,
          message: res.warningText,
        });
      }
      setTimeout(() => setClipboardAlert(null), 6000);
    });
  };

  // Handle Code changes with active tracking & full invalidation of stale evaluation outputs
  const handleEditorChange = (value: string | undefined) => {
    if (executionGate.isAbsentBlocked) return;
    lastTypingAtRef.current = Date.now();
    lastActivityAtRef.current = Date.now();
    const newCode = value || '';
    setCode(newCode);
    const key = getDraftKey(currentExperiment?.id, selectedLanguage);
    draftCodeMapRef.current[key] = newCode;
    try {
      localStorage.setItem(`smartlab_draft_${key}`, newCode);
    } catch {
      // ignore storage errors
    }
    // Single-line edit guard: immediately invalidate stale outputs, errors & test results
    clearEvaluationOutputs('Modified (Re-evaluate)');
    updateActiveCode(newCode, currentExperiment?.id, selectedLanguage);
  };

  // Monaco editor mount handler with strict copy/cut/paste blocking + telemetry logging
  const handleEditorDidMount = (editor: any) => {
    editorRef.current = editor;

    editor.onKeyDown((ev: any) => {
      lastTypingAtRef.current = Date.now();
      lastActivityAtRef.current = Date.now();
      trackEditorInteraction(true, currentExperimentIdRef.current, selectedLanguageRef.current);
      const rawKey = String(ev.browserEvent?.key || '').toLowerCase();
      const hasModifier = Boolean(ev.ctrlKey || ev.metaKey);
      const isCopy = hasModifier && (rawKey === 'c' || rawKey === 'insert');
      const isCut = hasModifier && rawKey === 'x';
      const isPaste = (hasModifier && rawKey === 'v') || (Boolean(ev.shiftKey) && rawKey === 'insert');

      if (isCopy || isCut || isPaste) {
        if (isCopyPasteRestrictedRef.current && isStudentRef.current) {
          ev.preventDefault();
          ev.stopPropagation();
          triggerBlockedClipboard(isPaste ? 'paste' : isCut ? 'cut' : 'copy');
          return;
        }
        if (isCopy || isCut) {
          const selection = editor.getSelection();
          const model = editor.getModel();
          if (selection && model) {
            const selectedText = model.getValueInRange(selection);
            if (selectedText) {
              lastInternalClipboardRef.current = { text: selectedText, copiedAt: Date.now() };
            }
          }
        }
      }
    });

    editor.onDidPaste((e: any) => {
      if (isCopyPasteRestrictedRef.current && isStudentRef.current) {
        // Fallback guard if paste occurred despite key/DOM capture
        editor.trigger('smartlab-guard', 'undo', null);
        triggerBlockedClipboard('paste');
        return;
      }
      const model = editor.getModel();
      if (model && e.range) {
        const pastedContent = model.getValueInRange(e.range);
        const lines = pastedContent.split('\n').length;
        const chars = pastedContent.length;

        const internalClip = lastInternalClipboardRef.current;
        const isInternalPaste =
          Boolean(internalClip) &&
          internalClip!.text === pastedContent &&
          Date.now() - internalClip!.copiedAt < 1000 * 60 * 10;

        void handlePasteEvent(pastedContent, lines, chars, {
          sourceType: isInternalPaste ? 'internal' : 'external',
          experimentId: currentExperimentIdRef.current,
        }).then((comp) => {
          if (comp && comp.isSuspicious && !isInternalPaste) {
            setStudentWarningModal({
              isOpen: true,
              assignmentName: currentLabSession?.experimentName || 'Laboratory Assignment',
              linesPasted: lines,
              charsPasted: chars,
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              riskLevel: comp.riskLevel,
              similarityScore: comp.similarityScore,
            });
          }
        });
      }
    });
  };

  // Keyboard & Clipboard DOM capture listeners around Monaco container
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const keyLower = e.key.toLowerCase();
    const hasMod = e.ctrlKey || e.metaKey;
    const isCopy = hasMod && (keyLower === 'c' || keyLower === 'insert');
    const isCut = hasMod && keyLower === 'x';
    const isPaste = (hasMod && keyLower === 'v') || (e.shiftKey && keyLower === 'insert');

    if (isCopy || isCut || isPaste) {
      if (isCopyPasteRestricted && currentUser?.role === 'student') {
        e.preventDefault();
        e.stopPropagation();
        triggerBlockedClipboard(isPaste ? 'paste' : isCut ? 'cut' : 'copy');
      } else if ((isCopy || isCut) && editorRef.current) {
        const sel = editorRef.current.getSelection();
        const mod = editorRef.current.getModel();
        if (sel && mod) {
          const txt = mod.getValueInRange(sel);
          if (txt) {
            lastInternalClipboardRef.current = { text: txt, copiedAt: Date.now() };
          }
        }
      }
    }
  };

  const handleClipboardCapture = (
    action: 'copy' | 'cut' | 'paste',
    e: React.ClipboardEvent<HTMLDivElement>
  ) => {
    if (isCopyPasteRestricted && currentUser?.role === 'student') {
      e.preventDefault();
      e.stopPropagation();
      triggerBlockedClipboard(action);
    }
  };

  // Test academic integrity paste policy handler
  const triggerTestBulkPaste = async () => {
    const testSnippet = `import java.util.concurrent.Semaphore;

class SharedResource {
    static int count = 0;
    static Semaphore sem = new Semaphore(1);
    
    void modify(String threadName) {
        try {
            System.out.println(threadName + " waiting for lock");
            sem.acquire();
            System.out.println(threadName + " acquired lock");
            for(int i = 0; i < 5; i++) {
                count++;
                System.out.println(threadName + ": " + count);
                Thread.sleep(100);
            }
        } catch(InterruptedException e) {
            e.printStackTrace();
        } finally {
            System.out.println(threadName + " released lock");
            sem.release();
        }
    }
}`;
    const lines = testSnippet.split('\n').length;
    const chars = testSnippet.length;

    const newCode = code + '\n\n' + testSnippet;
    setCode(newCode);
    updateActiveCode(newCode);

    const comp = await handlePasteEvent(testSnippet, lines, chars, {
      sourceType: 'external',
      experimentId: currentExperiment?.id,
    });
    if (comp && comp.isSuspicious) {
      setStudentWarningModal({
        isOpen: true,
        assignmentName: currentLabSession?.experimentName || 'Java Programming Lab',
        linesPasted: lines,
        charsPasted: chars,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        riskLevel: comp.riskLevel,
        similarityScore: comp.similarityScore,
      });
    }
  };

  const formatCountdown = (totalSec: number) => {
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const getTerminalCommand = () => {
    if (selectedLanguage === 'c') return 'gcc main.c -o main && ./main';
    if (selectedLanguage === 'java') return 'javac Main.java && java Main';
    return 'python3 main.py';
  };

  // Clear terminal output
  const handleClearConsoles = () => {
    setStdout('');
    setStderr('');
    setCompileOutput('');
    setExecutionStatus('Ready');
    setExecutionTime(null);
    setMemoryUsage(null);
  };

  // Reset Code
  const handleResetCode = () => {
    if (confirm('Reset code to default experiment template? Unsaved changes will be discarded.')) {
      const defaultCode =
        currentExperiment && currentExperiment.programmingLanguage === selectedLanguage && currentExperiment.starterCode
          ? currentExperiment.starterCode
          : SUPPORTED_LANGUAGES[selectedLanguage].defaultBoilerplate;
      setCode(defaultCode);
      const key = getDraftKey(currentExperiment?.id, selectedLanguage);
      draftCodeMapRef.current[key] = defaultCode;
      try {
        localStorage.setItem(`smartlab_draft_${key}`, defaultCode);
      } catch {
        // ignore storage errors
      }
      clearEvaluationOutputs('Ready');
      updateActiveCode(defaultCode, currentExperiment?.id, selectedLanguage);
    }
  };

  // Run Code against STDIN on backend sandbox (or Judge0 proxy)
  const handleRunCode = async () => {
    if (!executionGate.allowed) {
      setStderr(executionGate.reason || 'Execution is locked for your batch.');
      setExecutionStatus(executionGate.isAbsentBlocked ? 'Absent Locked' : 'Batch Locked');
      setActiveTerminalTab('terminal');
      return;
    }

    const liveCode = editorRef.current?.getValue?.() ?? code;
    const key = getDraftKey(currentExperiment?.id, selectedLanguage);
    draftCodeMapRef.current[key] = liveCode;

    setIsRunning(true);
    setStudentCompiling(true);
    setExecutionStatus('Running...');
    setActiveTerminalTab('terminal');
    setStdout('');
    setStderr('');
    setCompileOutput('');
    setSubmissionResults(null);
    setConductionReport(null);

    try {
      const result = await executeCode(
        liveCode,
        selectedLanguage,
        stdin,
        currentExperiment?.testCases?.[0]?.expectedOutput,
        {
          labSessionId: currentLabSession?.id,
          experimentId: currentExperiment?.id,
        }
      );

      syncExecutionResult({
        studentLabSession: result.studentLabSession,
        experimentEvaluation: result.experimentEvaluation,
        compilationLog: result.compilationLog,
        executionLog: result.executionLog,
      });

      setStdout(result.stdout || '');
      setStderr(result.blockedReason || result.stderr || '');
      setCompileOutput(result.compile_output || '');
      setExecutionStatus(result.status.description);
      setExecutionTime(result.time);
      setMemoryUsage(result.memory);
      setExecutionEngineNotice(result.executionEngine);
    } catch (err: any) {
      setStderr(`Execution failed: ${err.message || 'Unknown error'}`);
      setExecutionStatus('Runtime Error');
    } finally {
      setStudentCompiling(false);
      setIsRunning(false);
    }
  };

  // Submit Code against all test cases authoritatively on backend
  const handleSubmitCode = async () => {
    if (!currentExperiment || !currentLabSession) return;
    if (!executionGate.allowed) {
      setStderr(executionGate.reason || 'Submission & execution are locked for your batch.');
      setExecutionStatus(executionGate.isAbsentBlocked ? 'Absent Locked' : 'Batch Locked');
      setActiveTerminalTab('terminal');
      return;
    }

    const liveCode = editorRef.current?.getValue?.() ?? code;
    const key = getDraftKey(currentExperiment.id, selectedLanguage);
    draftCodeMapRef.current[key] = liveCode;

    setIsSubmitting(true);
    setStudentCompiling(true);
    setExecutionStatus('Grading Test Suite...');
    setActiveTerminalTab('testcases');
    setStdout('');
    setStderr('');
    setCompileOutput('');
    setSubmissionResults(null);
    setConductionReport(null);

    try {
      const res = await runLabSubmission({
        code: liveCode,
        language: selectedLanguage,
        labSessionId: currentLabSession.id,
        experimentId: currentExperiment.id,
      });

      if (!res.ok) {
        setStderr(res.error || 'Submission blocked or failed.');
        setExecutionStatus('Submission Error');
        setActiveTerminalTab('terminal');
        return;
      }

      const results = res.testCaseResults || [];
      setSubmissionResults(results);
      setConductionReport(res.conductionReport || res.submission?.conductionReport || null);

      const verdict = res.submission?.status || 'Wrong Answer';
      setExecutionStatus(verdict);
      setExecutionTime(res.submission ? res.submission.executionTime.toFixed(3) : null);
      setMemoryUsage(res.submission ? res.submission.memoryKb : null);
    } catch (err: any) {
      setStderr(`Evaluation error: ${err.message || 'Unknown error'}`);
      setExecutionStatus('Evaluation Error');
      setActiveTerminalTab('terminal');
    } finally {
      setStudentCompiling(false);
      setIsSubmitting(false);
    }
  };

  return (
    <div
      onKeyDown={handleKeyDown}
      className="h-screen w-full flex flex-col bg-[#f4f8ff] overflow-hidden select-none"
    >
      {/* Top Full-Page Lab Workspace Header */}
      <header className="h-14 bg-white border-b border-blue-100 px-4 flex items-center justify-between gap-3 shrink-0">
        {/* Left: Exit to Dashboard + Session Selector + Experiment Details button */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setActiveNavTab('dashboard')}
            className="px-3 py-1.5 rounded-lg bg-blue-50/60 hover:bg-blue-100 border border-blue-200 text-xs font-semibold text-slate-800 hover:text-slate-900 flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-blue-600" />
            <span>Back to Dashboard</span>
          </button>

          <div className="hidden sm:flex items-center gap-2 min-w-0">
            <select
              value={activeLabSessionId || ''}
              onChange={(e) => setActiveLabSessionId(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-blue-50/60 border border-blue-200 text-xs font-semibold text-slate-800 focus:outline-hidden focus:border-blue-500 max-w-[240px] lg:max-w-xs truncate"
            >
              {labSessions
                .filter(
                  (ls) =>
                    currentUser?.role !== 'student' ||
                    ((!ls.isMakeup || ls.allowedStudentIds?.includes(currentUser.id)) &&
                      (!ls.allowedStudentIds ||
                        ls.allowedStudentIds.length === 0 ||
                        ls.allowedStudentIds.includes(currentUser.id)))
                )
                .map((ls) => (
                  <option key={ls.id} value={ls.id}>
                    {ls.isMakeup ? '[Makeup Lab] ' : `${ls.subjectCode}: `}
                    {ls.experimentName}
                  </option>
                ))}
            </select>

            {executionGate.isMakeupAccess && (
              <span className="hidden xl:inline-flex items-center px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-blue-50 text-blue-700 border border-blue-300 shrink-0">
                Makeup Lab
              </span>
            )}
          </div>

          {!executionGate.isAbsentBlocked && (
            <button
              type="button"
              onClick={() => setIsProblemModalOpen(true)}
              className="px-2.5 py-1.5 rounded-lg bg-blue-50/60 hover:bg-blue-100 border border-blue-200 text-xs font-semibold text-blue-700 flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Program Aim & Instructions</span>
              <span className="md:hidden">Aim</span>
            </button>
          )}
        </div>

        {/* Right: Language, Timer, Status, Run & Submit */}
        <div className="flex items-center gap-2 shrink-0">
          {!executionGate.isAbsentBlocked && (
            <>
              <select
                value={selectedLanguage}
                onChange={(e) => handleSelectLanguage(e.target.value as SupportedLanguage)}
                className="px-2.5 py-1.5 rounded-lg bg-blue-50/60 border border-blue-200 text-xs font-bold text-blue-700 font-mono focus:outline-hidden focus:border-blue-500"
              >
                <option value="c">C (GCC 11.2)</option>
                <option value="python">Python (3.11.2)</option>
                <option value="java">Java (OpenJDK 17)</option>
              </select>

              <button
                type="button"
                onClick={handleResetCode}
                className="p-1.5 rounded-lg bg-blue-50/60 hover:bg-blue-100 text-slate-600 hover:text-slate-900 border border-blue-100 transition-colors cursor-pointer"
                title="Reset to starter code"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={onOpenJudge0Modal}
                className="hidden sm:flex p-1.5 rounded-lg bg-blue-50/60 hover:bg-blue-100 text-slate-600 hover:text-blue-700 border border-blue-100 transition-colors cursor-pointer"
                title="Compiler Settings"
              >
                <Sliders className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          {/* Lab Timer & Activity Status */}
          <div className="hidden lg:flex items-center gap-2 font-mono text-xs">
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-blue-50/60 border border-blue-200 text-blue-700">
              <Clock className="w-3.5 h-3.5 text-blue-600" />
              <span className="font-bold tabular-nums">{formatCountdown(studentLabTimerSeconds)}</span>
            </div>
            <span
              className={`px-2 py-1 rounded-md text-[10px] font-bold border ${
                currentStudentSession?.activityStatus === 'Typing'
                  ? 'bg-emerald-50 text-emerald-600 border-emerald-300'
                  : currentStudentSession?.activityStatus === 'Compiling' || isRunning || isSubmitting
                  ? 'bg-orange-50 text-orange-600 border-orange-300'
                  : currentStudentSession?.activityStatus === 'Submitted'
                  ? 'bg-blue-50 text-blue-700 border-blue-300'
                  : currentStudentSession?.activityStatus === 'Idle'
                  ? 'bg-amber-50 text-amber-600 border-amber-300'
                  : 'bg-blue-50 text-blue-600 border-blue-300'
              }`}
            >
              {executionGate.isAbsentBlocked
                ? 'Absent Locked'
                : isRunning || isSubmitting
                ? 'Compiling'
                : currentStudentSession?.activityStatus || 'Viewing'}
            </span>
          </div>

          {!executionGate.isAbsentBlocked && (
            <button
              type="button"
              onClick={() => {
                void triggerTestBulkPaste();
              }}
              className="hidden xl:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-300 text-blue-700 text-xs font-mono transition-colors cursor-pointer"
              title="Test academic copy-paste detection policy"
            >
              <ShieldAlert className="w-3.5 h-3.5 text-blue-600" />
              <span>Test Paste Policy</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleRunCode}
            disabled={!executionGate.allowed || isRunning || isSubmitting}
            title={!executionGate.allowed ? executionGate.reason : 'Run program in right terminal'}
            className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-colors flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed shadow-xs cursor-pointer"
          >
            <Play className={`w-3.5 h-3.5 fill-current ${isRunning ? 'animate-spin' : ''}`} />
            <span>{isRunning ? 'Running...' : 'Run'}</span>
          </button>

          <button
            type="button"
            onClick={handleSubmitCode}
            disabled={!executionGate.allowed || isRunning || isSubmitting}
            title={!executionGate.allowed ? executionGate.reason : 'Submit lab program'}
            className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed shadow-md shadow-blue-600/20 cursor-pointer"
          >
            <Send className={`w-3.5 h-3.5 ${isSubmitting ? 'animate-pulse' : ''}`} />
            <span>{isSubmitting ? 'Submitting...' : 'Submit Lab'}</span>
          </button>
        </div>
      </header>

      {/* Compact Experiment & Verified Student Identity Banner */}
      {currentExperiment && (
        <div className="bg-[#f4f8ff] border-b border-blue-100 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            {currentUser?.role === 'student' && (
              <div
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border text-[11px] font-mono shrink-0 ${
                  executionGate.isAbsentBlocked
                    ? 'bg-rose-50 text-rose-700 border-rose-300'
                    : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                }`}
              >
                {executionGate.isAbsentBlocked ? (
                  <Lock className="w-3 h-3 text-rose-600" />
                ) : (
                  <ShieldCheck className="w-3 h-3 text-emerald-600" />
                )}
                <span className="font-bold">{currentUser.name}</span>
                <span>·</span>
                <span className="font-bold">{currentUser.usn || 'NO-USN'}</span>
                <span className="hidden sm:inline text-[10px]">
                  ({executionGate.isAbsentBlocked ? 'Marked Absent' : 'Verified Account'})
                </span>
              </div>
            )}
            <span className="font-mono font-bold text-blue-600 px-2 py-0.5 rounded bg-blue-50 border border-blue-200 shrink-0">
              {currentExperiment.subjectCode} · Exp #{currentExperiment.experimentNumber}
            </span>
            {availableQuestions.length > 1 && !currentLabSession?.isMakeup && !executionGate.isAbsentBlocked ? (
              <div className="flex items-center gap-1.5 min-w-0">
                <label className="text-[11px] font-mono text-slate-600 shrink-0">Question:</label>
                <select
                  value={currentExperiment.id}
                  onChange={(e) => handleSelectQuestion(e.target.value)}
                  className="px-2 py-0.5 rounded bg-white border border-blue-300 text-xs font-semibold text-slate-900 focus:outline-hidden focus:border-blue-600 max-w-[260px] sm:max-w-sm truncate"
                >
                  {availableQuestions.map((q) => (
                    <option key={q.id} value={q.id}>
                      Exp #{q.experimentNumber} ({q.subjectCode} · {q.programmingLanguage.toUpperCase()}): {q.title}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <span className="font-semibold text-slate-900 truncate">
                {currentExperiment.title}
              </span>
            )}
          </div>

          {(() => {
            const dist = activeScheme?.marksDistribution || DEFAULT_MARKS_DISTRIBUTION;
            const pol = currentExperiment?.deductionPolicy || activeScheme?.deductionPolicy || DEFAULT_DEDUCTION_POLICY;
            const pasteCount = currentExpEvaluation?.pasteAttempts || 0;
            const compileCount = currentExpEvaluation?.compilationAttempts || 0;
            return (
              <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-slate-600 shrink-0">
                <span>
                  Internal:{' '}
                  <strong className="text-blue-700 tabular-nums">
                    {dist.totalMarks}M ({dist.conductionMax}+{dist.recordMax}+{dist.vivaQuizMax})
                  </strong>
                </span>
                <span className="tabular-nums">
                  Pastes:{' '}
                  <strong
                    className={pasteCount > pol.freePasteAttempts ? 'text-rose-600' : 'text-slate-800'}
                    title={`First ${pol.freePasteAttempts} attempts: warning · extra: -${pol.pastePenaltyPerExtra}/attempt (cap -${pol.maxPasteDeduction})`}
                  >
                    {pasteCount}/{pol.freePasteAttempts} warn
                    {(currentExpEvaluation?.pasteDeduction || 0) > 0
                      ? ` (-${currentExpEvaluation!.pasteDeduction})`
                      : ''}
                  </strong>
                </span>
                <span className="tabular-nums">
                  Compiles:{' '}
                  <strong
                    className={
                      pol.penalizeCompilationRetries && compileCount > pol.freeCompilationAttempts
                        ? 'text-rose-600'
                        : 'text-slate-800'
                    }
                    title={
                      pol.penalizeCompilationRetries
                        ? `First ${pol.freeCompilationAttempts} free · extra: -${pol.compilationPenaltyPerExtra}/attempt`
                        : 'Tracked for debugging diagnostics with 0 retry penalty'
                    }
                  >
                    {pol.penalizeCompilationRetries
                      ? `${compileCount}/${pol.freeCompilationAttempts} free`
                      : `${compileCount} tracked (0 penalty)`}
                    {(currentExpEvaluation?.compilationDeduction || 0) > 0
                      ? ` (-${currentExpEvaluation!.compilationDeduction})`
                      : ''}
                  </strong>
                </span>
                {isCopyPasteRestricted && (
                  <span className="inline-flex items-center gap-1 text-amber-600 font-semibold">
                    <Lock className="w-3 h-3" />
                    Copy/Paste Blocked in Editor
                  </span>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {/* Absent Attendance Lock or Batch Execution Lock Notice */}
      {!executionGate.allowed && (
        <div
          className={`border-b px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2 shrink-0 ${
            executionGate.isAbsentBlocked
              ? 'bg-rose-50 border-rose-300 text-rose-900'
              : 'bg-amber-50 border-amber-300 text-amber-900'
          }`}
        >
          <div className="flex items-center gap-2">
            <Lock
              className={`w-4 h-4 shrink-0 ${
                executionGate.isAbsentBlocked ? 'text-rose-600' : 'text-amber-600'
              }`}
            />
            <span className="font-semibold">{executionGate.reason}</span>
          </div>
          {executionGate.isAbsentBlocked && executionGate.absentDetails ? (
            <span className="text-[11px] font-mono text-rose-800 bg-white px-2.5 py-0.5 rounded border border-rose-200">
              Locked by {executionGate.absentDetails.facultyName} · {executionGate.absentDetails.date}
            </span>
          ) : (
            activeBatchSession && (
              <span className="text-[11px] font-mono text-amber-700 bg-blue-100/80 px-2 py-0.5 rounded border border-amber-200">
                Active Batch: Sem {activeBatchSession.semesterNumber} {activeBatchSession.batch}
              </span>
            )
          )}
        </div>
      )}

      {/* Copy-Paste Warning / Deduction Alert Banner */}
      {clipboardAlert && (
        <div
          className={`border-b px-4 py-2 text-xs flex flex-wrap items-center justify-between gap-2 shrink-0 ${
            clipboardAlert.isPenalty
              ? 'bg-rose-50 border-rose-300 text-rose-900'
              : 'bg-amber-50 border-amber-300 text-amber-900'
          }`}
        >
          <div className="flex items-center gap-2">
            <ShieldAlert
              className={`w-4 h-4 shrink-0 ${
                clipboardAlert.isPenalty ? 'text-rose-600' : 'text-amber-600'
              }`}
            />
            <span className="font-semibold">{clipboardAlert.message}</span>
          </div>
          <span className="text-[10px] font-mono font-bold">
            {clipboardAlert.isPenalty
              ? `Deduction: -${clipboardAlert.deductionApplied} Marks (Recorded)`
              : `Attempt ${clipboardAlert.attemptCount}/3 Free Warning`}
          </span>
        </div>
      )}

      {/* Main Workspace: Strict Absent Access Lock OR Split Code Editor + Terminal */}
      {currentUser?.role === 'student' && executionGate.isAbsentBlocked ? (
        <div className="flex-1 flex items-center justify-center p-6 bg-[#f4f8ff] overflow-y-auto">
          <div className="max-w-xl w-full bg-white border-2 border-rose-300 rounded-2xl p-8 shadow-xl space-y-5 text-center">
            <div className="w-16 h-16 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center mx-auto text-rose-600">
              <Lock className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <span className="inline-block text-[11px] font-mono font-bold uppercase tracking-wider px-3 py-1 rounded-md bg-rose-50 text-rose-700 border border-rose-200">
                Strict Attendance Lock · HTTP 403 Enforced
              </span>
              <h2 className="text-lg font-bold text-rose-900 leading-snug">
                {executionGate.reason}
              </h2>
              {executionGate.absentDetails && (
                <p className="text-xs font-mono text-slate-600">
                  Attendance locked by <strong>{executionGate.absentDetails.facultyName}</strong> on{' '}
                  {executionGate.absentDetails.date} · Exp #{executionGate.absentDetails.experimentNumber}:{' '}
                  {executionGate.absentDetails.experimentTitle}
                </p>
              )}
            </div>

            <div className="p-4 rounded-xl bg-rose-50/70 border border-rose-200 text-xs text-rose-900 text-left space-y-1.5">
              <div className="font-bold">Blocked Lab Operations for Absent Status:</div>
              <ul className="list-disc pl-5 space-y-1 text-rose-800">
                <li>Lab problem statement, starter code, and coding editor are locked.</li>
                <li>Code modification, compilation, execution, and final submission are disabled.</li>
                <li>Conduction marks are automatically recorded as <strong>0 / 18</strong> (Absent Zero).</li>
              </ul>
            </div>

            {(() => {
              const unlockedMakeup = labSessions.find(
                (ls) =>
                  ls.isMakeup &&
                  ls.status === 'ongoing' &&
                  ls.allowedStudentIds?.includes(currentUser.id)
              );
              return (
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveNavTab('dashboard')}
                    className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Return to Student Dashboard</span>
                  </button>
                  {unlockedMakeup && (
                    <button
                      type="button"
                      onClick={() => setActiveLabSessionId(unlockedMakeup.id)}
                      className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>Open Approved Make-up Session</span>
                    </button>
                  )}
                </div>
              );
            })()}
          </div>
        </div>
      ) : (
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        {/* LEFT: Code Editor */}
        <div className="flex-1 min-w-0 min-h-[300px] flex flex-col bg-white">
          <div className="h-9 bg-white border-b border-blue-100 px-4 flex items-center justify-between text-xs font-mono text-slate-600 shrink-0">
            <span>
              {selectedLanguage === 'c'
                ? 'main.c'
                : selectedLanguage === 'java'
                ? 'Main.java'
                : 'main.py'}
            </span>
            <span className="text-[11px] text-slate-500">
              {SUPPORTED_LANGUAGES[selectedLanguage].name}
            </span>
          </div>

          <div
            className="flex-1 relative"
            onPasteCapture={(e) => handleClipboardCapture('paste', e)}
            onCopyCapture={(e) => handleClipboardCapture('copy', e)}
            onCutCapture={(e) => handleClipboardCapture('cut', e)}
          >
            <Editor
              height="100%"
              theme="light"
              language={SUPPORTED_LANGUAGES[selectedLanguage].monacoLang}
              value={code}
              onChange={handleEditorChange}
              onMount={handleEditorDidMount}
              options={{
                fontSize: 14,
                minimap: { enabled: false },
                scrollBeyondLastLine: false,
                fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
                fontLigatures: true,
                automaticLayout: true,
                tabSize: 4,
                lineNumbers: 'on',
                readOnly: Boolean(executionGate.isAbsentBlocked),
                contextmenu: !isCopyPasteRestricted,
                padding: { top: 14, bottom: 14 },
              }}
            />
          </div>
        </div>

        {/* RIGHT: Dedicated Lab Terminal */}
        <aside className="w-full lg:w-[440px] xl:w-[500px] h-[340px] lg:h-auto shrink-0 bg-[#f4f8ff] border-t lg:border-t-0 lg:border-l border-blue-100 flex flex-col overflow-hidden">
          {/* Terminal Title Header */}
          <div className="h-9 bg-white border-b border-blue-100 px-3.5 flex items-center justify-between text-xs shrink-0">
            <div className="flex items-center gap-2 font-mono">
              <Terminal className="w-3.5 h-3.5 text-emerald-600" />
              <span className="font-bold text-slate-800">Terminal</span>
              <span
                className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                  executionStatus === 'Accepted'
                    ? 'bg-emerald-50 text-emerald-600'
                    : executionStatus.includes('Error') || executionStatus === 'Batch Locked'
                    ? 'bg-rose-50 text-rose-600'
                    : executionStatus === 'Ready'
                    ? 'bg-blue-100 text-slate-700'
                    : 'bg-amber-50 text-amber-700'
                }`}
              >
                {executionStatus}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setActiveTerminalTab('terminal')}
                className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                  activeTerminalTab === 'terminal'
                    ? 'bg-blue-100 text-blue-700'
                    : 'text-slate-600 hover:text-slate-800'
                }`}
              >
                Console
              </button>
              <button
                type="button"
                onClick={() => setActiveTerminalTab('testcases')}
                className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                  activeTerminalTab === 'testcases'
                    ? 'bg-blue-100 text-emerald-700'
                    : 'text-slate-600 hover:text-slate-800'
                }`}
              >
                Tests {submissionResults ? `(${submissionResults.filter((r) => r.passed).length}/${submissionResults.length})` : ''}
              </button>
              <button
                type="button"
                onClick={handleClearConsoles}
                className="p-1 rounded hover:bg-blue-100 text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
                title="Clear terminal"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Terminal Body */}
          {activeTerminalTab === 'terminal' ? (
            <div className="flex-1 flex flex-col overflow-hidden font-mono text-xs">
              {/* Terminal Output Scroll Area */}
              <div className="flex-1 p-3.5 overflow-y-auto space-y-3 bg-[#f4f8ff]">
                <div className="text-[11px] text-slate-600 flex items-center gap-1.5">
                  <span className="text-emerald-600 font-bold">
                    {(currentUser?.usn || 'student').toLowerCase()}@smartlab:~$
                  </span>
                  <span className="text-slate-800">{getTerminalCommand()}</span>
                </div>

                {compileOutput && (
                  <div className="p-2.5 rounded bg-rose-50 border border-rose-300 text-rose-700 whitespace-pre-wrap">
                    <div className="font-bold text-[11px] text-rose-600 mb-1 flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Compilation Error:</span>
                    </div>
                    {compileOutput}
                  </div>
                )}

                {stderr && !compileOutput && (
                  <div className="p-2.5 rounded bg-rose-50 border border-rose-300 text-rose-700 whitespace-pre-wrap">
                    <div className="font-bold text-[11px] text-rose-600 mb-1">stderr:</div>
                    {stderr}
                  </div>
                )}

                {stdout ? (
                  <pre className="text-emerald-700 whitespace-pre-wrap leading-relaxed">
                    {stdout}
                  </pre>
                ) : (
                  !compileOutput &&
                  !stderr && (
                    <p className="text-slate-500 italic text-[11px]">
                      Ready. Enter program input below if required, then click Run.
                    </p>
                  )
                )}

                {(executionTime || memoryUsage || executionEngineNotice) && (
                  <div className="pt-2 border-t border-blue-100 text-[10px] text-slate-600 flex flex-wrap items-center gap-x-4 gap-y-1">
                    {executionTime && (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-500" />
                        {executionTime}s
                      </span>
                    )}
                    {memoryUsage && (
                      <span className="inline-flex items-center gap-1">
                        <Cpu className="w-3 h-3 text-slate-500" />
                        {(memoryUsage / 1024).toFixed(1)} MB
                      </span>
                    )}
                    {executionEngineNotice && (
                      <span className="text-slate-500 ml-auto">{executionEngineNotice}</span>
                    )}
                  </div>
                )}
              </div>

              {/* Terminal Input (STDIN) Docked at Bottom of Right Terminal */}
              <div className="border-t border-blue-100 bg-[#f4f8ff] p-3 space-y-1.5 shrink-0">
                <div className="flex items-center justify-between text-[11px] text-slate-600">
                  <span className="font-semibold text-slate-700">Program Input (STDIN)</span>
                  <button
                    type="button"
                    onClick={() => setStdin('')}
                    className="text-slate-500 hover:text-slate-700 cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={stdin}
                  onChange={(e) => setStdin(e.target.value)}
                  className="w-full bg-[#f4f8ff] border border-blue-100 rounded-lg p-2 text-slate-800 font-mono text-xs focus:outline-hidden focus:border-blue-500 resize-none"
                  placeholder="Enter standard input values here..."
                />
              </div>
            </div>
          ) : (
            /* Test Cases & Intelligent Evaluation View inside Right Terminal */
            <div className="flex-1 p-3.5 overflow-y-auto space-y-2.5 bg-[#f4f8ff] text-xs font-mono">
              {conductionReport && (() => {
                const condMax =
                  currentExpEvaluation?.appliedMarksDistribution?.conductionMax ||
                  activeScheme?.marksDistribution?.conductionMax ||
                  DEFAULT_MARKS_DISTRIBUTION.conductionMax;
                const totalPenalty =
                  (currentExpEvaluation?.pasteDeduction || 0) +
                  (currentExpEvaluation?.compilationDeduction || 0);
                const netConduction =
                  currentExpEvaluation && currentExpEvaluation.experimentId === currentExperiment?.id
                    ? Math.max(0, conductionReport.totalConductionMarks - totalPenalty)
                    : conductionReport.totalConductionMarks;
                return (
                  <div className="p-3 rounded-lg bg-white border border-blue-200 space-y-2 text-[11px]">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="font-bold text-slate-900 block truncate">
                          Evaluation: {currentExperiment?.title}
                        </span>
                        <span className="text-[10px] text-slate-500">
                          Question #{currentExperiment?.experimentNumber} · Raw {conductionReport.totalConductionMarks}/{condMax}
                          {totalPenalty > 0 ? ` · Penalty -${totalPenalty} · Net ${netConduction}/${condMax}` : ''}
                        </span>
                      </div>
                      <span
                        className={`font-bold px-2 py-0.5 rounded border shrink-0 ${
                          conductionReport.logicalCorrectnessStatus === 'Correct' &&
                          conductionReport.testCasesPassed === conductionReport.testCasesExecuted
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {netConduction} / {condMax}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                      <div>Compile: <strong>{conductionReport.compilationStatus}</strong></div>
                      <div>Logic: <strong>{conductionReport.logicalCorrectnessStatus}</strong></div>
                      <div>Completeness: <strong>{conductionReport.codeCompletenessStatus}</strong></div>
                      <div>Tests: <strong>{conductionReport.testCasesPassed}/{conductionReport.testCasesExecuted} Passed</strong></div>
                    </div>
                    {conductionReport.logicalDetails && (
                      <div className="text-[10px] text-slate-700 bg-slate-50 border border-slate-200 rounded p-2 font-sans">
                        {conductionReport.logicalDetails}
                      </div>
                    )}
                    {conductionReport.rubricBreakdown5 && (
                      <div className="grid grid-cols-2 gap-1 pt-1.5 border-t border-slate-100 text-[10px] text-slate-700">
                        <div>Compile &amp; Exec: <strong>{conductionReport.rubricBreakdown5.compilationAndExecution.awarded}/{conductionReport.rubricBreakdown5.compilationAndExecution.max}</strong></div>
                        <div>Test Suite: <strong>{conductionReport.rubricBreakdown5.testCaseVerification.awarded}/{conductionReport.rubricBreakdown5.testCaseVerification.max}</strong></div>
                        <div>Logic: <strong>{conductionReport.rubricBreakdown5.logicalImplementation.awarded}/{conductionReport.rubricBreakdown5.logicalImplementation.max}</strong></div>
                        <div>Completeness: <strong>{conductionReport.rubricBreakdown5.programCompleteness.awarded}/{conductionReport.rubricBreakdown5.programCompleteness.max}</strong></div>
                        <div>Originality: <strong>{conductionReport.rubricBreakdown5.independentOriginality.awarded}/{conductionReport.rubricBreakdown5.independentOriginality.max}</strong></div>
                      </div>
                    )}
                    {conductionReport.deductionReasons.length > 0 && (
                      <div className="text-[10px] text-rose-700 bg-rose-50 border border-rose-200 rounded p-2">
                        {conductionReport.deductionReasons.join(' ')}
                      </div>
                    )}
                  </div>
                );
              })()}

              {submissionResults ? (
                submissionResults.map((tc) => (
                  <div
                    key={tc.testCaseId}
                    className={`p-3 rounded-lg border space-y-1.5 ${
                      tc.passed
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-rose-50 border-rose-200 text-rose-800'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold flex items-center gap-1.5">
                        {tc.passed ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5 text-rose-600" />
                        )}
                        <span>
                          Test #{tc.index} {tc.isHidden ? '(Hidden)' : ''} · {tc.passed ? 'Passed' : 'Failed'}
                        </span>
                      </span>
                      <span className="text-[10px] text-slate-600">{tc.executionTime}s</span>
                    </div>

                    {!tc.isHidden ? (
                      <div className="space-y-1 text-[11px]">
                        <div className="text-slate-600">
                          In: <span className="text-slate-800 whitespace-pre-wrap">{tc.input}</span>
                        </div>
                        <div className="text-slate-600">
                          Expected: <span className="text-emerald-700 whitespace-pre-wrap">{tc.expectedOutput}</span>
                        </div>
                        <div className="text-slate-600">
                          Actual Output:{' '}
                          <span className={tc.passed ? 'text-emerald-700 whitespace-pre-wrap' : 'text-rose-700 whitespace-pre-wrap'}>
                            {tc.actualOutput || '(no output)'}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-600 italic">
                        Hidden verification test case ({tc.passed ? 'output matched expected' : 'output mismatch or error'}).
                      </p>
                    )}

                    {!tc.passed && tc.errorDetails && (
                      <pre className="mt-1 p-2 rounded bg-white/80 border border-rose-200 text-[10px] text-rose-700 whitespace-pre-wrap overflow-x-auto">
                        {tc.errorDetails}
                      </pre>
                    )}
                  </div>
                ))
              ) : (
                <div className="text-slate-500 italic py-8 text-center">
                  Click &quot;Submit Lab&quot; to evaluate all test cases against {currentExperiment?.title || 'the selected question'}.
                </div>
              )}
            </div>
          )}
        </aside>
      </div>
      )}

      {/* Program Aim & Instructions Modal */}
      {!executionGate.isAbsentBlocked && isProblemModalOpen && currentExperiment && (
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50"
          onClick={() => setIsProblemModalOpen(false)}
        >
          <div
            className="bg-white border border-blue-200 rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-blue-100 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-mono font-bold text-blue-600 uppercase block">
                  {currentExperiment.subjectCode} · Experiment #{currentExperiment.experimentNumber}
                </span>
                <h3 className="text-base font-bold text-slate-900">{currentExperiment.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsProblemModalOpen(false)}
                className="p-1.5 rounded-lg bg-blue-50/60 hover:bg-blue-100 text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              <div className="space-y-1">
                <h4 className="font-bold text-slate-700 uppercase text-[10px] tracking-wider font-mono">
                  Problem Statement
                </h4>
                <p className="text-slate-800 leading-relaxed whitespace-pre-line">
                  {currentExperiment.problemStatement}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <h4 className="font-bold text-slate-700 uppercase text-[10px] tracking-wider font-mono mb-1">
                    Input Format
                  </h4>
                  <div className="p-2.5 rounded-lg bg-blue-50/60 border border-blue-100 font-mono text-[11px] text-slate-700 whitespace-pre-line">
                    {currentExperiment.inputFormat}
                  </div>
                </div>
                <div>
                  <h4 className="font-bold text-slate-700 uppercase text-[10px] tracking-wider font-mono mb-1">
                    Output Format
                  </h4>
                  <div className="p-2.5 rounded-lg bg-blue-50/60 border border-blue-100 font-mono text-[11px] text-slate-700 whitespace-pre-line">
                    {currentExperiment.outputFormat}
                  </div>
                </div>
              </div>

              <div>
                <h4 className="font-bold text-slate-700 uppercase text-[10px] tracking-wider font-mono mb-1.5">
                  Sample Input & Output
                </h4>
                <div className="space-y-2">
                  {currentExperiment.testCases
                    .filter((tc) => !tc.isHidden)
                    .map((tc, idx) => (
                      <div key={tc.id} className="p-3 rounded-lg bg-blue-50/60 border border-blue-100 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-700">Sample #{idx + 1}</span>
                          <button
                            type="button"
                            onClick={() => {
                              setStdin(tc.input);
                              setActiveTerminalTab('terminal');
                              setIsProblemModalOpen(false);
                            }}
                            className="text-[11px] text-blue-600 hover:text-blue-700 font-semibold cursor-pointer"
                          >
                            Load Input into Terminal
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-[11px]">
                          <pre className="bg-[#f4f8ff] p-2 rounded text-slate-700 overflow-x-auto">{tc.input}</pre>
                          <pre className="bg-[#f4f8ff] p-2 rounded text-emerald-600 overflow-x-auto">{tc.expectedOutput}</pre>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STUDENT WARNING NOTIFICATION MODAL: Academic Integrity Alert */}
      {studentWarningModal?.isOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white border border-amber-300 rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 text-slate-800">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-slate-900 tracking-tight">Academic Integrity Alert</h3>
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
                    Warning Issued
                  </span>
                </div>
                <p className="text-xs text-slate-600">
                  Automated telemetry alert generated by SmartLab Academic Integrity Engine
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
              &quot;Unusual copy-paste activity has been detected in your coding session. Please ensure that your submitted code represents your own work.&quot;
            </div>

            <div className="grid grid-cols-2 gap-2.5 p-3.5 rounded-xl bg-blue-50/60 border border-blue-100 text-xs font-mono">
              <div>
                <span className="text-[10px] text-slate-500 uppercase block">Date & Time</span>
                <span className="text-slate-800 font-bold">{studentWarningModal.timestamp}</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 uppercase block">Warning Status</span>
                <span className="text-amber-600 font-bold">Active Warning</span>
              </div>
              <div className="col-span-2 pt-1 border-t border-blue-100">
                <span className="text-[10px] text-slate-500 uppercase block">Assignment Name</span>
                <span className="text-blue-700 truncate block font-sans font-semibold">
                  {studentWarningModal.assignmentName}
                </span>
              </div>
              <div className="col-span-2 pt-1 border-t border-blue-100">
                <span className="text-[10px] text-slate-500 uppercase block">Activity Details</span>
                <span className="text-slate-700 font-sans text-[11px] block">
                  Pasted {studentWarningModal.linesPasted} lines ({studentWarningModal.charsPasted} characters) from an external clipboard buffer.
                </span>
              </div>
            </div>

            <p className="text-[11px] text-slate-600 leading-normal italic">
              *Notice: Similarity indicators are recorded for faculty review, not automatic punishment. Faculty members review the code logic before making any academic evaluation.
            </p>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setStudentWarningModal(null)}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold transition-colors shadow-md shadow-amber-600/20 cursor-pointer"
              >
                I Acknowledge & Understand
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
