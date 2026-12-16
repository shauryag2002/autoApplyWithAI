import type { PlasmoCSConfig } from "plasmo";

export const config: PlasmoCSConfig = {
  matches: ["https://www.instahyre.com/*", "https://instahyre.com/*"],
  world: "MAIN",
  run_at: "document_idle",
};

const MESSAGE_SOURCE = "autoapply-instahyre-bridge";

interface AngularScopeLike {
  opp?: Record<string, unknown>;
  job?: Record<string, unknown>;
}

interface AngularLike {
  element?: (el: Element) => {
    scope?: () => AngularScopeLike | undefined;
  };
}

const APPLY_URL_KEY_REGEX =
  /^(?:url|link|(?:apply|application|career|careers|external|redirect|sourced|job)[_-]?(?:url|link))$/i;

function isNonInstahyreHttpUrl(value: unknown): value is string {
  if (typeof value !== "string" || !/^https?:\/\//i.test(value)) {
    return false;
  }
  try {
    const parsed = new URL(value);
    const hostname = parsed.hostname.toLowerCase();
    if (
      hostname === "instahyre.com" ||
      hostname.endsWith(".instahyre.com") ||
      hostname === "linkedin.com" ||
      hostname.endsWith(".linkedin.com") ||
      hostname === "facebook.com" ||
      hostname.endsWith(".facebook.com") ||
      hostname === "instagram.com" ||
      hostname.endsWith(".instagram.com")
    ) {
      return false;
    }
    if (/\.(png|jpe?g|webp|svg|gif|ico|css|js)$/i.test(parsed.pathname)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function findUrlInObject(obj: unknown, depth = 0): string | null {
  if (!obj || typeof obj !== "object" || depth > 3) {
    return null;
  }

  const record = obj as Record<string, unknown>;
  for (const [key, val] of Object.entries(record)) {
    if (APPLY_URL_KEY_REGEX.test(key) && isNonInstahyreHttpUrl(val)) {
      return val;
    }
    if (
      val &&
      typeof val === "object" &&
      !Array.isArray(val) &&
      !/employer|company|social/i.test(key)
    ) {
      const nested = findUrlInObject(val, depth + 1);
      if (nested) {
        return nested;
      }
    }
  }

  return null;
}

function findAnyExternalUrl(obj: unknown, depth = 0): string | null {
  if (!obj || typeof obj !== "object" || depth > 3) {
    return null;
  }

  for (const val of Object.values(obj as Record<string, unknown>)) {
    if (isNonInstahyreHttpUrl(val)) {
      return val;
    }
    if (val && typeof val === "object") {
      const nested = findAnyExternalUrl(val, depth + 1);
      if (nested) {
        return nested;
      }
    }
  }

  return null;
}

function extractUrlFromAngularScope(target: Element): string | null {
  const win = window as unknown as { angular?: AngularLike };
  const scope = win.angular?.element?.(target)?.scope?.();
  if (!scope) {
    return null;
  }

  const opp = scope.opp as Record<string, unknown> | undefined;
  const jobObj = opp?.job ?? scope.job;
  return findUrlInObject(jobObj) ?? findUrlInObject(opp);
}

function findSourcedApplyElement(): HTMLElement | null {
  const selectors = [
    ".apply-sourced button.sourced-careers-apply",
    ".apply-sourced .new-btn",
    '[ng-click*="applySourcedJob"]',
    ".apply-sourced",
  ];
  for (const selector of selectors) {
    const el = document.querySelector<HTMLElement>(selector);
    if (el) {
      return el;
    }
  }
  return null;
}

function captureViaPageHooks(timeoutMs: number): Promise<string | null> {
  return new Promise((resolve) => {
    const el = findSourcedApplyElement();
    if (!el) {
      resolve(null);
      return;
    }

    const scopeUrl = extractUrlFromAngularScope(el);
    if (scopeUrl) {
      resolve(scopeUrl);
      return;
    }

    let settled = false;
    const origOpen = window.open;
    const origFetch = window.fetch;
    const origAnchorClick = HTMLAnchorElement.prototype.click;
    const origXhrOpen = XMLHttpRequest.prototype.open;
    const origXhrSend = XMLHttpRequest.prototype.send;

    const cleanup = () => {
      window.open = origOpen;
      window.fetch = origFetch;
      HTMLAnchorElement.prototype.click = origAnchorClick;
      XMLHttpRequest.prototype.open = origXhrOpen;
      XMLHttpRequest.prototype.send = origXhrSend;
    };

    const finish = (url: string | null) => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      cleanup();
      resolve(url);
    };

    const timer = window.setTimeout(() => {
      finish(null);
    }, timeoutMs);

    window.open = function (
      url?: string | URL,
      target?: string,
      features?: string
    ): Window | null {
      const urlStr = url ? String(url) : "";
      if (isNonInstahyreHttpUrl(urlStr)) {
        finish(urlStr);
        return window;
      }
      return origOpen.call(window, url, target, features);
    };

    HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
      if (isNonInstahyreHttpUrl(this.href)) {
        finish(this.href);
        return;
      }
      return origAnchorClick.call(this);
    };

    window.fetch = async function (
      input: RequestInfo | URL,
      init?: RequestInit
    ): Promise<Response> {
      const response = await origFetch.call(window, input, init);
      try {
        const clone = response.clone();
        const contentType = clone.headers.get("content-type") ?? "";
        if (contentType.includes("json")) {
          const data: unknown = await clone.json();
          const url = findUrlInObject(data) ?? findAnyExternalUrl(data);
          if (url) {
            finish(url);
          }
        }
      } catch {
        // Ignore non-JSON or opaque responses
      }
      return response;
    };

    const xhrUrlMap = new WeakMap<XMLHttpRequest, string>();
    XMLHttpRequest.prototype.open = function (
      this: XMLHttpRequest,
      method: string,
      url: string | URL,
      async?: boolean,
      username?: string | null,
      password?: string | null
    ) {
      xhrUrlMap.set(this, String(url));
      return origXhrOpen.call(
        this,
        method,
        url,
        async ?? true,
        username ?? null,
        password ?? null
      );
    };

    XMLHttpRequest.prototype.send = function (
      this: XMLHttpRequest,
      body?: Document | XMLHttpRequestBodyInit | null
    ) {
      this.addEventListener(
        "load",
        () => {
          if (settled) return;
          if (isNonInstahyreHttpUrl(this.responseURL)) {
            finish(this.responseURL);
            return;
          }
          try {
            if (
              typeof this.responseText === "string" &&
              this.responseText.trim().startsWith("{")
            ) {
              const parsed: unknown = JSON.parse(this.responseText);
              const found =
                findUrlInObject(parsed) ?? findAnyExternalUrl(parsed);
              if (found) {
                finish(found);
              }
            }
          } catch {
            // Ignore non-JSON XHR
          }
        },
        { once: true }
      );
      return origXhrSend.call(this, body);
    };

    el.click();
  });
}

window.addEventListener("message", (event: MessageEvent) => {
  if (event.source !== window) {
    return;
  }
  const payload = event.data as
    | { source?: string; type?: string; requestId?: string; timeoutMs?: number }
    | undefined;

  if (
    !payload ||
    payload.source !== MESSAGE_SOURCE ||
    payload.type !== "CAPTURE_SOURCED_APPLY" ||
    !payload.requestId
  ) {
    return;
  }

  void captureViaPageHooks(payload.timeoutMs ?? 5000).then((url) => {
    window.postMessage(
      {
        source: MESSAGE_SOURCE,
        type: "CAPTURED_SOURCED_URL",
        requestId: payload.requestId,
        url,
      },
      "*"
    );
  });
});
