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

async function captureExternalApplyUrl(
  triggerExternalClick: () => void
): Promise<string | null> {
  await sendRuntimeMessage({ type: "START_EXTERNAL_TAB_CAPTURE" });
  triggerExternalClick();
  const response = await sendRuntimeMessage({
    type: "FINISH_EXTERNAL_TAB_CAPTURE",
    timeoutMs: 5500,
  });
  return response?.capturedUrl ?? null;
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
