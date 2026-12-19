import { delay, isElementDisabled, isElementVisible, triggerClick } from "../core/dom";
import type { ApplicationOutcome, NaukriUpdaterMode } from "../core/types";

export interface NaukriProfileRefreshPayload {
  mode: NaukriUpdaterMode;
  resumeBase64?: string;
  resumeFileName?: string;
  resumeMimeType?: string;
}

function setReactTextAreaValue(textarea: HTMLTextAreaElement, nextValue: string): void {
  const descriptor = Object.getOwnPropertyDescriptor(
    HTMLTextAreaElement.prototype,
    "value"
  );
  if (descriptor?.set) {
    descriptor.set.call(textarea, nextValue);
  } else {
    textarea.value = nextValue;
  }
  textarea.dispatchEvent(new Event("input", { bubbles: true }));
  textarea.dispatchEvent(new Event("change", { bubbles: true }));
}

async function waitForSelector(
  selectors: string[],
  timeoutMs: number,
  requireVisible = true
): Promise<HTMLElement | null> {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    for (const selector of selectors) {
      const elements = Array.from(document.querySelectorAll(selector));
      for (const el of elements) {
        if (!(el instanceof HTMLElement)) {
          continue;
        }
        if (!requireVisible || isElementVisible(el)) {
          return el;
        }
      }
    }
    await delay(250);
  }
  return null;
}

function isLoginWallVisible(): boolean {
  if (window.location.pathname.includes("/nlogin")) {
    return true;
  }
  const hasProfileContainers = Boolean(
    document.querySelector(
      "#lazyResumeHead, .resumeHeadline, #attachCV, #lazyAttachCV, .user-details"
    )
  );
  if (hasProfileContainers) {
    return false;
  }
  const loginField = document.querySelector(
    'input[placeholder*="Email" i], input[type="password"]'
  );
  return Boolean(loginField && isElementVisible(loginField));
}

function findHeadlineEditTrigger(): HTMLElement | null {
  const headlineSection =
    document.querySelector("#lazyResumeHead") ??
    document.querySelector(".resumeHeadline") ??
    document.querySelector('[id*="resumeHead" i]') ??
    Array.from(document.querySelectorAll("section, div.card, div")).find((el) => {
      const heading = el.querySelector("h1, h2, h3, .widgetHead, .cardHead");
      return Boolean(
        heading?.textContent && /resume\s*headline/i.test(heading.textContent)
      );
    });

  if (!headlineSection) {
    return null;
  }

  const candidates = Array.from(
    headlineSection.querySelectorAll(
      '.edit, [class*="edit" i], button, a, span[role="button"]'
    )
  );
  for (const el of candidates) {
    if (!(el instanceof HTMLElement) || !isElementVisible(el) || isElementDisabled(el)) {
      continue;
    }
    const text = `${el.textContent ?? ""} ${el.getAttribute("aria-label") ?? ""} ${el.className}`;
    if (/edit|pencil|update/i.test(text)) {
      return el;
    }
  }
  return null;
}

function findSaveButtonForTextarea(textarea: HTMLTextAreaElement): HTMLElement | null {
  const container =
    textarea.closest('[role="dialog"], .lightbox, .modal, .drawer, form') ??
    document.body;

  const buttons = Array.from(
    container.querySelectorAll('button, input[type="submit"], a[role="button"]')
  );
  for (const btn of buttons) {
    if (!(btn instanceof HTMLElement) || !isElementVisible(btn) || isElementDisabled(btn)) {
      continue;
    }
    const label = (
      btn.textContent ??
      (btn as HTMLInputElement).value ??
      ""
    ).trim();
    if (/^save$/i.test(label) || /\bsave\b/i.test(label)) {
      return btn;
    }
  }
  return null;
}

async function refreshResumeHeadline(): Promise<{
  ok: boolean;
  message: string;
}> {
  const editTrigger = findHeadlineEditTrigger();
  if (!editTrigger) {
    return { ok: false, message: "Headline edit button not found" };
  }

  triggerClick(editTrigger);

  const textareaEl = await waitForSelector(
    [
      "#resumeHeadlineTxt",
      'textarea[id*="headline" i]',
      'textarea[name*="headline" i]',
      '[role="dialog"] textarea',
      ".lightbox textarea",
      "form textarea",
    ],
    4500,
    true
  );

  if (!(textareaEl instanceof HTMLTextAreaElement)) {
    return { ok: false, message: "Headline textarea did not open" };
  }

  const trimmed = textareaEl.value.trimEnd();
  if (!trimmed) {
    return { ok: false, message: "Existing Resume Headline is empty" };
  }

  const maxLength = textareaEl.maxLength > 0 ? textareaEl.maxLength : 250;
  let nextValue: string;
  if (trimmed.endsWith(".")) {
    nextValue = trimmed.slice(0, -1);
  } else if (trimmed.length < maxLength) {
    nextValue = `${trimmed}.`;
  } else {
    nextValue = trimmed.slice(0, -1);
  }

  setReactTextAreaValue(textareaEl, nextValue);
  await delay(250);

  const saveBtn = findSaveButtonForTextarea(textareaEl);
  if (!saveBtn) {
    return { ok: false, message: "Headline Save button not found" };
  }

  triggerClick(saveBtn);
  await delay(1600);

  return {
    ok: true,
    message: nextValue.endsWith(".")
      ? 'Added trailing "." to Resume Headline'
      : 'Removed trailing "." from Resume Headline',
  };
}

function findResumeFileInput(): HTMLInputElement | null {
  const selectors = [
    "#attachCV",
    'input[type="file"][id*="attach" i]',
    '#lazyAttachCV input[type="file"]',
    '.attachCV input[type="file"]',
    'input[type="file"][accept*="pdf" i]',
    'input[type="file"]',
  ];

  for (const selector of selectors) {
    const el = document.querySelector(selector);
    if (el instanceof HTMLInputElement && el.type === "file") {
      return el;
    }
  }
  return null;
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function reuploadPdfResume(
  payload: NaukriProfileRefreshPayload
): Promise<{ ok: boolean; message: string }> {
  if (!payload.resumeBase64 || !payload.resumeFileName) {
    return { ok: false, message: "No PDF resume saved in extension storage" };
  }

  const fileInput = findResumeFileInput();
  if (!fileInput) {
    return { ok: false, message: "Naukri resume file input (#attachCV) not found" };
  }

  const bytes = base64ToUint8Array(payload.resumeBase64);
  const safeBuffer = new Uint8Array(bytes).buffer;
  const file = new File([safeBuffer], payload.resumeFileName, {
    type: payload.resumeMimeType || "application/pdf",
    lastModified: Date.now(),
  });

  const dataTransfer = new DataTransfer();
  dataTransfer.items.add(file);
  fileInput.files = dataTransfer.files;

  fileInput.dispatchEvent(new Event("input", { bubbles: true }));
  fileInput.dispatchEvent(new Event("change", { bubbles: true }));

  await delay(3000);

  return {
    ok: true,
    message: `Re-uploaded ${payload.resumeFileName}`,
  };
}

export async function runNaukriProfileRefreshOnPage(
  payload: NaukriProfileRefreshPayload
): Promise<ApplicationOutcome> {
  await waitForSelector(
    ["#lazyResumeHead", ".resumeHeadline", "#attachCV", "#lazyAttachCV"],
    9000,
    false
  );

  if (isLoginWallVisible()) {
    return {
      status: "skipped",
      message: "Not logged into Naukri. Sign in on naukri.com first.",
    };
  }

  const successes: string[] = [];
  const failures: string[] = [];

  if (payload.mode === "headline" || payload.mode === "both") {
    const headlineResult = await refreshResumeHeadline();
    if (headlineResult.ok) {
      successes.push(headlineResult.message);
    } else {
      failures.push(headlineResult.message);
    }
  }

  if (payload.mode === "resume" || payload.mode === "both") {
    if (payload.resumeBase64 && payload.resumeFileName) {
      const resumeResult = await reuploadPdfResume(payload);
      if (resumeResult.ok) {
        successes.push(resumeResult.message);
      } else {
        failures.push(resumeResult.message);
      }
    } else if (payload.mode === "resume") {
      failures.push("Upload a PDF resume in the extension popup first");
    }
  }

  if (successes.length > 0) {
    return {
      status: "applied",
      message: successes.join(" • "),
    };
  }

  return {
    status: "skipped",
    message: failures.join(" • ") || "Could not refresh Naukri profile",
  };
}

