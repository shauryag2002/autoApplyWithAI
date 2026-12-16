import type { ExtensionMessage, ExtensionStatusResponse } from "./core/types";
import { saveJobToApi } from "./services/api";
import { signInWithGoogle, signOutGoogle } from "./services/auth";
import {
  getAuthSession,
  getLocalSavedSummary,
  markLocalJobSynced,
  upsertLocalSavedJob,
} from "./services/storage";

interface TabCaptureSession {
  openerTabId: number;
  windowId?: number;
  createdTabId: number | null;
  capturedUrl: string | null;
  settled: boolean;
  waiters: Array<(url: string | null) => void>;
  cleanup: () => void;
}

const activeCaptures = new Map<number, TabCaptureSession>();

function isHttpUrl(url?: string): url is string {
  return Boolean(url && /^https?:\/\//i.test(url));
}

function isInstahyreUrl(url: string): boolean {
  try {
    const hostname = new URL(url).hostname;
    return hostname === "instahyre.com" || hostname.endsWith(".instahyre.com");
  } catch {
    return false;
  }
}

function startExternalTabCapture(
  openerTabId: number,
  windowId?: number
): void {
  activeCaptures.get(openerTabId)?.cleanup();

  const session: TabCaptureSession = {
    openerTabId,
    windowId,
    createdTabId: null,
    capturedUrl: null,
    settled: false,
    waiters: [],
    cleanup: () => {},
  };

  const finalize = (url: string | null) => {
    if (session.settled) {
      return;
    }
    session.settled = true;
    session.capturedUrl = url;

    const tabToClose = session.createdTabId;
    session.cleanup();

    if (tabToClose !== null) {
      chrome.tabs.remove(tabToClose).catch(() => {});
    }
    chrome.tabs.update(openerTabId, { active: true }).catch(() => {});

    for (const resolve of session.waiters) {
      resolve(url);
    }
    session.waiters = [];
  };

  const evaluateCandidateUrl = (
    url: string | undefined,
    isComplete: boolean
  ) => {
    if (!isHttpUrl(url)) {
      return;
    }
    if (!isInstahyreUrl(url)) {
      finalize(url);
      return;
    }
    session.capturedUrl = url;
    if (isComplete) {
      // Give client-side redirects a brief moment after instahyre redirect loads
      setTimeout(() => {
        if (!session.settled) {
          finalize(session.capturedUrl);
        }
      }, 600);
    }
  };

  const onCreated = (tab: chrome.tabs.Tab) => {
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
    if (session.settled || tabId !== session.createdTabId) {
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
}

function finishExternalTabCapture(
  openerTabId: number,
  timeoutMs = 5500
): Promise<string | null> {
  const session = activeCaptures.get(openerTabId);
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
        chrome.tabs.update(openerTabId, { active: true }).catch(() => {});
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

chrome.runtime.onMessage.addListener(
  (
    message: ExtensionMessage,
    sender,
    sendResponse: (response: ExtensionStatusResponse) => void
  ) => {
    if (message.type === "START_EXTERNAL_TAB_CAPTURE") {
      const tabId = sender.tab?.id;
      if (tabId !== undefined) {
        startExternalTabCapture(tabId, sender.tab?.windowId);
      }
      sendResponse({ ok: true });
      return false;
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
