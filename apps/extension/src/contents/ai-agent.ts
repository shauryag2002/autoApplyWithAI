import type { PlasmoCSConfig } from "plasmo";
import type { ExtensionMessage, ExtensionStatusResponse } from "../core/types";
import {
  captureDomSnapshot,
  executeAgentAction,
  hasSubmissionConfirmation,
  highlightSubmitTarget,
  prefillStandardFields,
} from "../lib/domSnapshot";

export const config: PlasmoCSConfig = {
  matches: ["https://*/*", "http://localhost/*", "http://127.0.0.1/*"],
  run_at: "document_idle",
};

chrome.runtime.onMessage.addListener(
  (
    message: ExtensionMessage,
    _sender,
    sendResponse: (response: ExtensionStatusResponse) => void
  ) => {
    if (message.type === "PREFILL_STANDARD_FIELDS") {
      try {
        const prefillResult = prefillStandardFields(
          message.profile,
          message.resume
        );
        sendResponse({ ok: true, prefillResult });
      } catch (error: unknown) {
        sendResponse({
          ok: false,
          error: error instanceof Error ? error.message : String(error),
        });
      }
      return false;
    }

    if (message.type === "CAPTURE_DOM_SNAPSHOT") {
      try {
        const snapshot = captureDomSnapshot();
        sendResponse({ ok: true, domSnapshot: snapshot });
      } catch (error: unknown) {
        sendResponse({
          ok: false,
          error: error instanceof Error ? error.message : String(error),
        });
      }
      return false;
    }

    if (message.type === "EXECUTE_AGENT_ACTION") {
      void executeAgentAction(message.action, message.resume)
        .then((actionResult) => sendResponse({ ok: true, actionResult }))
        .catch((error: unknown) =>
          sendResponse({
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          })
        );
      return true;
    }

    if (message.type === "HIGHLIGHT_SUBMIT_TARGET") {
      const highlighted = highlightSubmitTarget(message.targetId);
      sendResponse({
        ok: highlighted,
        actionResult: {
          ok: highlighted,
          detail: highlighted
            ? `Highlighted ${message.targetId} for manual review`
            : `Submit button ${message.targetId} not found`,
        },
      });
      return false;
    }

    if (message.type === "CHECK_CONFIRMATION_STATE") {
      sendResponse({
        ok: true,
        confirmed: hasSubmissionConfirmation(),
      });
      return false;
    }

    return false;
  }
);

