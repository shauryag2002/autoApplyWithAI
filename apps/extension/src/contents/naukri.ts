import type {
  AnswerQuestionRequest,
  AnswerQuestionResponse,
  CreateSavedJobInput,
  UserProfileDto,
} from "@repo/shared";
import type { PlasmoCSConfig } from "plasmo";
import { AutoApply } from "../core/auto-apply";
import type {
  ApplicationOutcome,
  AutoApplyState,
  ExtensionMessage,
  ExtensionStatusResponse,
} from "../core/types";
import { runNaukriProfileRefreshOnPage } from "../lib/naukri-profile-refresh";
import { STORAGE_KEYS } from "../services/storage";
import { NaukriStrategy, type NaukriJobMeta } from "../strategies/naukri";

export const config: PlasmoCSConfig = {
  matches: ["https://www.naukri.com/*", "https://*.naukri.com/*"],
  run_at: "document_idle",
};

const BRIDGE_SOURCE = "autoapply-naukri-bridge";

function sendRuntimeMessage(
  message: ExtensionMessage
): Promise<ExtensionStatusResponse | undefined> {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(
      message,
      (response?: ExtensionStatusResponse) => {
        resolve(response);
      }
    );
  });
}

function sendDebugLog(scope: string, message: string, rawDom?: string): void {
  void sendRuntimeMessage({
    type: "NAUKRI_DEBUG_LOG",
    scope,
    message,
    ...(rawDom ? { rawDom } : {}),
  });
}

const alreadySavedUrlsInBg = new Set<string>();

async function saveExternalJob(job: CreateSavedJobInput): Promise<void> {
  if (alreadySavedUrlsInBg.has(job.externalUrl)) {
    alreadySavedUrlsInBg.delete(job.externalUrl);
    return;
  }
  await sendRuntimeMessage({ type: "SAVE_EXTERNAL_JOB", job });
}

function captureFromMainWorld(timeoutMs = 4500): Promise<{
  url: string | null;
  debugLines: string[];
}> {
  return new Promise((resolve) => {
    const requestId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const onMessage = (event: MessageEvent) => {
      if (event.source !== window) return;
      const payload = event.data as
        | {
            source?: string;
            type?: string;
            requestId?: string;
            url?: string | null;
            debugLines?: string[];
          }
        | undefined;
      if (
        !payload ||
        payload.source !== BRIDGE_SOURCE ||
        payload.type !== "CAPTURED_NAUKRI_APPLY" ||
        payload.requestId !== requestId
      ) {
        return;
      }
      clearTimeout(timer);
      window.removeEventListener("message", onMessage);
      resolve({
        url: payload.url ?? null,
        debugLines: payload.debugLines ?? [],
      });
    };

    const timer = window.setTimeout(() => {
      window.removeEventListener("message", onMessage);
      resolve({ url: null, debugLines: ["ISOLATED bridge timeout"] });
    }, timeoutMs + 500);

    window.addEventListener("message", onMessage);
    window.postMessage(
      {
        source: BRIDGE_SOURCE,
        type: "CAPTURE_NAUKRI_APPLY",
        requestId,
        timeoutMs,
      },
      "*"
    );
  });
}

async function captureExternalApplyUrl(
  _triggerExternalClick: () => void,
  restoreFocus = true,
  pendingJobDraft?: CreateSavedJobInput
): Promise<string | null> {
  await sendRuntimeMessage({
    type: "START_EXTERNAL_TAB_CAPTURE",
    restoreFocus,
    ...(pendingJobDraft ? { pendingJobDraft } : {}),
  });

  // Trigger MAIN-world hooks + click simultaneously with background tab capture
  const mainPromise = captureFromMainWorld(4500);
  const tabPromise = sendRuntimeMessage({
    type: "FINISH_EXTERNAL_TAB_CAPTURE",
    timeoutMs: 6500,
  }).then((res) => res?.capturedUrl ?? null);

  const mainRes = await mainPromise;
  if (mainRes.debugLines.length > 0) {
    sendDebugLog("naukri.mainHooks", mainRes.debugLines.join(" | "));
  }

  if (mainRes.url) {
    if (pendingJobDraft) {
      sendDebugLog(
        "naukri.resolveCareer",
        `Opening intercepted URL in background tab: "${mainRes.url}"`
      );
      const resolved = await sendRuntimeMessage({
        type: "RESOLVE_AND_OPEN_CAREER_URL",
        targetUrl: mainRes.url,
        draft: pendingJobDraft,
        waitMs: 750,
      });
      if (resolved?.capturedUrl) {
        if (resolved.outcome?.status === "saved") {
          alreadySavedUrlsInBg.add(resolved.capturedUrl);
        }
        return resolved.capturedUrl;
      }
      return null;
    }

    // Allow 750ms settle when no job draft is attached
    await new Promise((r) => setTimeout(r, 750));
    return mainRes.url;
  }

  return tabPromise;
}

async function processJobInBackgroundTab(
  jobUrl: string,
  fallbackMeta?: NaukriJobMeta
): Promise<ApplicationOutcome> {
  const res = await sendRuntimeMessage({
    type: "PROCESS_NAUKRI_JOB_TAB",
    jobUrl,
    ...fallbackMeta,
  });

  if (res?.outcome) {
    return res.outcome;
  }

  return {
    status: "skipped",
    message: `Skipped ${fallbackMeta?.title ?? "job"} (no response from job tab)`,
  };
}

async function getUserProfile(forceRefresh = false): Promise<UserProfileDto | null> {
  const res = await sendRuntimeMessage({ type: "GET_USER_PROFILE", forceRefresh });
  return res?.userProfile ?? null;
}

async function answerQuestionFallback(
  request: AnswerQuestionRequest
): Promise<AnswerQuestionResponse | null> {
  const res = await sendRuntimeMessage({
    type: "ANSWER_SCREENING_QUESTION",
    request,
  });
  return res?.answerResult ?? null;
}

const strategy = new NaukriStrategy({
  onSaveExternalJob: saveExternalJob,
  captureExternalApplyUrl,
  processJobInBackgroundTab,
  onDebugLog: sendDebugLog,
  getUserProfile,
  answerQuestionFallback,
});
const autoApply = new AutoApply(strategy);

function persistState(state: AutoApplyState): void {
  if (typeof chrome !== "undefined" && chrome.storage?.local) {
    void chrome.storage.local.set({ [STORAGE_KEYS.AUTO_APPLY_STATE]: state });
  }
}

autoApply.subscribe((state) => {
  if (state.lastMessage) {
    console.info("[AutoApply Naukri]", state.status, state.lastMessage);
  }
  persistState(state);
});

chrome.runtime.onMessage.addListener(
  (
    message: ExtensionMessage,
    _sender,
    sendResponse: (response: ExtensionStatusResponse) => void
  ) => {
    if (message.type === "GET_STATUS") {
      persistState(autoApply.getState());
      sendResponse({ ok: true, state: autoApply.getState() });
      return false;
    }

    if (message.type === "START_AUTO_APPLY") {
      void autoApply.start(message.config);
      sendResponse({ ok: true, state: autoApply.getState() });
      return false;
    }

    if (message.type === "STOP_AUTO_APPLY") {
      autoApply.stop();
      sendResponse({ ok: true, state: autoApply.getState() });
      return false;
    }

    if (message.type === "NAUKRI_DEBUG_LOG") {
      if (message.rawDom) {
        console.groupCollapsed(`[AutoApply Debug][${message.scope}] ${message.message}`);
        console.log("Raw DOM:", message.rawDom);
        console.groupEnd();
      } else {
        console.info(`[AutoApply Debug][${message.scope}]`, message.message);
      }
      sendResponse({ ok: true });
      return false;
    }

    if (message.type === "RUN_NAUKRI_SINGLE_JOB") {
      strategy.setRestoreFocusOnCapture(false);
      void strategy
        .runSingleJobPass(message.fallbackMeta)
        .then((outcome) => sendResponse({ ok: true, outcome }))
        .catch((error: unknown) =>
          sendResponse({
            ok: true,
            outcome: {
              status: "skipped",
              message: error instanceof Error ? error.message : String(error),
            },
          })
        );
      return true;
    }

    if (message.type === "RUN_NAUKRI_PROFILE_REFRESH") {
      void runNaukriProfileRefreshOnPage({
        mode: message.mode,
        resumeBase64: message.resumeBase64,
        resumeFileName: message.resumeFileName,
        resumeMimeType: message.resumeMimeType,
      })
        .then((outcome) => sendResponse({ ok: true, outcome }))
        .catch((error: unknown) =>
          sendResponse({
            ok: true,
            outcome: {
              status: "failed",
              message: error instanceof Error ? error.message : String(error),
            },
          })
        );
      return true;
    }

    return false;
  }
);

