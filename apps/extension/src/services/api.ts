import type {
  AnswerQuestionRequest,
  AnswerQuestionResponse,
  AuthResponse,
  CreateSavedJobInput,
  SavedJobDto,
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

