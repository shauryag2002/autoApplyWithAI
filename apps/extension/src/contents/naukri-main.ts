import type { PlasmoCSConfig } from "plasmo";

export const config: PlasmoCSConfig = {
  matches: ["https://www.naukri.com/*", "https://*.naukri.com/*"],
  world: "MAIN",
  run_at: "document_idle",
};

const MESSAGE_SOURCE = "autoapply-naukri-bridge";

const APPLY_URL_KEY_REGEX =
  /(?:redirect|apply|application|career|careers|company|external|website|target|static|jd).*?(?:url|uri|link)|^(?:url|uri|link)$/i;

function isIgnorableAssetOrSocialUrl(parsed: URL): boolean {
  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === "naukimg.com" ||
    hostname.endsWith(".naukimg.com") ||
    hostname === "ambitionbox.com" ||
    hostname.endsWith(".ambitionbox.com") ||
    hostname === "infoedge.com" ||
    hostname.endsWith(".infoedge.com") ||
    hostname === "linkedin.com" ||
    hostname.endsWith(".linkedin.com") ||
    hostname === "facebook.com" ||
    hostname.endsWith(".facebook.com") ||
    hostname === "instagram.com" ||
    hostname.endsWith(".instagram.com") ||
    hostname === "twitter.com" ||
    hostname.endsWith(".twitter.com") ||
    hostname === "x.com" ||
    hostname.endsWith(".x.com") ||
    hostname === "youtube.com" ||
    hostname.endsWith(".youtube.com") ||
    hostname === "googletagmanager.com" ||
    hostname === "google-analytics.com"
  ) {
    return true;
  }
  return /\.(png|jpe?g|webp|svg|gif|ico|css|js|woff2?)$/i.test(parsed.pathname);
}

function isExternalCareerUrl(value: unknown): value is string {
  if (typeof value !== "string" || !/^https?:\/\//i.test(value)) {
    return false;
  }
  try {
    const parsed = new URL(value);
    const hostname = parsed.hostname.toLowerCase();
    if (hostname === "naukri.com" || hostname.endsWith(".naukri.com")) {
      return false;
    }
    return !isIgnorableAssetOrSocialUrl(parsed);
  } catch {
    return false;
  }
}

function isPlausibleRedirectTarget(raw: string): string | null {
  if (!raw || raw.startsWith("javascript:") || raw === "about:blank") {
    return null;
  }
  try {
    const resolved = new URL(raw, window.location.origin);
    if (resolved.protocol !== "http:" && resolved.protocol !== "https:") {
      return null;
    }
    if (isIgnorableAssetOrSocialUrl(resolved)) {
      return null;
    }
    const href = resolved.toString();
    // Skip Naukri's own confirmation / job listing self links
    if (
      (resolved.hostname === "naukri.com" ||
        resolved.hostname.endsWith(".naukri.com")) &&
      (resolved.pathname.includes("/job-listings-") ||
        resolved.pathname.includes("applyConfirmation") ||
        resolved.pathname.includes("confirmApply"))
    ) {
      return null;
    }
    return href;
  } catch {
    return null;
  }
}

function findUrlInObject(
  obj: unknown,
  depth = 0,
  allowAnyExternal = false
): string | null {
  if (!obj || typeof obj !== "object" || depth > 5) {
    return null;
  }

  if (Array.isArray(obj)) {
    for (const item of obj) {
      const nested = findUrlInObject(item, depth + 1, allowAnyExternal);
      if (nested) return nested;
    }
    return null;
  }

  const record = obj as Record<string, unknown>;
  for (const [key, val] of Object.entries(record)) {
    if (
      (allowAnyExternal || APPLY_URL_KEY_REGEX.test(key)) &&
      isExternalCareerUrl(val)
    ) {
      return val;
    }
    if (
      allowAnyExternal &&
      typeof val === "string" &&
      APPLY_URL_KEY_REGEX.test(key)
    ) {
      const redirect = isPlausibleRedirectTarget(val);
      if (redirect) return redirect;
    }
    if (val && typeof val === "object" && !/logo|image|social|review/i.test(key)) {
      const nested = findUrlInObject(val, depth + 1, allowAnyExternal);
      if (nested) return nested;
    }
  }

  return null;
}

function inspectReactAndNextData(): {
  foundUrl: string | null;
  notes: string[];
} {
  const notes: string[] = [];

  try {
    const win = window as unknown as {
      __NEXT_DATA__?: unknown;
      __INITIAL_STATE__?: unknown;
    };
    const nextScript = document.getElementById("__NEXT_DATA__");
    const nextObj =
      win.__NEXT_DATA__ ??
      (nextScript?.textContent
        ? (JSON.parse(nextScript.textContent) as unknown)
        : null);
    if (nextObj) {
      const urlFromNext = findUrlInObject(nextObj);
      notes.push(`__NEXT_DATA__=${urlFromNext ?? "none"}`);
      if (urlFromNext) return { foundUrl: urlFromNext, notes };
    }
    if (win.__INITIAL_STATE__) {
      const urlFromInit = findUrlInObject(win.__INITIAL_STATE__);
      notes.push(`__INITIAL_STATE__=${urlFromInit ?? "none"}`);
      if (urlFromInit) return { foundUrl: urlFromInit, notes };
    }
  } catch (err) {
    notes.push(`nextDataErr=${err instanceof Error ? err.message : String(err)}`);
  }

  const btn = document.querySelector<HTMLElement>(
    "#company-site-button, button.company-site-button, button[class*='company-site-button']"
  );
  if (btn) {
    for (const key of Object.keys(btn)) {
      if (key.startsWith("__reactProps$") || key.startsWith("__reactFiber$")) {
        const reactVal = (btn as unknown as Record<string, unknown>)[key];
        const url = findUrlInObject(reactVal);
        notes.push(`${key.slice(0, 14)}=${url ?? "none"}`);
        if (url) return { foundUrl: url, notes };
      }
    }
  }

  return { foundUrl: null, notes };
}

function findCompanySiteButton(): HTMLElement | null {
  const selectors = [
    "#company-site-button",
    "button.company-site-button",
    'button[class*="company-site-button"]',
  ];
  for (const selector of selectors) {
    const el = document.querySelector<HTMLElement>(selector);
    if (el) return el;
  }
  return null;
}

function captureViaPageHooks(timeoutMs: number): Promise<{
  url: string | null;
  debugLines: string[];
}> {
  return new Promise((resolve) => {
    const debugLines: string[] = [];
    const el = findCompanySiteButton();
    if (!el) {
      debugLines.push("MAIN: #company-site-button not found");
      resolve({ url: null, debugLines });
      return;
    }

    const inspected = inspectReactAndNextData();
    debugLines.push(`MAIN inspect: ${inspected.notes.join("; ") || "no react/next hints"}`);

    let settled = false;
    const origOpen = window.open;
    const origFetch = window.fetch;
    const origAnchorClick = HTMLAnchorElement.prototype.click;
    const origFormSubmit = HTMLFormElement.prototype.submit;
    const origXhrOpen = XMLHttpRequest.prototype.open;
    const origXhrSend = XMLHttpRequest.prototype.send;

    const cleanup = () => {
      window.open = origOpen;
      window.fetch = origFetch;
      HTMLAnchorElement.prototype.click = origAnchorClick;
      HTMLFormElement.prototype.submit = origFormSubmit;
      XMLHttpRequest.prototype.open = origXhrOpen;
      XMLHttpRequest.prototype.send = origXhrSend;
    };

    const finish = (url: string | null, reason: string) => {
      if (settled) return;
      settled = true;
      debugLines.push(`MAIN finish (${reason}): ${url ?? "null"}`);
      clearTimeout(timer);
      cleanup();
      resolve({ url, debugLines });
    };

    const timer = window.setTimeout(() => {
      finish(inspected.foundUrl, "timeout");
    }, timeoutMs);

    window.open = function (
      url?: string | URL,
      target?: string,
      features?: string
    ): Window | null {
      const raw = typeof url === "string" ? url : url?.toString() ?? "";
      const candidate = isPlausibleRedirectTarget(raw);
      debugLines.push(`MAIN window.open("${raw}", target="${target ?? ""}") -> ${candidate ?? "ignored"}`);
      if (candidate) {
        // Intercept BEFORE popup blocker drops it; background.ts will open & follow via chrome.tabs.create
        finish(candidate, "window.open");
        return null;
      }
      return origOpen.call(this, url, target, features);
    };

    HTMLAnchorElement.prototype.click = function (...args: []): void {
      const raw = this.href || this.getAttribute("href") || "";
      const candidate = isPlausibleRedirectTarget(raw);
      debugLines.push(`MAIN anchor.click("${raw}") -> ${candidate ?? "ignored"}`);
      if (candidate) {
        finish(candidate, "anchor.click");
        return;
      }
      origAnchorClick.apply(this, args);
    };

    HTMLFormElement.prototype.submit = function (...args: []): void {
      const raw = this.action || "";
      const candidate = isPlausibleRedirectTarget(raw);
      debugLines.push(`MAIN form.submit("${raw}") -> ${candidate ?? "ignored"}`);
      if (candidate) {
        finish(candidate, "form.submit");
        return;
      }
      origFormSubmit.apply(this, args);
    };

    window.fetch = (async (...args: Parameters<typeof fetch>) => {
      const reqUrl =
        typeof args[0] === "string"
          ? args[0]
          : args[0] instanceof Request
            ? args[0].url
            : String(args[0]);
      const response = await origFetch.apply(window, args);
      if (reqUrl.includes("naukri") || reqUrl.startsWith("/")) {
        debugLines.push(`MAIN fetch ${response.status}: ${reqUrl.slice(0, 120)}`);
        try {
          const text = await response.clone().text();
          if (text.length > 0 && text.length < 50000) {
            const parsed = JSON.parse(text) as unknown;
            const nestedUrl = findUrlInObject(parsed, 0, true);
            if (nestedUrl) {
              debugLines.push(`MAIN fetch payload URL: ${nestedUrl}`);
              finish(nestedUrl, "fetch-json");
            }
          }
        } catch {
          // Non-JSON response
        }
      }
      return response;
    }) as typeof fetch;

    XMLHttpRequest.prototype.open = function (
      this: XMLHttpRequest,
      method: string,
      url: string | URL,
      ...rest: unknown[]
    ): void {
      (this as unknown as { __aaUrl?: string }).__aaUrl = String(url);
      origXhrOpen.apply(
        this,
        [method, url, ...rest] as Parameters<typeof origXhrOpen>
      );
    };

    XMLHttpRequest.prototype.send = function (
      this: XMLHttpRequest,
      ...args: Parameters<typeof origXhrSend>
    ): void {
      const reqUrl = (this as unknown as { __aaUrl?: string }).__aaUrl ?? "";
      this.addEventListener("load", () => {
        if (!reqUrl.includes("naukri") && !reqUrl.startsWith("/")) return;
        debugLines.push(`MAIN XHR ${this.status}: ${reqUrl.slice(0, 120)}`);
        try {
          const parsed = JSON.parse(this.responseText) as unknown;
          const nestedUrl = findUrlInObject(parsed, 0, true);
          if (nestedUrl) {
            debugLines.push(`MAIN XHR payload URL: ${nestedUrl}`);
            finish(nestedUrl, "xhr-json");
          }
        } catch {
          // Ignore non-JSON
        }
      });
      origXhrSend.apply(this, args);
    };

    debugLines.push("MAIN clicking #company-site-button");
    el.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
    el.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true }));
    el.click();
  });
}

window.addEventListener("message", (event: MessageEvent) => {
  if (event.source !== window) return;
  const payload = event.data as
    | {
        source?: string;
        type?: string;
        requestId?: string;
        timeoutMs?: number;
      }
    | undefined;

  if (
    !payload ||
    payload.source !== MESSAGE_SOURCE ||
    payload.type !== "CAPTURE_NAUKRI_APPLY" ||
    !payload.requestId
  ) {
    return;
  }

  const requestId = payload.requestId;
  void captureViaPageHooks(payload.timeoutMs ?? 4500).then((res) => {
    window.postMessage(
      {
        source: MESSAGE_SOURCE,
        type: "CAPTURED_NAUKRI_APPLY",
        requestId,
        url: res.url,
        debugLines: res.debugLines,
      },
      "*"
    );
  });
});
