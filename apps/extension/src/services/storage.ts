import type { CreateSavedJobInput, UserProfileDto } from "@repo/shared";
import type { AiRunnerState, AuthSession, LocalSavedJob } from "../core/types";

export const STORAGE_KEYS = {
  AUTO_APPLY_STATE: "autoApplyState",
  AUTH_SESSION: "authSession",
  LOCAL_SAVED_JOBS: "localSavedJobs",
  USER_PROFILE: "cachedUserProfile",
  NAUKRI_UPDATER_CONFIG: "naukriUpdaterConfig",
  NAUKRI_UPDATER_STATUS: "naukriUpdaterStatus",
  AI_AUTO_SUBMIT: "aiAutoSubmit",
  AI_FREE_MODE: "aiFreeMode",
  AI_RUNNER_STATE: "aiRunnerState",
} as const;

export async function getAuthSession(): Promise<AuthSession | null> {
  const result = await chrome.storage.local.get(STORAGE_KEYS.AUTH_SESSION);
  return (result[STORAGE_KEYS.AUTH_SESSION] as AuthSession | undefined) ?? null;
}

export async function setAuthSession(session: AuthSession): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEYS.AUTH_SESSION]: session });
}

export async function clearAuthSession(): Promise<void> {
  await chrome.storage.local.remove([
    STORAGE_KEYS.AUTH_SESSION,
    STORAGE_KEYS.USER_PROFILE,
  ]);
}

export async function getCachedUserProfile(): Promise<UserProfileDto | null> {
  const result = await chrome.storage.local.get(STORAGE_KEYS.USER_PROFILE);
  return (result[STORAGE_KEYS.USER_PROFILE] as UserProfileDto | undefined) ?? null;
}

export async function setCachedUserProfile(
  profile: UserProfileDto
): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEYS.USER_PROFILE]: profile });
}

export async function getLocalSavedJobs(): Promise<LocalSavedJob[]> {
  const result = await chrome.storage.local.get(STORAGE_KEYS.LOCAL_SAVED_JOBS);
  return (
    (result[STORAGE_KEYS.LOCAL_SAVED_JOBS] as LocalSavedJob[] | undefined) ?? []
  );
}

export async function upsertLocalSavedJob(
  job: CreateSavedJobInput,
  synced = false
): Promise<LocalSavedJob> {
  const current = await getLocalSavedJobs();
  const index = current.findIndex((item) => item.externalUrl === job.externalUrl);

  const mergedEmails = Array.from(
    new Set([
      ...(index >= 0 ? (current[index]?.hrEmails ?? []) : []),
      ...job.hrEmails,
    ])
  );

  const entry: LocalSavedJob = {
    ...(index >= 0 ? current[index] : {}),
    ...job,
    hrEmails: mergedEmails,
    localId:
      index >= 0
        ? current[index]!.localId
        : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    savedAt: index >= 0 ? current[index]!.savedAt : new Date().toISOString(),
    synced: synced || (index >= 0 ? Boolean(current[index]!.synced) : false),
  };

  if (index >= 0) {
    current[index] = entry;
  } else {
    current.unshift(entry);
  }

  await chrome.storage.local.set({
    [STORAGE_KEYS.LOCAL_SAVED_JOBS]: current.slice(0, 250),
  });

  return entry;
}

export async function markLocalJobSynced(externalUrl: string): Promise<void> {
  const current = await getLocalSavedJobs();
  const next = current.map((item) =>
    item.externalUrl === externalUrl ? { ...item, synced: true } : item
  );
  await chrome.storage.local.set({ [STORAGE_KEYS.LOCAL_SAVED_JOBS]: next });
}

export async function getLocalSavedSummary(): Promise<{
  pendingCount: number;
  hrEmailCount: number;
}> {
  const jobs = await getLocalSavedJobs();
  const emails = new Set<string>();
  for (const job of jobs) {
    for (const email of job.hrEmails) {
      emails.add(email.toLowerCase());
    }
  }
  return {
    pendingCount: jobs.length,
    hrEmailCount: emails.size,
  };
}

export async function getAiAutoSubmitSetting(): Promise<boolean> {
  const result = await chrome.storage.local.get(STORAGE_KEYS.AI_AUTO_SUBMIT);
  const stored = result[STORAGE_KEYS.AI_AUTO_SUBMIT];
  return typeof stored === "boolean" ? stored : true;
}

export async function setAiAutoSubmitSetting(enabled: boolean): Promise<boolean> {
  await chrome.storage.local.set({ [STORAGE_KEYS.AI_AUTO_SUBMIT]: enabled });
  return enabled;
}

export async function getAiFreeModeSetting(): Promise<boolean> {
  const result = await chrome.storage.local.get(STORAGE_KEYS.AI_FREE_MODE);
  const stored = result[STORAGE_KEYS.AI_FREE_MODE];
  return typeof stored === "boolean" ? stored : false;
}

export async function setAiFreeModeSetting(enabled: boolean): Promise<boolean> {
  await chrome.storage.local.set({ [STORAGE_KEYS.AI_FREE_MODE]: enabled });
  return enabled;
}

export async function getAiRunnerState(): Promise<AiRunnerState> {
  const [result, autoSubmit, aiFreeMode] = await Promise.all([
    chrome.storage.local.get(STORAGE_KEYS.AI_RUNNER_STATE),
    getAiAutoSubmitSetting(),
    getAiFreeModeSetting(),
  ]);
  const stored = result[STORAGE_KEYS.AI_RUNNER_STATE] as
    | Partial<AiRunnerState>
    | undefined;
  return {
    mode: stored?.mode ?? "idle",
    status: stored?.status ?? "idle",
    autoSubmit,
    aiFreeMode,
    totalJobs: stored?.totalJobs ?? 0,
    processedCount: stored?.processedCount ?? 0,
    currentIndex: stored?.currentIndex ?? 0,
    currentJobTitle: stored?.currentJobTitle,
    currentCompany: stored?.currentCompany,
    appliedCount: stored?.appliedCount ?? 0,
    reviewCount: stored?.reviewCount ?? 0,
    failedCount: stored?.failedCount ?? 0,
    lastMessage: stored?.lastMessage ?? "Ready to fill forms or run saved queue.",
    logs: stored?.logs ?? [],
  };
}

export async function saveAiRunnerState(state: AiRunnerState): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEYS.AI_RUNNER_STATE]: state });
}

