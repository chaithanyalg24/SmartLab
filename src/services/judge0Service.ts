import {
  AcademicScheme,
  BatchName,
  CompilationActivityLog,
  ConductionEvaluationReport,
  Experiment,
  ExperimentEvaluationRecord,
  FacultyNotificationItem,
  Judge0Config,
  LabSession,
  RubricComponentBreakdown,
  StudentExecutionLog,
  StudentLabSession,
  Subject,
  Submission,
  SupportedLanguage,
  TestCaseResult,
} from '../types';
import { apiRequest } from './apiClient';

const DEFAULT_JUDGE0_CONFIG: Judge0Config = {
  baseUrl: 'https://judge0-ce.p.rapidapi.com',
  apiKey: '',
  isMockEnabled: true, // true = Native SmartLab Server Sandbox (Python3 / GCC); false = External Judge0 Cloud Proxy
};

export const getStoredJudge0Config = (): Judge0Config => {
  try {
    const raw = localStorage.getItem('smartlab_judge0_config');
    if (raw) return JSON.parse(raw);
  } catch {
    // fallback
  }
  return DEFAULT_JUDGE0_CONFIG;
};

export const saveJudge0Config = (config: Judge0Config) => {
  localStorage.setItem('smartlab_judge0_config', JSON.stringify(config));
};

export interface ExecutionResponse {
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
  blockedReason?: string;
  studentLabSession?: StudentLabSession | null;
  experimentEvaluation?: ExperimentEvaluationRecord | null;
  compilationLog?: CompilationActivityLog | null;
  executionLog?: StudentExecutionLog | null;
}

export async function executeCode(
  sourceCode: string,
  language: SupportedLanguage,
  stdin: string,
  expectedOutput?: string,
  context?: { labSessionId?: string; experimentId?: string }
): Promise<ExecutionResponse> {
  const cfg = getStoredJudge0Config();
  const judge0Config =
    !cfg.isMockEnabled && cfg.baseUrl && cfg.apiKey
      ? { useJudge0: true, baseUrl: cfg.baseUrl, apiKey: cfg.apiKey }
      : undefined;

  const res = await apiRequest<{
    error?: string;
    isAbsentBlocked?: boolean;
    execution?: ExecutionResponse;
    studentLabSession?: StudentLabSession | null;
    experimentEvaluation?: ExperimentEvaluationRecord | null;
    compilationLog?: CompilationActivityLog | null;
    executionLog?: StudentExecutionLog | null;
  }>('/api/execute', {
    method: 'POST',
    body: JSON.stringify({
      sourceCode,
      language,
      stdin,
      expectedOutput,
      labSessionId: context?.labSessionId,
      experimentId: context?.experimentId,
      judge0Config,
    }),
  });

  if (!res.ok) {
    if (res.data?.execution) {
      return {
        ...res.data.execution,
        httpStatus: res.status,
      };
    }
    return {
      stdout: null,
      stderr: res.error || 'Execution denied or failed.',
      compile_output: res.status === 422 ? res.error || null : null,
      status: {
        id: res.status === 403 ? 13 : 6,
        description: res.status === 403 ? 'Execution Blocked' : 'Execution Error',
      },
      time: '0.000',
      memory: 0,
      executionEngine: 'SmartLab Server Sandbox',
      httpStatus: res.status,
      blockedReason: res.status === 403 ? res.error : undefined,
    };
  }

  const exec = res.data.execution!;
  return {
    ...exec,
    studentLabSession: res.data.studentLabSession,
    experimentEvaluation: res.data.experimentEvaluation,
    compilationLog: res.data.compilationLog,
    executionLog: res.data.executionLog,
  };
}

export async function submitProgramOnServer(params: {
  code: string;
  language: SupportedLanguage;
  labSessionId: string;
  experimentId: string;
}): Promise<{
  ok: boolean;
  status: number;
  error?: string;
  submission?: Submission;
  testCaseResults?: TestCaseResult[];
  conductionReport?: ConductionEvaluationReport;
  studentLabSession?: StudentLabSession;
  experimentEvaluation?: ExperimentEvaluationRecord;
  facultyNotification?: FacultyNotificationItem;
  compilationLog?: CompilationActivityLog;
  executionLog?: StudentExecutionLog;
}> {
  const cfg = getStoredJudge0Config();
  const judge0Config =
    !cfg.isMockEnabled && cfg.baseUrl && cfg.apiKey
      ? { useJudge0: true, baseUrl: cfg.baseUrl, apiKey: cfg.apiKey }
      : undefined;

  const res = await apiRequest<{
    error?: string;
    submission?: Submission;
    testCaseResults?: TestCaseResult[];
    conductionReport?: ConductionEvaluationReport;
    studentLabSession?: StudentLabSession;
    experimentEvaluation?: ExperimentEvaluationRecord;
    facultyNotification?: FacultyNotificationItem;
    compilationLog?: CompilationActivityLog;
    executionLog?: StudentExecutionLog;
  }>('/api/submit', {
    method: 'POST',
    body: JSON.stringify({
      ...params,
      judge0Config,
    }),
  });

  if (!res.ok) {
    return { ok: false, status: res.status, error: res.error };
  }

  return {
    ok: true,
    status: res.status,
    ...res.data,
  };
}

export async function testJudge0Endpoint(baseUrl: string, apiKey: string): Promise<{
  ok: boolean;
  message: string;
}> {
  const res = await apiRequest<{ ok: boolean; message: string }>('/api/execute/test-judge0', {
    method: 'POST',
    body: JSON.stringify({ baseUrl, apiKey }),
  });
  return {
    ok: Boolean(res.data?.ok),
    message: res.data?.message || res.error || 'Connection test failed.',
  };
}

export async function createAcademicSchemeApi(
  payload: Partial<AcademicScheme> & { activateImmediately?: boolean }
) {
  return apiRequest<{
    scheme: AcademicScheme;
    schemes: AcademicScheme[];
    activeScheme: AcademicScheme;
  }>('/api/schemes', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateAcademicSchemeApi(id: string, payload: Partial<AcademicScheme>) {
  return apiRequest<{
    scheme: AcademicScheme;
    schemes: AcademicScheme[];
    activeScheme: AcademicScheme;
  }>(`/api/schemes/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function activateAcademicSchemeApi(id: string) {
  return apiRequest<{
    scheme: AcademicScheme;
    schemes: AcademicScheme[];
    activeScheme: AcademicScheme;
  }>(`/api/schemes/${encodeURIComponent(id)}/activate`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export async function saveFacultySubjectApi(payload: Partial<Subject> & { id?: string }) {
  if (payload.id) {
    return apiRequest<{ subject: Subject; subjects: Subject[] }>(
      `/api/faculty/subjects/${encodeURIComponent(payload.id)}`,
      { method: 'PUT', body: JSON.stringify(payload) }
    );
  }
  return apiRequest<{ subject: Subject; subjects: Subject[] }>('/api/faculty/subjects', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function saveFacultyExperimentApi(payload: Partial<Experiment> & { id?: string }) {
  if (payload.id) {
    return apiRequest<{ experiment: Experiment; experiments: Experiment[] }>(
      `/api/faculty/experiments/${encodeURIComponent(payload.id)}`,
      { method: 'PUT', body: JSON.stringify(payload) }
    );
  }
  return apiRequest<{ experiment: Experiment; experiments: Experiment[] }>('/api/faculty/experiments', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function deleteFacultyExperimentApi(id: string) {
  return apiRequest<{ ok: boolean; experiments: Experiment[] }>(
    `/api/faculty/experiments/${encodeURIComponent(id)}`,
    { method: 'DELETE' }
  );
}

export async function assignLabProgramApi(payload: {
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
}) {
  return apiRequest<{
    session: LabSession;
    assignedCount: number;
    evaluations: ExperimentEvaluationRecord[];
  }>('/api/faculty/assign-program', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function reviewConductionBreakdownApi(
  studentId: string,
  experimentId: string,
  payload: {
    executionMarks?: number;
    rubricBreakdown5?: RubricComponentBreakdown;
    waiveDeductions?: boolean;
    facultyOverrideReason: string;
    facultyRemarks?: string;
  }
) {
  return apiRequest<{ evaluation: ExperimentEvaluationRecord }>(
    `/api/evaluations/${encodeURIComponent(studentId)}/${encodeURIComponent(experimentId)}/review`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
}

