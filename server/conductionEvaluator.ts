import type {
  ConductionCriteriaConfig,
  ConductionEvaluationReport,
  ConductionRubric5,
  Experiment,
  RubricComponentBreakdown,
  SupportedLanguage,
  TestCaseResult,
} from '../src/types/index.ts';
import { clamp, DEFAULT_RUBRIC_5, MARKS_WEIGHTAGE, roundTo2 } from './evalMath.ts';

function stripCommentsAndTrim(code: string, language: SupportedLanguage): string {
  if (!code) return '';
  if (language === 'python') {
    return code
      .replace(/'''[\s\S]*?'''/g, '')
      .replace(/"""[\s\S]*?"""/g, '')
      .replace(/#.*$/gm, '')
      .trim();
  }
  return code
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '')
    .trim();
}

function getMeaningfulLines(stripped: string, language: SupportedLanguage): string[] {
  const rawLines = stripped
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && l !== '{' && l !== '}' && l !== ');');

  if (language === 'python') {
    return rawLines.filter(
      (l) => !/^import\s+/.test(l) && !/^from\s+\S+\s+import\s+/.test(l)
    );
  }
  if (language === 'c') {
    return rawLines.filter((l) => !/^#include\b/.test(l) && !/^#define\b/.test(l));
  }
  return rawLines.filter((l) => !/^import\s+/.test(l) && !/^package\s+/.test(l));
}

function detectsDynamicInputRead(stripped: string, language: SupportedLanguage): boolean {
  if (language === 'python') {
    return /\b(input\s*\(|sys\.stdin\b|fileinput\b|open\s*\(\s*0\s*\)|os\.read\s*\()/.test(stripped);
  }
  if (language === 'c') {
    return /\b(scanf|sscanf|fscanf|fgets|gets|getchar|getc|fgetc|getline|read)\s*\(/.test(stripped);
  }
  return /\b(Scanner|BufferedReader|System\.in|InputStreamReader|Console)\b|\.(nextInt|nextLine|nextLong|nextDouble|next|readLine)\s*\(/.test(
    stripped
  );
}

function detectsOutputStatement(stripped: string, language: SupportedLanguage): boolean {
  if (language === 'python') {
    return /\b(print\s*\(|sys\.stdout\.write\s*\()/.test(stripped);
  }
  if (language === 'c') {
    return /\b(printf|puts|fputs|putchar|fprintf\s*\(\s*stdout)\s*\(/.test(stripped);
  }
  return /\bSystem\.out\.(print|println|printf)\s*\(/.test(stripped);
}

function countLoops(stripped: string): number {
  const matches = stripped.match(/\b(for|while|do)\b/g);
  return matches ? matches.length : 0;
}

function countConditionals(stripped: string): number {
  const matches = stripped.match(/\b(if|elif|switch|else\s+if)\b/g);
  return matches ? matches.length : 0;
}

function countFunctionsOrMethods(stripped: string, language: SupportedLanguage): number {
  if (language === 'python') {
    const m = stripped.match(/\bdef\s+[a-zA-Z_][a-zA-Z0-9_]*\s*\(/g);
    return m ? m.length : 0;
  }
  const m = stripped.match(
    /\b(void|int|long|float|double|char|boolean|String|struct\s+\w+\*?)\s+[a-zA-Z_][a-zA-Z0-9_]*\s*\(/g
  );
  return m ? m.length : 0;
}

function hasRecursiveFunction(stripped: string, language: SupportedLanguage): boolean {
  const pattern =
    language === 'python'
      ? /\bdef\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/g
      : /\b(?:void|int|long|float|double|char|boolean|String)\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(stripped)) !== null) {
    const fnName = match[1];
    if (fnName === 'main') continue;
    const callMatches = stripped.match(new RegExp(`\\b${fnName}\\s*\\(`, 'g'));
    if (callMatches && callMatches.length >= 2) {
      return true;
    }
  }
  return false;
}

function normalizeRubric5(
  rubric5?: ConductionRubric5,
  targetTotal: number = MARKS_WEIGHTAGE.EXECUTION_MAX
): ConductionRubric5 {
  const base = rubric5 || DEFAULT_RUBRIC_5;
  const safeTarget = Math.max(1, targetTotal || MARKS_WEIGHTAGE.EXECUTION_MAX);
  const sum = roundTo2(
    (base.compilationAndExecution || 0) +
      (base.testCaseVerification || 0) +
      (base.logicalImplementation || 0) +
      (base.programCompleteness || 0) +
      (base.independentOriginality || 0)
  );
  if (sum <= 0) return { ...DEFAULT_RUBRIC_5 };
  if (Math.abs(sum - safeTarget) <= 0.01) {
    return { ...base };
  }
  const scale = safeTarget / sum;
  const c1 = roundTo2(base.compilationAndExecution * scale);
  const c2 = roundTo2(base.testCaseVerification * scale);
  const c3 = roundTo2(base.logicalImplementation * scale);
  const c4 = roundTo2(base.programCompleteness * scale);
  const c5 = roundTo2(Math.max(0, safeTarget - c1 - c2 - c3 - c4));
  return {
    compilationAndExecution: c1,
    testCaseVerification: c2,
    logicalImplementation: c3,
    programCompleteness: c4,
    independentOriginality: c5,
  };
}

function isHardcodedSingleOutputProgram(params: {
  stripped: string;
  meaningfulLines: string[];
  language: SupportedLanguage;
  experiment: Experiment;
  readsInput: boolean;
  requiresInput: boolean;
}): boolean {
  const { stripped, meaningfulLines, language, experiment, readsInput, requiresInput } = params;

  if (requiresInput && !readsInput) {
    return true;
  }

  const hasLoop = countLoops(stripped) > 0 || hasRecursiveFunction(stripped, language);
  const hasAlgorithmicOps =
    hasLoop || /[+\-*/%]|\b(sum|len|sorted|sort|split|join|append|max|min|abs|pow|sqrt|malloc|calloc|Stack|Queue|ArrayList|HashMap|StringBuilder)\b/.test(stripped);

  // Catch hardcoded lookup branches or literal-only output with no real computation
  if (!hasAlgorithmicOps && meaningfulLines.length <= 12) {
    let matchedExpectedLiterals = 0;
    for (const tc of experiment.testCases) {
      const expected = tc.expectedOutput.trim();
      if (expected.length >= 1) {
        const escaped = expected.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const printPattern =
          language === 'python'
            ? new RegExp(`print\\s*\\([^)]*(?:["'\`]${escaped}["'\`]|\\b${escaped}\\b)`)
            : language === 'c'
            ? new RegExp(`printf\\s*\\([^)]*["'][^"']*${escaped}`)
            : new RegExp(`System\\.out\\.print(?:ln)?\\s*\\([^)]*"${escaped}"`);
        if (printPattern.test(stripped)) {
          matchedExpectedLiterals++;
        }
      }
    }
    if (matchedExpectedLiterals > 0 && (!hasLoop && countConditionals(stripped) <= experiment.testCases.length)) {
      return true;
    }
  }

  return false;
}

export function evaluateConductionSubmissionServer(params: {
  code: string;
  language: SupportedLanguage;
  experiment: Experiment;
  suiteResults: TestCaseResult[];
  hasCompilationError: boolean;
  criteria?: ConductionCriteriaConfig;
  rubric5?: ConductionRubric5;
  conductionMax?: number;
  pasteAttempts?: number;
  highSimilarityDetected?: boolean;
}): ConductionEvaluationReport {
  const {
    code,
    language,
    experiment,
    suiteResults,
    hasCompilationError,
    pasteAttempts = 0,
    highSimilarityDetected = false,
  } = params;
  const conductionMax: number = Math.max(1, params.conductionMax ?? MARKS_WEIGHTAGE.EXECUTION_MAX);
  const w5 = normalizeRubric5(params.rubric5 || experiment.rubric5, conductionMax);
  const nowIso = new Date().toISOString();

  const stripped = stripCommentsAndTrim(code || '', language);
  const strippedStarter = stripCommentsAndTrim(experiment.starterCode || '', language);
  const meaningfulLines = getMeaningfulLines(stripped, language);
  const hasTodoPlaceholder = /\b(TODO|FIXME|pass\s*$)\b/i.test(stripped);
  const allSuitePassedRaw =
    !hasCompilationError && suiteResults.length > 0 && suiteResults.every((r) => r.passed);
  const isUnmodifiedStarter =
    strippedStarter.length > 0 && stripped === strippedStarter && !allSuitePassedRaw;

  const isEmptyOrStub =
    meaningfulLines.length === 0 ||
    isUnmodifiedStarter ||
    (meaningfulLines.length <= 2 && !detectsOutputStatement(stripped, language)) ||
    (hasTodoPlaceholder && meaningfulLines.length <= 4);

  const compilationPassed =
    !hasCompilationError &&
    !suiteResults.some((r) => (r.errorDetails || '').toLowerCase().includes('compilation error'));

  const hasRuntimeError =
    compilationPassed &&
    suiteResults.some(
      (r) => Boolean(r.errorDetails) && !(r.errorDetails || '').toLowerCase().includes('compilation')
    );

  const compilationStatus: ConductionEvaluationReport['compilationStatus'] = compilationPassed
    ? 'Passed'
    : 'Failed';

  const compileErrorText =
    suiteResults.find((r) => Boolean(r.errorDetails))?.errorDetails ||
    (hasCompilationError ? 'Program failed syntax/compiler verification.' : '');

  const compilationDetails = compilationPassed
    ? hasRuntimeError
      ? `Compiled cleanly in ${language.toUpperCase()}, but runtime error occurred during test execution.`
      : `Compiled cleanly with zero compiler/syntax errors (${language.toUpperCase()}).`
    : `Compilation failed: ${compileErrorText.slice(0, 180)}`;

  const executionStatus: ConductionEvaluationReport['executionStatus'] = !compilationPassed
    ? 'Not Executed'
    : hasRuntimeError
    ? 'Runtime Error'
    : 'Executed';

  // Requirements & Completeness verification
  const reqs = experiment.requirements;
  const requiresInput =
    reqs?.requiresInputRead ?? experiment.testCases.some((tc) => tc.input.trim().length > 0);
  const readsInput = detectsDynamicInputRead(stripped, language);
  const hasOutput = detectsOutputStatement(stripped, language);
  const loopCount = countLoops(stripped);
  const condCount = countConditionals(stripped);
  const fnCount = countFunctionsOrMethods(stripped, language);

  const missingRequirements: string[] = [];
  const deductionReasons: string[] = [];

  const isRecursive = hasRecursiveFunction(stripped, language);
  if (isEmptyOrStub) {
    missingRequirements.push('Substantial program implementation is missing or only contains stub/template code');
  }
  if (requiresInput && !readsInput) {
    missingRequirements.push('Standard input reading (stdin) required by the problem statement is missing');
  }
  if (!hasOutput) {
    missingRequirements.push('Program does not produce standard output');
  }
  if (reqs?.minLoops && loopCount < reqs.minLoops && !isRecursive) {
    missingRequirements.push(
      `Expected iterative or recursive processing (at least ${reqs.minLoops} loop/recursive construct; detected ${loopCount})`
    );
  }
  if (reqs?.minConditionals && condCount < reqs.minConditionals) {
    missingRequirements.push(
      `Expected decision/boundary branching (at least ${reqs.minConditionals} conditional check; detected ${condCount})`
    );
  }
  if (reqs?.requiredConstructs) {
    for (const construct of reqs.requiredConstructs) {
      const re = new RegExp(construct.pattern, construct.flags || 'i');
      if (!re.test(stripped)) {
        missingRequirements.push(`Missing required construct: ${construct.label}`);
      }
    }
  }
  if (meaningfulLines.length > 0 && meaningfulLines.length < 2 && !(allSuitePassedRaw && readsInput && hasOutput)) {
    missingRequirements.push('Incomplete implementation length for problem requirements');
  }

  const hardcodedOrNoInput = isHardcodedSingleOutputProgram({
    stripped,
    meaningfulLines,
    language,
    experiment,
    readsInput,
    requiresInput,
  });

  if (hardcodedOrNoInput && !missingRequirements.some((m) => m.includes('stdin'))) {
    missingRequirements.push('Logic appears hardcoded or lacks dynamic input-driven computation');
  }

  const totalConstructChecks =
    2 +
    (reqs?.minLoops ? 1 : 0) +
    (reqs?.minConditionals ? 1 : 0) +
    (reqs?.requiredConstructs?.length || 0);
  const unmetCount = missingRequirements.length;
  const requirementsSatisfied = !isEmptyOrStub && unmetCount === 0;

  let codeCompletenessStatus: ConductionEvaluationReport['codeCompletenessStatus'] = 'Complete';
  if (
    isEmptyOrStub ||
    (meaningfulLines.length < 2 && !(allSuitePassedRaw && readsInput && hasOutput)) ||
    !hasOutput ||
    unmetCount >= Math.max(2, Math.ceil(totalConstructChecks * 0.5))
  ) {
    codeCompletenessStatus = 'Incomplete';
  } else if (unmetCount > 0) {
    codeCompletenessStatus = 'Partial';
  }

  const completenessDetails =
    codeCompletenessStatus === 'Complete'
      ? `All structural requirements satisfied (${meaningfulLines.length} executable lines, ${loopCount} loop(s), ${condCount} condition(s), ${fnCount} function(s)/method(s)).`
      : `Missing/unmet elements: ${missingRequirements.join('; ')}.`;

  // Test cases & Output matching
  const testCasesExecuted = suiteResults.length;
  const testCasesPassed = suiteResults.filter((r) => r.passed).length;
  const passRatio = testCasesExecuted > 0 ? testCasesPassed / testCasesExecuted : 0;
  const allTestsPassed = compilationPassed && testCasesExecuted > 0 && testCasesPassed === testCasesExecuted;

  const outputCorrectnessStatus: ConductionEvaluationReport['outputCorrectnessStatus'] = !compilationPassed
    ? 'Not Evaluated'
    : allTestsPassed
    ? 'All Matched'
    : testCasesPassed > 0
    ? 'Partially Matched'
    : 'Mismatched';

  // Logical correctness verdict
  let logicalCorrectnessStatus: ConductionEvaluationReport['logicalCorrectnessStatus'] = 'Correct';
  let logicalDetails = '';

  if (isEmptyOrStub) {
    logicalCorrectnessStatus = 'Incorrect / Hardcoded';
    logicalDetails = 'Submitted program has no valid algorithmic logic.';
    deductionReasons.push('No valid algorithmic implementation found in submission.');
  } else if (hardcodedOrNoInput) {
    logicalCorrectnessStatus = 'Incorrect / Hardcoded';
    logicalDetails =
      'Program fails logical verification: missing stdin parsing or hardcoded sample output detected rather than general problem-solving logic.';
    deductionReasons.push('Hardcoded output or missing dynamic standard input handling.');
  } else if (!compilationPassed) {
    logicalCorrectnessStatus = meaningfulLines.length >= 6 ? 'Partial' : 'Incorrect / Hardcoded';
    logicalDetails =
      meaningfulLines.length >= 6
        ? 'Syntactic/compilation errors prevented dynamic execution; partial credit assessed from written structure.'
        : 'Program failed compilation with insufficient valid program structure.';
    deductionReasons.push('Compilation failure prevented full test suite execution.');
  } else if (allTestsPassed && requirementsSatisfied) {
    logicalCorrectnessStatus = 'Correct';
    logicalDetails = `Algorithmic logic verified across all ${testCasesExecuted} normal, boundary, and edge test cases with required constructs present.`;
  } else if (allTestsPassed && !requirementsSatisfied) {
    logicalCorrectnessStatus = 'Partial';
    logicalDetails = `Outputs matched test suite (${testCasesPassed}/${testCasesExecuted}), but some required program constructs/steps were missing.`;
    deductionReasons.push(`Missing experiment requirements: ${missingRequirements.join(', ')}.`);
  } else if (testCasesPassed > 0) {
    logicalCorrectnessStatus = 'Partial';
    logicalDetails = `Logical errors on edge/boundary inputs: passed ${testCasesPassed}/${testCasesExecuted} test cases (${
      testCasesExecuted - testCasesPassed
    } mismatch/error).`;
    deductionReasons.push(
      `Failed ${testCasesExecuted - testCasesPassed} of ${testCasesExecuted} test cases (edge/boundary/output mismatch).`
    );
  } else {
    logicalCorrectnessStatus = 'Incorrect / Hardcoded';
    logicalDetails = `Actual program outputs did not match expected outputs on any of the ${testCasesExecuted} test cases.`;
    deductionReasons.push(`All ${testCasesExecuted} test cases failed output verification.`);
  }

  if (hasRuntimeError) {
    deductionReasons.push('Runtime error encountered during test execution.');
  }
  if (missingRequirements.length > 0 && !hardcodedOrNoInput) {
    deductionReasons.push(`Code completeness gaps: ${missingRequirements.join('; ')}.`);
  }

  const completenessRatio = isEmptyOrStub
    ? 0
    : clamp(
        (totalConstructChecks - Math.min(totalConstructChecks, unmetCount)) /
          Math.max(1, totalConstructChecks),
        0,
        1
      );

  // 1. Compilation & Clean Execution (Default 3)
  let compAwarded = 0;
  let compNote = '';
  if (isEmptyOrStub) {
    compAwarded = 0;
    compNote = 'Empty or stub code; compilation & execution marks not earned.';
  } else if (!compilationPassed) {
    compAwarded = 0;
    compNote = 'Compilation failed with syntax/compiler error.';
  } else if (hardcodedOrNoInput) {
    compAwarded = roundTo2(w5.compilationAndExecution * 0.4);
    compNote = 'Compiled cleanly, capped because dynamic stdin execution is missing.';
  } else if (hasRuntimeError && testCasesPassed === 0) {
    compAwarded = roundTo2(w5.compilationAndExecution * 0.4);
    compNote = 'Compiled, but runtime exception terminated execution.';
  } else if (hasRuntimeError) {
    compAwarded = roundTo2(w5.compilationAndExecution * 0.7);
    compNote = 'Compiled cleanly; partial runtime issues on boundary input.';
  } else {
    compAwarded = w5.compilationAndExecution;
    compNote = 'Compiled and executed cleanly with zero syntax or runtime crashes.';
  }

  // 2. Test Case Verification (Default 5)
  let tcAwarded = 0;
  let tcNote = '';
  if (!compilationPassed || testCasesExecuted === 0) {
    tcAwarded = 0;
    tcNote = !compilationPassed
      ? '0 test cases verified due to compilation error.'
      : 'No test cases configured.';
  } else if (hardcodedOrNoInput) {
    tcAwarded = testCasesPassed > 0 ? roundTo2(Math.min(1, w5.testCaseVerification * 0.2)) : 0;
    tcNote = `Hardcoded output guard applied (${testCasesPassed}/${testCasesExecuted} capped at ${tcAwarded}).`;
  } else {
    tcAwarded = roundTo2(passRatio * w5.testCaseVerification);
    tcNote = `${testCasesPassed}/${testCasesExecuted} visible + hidden test cases passed.`;
  }

  // 3. Logical Implementation & Problem Solving (Default 6)
  let logicAwarded = 0;
  let logicNote = '';
  if (isEmptyOrStub) {
    logicAwarded = 0;
    logicNote = 'No valid algorithmic logic implemented.';
  } else if (hardcodedOrNoInput) {
    logicAwarded = 0;
    logicNote = 'Missing general problem-solving logic (hardcoded or static output).';
  } else if (!compilationPassed) {
    logicAwarded =
      meaningfulLines.length >= 6
        ? roundTo2(w5.logicalImplementation * 0.25 * completenessRatio)
        : 0;
    logicNote =
      logicAwarded > 0
        ? `Partial structural credit (${logicAwarded}/${w5.logicalImplementation}) despite syntax error.`
        : 'Compilation error prevented algorithmic logic verification.';
  } else if (testCasesExecuted > 0 && testCasesPassed === 0) {
    logicAwarded = 0;
    logicNote = `Program output failed all ${testCasesExecuted} test cases for the selected question (0/${w5.logicalImplementation}).`;
  } else if (logicalCorrectnessStatus === 'Correct' && allTestsPassed) {
    logicAwarded = w5.logicalImplementation;
    logicNote = 'Verified sound algorithmic design across normal & edge inputs.';
  } else {
    const factor = clamp(passRatio * 0.85, 0.1, 0.85);
    logicAwarded = roundTo2(w5.logicalImplementation * factor);
    logicNote = `Partial logic credit (${logicAwarded}/${w5.logicalImplementation}) based on ${testCasesPassed}/${testCasesExecuted} passed cases.`;
  }

  // 4. Program Completeness & Code Quality (Default 2)
  let completenessAwarded = 0;
  let completenessNote = '';
  if (isEmptyOrStub) {
    completenessAwarded = 0;
    completenessNote = 'Incomplete stub program.';
  } else if (!compilationPassed) {
    completenessAwarded = roundTo2(w5.programCompleteness * completenessRatio * 0.4);
    completenessNote = 'Incomplete/uncompilable code structure.';
  } else if (testCasesExecuted > 0 && testCasesPassed === 0) {
    completenessAwarded = roundTo2(w5.programCompleteness * completenessRatio * 0.4);
    completenessNote = 'Program does not satisfy expected question output requirements (0 test cases passed).';
  } else if (codeCompletenessStatus === 'Complete' && requirementsSatisfied) {
    completenessAwarded = w5.programCompleteness;
    completenessNote = `Complete structure (${meaningfulLines.length} lines, ${loopCount} loop(s), ${condCount} condition(s)).`;
  } else {
    completenessAwarded = roundTo2(w5.programCompleteness * completenessRatio * 0.85);
    completenessNote = `Partial structural completeness (${missingRequirements.length} gap(s)).`;
  }

  // 5. Independent Originality / Integrity (Default 2)
  let origAwarded = w5.independentOriginality;
  let origNote = 'Independent original implementation verified.';
  if (isEmptyOrStub) {
    origAwarded = 0;
    origNote = 'Insufficient original code written.';
  } else if (highSimilarityDetected) {
    origAwarded = 0;
    origNote = 'High similarity / unoriginal pattern flagged for faculty review.';
    deductionReasons.push('Originality rubric reduced due to high code similarity alert.');
  } else if (pasteAttempts > 3) {
    origAwarded = roundTo2(w5.independentOriginality * 0.5);
    origNote = `Multiple external paste attempts (${pasteAttempts}) reduced originality component.`;
  } else if (hardcodedOrNoInput) {
    origAwarded = roundTo2(w5.independentOriginality * 0.5);
    origNote = 'Hardcoded shortcut pattern limits originality credit.';
  } else if (!compilationPassed || (testCasesExecuted > 0 && testCasesPassed === 0)) {
    origAwarded = roundTo2(w5.independentOriginality * 0.5);
    origNote = 'Originality component capped until submitted logic passes question test cases.';
  }

  const rubricBreakdown5: RubricComponentBreakdown = {
    compilationAndExecution: {
      awarded: compAwarded,
      max: w5.compilationAndExecution,
      note: compNote,
    },
    testCaseVerification: {
      awarded: tcAwarded,
      max: w5.testCaseVerification,
      note: tcNote,
    },
    logicalImplementation: {
      awarded: logicAwarded,
      max: w5.logicalImplementation,
      note: logicNote,
    },
    programCompleteness: {
      awarded: completenessAwarded,
      max: w5.programCompleteness,
      note: completenessNote,
    },
    independentOriginality: {
      awarded: origAwarded,
      max: w5.independentOriginality,
      note: origNote,
    },
  };

  let totalConductionMarks = clamp(
    roundTo2(compAwarded + tcAwarded + logicAwarded + completenessAwarded + origAwarded),
    0,
    conductionMax
  );

  const qualifiesForFull =
    compilationPassed &&
    !hasRuntimeError &&
    !isEmptyOrStub &&
    !hardcodedOrNoInput &&
    logicalCorrectnessStatus === 'Correct' &&
    codeCompletenessStatus === 'Complete' &&
    requirementsSatisfied &&
    allTestsPassed &&
    !highSimilarityDetected &&
    pasteAttempts <= 3;

  if (!qualifiesForFull && totalConductionMarks >= conductionMax) {
    totalConductionMarks = roundTo2(Math.max(0, conductionMax - 0.5));
  }

  return {
    compilationStatus,
    compilationDetails,
    executionStatus,
    logicalCorrectnessStatus,
    logicalDetails,
    codeCompletenessStatus,
    completenessDetails,
    outputCorrectnessStatus,
    requirementsSatisfied,
    missingRequirements,
    testCasesExecuted,
    testCasesPassed,
    testCaseResults: suiteResults,
    criteriaBreakdown: {
      executionAndCompilation: {
        awarded: compAwarded,
        max: w5.compilationAndExecution,
        note: compNote,
      },
      programCorrectness: {
        awarded: roundTo2(logicAwarded + completenessAwarded + origAwarded),
        max: roundTo2(w5.logicalImplementation + w5.programCompleteness + w5.independentOriginality),
        note: `${logicNote} ${completenessNote}`,
      },
      testCaseResults: {
        awarded: tcAwarded,
        max: w5.testCaseVerification,
        note: tcNote,
      },
    },
    rubricBreakdown5,
    totalConductionMarks,
    deductionReasons,
    evaluatedAt: nowIso,
  };
}

