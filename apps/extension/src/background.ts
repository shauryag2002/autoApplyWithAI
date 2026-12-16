import type { ExtensionMessage, ExtensionStatusResponse } from "./core/types";
import { saveJobToApi } from "./services/api";
import { signInWithGoogle, signOutGoogle } from "./services/auth";
import {
  getAuthSession,
  getLocalSavedSummary,
  markLocalJobSynced,
  upsertLocalSavedJob,
} from "./services/storage";

async function handleSaveExternalJob(
  message: Extract<ExtensionMessage, { type: "SAVE_EXTERNAL_JOB" }>
): Promise<ExtensionStatusResponse> {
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

chrome.runtime.onMessage.addListener(
  (
    message: ExtensionMessage,
    _sender,
    sendResponse: (response: ExtensionStatusResponse) => void
  ) => {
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
        .then((session) => sendResponse({ ok: true, session }))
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

    return false;
  }
);

