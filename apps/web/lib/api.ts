import type {
  AiProviderConfigDto,
  AuthResponse,
  AuthUser,
  AutofillResumeRequest,
  AutofillResumeResponse,
  GlobalQuestionDto,
  LearnQuestionInput,
  ReorderAiProvidersInput,
  SavedJobDto,
  SavedJobStatus,
  SuggestedQuestionAnswer,
  SuggestQuestionAnswersInput,
  TestAiProviderInput,
  UpdateProfileInput,
  UpdateSavedJobInput,
  UpsertAiProviderInput,
  UserProfileDto,
} from "@repo/shared";

export class ApiRequestError extends Error {
  public readonly status: number;
  public readonly code?: string;
  public readonly requiresUserApiKey: boolean;

  constructor(
    message: string,
    status: number,
    options?: { code?: string; requiresUserApiKey?: boolean }
  ) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.code = options?.code;
    this.requiresUserApiKey = Boolean(options?.requiresUserApiKey);
  }
}

export interface SavedJobsResponse {
  items: SavedJobDto[];
  counts: {
    total: number;
    pending: number;
    applied: number;
    needsReview?: number;
    failed?: number;
    archived: number;
    uniqueHrEmails: number;
  };
  hrEmails: string[];
  pageInfo: {
    page: number;
    limit: number;
    totalFiltered: number;
    hasMore: boolean;
    nextPage: number | null;
  };
}

function getApiBaseUrl(): string {
  if (typeof window === "undefined") {
    const internalServiceUrl = process.env.API_URL?.replace(/\/$/, "");
    if (internalServiceUrl) {
      return new URL("/api", internalServiceUrl).toString();
    }
  }

  return (
    process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ||
    (typeof window === "undefined" ? "http://localhost:4000/api" : "/api")
  );
}

async function requestJson<T>(
  path: string,
  options: RequestInit & { token?: string } = {}
): Promise<T> {
  const { token, headers, ...rest } = options;
  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    ...rest,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
  });

  if (!response.ok) {
    const text = await response.text();
    let parsed: {
      message?: string | string[];
      code?: string;
      requiresUserApiKey?: boolean;
    } | null = null;
    try {
      parsed = JSON.parse(text) as {
        message?: string | string[];
        code?: string;
        requiresUserApiKey?: boolean;
      };
    } catch {
      parsed = null;
    }

    const message = Array.isArray(parsed?.message)
      ? parsed.message.join(", ")
      : parsed?.message || text || `Request failed (${response.status})`;

    throw new ApiRequestError(message, response.status, {
      code: parsed?.code,
      requiresUserApiKey: parsed?.requiresUserApiKey,
    });
  }

  return (await response.json()) as T;
}

export function exchangeGoogleAccessToken(
  accessToken: string
): Promise<AuthResponse> {
  return requestJson<AuthResponse>("/auth/google", {
    method: "POST",
    body: JSON.stringify({ accessToken }),
  });
}

export function fetchCurrentUser(token: string): Promise<AuthUser> {
  return requestJson<AuthUser>("/auth/me", { token });
}

export function fetchSavedJobs(
  token: string,
  params: {
    status?: SavedJobStatus;
    search?: string;
    page?: number;
    limit?: number;
  } = {}
): Promise<SavedJobsResponse> {
  const query = new URLSearchParams();
  if (params.status) {
    query.set("status", params.status);
  }
  if (params.search?.trim()) {
    query.set("search", params.search.trim());
  }
  if (params.page) {
    query.set("page", String(params.page));
  }
  if (params.limit) {
    query.set("limit", String(params.limit));
  }
  const suffix = query.toString() ? `?${query.toString()}` : "";
  return requestJson<SavedJobsResponse>(`/saved-jobs${suffix}`, { token });
}

export function updateSavedJob(
  token: string,
  id: string,
  input: UpdateSavedJobInput
): Promise<SavedJobDto> {
  return requestJson<SavedJobDto>(`/saved-jobs/${id}`, {
    method: "PATCH",
    token,
    body: JSON.stringify(input),
  });
}

export function deleteSavedJob(
  token: string,
  id: string
): Promise<{ deleted: true }> {
  return requestJson<{ deleted: true }>(`/saved-jobs/${id}`, {
    method: "DELETE",
    token,
  });
}

export function fetchProfile(token: string): Promise<UserProfileDto> {
  return requestJson<UserProfileDto>("/profile", { token });
}

export function updateProfile(
  token: string,
  input: UpdateProfileInput
): Promise<UserProfileDto> {
  return requestJson<UserProfileDto>("/profile", {
    method: "PATCH",
    token,
    body: JSON.stringify(input),
  });
}

export function autofillProfileFromResume(
  token: string,
  input: AutofillResumeRequest
): Promise<AutofillResumeResponse> {
  return requestJson<AutofillResumeResponse>("/profile/autofill-resume", {
    method: "POST",
    token,
    body: JSON.stringify(input),
  });
}

export function fetchAiProviders(token: string): Promise<AiProviderConfigDto[]> {
  return requestJson<AiProviderConfigDto[]>("/ai/providers", { token });
}

export function upsertAiProvider(
  token: string,
  input: UpsertAiProviderInput
): Promise<AiProviderConfigDto[]> {
  return requestJson<AiProviderConfigDto[]>("/ai/providers", {
    method: "PUT",
    token,
    body: JSON.stringify(input),
  });
}

export function reorderAiProviders(
  token: string,
  input: ReorderAiProvidersInput
): Promise<AiProviderConfigDto[]> {
  return requestJson<AiProviderConfigDto[]>("/ai/providers/reorder", {
    method: "PATCH",
    token,
    body: JSON.stringify(input),
  });
}

export function testAiProvider(
  token: string,
  input: TestAiProviderInput
): Promise<{ ok: boolean; model: string; message: string }> {
  return requestJson<{ ok: boolean; model: string; message: string }>(
    "/ai/providers/test",
    {
      method: "POST",
      token,
      body: JSON.stringify(input),
    }
  );
}

export function fetchCommunityQuestions(token: string): Promise<{
  unanswered: GlobalQuestionDto[];
  all: GlobalQuestionDto[];
}> {
  return requestJson<{
    unanswered: GlobalQuestionDto[];
    all: GlobalQuestionDto[];
  }>("/questions/community", { token });
}

export function suggestQuestionAnswersWithAi(
  token: string,
  input: SuggestQuestionAnswersInput
): Promise<{ suggestions: SuggestedQuestionAnswer[] }> {
  return requestJson<{ suggestions: SuggestedQuestionAnswer[] }>(
    "/questions/suggest-ai",
    {
      method: "POST",
      token,
      body: JSON.stringify(input),
    }
  );
}

export function learnCommunityQuestion(
  token: string,
  input: LearnQuestionInput
): Promise<{ saved: true; globalQuestionId: string | null }> {
  return requestJson<{ saved: true; globalQuestionId: string | null }>(
    "/questions/learn",
    {
      method: "POST",
      token,
      body: JSON.stringify(input),
    }
  );
}

