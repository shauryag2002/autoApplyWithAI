import type {
  AuthResponse,
  AuthUser,
  SavedJobDto,
  SavedJobStatus,
  UpdateSavedJobInput,
} from "@repo/shared";

export interface SavedJobsResponse {
  items: SavedJobDto[];
  counts: {
    total: number;
    pending: number;
    applied: number;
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
    throw new Error(text || `Request failed (${response.status})`);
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

