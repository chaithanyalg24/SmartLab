import { execFile, spawn } from 'node:child_process';
import dns from 'node:dns/promises';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import type { SupportedLanguage, TestCase, TestCaseResult } from '../src/types/index.ts';

export interface ServerJudge0Config {
  baseUrl?: string;
  apiKey?: string;
  useJudge0?: boolean;
}

export interface ServerExecutionResponse {
  stdout: string | null;
  stderr: string | null;
  compile_output: string | null;
  status: {
    id: number;
    description: string;
  };
  time: string | null;
  memory: number | null;
  executionEngine: string;
  httpStatus?: number;
}

const MAX_CODE_CHARS = 100_000;
const MAX_STDIN_CHARS = 100_000;
const EXECUTION_TIMEOUT_MS = 5000;
const MAX_OUTPUT_BYTES = 1024 * 1024;

const LANGUAGE_IDS: Record<SupportedLanguage, number> = {
  c: 50,
  python: 71,
  java: 62,
};

function sanitizeOutput(text: string): string {
  if (text.length <= 20_000) return text;
  return `${text.slice(0, 20_000)}\n...[output truncated]`;
}

function isPrivateOrBlockedIp(ip: string): boolean {
  const normalized = ip.replace(/^::ffff:/i, '');
  if (net.isIPv4(normalized)) {
    const parts = normalized.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(normalized)) {
    const lower = normalized.toLowerCase();
    if (lower === '::1' || lower === '::') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80')) return true;
    return false;
  }
  return true;
}

export async function validateJudge0Url(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('Invalid Judge0 base URL format.');
  }
  if (parsed.protocol !== 'https:') {
    throw new Error('Judge0 base URL must use HTTPS.');
  }
  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    throw new Error('Private or loopback Judge0 hosts are not permitted.');
  }
  if (net.isIP(hostname) && isPrivateOrBlockedIp(hostname)) {
    throw new Error('Private or loopback IP addresses are not permitted.');
  }
  const records = await dns.lookup(hostname, { all: true });
  if (!records.length) {
    throw new Error('Unable to resolve Judge0 host.');
  }
  for (const rec of records) {
    if (isPrivateOrBlockedIp(rec.address)) {
      throw new Error('Resolved Judge0 IP belongs to a restricted network range.');
    }
  }
  return parsed;
}

function getEffectiveJudge0Settings(clientConfig?: ServerJudge0Config): {
  enabled: boolean;
  baseUrl: string;
  apiKey: string;
} {
  const envKey = (process.env.JUDGE0_API_KEY || '').trim();
  const envBase = (process.env.JUDGE0_BASE_URL || 'https://judge0-ce.p.rapidapi.com').trim();
  if (clientConfig?.useJudge0 && clientConfig.baseUrl && clientConfig.apiKey) {
    return {
      enabled: true,
      baseUrl: clientConfig.baseUrl.trim().replace(/\/+$/, ''),
      apiKey: clientConfig.apiKey.trim(),
    };
  }
  if (envKey && envBase) {
    return {
      enabled: true,
      baseUrl: envBase.replace(/\/+$/, ''),
      apiKey: envKey,
    };
  }
  return { enabled: false, baseUrl: '', apiKey: '' };
}

function runSpawnWithStdin(
  command: string,
  args: string[],
  cwd: string,
  stdin: string
): Promise<{
  stdout: string;
  stderr: string;
  exitCode: number | null;
  timedOut: boolean;
  elapsedSec: string;
}> {
  return new Promise((resolve) => {
    const startNs = process.hrtime.bigint();
    const cleanEnv = {
      PATH: process.env.PATH || '/usr/local/bin:/usr/bin:/bin',
      LANG: 'C.UTF-8',
      LC_ALL: 'C.UTF-8',
      PYTHONIOENCODING: 'utf-8',
      HOME: cwd,
      TMPDIR: cwd,
    };

    const child = spawn(command, args, {
      cwd,
      shell: false,
      env: cleanEnv,
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';
    let totalBytes = 0;
    let settled = false;
    let timedOut = false;

    const finish = (exitCode: number | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      const elapsedNs = Number(process.hrtime.bigint() - startNs);
      const elapsedSec = (elapsedNs / 1e9).toFixed(3);
      resolve({
        stdout: sanitizeOutput(stdout),
        stderr: sanitizeOutput(stderr),
        exitCode,
        timedOut,
        elapsedSec,
      });
    };

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGKILL');
      finish(-1);
    }, EXECUTION_TIMEOUT_MS);

    child.stdout.on('data', (chunk: Buffer) => {
      const text = chunk.toString('utf8');
      totalBytes += Buffer.byteLength(text);
      if (totalBytes <= MAX_OUTPUT_BYTES) {
        stdout += text;
      } else {
        stderr += '\nOutput limit (1MB) exceeded.';
        child.kill('SIGKILL');
      }
    });

    child.stderr.on('data', (chunk: Buffer) => {
      const text = chunk.toString('utf8');
      totalBytes += Buffer.byteLength(text);
      if (totalBytes <= MAX_OUTPUT_BYTES) {
        stderr += text;
      }
    });

    child.on('error', (err) => {
      stderr += err.message;
      finish(1);
    });

    child.on('close', (code) => {
      finish(code);
    });

    if (stdin) {
      child.stdin.write(stdin);
    }
    child.stdin.end();
  });
}

function compileCSource(sourcePath: string, binaryPath: string, cwd: string): Promise<{
  ok: boolean;
  output: string;
}> {
  return new Promise((resolve) => {
    execFile(
      'gcc',
      ['-O2', '-Wall', sourcePath, '-lm', '-o', binaryPath],
      {
        cwd,
        timeout: EXECUTION_TIMEOUT_MS,
        maxBuffer: MAX_OUTPUT_BYTES,
        env: {
          PATH: process.env.PATH || '/usr/local/bin:/usr/bin:/bin',
          LANG: 'C.UTF-8',
          HOME: cwd,
          TMPDIR: cwd,
        },
      },
      (err, stdout, stderr) => {
        if (err) {
          const msg = (stderr || stdout || err.message || 'GCC compilation failed').replaceAll(
            sourcePath,
            'main.c'
          );
          resolve({ ok: false, output: sanitizeOutput(msg) });
        } else {
          resolve({ ok: true, output: sanitizeOutput(stderr || stdout || '') });
        }
      }
    );
  });
}

async function executeViaJudge0(
  sourceCode: string,
  language: SupportedLanguage,
  stdin: string,
  judge0: { baseUrl: string; apiKey: string },
  expectedOutput?: string
): Promise<ServerExecutionResponse> {
  const validatedUrl = await validateJudge0Url(judge0.baseUrl);
  const endpoint = `${validatedUrl.origin}${validatedUrl.pathname.replace(/\/+$/, '')}/submissions/?base64_encoded=false&wait=true`;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (validatedUrl.hostname.includes('rapidapi.com')) {
    headers['X-RapidAPI-Key'] = judge0.apiKey;
    headers['X-RapidAPI-Host'] = validatedUrl.hostname;
  } else {
    headers['X-Auth-Token'] = judge0.apiKey;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        source_code: sourceCode,
        language_id: LANGUAGE_IDS[language],
        stdin,
        expected_output: expectedOutput || undefined,
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`Judge0 endpoint returned HTTP ${res.status}`);
    }
    const data = (await res.json()) as {
      stdout?: string | null;
      stderr?: string | null;
      compile_output?: string | null;
      status?: { id?: number; description?: string };
      time?: string | null;
      memory?: number | null;
    };
    return {
      stdout: data.stdout ?? null,
      stderr: data.stderr ?? null,
      compile_output: data.compile_output ?? null,
      status: {
        id: data.status?.id || 3,
        description: data.status?.description || 'Accepted',
      },
      time: data.time || '0.040',
      memory: data.memory || 14200,
      executionEngine: 'Judge0 Cloud API',
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function testJudge0Connection(config: ServerJudge0Config): Promise<{
  ok: boolean;
  message: string;
}> {
  if (!config.baseUrl || !config.apiKey) {
    return { ok: false, message: 'Enter both an HTTPS Judge0 Base URL and API Key.' };
  }
  const validatedUrl = await validateJudge0Url(config.baseUrl);
  const endpoint = `${validatedUrl.origin}${validatedUrl.pathname.replace(/\/+$/, '')}/about`;
  const headers: Record<string, string> = {};
  if (validatedUrl.hostname.includes('rapidapi.com')) {
    headers['X-RapidAPI-Key'] = config.apiKey.trim();
    headers['X-RapidAPI-Host'] = validatedUrl.hostname;
  } else {
    headers['X-Auth-Token'] = config.apiKey.trim();
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);
  try {
    const res = await fetch(endpoint, { headers, signal: controller.signal });
    if (!res.ok) {
      return { ok: false, message: `Judge0 returned HTTP ${res.status}. Verify API key.` };
    }
    const info = (await res.json()) as { version?: string };
    return {
      ok: true,
      message: `Connected to Judge0 Cloud API (${info.version || 'CE'}).`,
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function executeCodeOnServer(params: {
  sourceCode: string;
  language: SupportedLanguage;
  stdin: string;
  expectedOutput?: string;
  judge0Config?: ServerJudge0Config;
}): Promise<ServerExecutionResponse> {
  const { sourceCode, language, stdin, expectedOutput, judge0Config } = params;

  if (typeof sourceCode !== 'string' || !sourceCode.trim()) {
    return {
      stdout: null,
      stderr: 'Source code cannot be empty.',
      compile_output: 'Error: Source file is empty.',
      status: { id: 6, description: 'Compilation Error' },
      time: '0.000',
      memory: 0,
      executionEngine: 'Server Sandbox (Python / GCC)',
    };
  }

  if (sourceCode.length > MAX_CODE_CHARS || (stdin && stdin.length > MAX_STDIN_CHARS)) {
    return {
      stdout: null,
      stderr: 'Source code or STDIN exceeds the 100KB safety limit.',
      compile_output: null,
      status: { id: 11, description: 'Input Limit Exceeded' },
      time: '0.000',
      memory: 0,
      executionEngine: 'Server Sandbox (Python / GCC)',
      httpStatus: 400,
    };
  }

  const judge0 = getEffectiveJudge0Settings(judge0Config);
  if (judge0.enabled) {
    return executeViaJudge0(sourceCode, language, stdin || '', judge0, expectedOutput);
  }

  if (language === 'java') {
    const msg =
      'OpenJDK (javac/java) is not installed in this container. Please use Python or C for native server execution, or configure an HTTPS Judge0 Cloud API key in Settings (or JUDGE0_API_KEY on the server) to execute Java programs.';
    return {
      stdout: null,
      stderr: msg,
      compile_output: msg,
      status: { id: 6, description: 'Java Runtime Not Configured' },
      time: '0.000',
      memory: 0,
      executionEngine: 'Judge0 Required for Java',
      httpStatus: 422,
    };
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'smartlab-exec-'));
  try {
    if (language === 'python') {
      const scriptPath = path.join(tmpDir, 'solution.py');
      fs.writeFileSync(scriptPath, sourceCode, 'utf8');
      const run = await runSpawnWithStdin('python3', ['-B', scriptPath], tmpDir, stdin || '');

      if (run.timedOut) {
        return {
          stdout: run.stdout || null,
          stderr: 'Time Limit Exceeded (5.0s execution cap).',
          compile_output: null,
          status: { id: 5, description: 'Time Limit Exceeded' },
          time: run.elapsedSec,
          memory: 18432,
          executionEngine: 'Python 3 Server Sandbox',
        };
      }

      if (run.exitCode !== 0) {
        const cleanErr = run.stderr.replaceAll(scriptPath, 'solution.py');
        const isSyntax = cleanErr.includes('SyntaxError') || cleanErr.includes('IndentationError');
        return {
          stdout: run.stdout || null,
          stderr: cleanErr || `Process exited with code ${run.exitCode}`,
          compile_output: isSyntax ? cleanErr : null,
          status: {
            id: isSyntax ? 6 : 11,
            description: isSyntax ? 'Compilation Error' : 'Runtime Error',
          },
          time: run.elapsedSec,
          memory: 14336,
          executionEngine: 'Python 3 Server Sandbox',
        };
      }

      const trimmedOut = normalizeOutput(run.stdout);
      const expected =
        expectedOutput !== undefined ? normalizeOutput(expectedOutput) : undefined;
      const isMatch = expected === undefined || expected === '' ? true : trimmedOut === expected;

      return {
        stdout: run.stdout,
        stderr: run.stderr || null,
        compile_output: null,
        status: {
          id: isMatch ? 3 : 4,
          description: isMatch ? 'Accepted' : 'Wrong Answer',
        },
        time: run.elapsedSec,
        memory: 14336,
        executionEngine: 'Python 3 Server Sandbox',
      };
    }

    // C language (GCC)
    const sourcePath = path.join(tmpDir, 'main.c');
    const binaryPath = path.join(tmpDir, 'main');
    fs.writeFileSync(sourcePath, sourceCode, 'utf8');
    const compiled = await compileCSource(sourcePath, binaryPath, tmpDir);

    if (!compiled.ok) {
      return {
        stdout: null,
        stderr: compiled.output,
        compile_output: compiled.output,
        status: { id: 6, description: 'Compilation Error' },
        time: '0.000',
        memory: 0,
        executionEngine: 'GCC Native Server Sandbox',
      };
    }

    const run = await runSpawnWithStdin(binaryPath, [], tmpDir, stdin || '');
    if (run.timedOut) {
      return {
        stdout: run.stdout || null,
        stderr: 'Time Limit Exceeded (5.0s execution cap).',
        compile_output: null,
        status: { id: 5, description: 'Time Limit Exceeded' },
        time: run.elapsedSec,
        memory: 10240,
        executionEngine: 'GCC Native Server Sandbox',
      };
    }

    if (run.exitCode !== 0) {
      return {
        stdout: run.stdout || null,
        stderr: run.stderr || `Runtime exited with status ${run.exitCode}`,
        compile_output: null,
        status: { id: 11, description: 'Runtime Error' },
        time: run.elapsedSec,
        memory: 8192,
        executionEngine: 'GCC Native Server Sandbox',
      };
    }

    const trimmedOut = normalizeOutput(run.stdout);
    const expected =
      expectedOutput !== undefined ? normalizeOutput(expectedOutput) : undefined;
    const isMatch = expected === undefined || expected === '' ? true : trimmedOut === expected;

    return {
      stdout: run.stdout,
      stderr: run.stderr || null,
      compile_output: null,
      status: {
        id: isMatch ? 3 : 4,
        description: isMatch ? 'Accepted' : 'Wrong Answer',
      },
      time: run.elapsedSec,
      memory: 6144,
      executionEngine: 'GCC Native Server Sandbox',
    };
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

export function normalizeOutput(raw: string): string {
  return String(raw || '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .trim();
}

export async function runAllTestCasesOnServer(params: {
  sourceCode: string;
  language: SupportedLanguage;
  testCases: TestCase[];
  judge0Config?: ServerJudge0Config;
}): Promise<{
  results: TestCaseResult[];
  hasCompilationError: boolean;
  runtimeUnavailableStatus?: number;
  errorMessage?: string;
}> {
  const { sourceCode, language, testCases, judge0Config } = params;

  if (typeof sourceCode !== 'string' || !sourceCode.trim()) {
    return {
      results: testCases.map((tc, i) => ({
        testCaseId: tc.id,
        index: i + 1,
        passed: false,
        input: tc.input,
        expectedOutput: tc.expectedOutput,
        actualOutput: '',
        executionTime: 0,
        memoryKb: 0,
        errorDetails: 'Error: Source file is empty.',
        isHidden: tc.isHidden,
      })),
      hasCompilationError: true,
    };
  }

  if (sourceCode.length > MAX_CODE_CHARS) {
    return {
      results: [],
      hasCompilationError: true,
      runtimeUnavailableStatus: 400,
      errorMessage: 'Source code exceeds the 100KB safety limit.',
    };
  }

  const judge0 = getEffectiveJudge0Settings(judge0Config);

  // Fast local sandbox path for C & Python: compile/validate once per test suite
  if (!judge0.enabled && (language === 'c' || language === 'python')) {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'smartlab-suite-'));
    try {
      const results: TestCaseResult[] = [];
      let hasCompilationError = false;

      if (language === 'c') {
        const sourcePath = path.join(tmpDir, 'main.c');
        const binaryPath = path.join(tmpDir, 'main');
        fs.writeFileSync(sourcePath, sourceCode, 'utf8');
        const compiled = await compileCSource(sourcePath, binaryPath, tmpDir);

        if (!compiled.ok) {
          hasCompilationError = true;
          const compileErr = compiled.output || 'GCC Compilation Error';
          for (let i = 0; i < testCases.length; i++) {
            const tc = testCases[i];
            results.push({
              testCaseId: tc.id,
              index: i + 1,
              passed: false,
              input: tc.input,
              expectedOutput: tc.expectedOutput,
              actualOutput: '',
              executionTime: 0,
              memoryKb: 0,
              errorDetails: `Compilation Error:\n${compileErr}`,
              isHidden: tc.isHidden,
            });
          }
          return { results, hasCompilationError };
        }

        for (let i = 0; i < testCases.length; i++) {
          const tc = testCases[i];
          const run = await runSpawnWithStdin(binaryPath, [], tmpDir, tc.input || '');
          const actual = normalizeOutput(run.stdout);
          const expected = normalizeOutput(tc.expectedOutput || '');

          if (run.timedOut) {
            results.push({
              testCaseId: tc.id,
              index: i + 1,
              passed: false,
              input: tc.input,
              expectedOutput: tc.expectedOutput,
              actualOutput: actual,
              executionTime: parseFloat(run.elapsedSec) || 5.0,
              memoryKb: 10240,
              errorDetails: 'Time Limit Exceeded (5.0s execution cap).',
              isHidden: tc.isHidden,
            });
            continue;
          }

          if (run.exitCode !== 0) {
            results.push({
              testCaseId: tc.id,
              index: i + 1,
              passed: false,
              input: tc.input,
              expectedOutput: tc.expectedOutput,
              actualOutput: actual,
              executionTime: parseFloat(run.elapsedSec) || 0.02,
              memoryKb: 8192,
              errorDetails: run.stderr || `Runtime Error: exited with status ${run.exitCode}`,
              isHidden: tc.isHidden,
            });
            continue;
          }

          results.push({
            testCaseId: tc.id,
            index: i + 1,
            passed: actual === expected,
            input: tc.input,
            expectedOutput: tc.expectedOutput,
            actualOutput: actual,
            executionTime: parseFloat(run.elapsedSec) || 0.02,
            memoryKb: 6144,
            errorDetails: run.stderr || undefined,
            isHidden: tc.isHidden,
          });
        }
        return { results, hasCompilationError: false };
      }

      // Python local sandbox suite
      const scriptPath = path.join(tmpDir, 'solution.py');
      fs.writeFileSync(scriptPath, sourceCode, 'utf8');

      for (let i = 0; i < testCases.length; i++) {
        const tc = testCases[i];
        const run = await runSpawnWithStdin('python3', ['-B', scriptPath], tmpDir, tc.input || '');
        const cleanErr = (run.stderr || '').replaceAll(scriptPath, 'solution.py');
        const isSyntax = cleanErr.includes('SyntaxError') || cleanErr.includes('IndentationError');

        if (isSyntax) {
          hasCompilationError = true;
          for (let j = i; j < testCases.length; j++) {
            const remTc = testCases[j];
            results.push({
              testCaseId: remTc.id,
              index: j + 1,
              passed: false,
              input: remTc.input,
              expectedOutput: remTc.expectedOutput,
              actualOutput: '',
              executionTime: 0,
              memoryKb: 0,
              errorDetails: `Compilation Error:\n${cleanErr}`,
              isHidden: remTc.isHidden,
            });
          }
          return { results, hasCompilationError };
        }

        const actual = normalizeOutput(run.stdout);
        const expected = normalizeOutput(tc.expectedOutput || '');

        if (run.timedOut) {
          results.push({
            testCaseId: tc.id,
            index: i + 1,
            passed: false,
            input: tc.input,
            expectedOutput: tc.expectedOutput,
            actualOutput: actual,
            executionTime: parseFloat(run.elapsedSec) || 5.0,
            memoryKb: 18432,
            errorDetails: 'Time Limit Exceeded (5.0s execution cap).',
            isHidden: tc.isHidden,
          });
          continue;
        }

        if (run.exitCode !== 0) {
          results.push({
            testCaseId: tc.id,
            index: i + 1,
            passed: false,
            input: tc.input,
            expectedOutput: tc.expectedOutput,
            actualOutput: actual,
            executionTime: parseFloat(run.elapsedSec) || 0.02,
            memoryKb: 14336,
            errorDetails: cleanErr || `Runtime Error: exited with code ${run.exitCode}`,
            isHidden: tc.isHidden,
          });
          continue;
        }

        results.push({
          testCaseId: tc.id,
          index: i + 1,
          passed: actual === expected,
          input: tc.input,
          expectedOutput: tc.expectedOutput,
          actualOutput: actual,
          executionTime: parseFloat(run.elapsedSec) || 0.02,
          memoryKb: 14336,
          errorDetails: cleanErr || undefined,
          isHidden: tc.isHidden,
        });
      }

      return { results, hasCompilationError };
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }

  // Judge0 path (Java or explicitly configured cloud sandbox)
  const results: TestCaseResult[] = [];
  let hasCompilationError = false;

  for (let i = 0; i < testCases.length; i++) {
    const tc = testCases[i];
    const execRes = await executeCodeOnServer({
      sourceCode,
      language,
      stdin: tc.input,
      expectedOutput: tc.expectedOutput,
      judge0Config,
    });

    if (execRes.httpStatus === 422 || execRes.httpStatus === 400) {
      return {
        results: [],
        hasCompilationError: true,
        runtimeUnavailableStatus: execRes.httpStatus,
        errorMessage: execRes.stderr || execRes.compile_output || execRes.status.description,
      };
    }

    if (execRes.status.id === 6) {
      hasCompilationError = true;
    }

    const actual = normalizeOutput(execRes.stdout || '');
    const expected = normalizeOutput(tc.expectedOutput || '');
    const isPassed = execRes.status.id === 3 && actual === expected;

    results.push({
      testCaseId: tc.id,
      index: i + 1,
      passed: isPassed,
      input: tc.input,
      expectedOutput: tc.expectedOutput,
      actualOutput: actual,
      executionTime: parseFloat(execRes.time || '0.020') || 0.02,
      memoryKb: execRes.memory || 8192,
      errorDetails: execRes.stderr || execRes.compile_output || undefined,
      isHidden: tc.isHidden,
    });
  }

  return { results, hasCompilationError };
}
