import type { CreateSavedJobInput } from "@repo/shared";
import type { PlasmoCSConfig } from "plasmo";
import { AutoApply } from "../core/auto-apply";
import type {
  AutoApplyState,
  ExtensionMessage,
  ExtensionStatusResponse,
} from "../core/types";
import { STORAGE_KEYS } from "../services/storage";
import { InstahyreStrategy } from "../strategies/instahyre";

export const config: PlasmoCSConfig = {
  matches: ["https://www.instahyre.com/*", "https://instahyre.com/*"],
  run_at: "document_idle",
};

const BRIDGE_SOURCE = "autoapply-instahyre-bridge";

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

async function saveExternalJob(job: CreateSavedJobInput): Promise<void> {
  await sendRuntimeMessage({ type: "SAVE_EXTERNAL_JOB", job });
}

function captureFromMainWorld(timeoutMs = 5000): Promise<string | null> {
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
          }
        | undefined;
      if (
        !payload ||
        payload.source !== BRIDGE_SOURCE ||
        payload.type !== "CAPTURED_SOURCED_URL" ||
        payload.requestId !== requestId
      ) {
        return;
      }
      clearTimeout(timer);
      window.removeEventListener("message", onMessage);
      resolve(payload.url ?? null);
    };

    const timer = window.setTimeout(() => {
      window.removeEventListener("message", onMessage);
      resolve(null);
    }, timeoutMs + 500);

    window.addEventListener("message", onMessage);
    window.postMessage(
      {
        source: BRIDGE_SOURCE,
        type: "CAPTURE_SOURCED_APPLY",
        requestId,
        timeoutMs,
      },
      "*"
    );
  });
}

async function captureExternalApplyUrl(
  _triggerExternalClick: () => void
): Promise<string | null> {
  await sendRuntimeMessage({ type: "START_EXTERNAL_TAB_CAPTURE" });

  // MAIN-world script inspects Angular scope and hooks window.open / fetch / XHR while clicking
  const mainWorldPromise = captureFromMainWorld(5000);
  const tabCapturePromise = sendRuntimeMessage({
    type: "FINISH_EXTERNAL_TAB_CAPTURE",
    timeoutMs: 5500,
  }).then((res) => res?.capturedUrl ?? null);

  const mainUrl = await mainWorldPromise;
  if (mainUrl) {
    return mainUrl;
  }

  return tabCapturePromise;
}

const strategy = new InstahyreStrategy({
  onSaveExternalJob: saveExternalJob,
  captureExternalApplyUrl,
});
const autoApply = new AutoApply(strategy);

function persistState(state: AutoApplyState): void {
  if (typeof chrome !== "undefined" && chrome.storage?.local) {
    void chrome.storage.local.set({ [STORAGE_KEYS.AUTO_APPLY_STATE]: state });
  }
}

autoApply.subscribe((state) => {
  persistState(state);
});

persistState(autoApply.getState());

chrome.runtime.onMessage.addListener(
  (
    message: ExtensionMessage,
    _sender,
    sendResponse: (response: ExtensionStatusResponse) => void
  ) => {
    if (message.type === "GET_STATUS") {
      sendResponse({ ok: true, state: autoApply.getState() });
      return false;
    }

    if (message.type === "START_AUTO_APPLY") {
      if (!autoApply.isRunning()) {
        void autoApply.start(message.config);
      }
      sendResponse({ ok: true, state: autoApply.getState() });
      return false;
    }

    if (message.type === "STOP_AUTO_APPLY") {
      autoApply.stop();
      sendResponse({ ok: true, state: autoApply.getState() });
      return false;
    }

    return false;
  }
);
