import type { PlasmoCSConfig } from "plasmo";
import { AutoApply } from "../core/auto-apply";
import type {
  AutoApplyState,
  ExtensionMessage,
  ExtensionStatusResponse,
} from "../core/types";
import { InstahyreStrategy } from "../strategies/instahyre";

export const config: PlasmoCSConfig = {
  matches: ["https://www.instahyre.com/*", "https://instahyre.com/*"],
  run_at: "document_idle",
};

const STORAGE_KEY = "autoApplyState";

const strategy = new InstahyreStrategy();
const autoApply = new AutoApply(strategy);

function persistState(state: AutoApplyState): void {
  if (typeof chrome !== "undefined" && chrome.storage?.local) {
    void chrome.storage.local.set({ [STORAGE_KEY]: state });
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

