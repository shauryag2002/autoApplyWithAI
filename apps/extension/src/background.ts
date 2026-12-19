import type {
  AnswerQuestionRequest,
  AnswerQuestionResponse,
  CreateSavedJobInput,
  UserProfileDto,
} from "@repo/shared";
import type { ExtensionMessage, ExtensionStatusResponse } from "./core/types";
import {
  answerQuestionViaApi,
  fetchBackendResumePdf,
  fetchUserProfileFromApi,
  saveJobToApi,
} from "./services/api";
import { signInWithGoogle, signOutGoogle } from "./services/auth";
import { SavedJobsQueueRunner } from "./engine/SavedJobsQueueRunner";
import {
  arrayBufferToBase64,
  getNaukriUpdaterConfig,
  getNaukriUpdaterSnapshot,
  getStoredResumeFileFromIdb,
  saveNaukriUpdaterConfig,
  saveNaukriUpdaterStatus,
  saveResumeBase64ToIdb,
} from "./services/naukriUpdaterStorage";
import {
  getAuthSession,
  getCachedUserProfile,
  getLocalSavedSummary,
  markLocalJobSynced,
  setAiAutoSubmitSetting,
  setAiFreeModeSetting,
  setCachedUserProfile,
  upsertLocalSavedJob,
} from "./services/storage";

interface TabCaptureSession {
  openerTabId: number;
  windowId?: number;
  restoreFocus: boolean;
  pendingJobDraft?: CreateSavedJobInput;
  createdTabId: number | null;
  capturedUrl: string | null;
  settled: boolean;
  settledPromise: Promise<string | null>;
  waiters: Array<(url: string | null) => void>;
  cleanup: () => void;
}

const activeCaptures = new Map<number, TabCaptureSession>();
const tabCaptureHistory = new Map<number, TabCaptureSession>();
const resolvedOutcomesByWorkerTab = new Map<
  number,
  ExtensionStatusResponse["outcome"]
>();
const inFlightCareerResolutions = new Map<
  number,
  Promise<ExtensionStatusResponse>
>();
let activeSearchTabId: number | null = null;
const NAUKRI_DAILY_RESUME_ALARM = "naukri-daily-resume-refresh";
const NAUKRI_PROFILE_URL = "https://www.naukri.com/mnjuser/profile";
let isNaukriRefreshRunning = false;
const savedJobsRunner = new SavedJobsQueueRunner();

function computeNextDailyRunTimestamp(hour: number, minute: number): number {
  const now = new Date();
  const next = new Date(now);
  next.setHours(hour, minute, 0, 0);
  if (next.getTime() <= now.getTime()) {
    next.setDate(next.getDate() + 1);
  }
  return next.getTime();
}

async function syncNaukriResumeAlarm(): Promise<string | undefined> {
  const config = await getNaukriUpdaterConfig();
  await chrome.alarms.clear(NAUKRI_DAILY_RESUME_ALARM);

  if (!config.enabled) {
    await saveNaukriUpdaterStatus({ nextRunAt: undefined });
    return undefined;
  }

  const when = computeNextDailyRunTimestamp(config.hour, config.minute);
  await chrome.alarms.create(NAUKRI_DAILY_RESUME_ALARM, {
    when,
    periodInMinutes: 1440,
  });

  const alarm = await chrome.alarms.get(NAUKRI_DAILY_RESUME_ALARM);
  const nextRunAt = alarm?.scheduledTime
    ? new Date(alarm.scheduledTime).toISOString()
    : new Date(when).toISOString();

  await saveNaukriUpdaterStatus({ nextRunAt });
  return nextRunAt;
}

async function runNaukriProfileRefresh(
  trigger: "alarm" | "manual"
): Promise<ExtensionStatusResponse["outcome"]> {
  if (isNaukriRefreshRunning) {
    return {
      status: "skipped",
      message: "Naukri profile refresh is already running",
    };
  }

  isNaukriRefreshRunning = true;
  await saveNaukriUpdaterStatus({
    isRunning: true,
    lastMessage: `Starting ${trigger === "alarm" ? "scheduled 9 AM" : "manual"} Naukri profile refresh...`,
  });

  let profileTabId: number | undefined;
  try {
    const config = await getNaukriUpdaterConfig();
    let resumeBase64: string | undefined;
    let resumeFileName: string | undefined;
    let resumeMimeType: string | undefined;

    if (config.mode === "resume" || config.mode === "both") {
      const storedResume = await getStoredResumeFileFromIdb().catch(() => null);
      if (storedResume) {
        resumeBase64 = arrayBufferToBase64(storedResume.buffer);
        resumeFileName = storedResume.name;
        resumeMimeType = storedResume.type;
      } else {
        const session = await getAuthSession();
        if (session?.accessToken) {
          const remote = await fetchBackendResumePdf(session.accessToken).catch(
            () => null
          );
          if (remote?.available && remote.base64) {
            const fileName = remote.fileName || "resume.pdf";
            const mimeType = remote.mimeType || "application/pdf";
            await saveResumeBase64ToIdb({
              base64: remote.base64,
              fileName,
              mimeType,
            });
            resumeBase64 = remote.base64;
            resumeFileName = fileName;
            resumeMimeType = mimeType;
          }
        }
      }
    }

    const tab = await chrome.tabs.create({
      url: NAUKRI_PROFILE_URL,
      active: false,
    });
    profileTabId = tab.id;
    if (profileTabId === undefined) {
      throw new Error("Could not open Naukri profile tab");
    }

    await waitForTabComplete(profileTabId, 20000);
    await new Promise((r) => setTimeout(r, 1600));

    const response = await sendMessageWithRetry(
      profileTabId,
      {
        type: "RUN_NAUKRI_PROFILE_REFRESH",
        mode: config.mode,
        ...(resumeBase64 ? { resumeBase64, resumeFileName, resumeMimeType } : {}),
      },
      6
    );

    const outcome: ExtensionStatusResponse["outcome"] = response?.outcome ?? {
      status: "skipped",
      message: "Profile content script did not respond. Reload Naukri and retry.",
    };

    const alarm = await chrome.alarms.get(NAUKRI_DAILY_RESUME_ALARM);
    await saveNaukriUpdaterStatus({
      isRunning: false,
      lastRunAt: new Date().toISOString(),
      lastResult:
        outcome.status === "applied" || outcome.status === "completed"
          ? "success"
          : outcome.status === "failed"
            ? "error"
            : "skipped",
      lastMessage: outcome.message,
      nextRunAt: alarm?.scheduledTime
        ? new Date(alarm.scheduledTime).toISOString()
        : undefined,
    });

    emitDebugLog("naukri.dailyBoost", `${trigger}: ${outcome.message}`);
    return outcome;
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    const alarm = await chrome.alarms.get(NAUKRI_DAILY_RESUME_ALARM).catch(() => undefined);
    await saveNaukriUpdaterStatus({
      isRunning: false,
      lastRunAt: new Date().toISOString(),
      lastResult: "error",
      lastMessage: message,
      nextRunAt: alarm?.scheduledTime
        ? new Date(alarm.scheduledTime).toISOString()
        : undefined,
    });
    return { status: "failed", message };
  } finally {
    isNaukriRefreshRunning = false;
    if (profileTabId !== undefined) {
      await chrome.tabs.remove(profileTabId).catch(() => {});
    }
  }
}

chrome.runtime.onInstalled.addListener(() => {
  void syncNaukriResumeAlarm();
});

chrome.runtime.onStartup.addListener(() => {
  void syncNaukriResumeAlarm();
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === NAUKRI_DAILY_RESUME_ALARM) {
    void runNaukriProfileRefresh("alarm");
  }
});

function emitDebugLog(scope: string, message: string, rawDom?: string): void {
  console.info(`[AutoApply:${scope}]`, message);
  if (rawDom) {
    console.info(`[AutoApply:${scope}:DOM]`, rawDom.slice(0, 1500));
  }
  if (activeSearchTabId !== null) {
    chrome.tabs
      .sendMessage(activeSearchTabId, {
        type: "NAUKRI_DEBUG_LOG",
        scope,
        message,
        ...(rawDom ? { rawDom } : {}),
      } satisfies ExtensionMessage)
      .catch(() => {});
  }
}

function isHttpUrl(url?: string): url is string {
  return Boolean(url && /^https?:\/\//i.test(url));
}

function isIntermediateBoardUrl(url: string): boolean {
  try {
    const hostname = new URL(url).hostname;
    return (
      hostname === "instahyre.com" ||
      hostname.endsWith(".instahyre.com") ||
      hostname === "naukri.com" ||
      hostname.endsWith(".naukri.com")
    );
  } catch {
    return false;
  }
}

function startExternalTabCapture(
  openerTabId: number,
  windowId?: number,
  restoreFocus = true,
  pendingJobDraft?: CreateSavedJobInput
): void {
  activeCaptures.get(openerTabId)?.cleanup();

  let resolveSettled!: (url: string | null) => void;
  const settledPromise = new Promise<string | null>((resolve) => {
    resolveSettled = resolve;
  });

  const session: TabCaptureSession = {
    openerTabId,
    windowId,
    restoreFocus,
    pendingJobDraft,
    createdTabId: null,
    capturedUrl: null,
    settled: false,
    settledPromise,
    waiters: [],
    cleanup: () => {},
  };

  let settleTimer: ReturnType<typeof setTimeout> | null = null;

  const finalize = (url: string | null) => {
    if (session.settled) {
      return;
    }
    session.settled = true;
    if (settleTimer !== null) {
      clearTimeout(settleTimer);
      settleTimer = null;
    }
    session.capturedUrl = url;
    emitDebugLog("tabCapture.finalize", `settled url=${url ?? "null"} createdTabId=${session.createdTabId ?? "none"}`);

    const tabToClose = session.createdTabId;
    session.cleanup();

    if (tabToClose !== null) {
      chrome.tabs.remove(tabToClose).catch(() => {});
    }
    if (session.restoreFocus) {
      chrome.tabs.update(openerTabId, { active: true }).catch(() => {});
    }

    resolveSettled(url);
    for (const resolve of session.waiters) {
      resolve(url);
    }
    session.waiters = [];
  };

  const evaluateCandidateUrl = (
    url: string | undefined,
    isComplete: boolean,
    fromSameTab = false
  ) => {
    if (!isHttpUrl(url)) {
      return;
    }
    emitDebugLog(
      "tabCapture.url",
      `candidate="${url}" complete=${isComplete} sameTab=${fromSameTab}`
    );

    if (!isIntermediateBoardUrl(url)) {
      session.capturedUrl = url;
      if (settleTimer === null) {
        // Wait 750ms after opening company careers page before closing and saving
        settleTimer = setTimeout(() => {
          finalize(session.capturedUrl);
        }, 750);
      }
      return;
    }

    if (!fromSameTab) {
      session.capturedUrl = url;
      if (isComplete && settleTimer === null) {
        settleTimer = setTimeout(() => {
          if (!session.settled) {
            finalize(session.capturedUrl);
          }
        }, 1200);
      }
    }
  };

  const onCreated = (tab: chrome.tabs.Tab) => {
    emitDebugLog(
      "tabs.onCreated",
      `id=${tab.id} opener=${tab.openerTabId} expectedOpener=${openerTabId} win=${tab.windowId} expectedWin=${windowId} pendingUrl="${tab.pendingUrl ?? ""}" url="${tab.url ?? ""}"`
    );
    if (session.settled || session.createdTabId !== null || tab.id === undefined) {
      return;
    }
    const matchesOpener =
      tab.openerTabId === openerTabId ||
      (tab.openerTabId === undefined &&
        windowId !== undefined &&
        tab.windowId === windowId);
    if (!matchesOpener) {
      return;
    }

    session.createdTabId = tab.id;
    evaluateCandidateUrl(tab.pendingUrl ?? tab.url, tab.status === "complete");
  };

  const onUpdated = (
    tabId: number,
    changeInfo: chrome.tabs.TabChangeInfo,
    tab: chrome.tabs.Tab
  ) => {
    if (session.settled) {
      return;
    }
    if (tabId === openerTabId && (changeInfo.url || changeInfo.status === "complete")) {
      const openerUrl = changeInfo.url ?? tab.url;
      emitDebugLog("tabs.onUpdated.opener", `tabId=${tabId} url="${openerUrl ?? ""}" status=${changeInfo.status ?? ""}`);
      evaluateCandidateUrl(openerUrl, changeInfo.status === "complete", true);
      return;
    }
    if (tabId !== session.createdTabId) {
      return;
    }
    evaluateCandidateUrl(
      changeInfo.url ?? tab.pendingUrl ?? tab.url,
      changeInfo.status === "complete"
    );
  };

  chrome.tabs.onCreated.addListener(onCreated);
  chrome.tabs.onUpdated.addListener(onUpdated);

  session.cleanup = () => {
    chrome.tabs.onCreated.removeListener(onCreated);
    chrome.tabs.onUpdated.removeListener(onUpdated);
    if (activeCaptures.get(openerTabId) === session) {
      activeCaptures.delete(openerTabId);
    }
  };

  activeCaptures.set(openerTabId, session);
  tabCaptureHistory.set(openerTabId, session);
}

function finishExternalTabCapture(
  openerTabId: number,
  timeoutMs = 5500
): Promise<string | null> {
  const session = activeCaptures.get(openerTabId) ?? tabCaptureHistory.get(openerTabId);
  if (!session) {
    return Promise.resolve(null);
  }
  if (session.settled) {
    return Promise.resolve(session.capturedUrl);
  }

  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      const latestUrl = session.capturedUrl;
      if (!session.settled) {
        session.settled = true;
        const tabToClose = session.createdTabId;
        session.cleanup();
        if (tabToClose !== null) {
          chrome.tabs.remove(tabToClose).catch(() => {});
        }
        if (session.restoreFocus) {
          chrome.tabs.update(openerTabId, { active: true }).catch(() => {});
        }
      }
      resolve(latestUrl);
    }, timeoutMs);

    session.waiters.push((url) => {
      clearTimeout(timer);
      resolve(url);
    });
  });
}

async function handleSaveExternalJob(
  message: Extract<ExtensionMessage, { type: "SAVE_EXTERNAL_JOB" }>
): Promise<ExtensionStatusResponse> {
  if (
    !message.job.externalUrl ||
    message.job.externalUrl.includes("#instahyre=")
  ) {
    const savedSummary = await getLocalSavedSummary();
    return {
      ok: false,
      savedSummary,
      error: "Skipped placeholder #instahyre= URL",
    };
  }

  await upsertLocalSavedJob(message.job, false);

  const session = await getAuthSession();
  if (session?.accessToken) {
    try {
      await saveJobToApi(session.accessToken, message.job);
      await markLocalJobSynced(message.job.externalUrl);
    } catch {
      // Stored locally so the user never loses a saved job when the API is offline.
    }
  }

  const savedSummary = await getLocalSavedSummary();
  return { ok: true, savedSummary };
}

async function waitForTabComplete(
  tabId: number,
  timeoutMs = 15000
): Promise<void> {
  const existing = await chrome.tabs.get(tabId).catch(() => null);
  if (existing?.status === "complete") {
    return;
  }

  await new Promise<void>((resolve) => {
    const timer = setTimeout(() => {
      chrome.tabs.onUpdated.removeListener(onUpdated);
      resolve();
    }, timeoutMs);

    const onUpdated = (
      updatedTabId: number,
      changeInfo: chrome.tabs.TabChangeInfo
    ) => {
      if (updatedTabId === tabId && changeInfo.status === "complete") {
        clearTimeout(timer);
        chrome.tabs.onUpdated.removeListener(onUpdated);
        resolve();
      }
    };

    chrome.tabs.onUpdated.addListener(onUpdated);
  });
}

async function sendMessageWithRetry(
  tabId: number,
  message: ExtensionMessage,
  retries = 5
): Promise<ExtensionStatusResponse | undefined> {
  for (let attempt = 0; attempt < retries; attempt++) {
    // Stop retrying if this tab already triggered an external tab capture (e.g. Naukri navigated on click)
    if (tabCaptureHistory.has(tabId)) {
      return undefined;
    }

    const response = await new Promise<ExtensionStatusResponse | undefined>(
      (resolve) => {
        chrome.tabs.sendMessage(
          tabId,
          message,
          (res?: ExtensionStatusResponse) => {
            if (chrome.runtime.lastError) {
              resolve(undefined);
              return;
            }
            resolve(res);
          }
        );
      }
    );

    if (response) {
      return response;
    }
    if (tabCaptureHistory.has(tabId)) {
      return undefined;
    }
    await new Promise((r) => setTimeout(r, 500));
  }

  return undefined;
}

async function openAndResolveCareerTab(
  targetUrl: string,
  waitMs = 750
): Promise<{ url: string | null; extractedEmails: string[] }> {
  if (!isHttpUrl(targetUrl)) {
    return { url: null, extractedEmails: [] };
  }

  let careerTabId: number | undefined;
  try {
    const careerTab = await chrome.tabs.create({
      url: targetUrl,
      active: false,
    });
    careerTabId = careerTab.id;
    if (careerTabId === undefined) {
      return { url: null, extractedEmails: [] };
    }

    let latestUrl = isHttpUrl(careerTab.pendingUrl)
      ? careerTab.pendingUrl
      : isHttpUrl(careerTab.url)
        ? careerTab.url
        : targetUrl;

    const settledUrl = await new Promise<string | null>((resolve) => {
      let finished = false;
      let externalSettleTimer: ReturnType<typeof setTimeout> | null = null;

      const cleanupAndResolve = (url: string | null) => {
        if (finished) {
          return;
        }
        finished = true;
        clearTimeout(overallTimer);
        if (externalSettleTimer !== null) {
          clearTimeout(externalSettleTimer);
        }
        chrome.tabs.onUpdated.removeListener(onUpdated);
        resolve(url);
      };

      const overallTimer = setTimeout(() => {
        cleanupAndResolve(latestUrl);
      }, 8000);

      const maybeScheduleExternalSettle = (url: string, isComplete: boolean) => {
        if (!isHttpUrl(url)) {
          return;
        }
        latestUrl = url;
        if (!isIntermediateBoardUrl(url)) {
          if (isComplete) {
            if (externalSettleTimer !== null) {
              clearTimeout(externalSettleTimer);
            }
            externalSettleTimer = setTimeout(() => {
              cleanupAndResolve(latestUrl);
            }, waitMs);
          } else if (externalSettleTimer === null) {
            externalSettleTimer = setTimeout(() => {
              cleanupAndResolve(latestUrl);
            }, Math.max(waitMs, 4000));
          }
        }
      };

      const onUpdated = (
        updatedTabId: number,
        changeInfo: chrome.tabs.TabChangeInfo,
        tab: chrome.tabs.Tab
      ) => {
        if (updatedTabId !== careerTabId) {
          return;
        }
        const nextUrl = changeInfo.url ?? tab.pendingUrl ?? tab.url ?? latestUrl;
        emitDebugLog(
          "careerTab.updated",
          `tabId=${updatedTabId} status=${changeInfo.status ?? ""} url="${nextUrl}"`
        );
        maybeScheduleExternalSettle(nextUrl, changeInfo.status === "complete");
      };

      chrome.tabs.onUpdated.addListener(onUpdated);
      maybeScheduleExternalSettle(latestUrl, careerTab.status === "complete");
    });

    const refreshed = await chrome.tabs.get(careerTabId).catch(() => null);
    const finalCandidate =
      refreshed?.url && isHttpUrl(refreshed.url) ? refreshed.url : settledUrl;

    emitDebugLog(
      "careerTab.resolved",
      `target="${targetUrl}" final="${finalCandidate ?? ""}"`
    );

    if (
      finalCandidate &&
      isHttpUrl(finalCandidate) &&
      !isIntermediateBoardUrl(finalCandidate) &&
      !finalCandidate.includes("#instahyre=")
    ) {
      let extractedEmails: string[] = [];
      try {
        if (chrome.scripting?.executeScript) {
          await chrome.scripting
            .executeScript({
              target: { tabId: careerTabId! },
              files: ["assets/ai-agent-inject.js"],
            })
            .catch(() => {});
        }
        const snapRes = await Promise.race([
          new Promise<ExtensionStatusResponse | undefined>((resolve) => {
            chrome.tabs.sendMessage(
              careerTabId!,
              { type: "CAPTURE_DOM_SNAPSHOT" } satisfies ExtensionMessage,
              (response?: ExtensionStatusResponse) => {
                if (chrome.runtime.lastError) {
                  resolve(undefined);
                  return;
                }
                resolve(response);
              }
            );
          }),
          new Promise<undefined>((resolve) =>
            setTimeout(() => resolve(undefined), 1500)
          ),
        ]);
        extractedEmails = snapRes?.domSnapshot?.extractedEmails ?? [];
      } catch {
        extractedEmails = [];
      }
      return { url: finalCandidate, extractedEmails };
    }

    return { url: null, extractedEmails: [] };
  } finally {
    if (careerTabId !== undefined) {
      await chrome.tabs.remove(careerTabId).catch(() => {});
    }
  }
}

async function handleResolveAndOpenCareerUrl(
  message: Extract<ExtensionMessage, { type: "RESOLVE_AND_OPEN_CAREER_URL" }>,
  senderTabId?: number
): Promise<ExtensionStatusResponse> {
  const workPromise = (async (): Promise<ExtensionStatusResponse> => {
    let finalUrl: string | null = null;
    let resolvedEmails: string[] = [];
    const existingSession =
      senderTabId !== undefined
        ? (activeCaptures.get(senderTabId) ?? tabCaptureHistory.get(senderTabId))
        : undefined;

    if (existingSession) {
      if (
        existingSession.settled &&
        existingSession.capturedUrl &&
        isHttpUrl(existingSession.capturedUrl) &&
        !isIntermediateBoardUrl(existingSession.capturedUrl)
      ) {
        finalUrl = existingSession.capturedUrl;
      } else if (!existingSession.settled && existingSession.createdTabId !== null && senderTabId !== undefined) {
        const captured = await finishExternalTabCapture(senderTabId, 5000);
        if (captured && isHttpUrl(captured) && !isIntermediateBoardUrl(captured)) {
          finalUrl = captured;
        }
      } else if (!existingSession.settled) {
        existingSession.settled = true;
        existingSession.cleanup();
        for (const waiter of existingSession.waiters) {
          waiter(null);
        }
        existingSession.waiters = [];
      }
    }

    if (!finalUrl) {
      const resolved = await openAndResolveCareerTab(
        message.targetUrl,
        message.waitMs ?? 750
      );
      finalUrl = resolved.url;
      resolvedEmails = resolved.extractedEmails;
    }

    if (
      finalUrl &&
      isHttpUrl(finalUrl) &&
      !isIntermediateBoardUrl(finalUrl) &&
      !finalUrl.includes("#instahyre=")
    ) {
      const session = await getAuthSession().catch(() => null);
      const userEmail = session?.user?.email?.trim().toLowerCase();
      const filteredResolved = resolvedEmails.filter(
        (email) => email.trim().toLowerCase() !== userEmail
      );
      const mergedEmails = Array.from(
        new Set([...message.draft.hrEmails, ...filteredResolved])
      );
      const finalJob: CreateSavedJobInput = {
        ...message.draft,
        externalUrl: finalUrl,
        hrEmails: mergedEmails,
      };
      await handleSaveExternalJob({ type: "SAVE_EXTERNAL_JOB", job: finalJob });
      const outcome: ExtensionStatusResponse["outcome"] = {
        status: "saved",
        message: `Saved external link: ${finalJob.title} (${finalJob.company})`,
      };
      if (senderTabId !== undefined) {
        resolvedOutcomesByWorkerTab.set(senderTabId, outcome);
      }
      return { ok: true, capturedUrl: finalUrl, outcome };
    }

    const outcome: ExtensionStatusResponse["outcome"] = {
      status: "skipped",
      message: `Skipped ${message.draft.title} (could not capture company-site redirect URL)`,
    };
    if (senderTabId !== undefined) {
      resolvedOutcomesByWorkerTab.set(senderTabId, outcome);
    }
    return { ok: true, capturedUrl: null, outcome };
  })();

  if (senderTabId !== undefined) {
    inFlightCareerResolutions.set(senderTabId, workPromise);
  }

  try {
    return await workPromise;
  } finally {
    if (
      senderTabId !== undefined &&
      inFlightCareerResolutions.get(senderTabId) === workPromise
    ) {
      inFlightCareerResolutions.delete(senderTabId);
    }
  }
}

async function finalizeCapturedExternalDraft(
  captureSession: TabCaptureSession
): Promise<ExtensionStatusResponse["outcome"]> {
  const capturedUrl = await finishExternalTabCapture(
    captureSession.openerTabId,
    7000
  );

  const draft = captureSession.pendingJobDraft;
  if (
    capturedUrl &&
    isHttpUrl(capturedUrl) &&
    !isIntermediateBoardUrl(capturedUrl) &&
    draft
  ) {
    const finalJob: CreateSavedJobInput = {
      ...draft,
      externalUrl: capturedUrl,
    };
    await handleSaveExternalJob({ type: "SAVE_EXTERNAL_JOB", job: finalJob });
    return {
      status: "saved",
      message: `Saved external link: ${finalJob.title} (${finalJob.company})`,
    };
  }

  return {
    status: "skipped",
    message: `Skipped ${draft?.title ?? "job"} (could not capture company-site redirect URL)`,
  };
}

async function handleProcessNaukriJobTab(
  message: Extract<ExtensionMessage, { type: "PROCESS_NAUKRI_JOB_TAB" }>,
  openerTabId?: number
): Promise<ExtensionStatusResponse> {
  if (openerTabId !== undefined) {
    activeSearchTabId = openerTabId;
  }
  emitDebugLog(
    "naukri.worker",
    `Processing card title="${message.title ?? ""}" company="${message.company ?? ""}" url="${message.jobUrl}"`
  );

  if (!isHttpUrl(message.jobUrl)) {
    return {
      ok: true,
      outcome: { status: "skipped", message: "Invalid Naukri job URL" },
    };
  }

  let createdTabId: number | undefined;
  let activatedTab = false;

  try {
    const tab = await chrome.tabs.create({
      url: message.jobUrl,
      active: false,
      ...(openerTabId !== undefined ? { openerTabId } : {}),
    });
    createdTabId = tab.id;
    if (createdTabId === undefined) {
      return {
        ok: true,
        outcome: { status: "skipped", message: "Could not open background tab" },
      };
    }

    tabCaptureHistory.delete(createdTabId);
    resolvedOutcomesByWorkerTab.delete(createdTabId);
    inFlightCareerResolutions.delete(createdTabId);

    const resolveFallbackOutcome = async (): Promise<
      ExtensionStatusResponse["outcome"] | undefined
    > => {
      const inFlight = inFlightCareerResolutions.get(createdTabId!);
      if (inFlight) {
        const resolved = await inFlight;
        if (resolved.outcome) {
          return resolved.outcome;
        }
      }
      const alreadyResolved = resolvedOutcomesByWorkerTab.get(createdTabId!);
      if (alreadyResolved) {
        return alreadyResolved;
      }
      const captureStarted = tabCaptureHistory.get(createdTabId!);
      if (captureStarted) {
        return finalizeCapturedExternalDraft(captureStarted);
      }
      return undefined;
    };

    await waitForTabComplete(createdTabId, 15000);
    await new Promise((r) => setTimeout(r, 1100));

    let workerResponse = await sendMessageWithRetry(createdTabId, {
      type: "RUN_NAUKRI_SINGLE_JOB",
      fallbackMeta: {
        title: message.title,
        company: message.company,
        location: message.location,
      },
    });

    // If Naukri clicked #company-site-button and navigated JD tab mid-response, finish capture & save here
    if (!workerResponse?.outcome) {
      const fallbackOutcome = await resolveFallbackOutcome();
      if (fallbackOutcome) {
        return { ok: true, outcome: fallbackOutcome };
      }
    }

    // If hidden tab throttling/hydration stalled rendering, briefly surface tab so React hydrates
    if (
      workerResponse?.outcome?.status === "skipped" &&
      workerResponse.outcome.message.startsWith("Naukri job page did not render")
    ) {
      activatedTab = true;
      await chrome.tabs.update(createdTabId, { active: true }).catch(() => {});
      await new Promise((r) => setTimeout(r, 2000));
      workerResponse = await sendMessageWithRetry(createdTabId, {
        type: "RUN_NAUKRI_SINGLE_JOB",
        fallbackMeta: {
          title: message.title,
          company: message.company,
          location: message.location,
        },
      });

      if (!workerResponse?.outcome) {
        const fallbackOnRetry = await resolveFallbackOutcome();
        if (fallbackOnRetry) {
          return { ok: true, outcome: fallbackOnRetry };
        }
      }
    }

    if (workerResponse?.outcome) {
      return { ok: true, outcome: workerResponse.outcome };
    }

    return {
      ok: true,
      outcome: {
        status: "skipped",
        message: `Could not run worker on ${message.title ?? "Naukri job"}`,
      },
    };
  } finally {
    if (createdTabId !== undefined) {
      tabCaptureHistory.delete(createdTabId);
      resolvedOutcomesByWorkerTab.delete(createdTabId);
      inFlightCareerResolutions.delete(createdTabId);
      await chrome.tabs.remove(createdTabId).catch(() => {});
    }
    if (activatedTab && openerTabId !== undefined) {
      await chrome.tabs.update(openerTabId, { active: true }).catch(() => {});
    }
  }
}

chrome.runtime.onMessage.addListener(
  (
    message: ExtensionMessage,
    sender,
    sendResponse: (response: ExtensionStatusResponse) => void
  ) => {
    if (message.type === "START_EXTERNAL_TAB_CAPTURE") {
      const tabId = sender.tab?.id;
      if (tabId !== undefined) {
        startExternalTabCapture(
          tabId,
          sender.tab?.windowId,
          message.restoreFocus ?? true,
          message.pendingJobDraft
        );
      }
      sendResponse({ ok: true });
      return false;
    }

    if (message.type === "PROCESS_NAUKRI_JOB_TAB") {
      void handleProcessNaukriJobTab(message, sender.tab?.id)
        .then(sendResponse)
        .catch((error: unknown) =>
          sendResponse({
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          })
        );
      return true;
    }

    if (message.type === "NAUKRI_DEBUG_LOG") {
      emitDebugLog(message.scope, message.message, message.rawDom);
      sendResponse({ ok: true });
      return false;
    }

    if (message.type === "RESOLVE_AND_OPEN_CAREER_URL") {
      void handleResolveAndOpenCareerUrl(message, sender.tab?.id)
        .then(sendResponse)
        .catch((error: unknown) =>
          sendResponse({
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          })
        );
      return true;
    }

    if (message.type === "FINISH_EXTERNAL_TAB_CAPTURE") {
      const tabId = sender.tab?.id;
      if (tabId === undefined) {
        sendResponse({ ok: true, capturedUrl: null });
        return false;
      }
      void finishExternalTabCapture(tabId, message.timeoutMs)
        .then((capturedUrl) => sendResponse({ ok: true, capturedUrl }))
        .catch(() => sendResponse({ ok: true, capturedUrl: null }));
      return true;
    }

    if (message.type === "GET_AUTH_SESSION") {
      void getAuthSession()
        .then((session) => sendResponse({ ok: true, session }))
        .catch((error: unknown) =>
          sendResponse({
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          })
        );
      return true;
    }

    if (message.type === "GOOGLE_SIGN_IN") {
      void signInWithGoogle()
        .then(async (session) => {
          if (session?.accessToken) {
            try {
              const profile = await fetchUserProfileFromApi(session.accessToken);
              await setCachedUserProfile(profile);
            } catch {
              // Non-fatal if profile sync fails during sign-in
            }
          }
          sendResponse({ ok: true, session });
        })
        .catch((error: unknown) =>
          sendResponse({
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          })
        );
      return true;
    }

    if (message.type === "GET_USER_PROFILE") {
      void (async (): Promise<UserProfileDto | null> => {
        const cached = await getCachedUserProfile();
        if (cached && !message.forceRefresh) {
          return cached;
        }
        const session = await getAuthSession();
        if (!session?.accessToken) {
          return cached;
        }
        try {
          const fresh = await fetchUserProfileFromApi(session.accessToken);
          await setCachedUserProfile(fresh);
          return fresh;
        } catch {
          return cached;
        }
      })()
        .then((userProfile) => sendResponse({ ok: true, userProfile }))
        .catch((error: unknown) =>
          sendResponse({
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          })
        );
      return true;
    }

    if (message.type === "ANSWER_SCREENING_QUESTION") {
      void (async (): Promise<AnswerQuestionResponse> => {
        const session = await getAuthSession();
        if (!session?.accessToken) {
          return { matched: false, answer: null, source: "none" };
        }
        return answerQuestionViaApi(session.accessToken, message.request);
      })()
        .then((answerResult) => sendResponse({ ok: true, answerResult }))
        .catch((error: unknown) =>
          sendResponse({
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          })
        );
      return true;
    }

    if (message.type === "GOOGLE_SIGN_OUT") {
      void signOutGoogle()
        .then(() => sendResponse({ ok: true, session: null }))
        .catch((error: unknown) =>
          sendResponse({
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          })
        );
      return true;
    }

    if (message.type === "SAVE_EXTERNAL_JOB") {
      void handleSaveExternalJob(message)
        .then(sendResponse)
        .catch((error: unknown) =>
          sendResponse({
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          })
        );
      return true;
    }

    if (message.type === "GET_SAVED_SUMMARY") {
      void getLocalSavedSummary()
        .then((savedSummary) => sendResponse({ ok: true, savedSummary }))
        .catch((error: unknown) =>
          sendResponse({
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          })
        );
      return true;
    }

    if (message.type === "GET_NAUKRI_UPDATER_STATE") {
      void (async () => {
        await syncNaukriResumeAlarm();
        return getNaukriUpdaterSnapshot();
      })()
        .then((naukriUpdater) => sendResponse({ ok: true, naukriUpdater }))
        .catch((error: unknown) =>
          sendResponse({
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          })
        );
      return true;
    }

    if (message.type === "UPDATE_NAUKRI_UPDATER_CONFIG") {
      void (async () => {
        await saveNaukriUpdaterConfig(message.patch);
        await syncNaukriResumeAlarm();
        return getNaukriUpdaterSnapshot();
      })()
        .then((naukriUpdater) => sendResponse({ ok: true, naukriUpdater }))
        .catch((error: unknown) =>
          sendResponse({
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          })
        );
      return true;
    }

    if (message.type === "RUN_NAUKRI_PROFILE_REFRESH_NOW") {
      void (async () => {
        const outcome = await runNaukriProfileRefresh("manual");
        const naukriUpdater = await getNaukriUpdaterSnapshot();
        return { outcome, naukriUpdater };
      })()
        .then(({ outcome, naukriUpdater }) =>
          sendResponse({ ok: true, outcome, naukriUpdater })
        )
        .catch((error: unknown) =>
          sendResponse({
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          })
        );
      return true;
    }

    if (message.type === "GET_AI_ENGINE_STATE") {
      void savedJobsRunner
        .getState()
        .then((aiRunnerState) => sendResponse({ ok: true, aiRunnerState }))
        .catch((error: unknown) =>
          sendResponse({
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          })
        );
      return true;
    }

    if (message.type === "SET_AI_AUTO_SUBMIT") {
      void (async () => {
        await setAiAutoSubmitSetting(message.autoSubmit);
        return savedJobsRunner.setAutoSubmit(message.autoSubmit);
      })()
        .then((aiRunnerState) => sendResponse({ ok: true, aiRunnerState }))
        .catch((error: unknown) =>
          sendResponse({
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          })
        );
      return true;
    }

    if (message.type === "SET_AI_FREE_MODE") {
      void (async () => {
        await setAiFreeModeSetting(message.aiFreeMode);
        return savedJobsRunner.setAiFreeMode(message.aiFreeMode);
      })()
        .then((aiRunnerState) => sendResponse({ ok: true, aiRunnerState }))
        .catch((error: unknown) =>
          sendResponse({
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          })
        );
      return true;
    }

    if (message.type === "FILL_ACTIVE_TAB_FORM") {
      void savedJobsRunner
        .runSingleActiveTab(message.tabId)
        .then((aiRunnerState) => sendResponse({ ok: true, aiRunnerState }))
        .catch((error: unknown) =>
          sendResponse({
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          })
        );
      return true;
    }

    if (message.type === "START_SAVED_JOBS_RUNNER") {
      void savedJobsRunner
        .startBatchQueue()
        .then((aiRunnerState) => sendResponse({ ok: true, aiRunnerState }))
        .catch((error: unknown) =>
          sendResponse({
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          })
        );
      return true;
    }

    if (message.type === "PAUSE_SAVED_JOBS_RUNNER") {
      void savedJobsRunner
        .pause()
        .then((aiRunnerState) => sendResponse({ ok: true, aiRunnerState }))
        .catch((error: unknown) =>
          sendResponse({
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          })
        );
      return true;
    }

    if (message.type === "RESUME_SAVED_JOBS_RUNNER") {
      void savedJobsRunner
        .resume()
        .then((aiRunnerState) => sendResponse({ ok: true, aiRunnerState }))
        .catch((error: unknown) =>
          sendResponse({
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          })
        );
      return true;
    }

    if (message.type === "STOP_SAVED_JOBS_RUNNER") {
      void savedJobsRunner
        .stop()
        .then((aiRunnerState) => sendResponse({ ok: true, aiRunnerState }))
        .catch((error: unknown) =>
          sendResponse({
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          })
        );
      return true;
    }

    return false;
  }
);
