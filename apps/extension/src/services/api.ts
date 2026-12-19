import type {
  AiProviderConfigDto,
  AnswerQuestionRequest,
  AnswerQuestionResponse,
  AuthResponse,
  AutoApplyBatchPlan,
  AutoApplyStepAction,
  AutoApplyStepRequest,
  CreateSavedJobInput,
  LearnQuestionInput,
  ResolveQuestionsBatchInput,
  ResolveQuestionsBatchResponse,
  ResumePdfResponse,
  SavedJobDto,
  SavedJobStatus,
  UpdateSavedJobInput,
  UserProfileDto,
} from "@repo/shared";

export function getApiBaseUrl(): string {
  return (
    process.env.PLASMO_PUBLIC_API_URL ||
    "http://localhost:4000/api"
  );
}

export function getDashboardUrl(): string {
  const base =
    process.env.PLASMO_PUBLIC_DASHBOARD_URL?.replace(/\/$/, "") ||
    "http://localhost:3000";
  return base.endsWith("/dashboard") ? base : `${base}/dashboard`;
}

export async function authenticateWithGoogleToken(
  accessToken: string
): Promise<AuthResponse> {
  const response = await fetch(`${getApiBaseUrl()}/auth/google`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ accessToken }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(body || `Google authentication failed (${response.status})`);
  }

  return (await response.json()) as AuthResponse;
}

export async function saveJobToApi(
  token: string,
  job: CreateSavedJobInput
): Promise<SavedJobDto> {
  if (!job.externalUrl || job.externalUrl.includes("#instahyre=")) {
    throw new Error("Refusing to save placeholder #instahyre= URL");
  }

  const response = await fetch(`${getApiBaseUrl()}/saved-jobs`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(job),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(body || `Failed to save job (${response.status})`);
  }

  return (await response.json()) as SavedJobDto;
}

export async function fetchUserProfileFromApi(
  token: string
): Promise<UserProfileDto> {
  const response = await fetch(`${getApiBaseUrl()}/profile`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(body || `Failed to load profile (${response.status})`);
  }

  return (await response.json()) as UserProfileDto;
}

export async function answerQuestionViaApi(
  token: string,
  input: AnswerQuestionRequest
): Promise<AnswerQuestionResponse> {
  const response = await fetch(`${getApiBaseUrl()}/profile/answer-question`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(body || `Failed to answer question (${response.status})`);
  }

  return (await response.json()) as AnswerQuestionResponse;
}

export interface PaginatedSavedJobsResponse {
  items: SavedJobDto[];
  pageInfo: {
    page: number;
    limit: number;
    totalFiltered: number;
    hasMore: boolean;
    nextPage: number | null;
  };
}

export async function fetchSavedJobsFromApi(
  token: string,
  params: { status?: SavedJobStatus; page?: number; limit?: number } = {}
): Promise<PaginatedSavedJobsResponse> {
  const qs = new URLSearchParams();
  if (params.status) qs.set("status", params.status);
  if (params.page) qs.set("page", String(params.page));
  if (params.limit) qs.set("limit", String(params.limit));

  const response = await fetch(`${getApiBaseUrl()}/saved-jobs?${qs.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(body || `Failed to load saved jobs (${response.status})`);
  }

  return (await response.json()) as PaginatedSavedJobsResponse;
}

export async function updateSavedJobStatusInApi(
  token: string,
  jobId: string,
  patch: UpdateSavedJobInput
): Promise<SavedJobDto> {
  const response = await fetch(`${getApiBaseUrl()}/saved-jobs/${jobId}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(patch),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(body || `Failed to update job status (${response.status})`);
  }

  return (await response.json()) as SavedJobDto;
}

export async function requestAiAutoApplyPlan(
  token: string,
  input: AutoApplyStepRequest
): Promise<AutoApplyBatchPlan> {
  const response = await fetch(`${getApiBaseUrl()}/ai/auto-apply-plan`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(body || `AI step plan failed (${response.status})`);
  }

  return (await response.json()) as AutoApplyBatchPlan;
}

export async function fetchAiProvidersFromApi(
  token: string
): Promise<AiProviderConfigDto[]> {
  const response = await fetch(`${getApiBaseUrl()}/ai/providers`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch AI providers (${response.status})`);
  }

  return (await response.json()) as AiProviderConfigDto[];
}

export async function requestAiAutoApplyStep(
  token: string,
  input: AutoApplyStepRequest
): Promise<AutoApplyStepAction> {
  const response = await fetch(`${getApiBaseUrl()}/ai/auto-apply-step`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(body || `AI step decision failed (${response.status})`);
  }

  return (await response.json()) as AutoApplyStepAction;
}

export async function fetchBackendResumePdf(
  token: string
): Promise<ResumePdfResponse> {
  const response = await fetch(`${getApiBaseUrl()}/profile/resume-pdf`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(body || `Failed to load resume PDF (${response.status})`);
  }

  return (await response.json()) as ResumePdfResponse;
}

export async function resolveQuestionsBatchViaApi(
  token: string,
  input: ResolveQuestionsBatchInput
): Promise<ResolveQuestionsBatchResponse> {
  const response = await fetch(`${getApiBaseUrl()}/questions/resolve-batch`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    throw new Error(`Question resolve-batch failed (${response.status})`);
  }

  return (await response.json()) as ResolveQuestionsBatchResponse;
}

export async function learnQuestionViaApi(
  token: string,
  input: LearnQuestionInput
): Promise<void> {
  await fetch(`${getApiBaseUrl()}/questions/learn`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  }).catch(() => {});
}

