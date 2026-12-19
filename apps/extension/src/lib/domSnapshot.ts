import {
  answerScreeningQuestion,
  type AutoApplyStepAction,
  type DomSnapshot,
  type DomSnapshotElement,
  type UserProfileDto,
} from "@repo/shared";
import {
  extractEmailsFromRoot,
  extractEmailsFromText,
} from "../core/extractors";

export interface AgentResumePayload {
  base64: string;
  fileName: string;
  mimeType: string;
}

const INTERACTIVE_SELECTOR = [
  "a[href]",
  "button",
  "input",
  "textarea",
  "select",
  '[role="button"]',
  '[role="link"]',
  '[role="combobox"]',
  '[role="listbox"]',
  '[role="option"]',
  '[role="checkbox"]',
  '[role="radio"]',
  '[contenteditable="true"]',
  '[contenteditable=""]',
].join(", ");

const MAX_SNAPSHOT_ELEMENTS = 220;

function cleanText(text: string | null | undefined, maxLen = 160): string {
  const normalized = (text ?? "").replace(/\s+/g, " ").trim();
  if (!normalized) return "";
  return normalized.length > maxLen
    ? `${normalized.slice(0, maxLen - 1)}…`
    : normalized;
}

function isElementVisiblyInteractable(el: Element): boolean {
  if (!(el instanceof HTMLElement)) {
    return false;
  }

  // File inputs on modern ATS portals are commonly visually hidden behind styled labels
  if (el instanceof HTMLInputElement && el.type === "file") {
    return !el.disabled;
  }

  if (el instanceof HTMLInputElement && el.type === "hidden") {
    return false;
  }

  const style = window.getComputedStyle(el);
  if (
    style.display === "none" ||
    style.visibility === "hidden" ||
    Number.parseFloat(style.opacity) === 0
  ) {
    return false;
  }

  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function isDisabledElement(el: Element): boolean {
  if (
    el instanceof HTMLButtonElement ||
    el instanceof HTMLInputElement ||
    el instanceof HTMLSelectElement ||
    el instanceof HTMLTextAreaElement
  ) {
    if (el.disabled) return true;
  }
  return el.getAttribute("aria-disabled") === "true";
}

function getLabelText(el: Element, rootDoc: Document): string {
  const ariaLabel = el.getAttribute("aria-label");
  if (ariaLabel?.trim()) return cleanText(ariaLabel);

  const labelledBy = el.getAttribute("aria-labelledby");
  if (labelledBy) {
    const parts = labelledBy
      .split(/\s+/)
      .map((id) => rootDoc.getElementById(id)?.textContent ?? "")
      .join(" ");
    if (parts.trim()) return cleanText(parts);
  }

  if (
    el instanceof HTMLInputElement ||
    el instanceof HTMLSelectElement ||
    el instanceof HTMLTextAreaElement
  ) {
    if (el.labels && el.labels.length > 0) {
      const joined = Array.from(el.labels)
        .map((lbl) => lbl.textContent ?? "")
        .join(" ");
      if (joined.trim()) return cleanText(joined);
    }

    if (el.id) {
      const explicit = rootDoc.querySelector(`label[for="${CSS.escape(el.id)}"]`);
      if (explicit?.textContent?.trim()) return cleanText(explicit.textContent);
    }
  }

  const wrappingLabel = el.closest("label");
  if (wrappingLabel?.textContent?.trim()) {
    return cleanText(wrappingLabel.textContent);
  }

  if (el instanceof HTMLAnchorElement || el instanceof HTMLButtonElement) {
    const inner = cleanText(el.innerText || el.textContent);
    if (inner) return inner;
  }

  const roleText = el.getAttribute("role") ? cleanText(el.textContent) : "";
  if (roleText) return roleText;

  if (el instanceof HTMLInputElement && (el.type === "submit" || el.type === "button")) {
    if (el.value) return cleanText(el.value);
  }

  const container = el.closest(
    "fieldset, [class*='field' i], [class*='question' i], [class*='form-group' i], tr, li"
  );
  if (container) {
    const heading = container.querySelector("label, legend, p, span, strong, h3, h4");
    if (heading && heading !== el && heading.textContent?.trim()) {
      return cleanText(heading.textContent);
    }
  }

  return cleanText(el.getAttribute("name") || el.getAttribute("title") || el.id);
}

function getNearbyContext(el: Element): string | undefined {
  const section = el.closest("section, form, [role='dialog'], article, fieldset");
  if (!section) return undefined;
  const heading = section.querySelector("h1, h2, h3, legend");
  const text = cleanText(heading?.textContent, 100);
  return text || undefined;
}

function clearPreviousAgentIds(root: Document | ShadowRoot): void {
  const tagged = root.querySelectorAll("[data-agent-id]");
  for (const el of tagged) {
    el.removeAttribute("data-agent-id");
  }
  const allEls = root.querySelectorAll("*");
  for (const el of allEls) {
    if (el.shadowRoot) {
      clearPreviousAgentIds(el.shadowRoot);
    }
    if (el instanceof HTMLIFrameElement) {
      try {
        if (el.contentDocument) {
          clearPreviousAgentIds(el.contentDocument);
        }
      } catch {
        // Cross-origin iframe cannot be accessed directly
      }
    }
  }
}

function countVisibleFormFields(): number {
  const fields = Array.from(
    document.querySelectorAll(
      'input:not([type="hidden"]):not([type="password"]):not([type="submit"]):not([type="button"]), textarea, select'
    )
  );
  let count = 0;
  for (const field of fields) {
    if (isElementVisiblyInteractable(field)) {
      count += 1;
    }
  }
  return count;
}

function detectCaptchaSignal(): boolean {
  const visibleFormFields = countVisibleFormFields();

  const iframes = Array.from(document.querySelectorAll("iframe"));
  for (const frame of iframes) {
    if (frame.closest(".grecaptcha-badge")) {
      continue;
    }
    const src = `${frame.src} ${frame.title}`.toLowerCase();
    const isChallengeFrame =
      src.includes("bframe") ||
      src.includes("challenges.cloudflare.com") ||
      src.includes("turnstile") ||
      src.includes("hcaptcha.com/captcha");

    if (!isChallengeFrame) {
      continue;
    }

    const style = window.getComputedStyle(frame);
    const rect = frame.getBoundingClientRect();
    if (
      style.display !== "none" &&
      style.visibility !== "hidden" &&
      rect.width >= 100 &&
      rect.height >= 80
    ) {
      return true;
    }
  }

  if (visibleFormFields >= 2) {
    return false;
  }

  const bodyText = (document.body?.innerText ?? "").slice(0, 3000).toLowerCase();
  return (
    bodyText.includes("verify you are human") ||
    bodyText.includes("i am not a robot") ||
    bodyText.includes("complete the security check")
  );
}

function detectLoginWallSignal(): boolean {
  const visiblePasswords = Array.from(
    document.querySelectorAll('input[type="password"]')
  ).filter((el) => isElementVisiblyInteractable(el));

  if (visiblePasswords.length === 0) {
    return false;
  }

  // If the application form itself already has multiple visible fields, don't pause for a header/modal password box
  if (countVisibleFormFields() >= 2) {
    return false;
  }

  const headingText = cleanText(
    document.querySelector("h1, h2, [role='heading']")?.textContent,
    200
  ).toLowerCase();
  return (
    headingText.includes("sign in") ||
    headingText.includes("log in") ||
    headingText.includes("create account") ||
    headingText.includes("create an account")
  );
}

function buildPageSummary(): string {
  const headings = Array.from(document.querySelectorAll("h1, h2, h3"))
    .slice(0, 6)
    .map((h) => cleanText(h.textContent, 140))
    .filter(Boolean);
  const bodyPreview = cleanText(document.body?.innerText, 1400);
  return [...headings, bodyPreview].filter(Boolean).join(" | ").slice(0, 2000);
}

function walkRootForSnapshot(
  root: Document | ShadowRoot,
  ownerDoc: Document,
  elements: DomSnapshotElement[],
  counter: { value: number }
): void {
  if (elements.length >= MAX_SNAPSHOT_ELEMENTS) {
    return;
  }

  const allNodes = Array.from(root.querySelectorAll("*"));
  for (const node of allNodes) {
    if (elements.length >= MAX_SNAPSHOT_ELEMENTS) {
      break;
    }

    if (node.matches(INTERACTIVE_SELECTOR) && isElementVisiblyInteractable(node)) {
      counter.value += 1;
      const id = `e${counter.value}`;
      node.setAttribute("data-agent-id", id);

      const tag = node.tagName.toLowerCase();
      const role = node.getAttribute("role") ?? undefined;
      const inputType =
        node instanceof HTMLInputElement ? node.type : undefined;
      const label = getLabelText(node, ownerDoc) || undefined;
      const placeholder = cleanText(node.getAttribute("placeholder"), 120) || undefined;
      const required =
        node.hasAttribute("required") ||
        node.getAttribute("aria-required") === "true" ||
        undefined;
      const disabled = isDisabledElement(node) || undefined;

      let value: string | undefined;
      let checked: boolean | undefined;
      let options: string[] | undefined;
      let href: string | undefined;

      if (node instanceof HTMLInputElement) {
        if (node.type === "checkbox" || node.type === "radio") {
          checked = node.checked;
        } else if (node.type !== "password" && node.type !== "file") {
          value = cleanText(node.value, 200) || undefined;
        }
      } else if (node instanceof HTMLTextAreaElement) {
        value = cleanText(node.value, 240) || undefined;
      } else if (node instanceof HTMLSelectElement) {
        value = cleanText(node.options[node.selectedIndex]?.text ?? node.value, 160) || undefined;
        options = Array.from(node.options)
          .slice(0, 40)
          .map((opt) => cleanText(opt.text || opt.value, 100))
          .filter(Boolean);
      } else if (node instanceof HTMLAnchorElement) {
        href = node.href.slice(0, 350) || undefined;
      } else if (node instanceof HTMLElement && node.isContentEditable) {
        value = cleanText(node.textContent, 200) || undefined;
      }

      elements.push({
        id,
        tag,
        ...(role ? { role } : {}),
        ...(inputType ? { type: inputType } : {}),
        ...(label ? { label } : {}),
        ...(placeholder ? { placeholder } : {}),
        ...(value ? { value } : {}),
        ...(checked !== undefined ? { checked } : {}),
        ...(disabled ? { disabled } : {}),
        ...(required ? { required } : {}),
        ...(options?.length ? { options } : {}),
        ...(href ? { href } : {}),
        ...(getNearbyContext(node) ? { context: getNearbyContext(node) } : {}),
      });
    }

    if (node.shadowRoot) {
      walkRootForSnapshot(node.shadowRoot, ownerDoc, elements, counter);
    }

    if (node instanceof HTMLIFrameElement) {
      try {
        if (node.contentDocument) {
          walkRootForSnapshot(
            node.contentDocument,
            node.contentDocument,
            elements,
            counter
          );
        }
      } catch {
        // Skip cross-origin iframe
      }
    }
  }
}

function extractAllPageEmails(root: Document | ShadowRoot = document): string[] {
  const emails = new Set<string>(extractEmailsFromRoot(root));

  if (root instanceof Document && root.body?.innerText) {
    for (const email of extractEmailsFromText(root.body.innerText)) {
      emails.add(email);
    }
  }

  const allNodes = Array.from(root.querySelectorAll("*"));
  for (const node of allNodes) {
    if (emails.size >= 30) break;
    if (node.shadowRoot) {
      for (const email of extractAllPageEmails(node.shadowRoot)) {
        emails.add(email);
      }
    }
    if (node instanceof HTMLIFrameElement) {
      try {
        if (node.contentDocument) {
          for (const email of extractAllPageEmails(node.contentDocument)) {
            emails.add(email);
          }
        }
      } catch {
        // Cross-origin iframe
      }
    }
  }

  return Array.from(emails).slice(0, 30);
}

export function captureDomSnapshot(): DomSnapshot {
  clearPreviousAgentIds(document);
  const elements: DomSnapshotElement[] = [];
  walkRootForSnapshot(document, document, elements, { value: 0 });
  const extractedEmails = extractAllPageEmails(document);

  return {
    url: window.location.href,
    pageTitle: document.title,
    pageSummary: buildPageSummary(),
    elements,
    extractedEmails,
    hasCaptchaFrame: detectCaptchaSignal(),
    hasLoginWall: detectLoginWallSignal(),
  };
}

function findElementByAgentId(
  agentId: string,
  root: Document | ShadowRoot = document
): HTMLElement | null {
  const direct = root.querySelector(`[data-agent-id="${CSS.escape(agentId)}"]`);
  if (direct instanceof HTMLElement) {
    return direct;
  }

  const allEls = Array.from(root.querySelectorAll("*"));
  for (const el of allEls) {
    if (el.shadowRoot) {
      const found = findElementByAgentId(agentId, el.shadowRoot);
      if (found) return found;
    }
    if (el instanceof HTMLIFrameElement) {
      try {
        if (el.contentDocument) {
          const found = findElementByAgentId(agentId, el.contentDocument);
          if (found) return found;
        }
      } catch {
        // Skip cross-origin iframe
      }
    }
  }
  return null;
}

function setReactInputValue(
  el: HTMLInputElement | HTMLTextAreaElement,
  nextValue: string
): void {
  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, "value");
  if (descriptor?.set) {
    descriptor.set.call(el, nextValue);
  } else {
    el.value = nextValue;
  }
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
  el.dispatchEvent(new Event("blur", { bubbles: true }));
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function highlightSubmitTarget(targetId: string): boolean {
  const el = findElementByAgentId(targetId);
  if (!el) return false;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  el.style.outline = "3px solid #10b981";
  el.style.outlineOffset = "3px";
  return true;
}

export function hasSubmissionConfirmation(): boolean {
  const text = (document.body?.innerText ?? "").toLowerCase();
  return (
    text.includes("thank you for applying") ||
    text.includes("application submitted") ||
    text.includes("application received") ||
    text.includes("successfully submitted") ||
    text.includes("we have received your application")
  );
}

function injectResumeIntoFileInput(
  fileInput: HTMLInputElement,
  resume: AgentResumePayload
): string {
  const bytes = base64ToUint8Array(resume.base64);
  const bufferCopy = new Uint8Array(bytes).buffer;
  const file = new File([bufferCopy], resume.fileName || "resume.pdf", {
    type: resume.mimeType || "application/pdf",
    lastModified: Date.now(),
  });
  const dt = new DataTransfer();
  dt.items.add(file);
  fileInput.files = dt.files;
  fileInput.dispatchEvent(new Event("input", { bubbles: true }));
  fileInput.dispatchEvent(new Event("change", { bubbles: true }));
  return file.name;
}

export async function executeAgentAction(
  action: AutoApplyStepAction,
  resume?: AgentResumePayload
): Promise<{ ok: boolean; detail: string }> {
  if (action.action === "done" || action.action === "pause") {
    return { ok: true, detail: action.action };
  }

  const target = findElementByAgentId(action.targetId);
  if (!target) {
    return {
      ok: false,
      detail: `Element ${action.targetId} not found in current DOM`,
    };
  }

  target.scrollIntoView({ behavior: "auto", block: "center" });

  if (action.action === "click" || action.action === "ready_to_submit") {
    target.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
    target.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true }));
    target.click();
    return { ok: true, detail: `Clicked ${action.targetId}` };
  }

  if (action.action === "type") {
    target.focus();
    if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
      setReactInputValue(target, action.value);
      return { ok: true, detail: `Typed into ${action.targetId}` };
    }
    if (target.isContentEditable) {
      target.textContent = action.value;
      target.dispatchEvent(new Event("input", { bubbles: true }));
      return { ok: true, detail: `Typed into contenteditable ${action.targetId}` };
    }
    return { ok: false, detail: `Target ${action.targetId} is not typable` };
  }

  if (action.action === "select") {
    if (target instanceof HTMLSelectElement) {
      const normalized = action.value.trim().toLowerCase();
      const matched =
        Array.from(target.options).find(
          (opt) =>
            opt.value.trim().toLowerCase() === normalized ||
            opt.text.trim().toLowerCase() === normalized
        ) ??
        Array.from(target.options).find(
          (opt) =>
            opt.text.trim().toLowerCase().includes(normalized) ||
            opt.value.trim().toLowerCase().includes(normalized)
        );
      if (!matched) {
        return {
          ok: false,
          detail: `Option "${action.value}" not found in select ${action.targetId}`,
        };
      }
      target.value = matched.value;
      target.dispatchEvent(new Event("input", { bubbles: true }));
      target.dispatchEvent(new Event("change", { bubbles: true }));
      return { ok: true, detail: `Selected "${matched.text}" on ${action.targetId}` };
    }

    // Fallback for custom combobox / radio / checkbox controls
    target.click();
    return { ok: true, detail: `Clicked custom select ${action.targetId}` };
  }

  if (action.action === "upload_resume") {
    if (!resume?.base64) {
      return {
        ok: false,
        detail: "No PDF resume stored in extension IndexedDB",
      };
    }

    let fileInput: HTMLInputElement | null =
      target instanceof HTMLInputElement && target.type === "file"
        ? target
        : target.querySelector('input[type="file"]');

    if (!fileInput && target.closest("label")) {
      fileInput =
        target.closest("label")?.querySelector('input[type="file"]') ?? null;
    }
    if (!fileInput) {
      fileInput = document.querySelector('input[type="file"]');
    }

    if (!fileInput) {
      return {
        ok: false,
        detail: `No file input found for ${action.targetId}`,
      };
    }

    const uploadedName = injectResumeIntoFileInput(fileInput, resume);
    return { ok: true, detail: `Uploaded ${uploadedName} via ${action.targetId}` };
  }

  return { ok: false, detail: "Unsupported action" };
}

function resolveStandardFieldMatch(
  hint: string,
  inputType: string,
  profile: UserProfileDto
): { fieldName: string; value: string } | null {
  const fullName = profile.fullName?.trim() ?? "";
  const nameParts = fullName ? fullName.split(/\s+/) : [];
  const firstName = nameParts[0] ?? "";
  const lastName = nameParts.slice(1).join(" ");

  if (
    firstName &&
    /\b(first[\s_-]*name|fname|given[\s_-]*name)\b/i.test(hint)
  ) {
    return { fieldName: "First Name", value: firstName };
  }
  if (
    lastName &&
    /\b(last[\s_-]*name|lname|surname|family[\s_-]*name)\b/i.test(hint)
  ) {
    return { fieldName: "Last Name", value: lastName };
  }
  if (
    fullName &&
    (/\b(full[\s_-]*name|your[\s_-]*name|candidate[\s_-]*name|applicant[\s_-]*name)\b/i.test(
      hint
    ) ||
      (/^(name|name\*)$/i.test(hint.trim()) &&
        !/company|employer|organization|school|college|file/i.test(hint)))
  ) {
    return { fieldName: "Full Name", value: fullName };
  }

  if (
    profile.email &&
    (inputType === "email" || /\be-?mail\b/i.test(hint))
  ) {
    return { fieldName: "Email", value: profile.email };
  }

  if (
    profile.phone &&
    (inputType === "tel" ||
      /\b(phone|mobile|contact[\s_-]*number|telephone|whatsapp)\b/i.test(hint))
  ) {
    return { fieldName: "Phone", value: profile.phone };
  }

  if (profile.linkedinUrl && /linkedin/i.test(hint)) {
    return { fieldName: "LinkedIn", value: profile.linkedinUrl };
  }

  if (profile.githubUrl && /github/i.test(hint)) {
    return { fieldName: "GitHub", value: profile.githubUrl };
  }

  if (profile.leetcodeUrl && /leetcode/i.test(hint)) {
    return { fieldName: "LeetCode", value: profile.leetcodeUrl };
  }

  if (
    profile.portfolioUrl &&
    /\b(portfolio|personal[\s_-]*website|website|homepage|blog)\b/i.test(hint) &&
    !/company[\s_-]*website/i.test(hint)
  ) {
    return { fieldName: "Portfolio", value: profile.portfolioUrl };
  }

  if (
    profile.currentLocation &&
    /\b(current[\s_-]*location|current[\s_-]*city|city|location)\b/i.test(hint) &&
    !/relocat|preferred|work[\s_-]*location/i.test(hint)
  ) {
    return { fieldName: "Current Location", value: profile.currentLocation };
  }

  if (
    profile.noticePeriod &&
    /\b(notice[\s_-]*period|availability[\s_-]*to[\s_-]*join|how[\s_-]*soon)\b/i.test(
      hint
    )
  ) {
    return { fieldName: "Notice Period", value: profile.noticePeriod };
  }

  if (
    profile.currentSalary &&
    /\b(current[\s_-]*(ctc|salary|compensation|pay))\b/i.test(hint)
  ) {
    return { fieldName: "Current CTC", value: profile.currentSalary };
  }

  if (
    profile.expectedSalary &&
    /\b(expected[\s_-]*(ctc|salary|compensation|pay)|salary[\s_-]*expectation)\b/i.test(
      hint
    )
  ) {
    return { fieldName: "Expected CTC", value: profile.expectedSalary };
  }

  if (
    profile.yearsOfExperience !== null &&
    profile.yearsOfExperience !== undefined &&
    /\b(total[\s_-]*(years[\s_-]*of[\s_-]*)?experience|years[\s_-]*of[\s_-]*experience|yoe)\b/i.test(
      hint
    )
  ) {
    return {
      fieldName: "Years of Experience",
      value: String(profile.yearsOfExperience),
    };
  }

  return null;
}

function collectRootsForPrefill(
  root: Document | ShadowRoot,
  ownerDoc: Document,
  out: Array<{ el: Element; ownerDoc: Document }>
): void {
  const fields = Array.from(
    root.querySelectorAll("input, textarea, select")
  );
  for (const el of fields) {
    out.push({ el, ownerDoc });
  }

  const allNodes = Array.from(root.querySelectorAll("*"));
  for (const node of allNodes) {
    if (node.shadowRoot) {
      collectRootsForPrefill(node.shadowRoot, ownerDoc, out);
    }
    if (node instanceof HTMLIFrameElement) {
      try {
        if (node.contentDocument) {
          collectRootsForPrefill(
            node.contentDocument,
            node.contentDocument,
            out
          );
        }
      } catch {
        // Cross-origin iframe
      }
    }
  }
}

export function prefillStandardFields(
  profile: UserProfileDto,
  resume?: AgentResumePayload | null
): { filledCount: number; filledFields: string[] } {
  const collected: Array<{ el: Element; ownerDoc: Document }> = [];
  collectRootsForPrefill(document, document, collected);

  const filledFields: string[] = [];
  let resumeUploaded = false;

  for (const { el, ownerDoc } of collected) {
    if (!isElementVisiblyInteractable(el) || isDisabledElement(el)) {
      continue;
    }

    const label = getLabelText(el, ownerDoc);
    const placeholder = el.getAttribute("placeholder") ?? "";
    const nameAttr = el.getAttribute("name") ?? "";
    const idAttr = el.id ?? "";
    const autocomplete = el.getAttribute("autocomplete") ?? "";
    const hint = `${label} ${placeholder} ${nameAttr} ${idAttr} ${autocomplete}`;

    if (el instanceof HTMLInputElement && el.type === "file") {
      if (
        resume?.base64 &&
        !resumeUploaded &&
        (!el.files || el.files.length === 0) &&
        (/resume|cv|curriculum|upload|attach/i.test(hint) ||
          collected.filter(
            (c) => c.el instanceof HTMLInputElement && c.el.type === "file"
          ).length === 1)
      ) {
        injectResumeIntoFileInput(el, resume);
        resumeUploaded = true;
        filledFields.push("Resume PDF");
      }
      continue;
    }

    if (
      el instanceof HTMLInputElement &&
      ["hidden", "password", "submit", "button", "checkbox", "radio"].includes(
        el.type
      )
    ) {
      continue;
    }

    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
      if (el.value.trim()) {
        continue;
      }
      const inputType = el instanceof HTMLInputElement ? el.type : "textarea";
      let match = resolveStandardFieldMatch(hint, inputType, profile);
      if (!match && label) {
        const det = answerScreeningQuestion(label, profile);
        if (det.matched && det.answer && det.confidence >= 0.72) {
          match = { fieldName: label.slice(0, 40), value: det.answer };
        }
      }
      if (match) {
        setReactInputValue(el, match.value);
        filledFields.push(match.fieldName);
      }
      continue;
    }

    if (el instanceof HTMLSelectElement) {
      if (el.value.trim() && el.selectedIndex > 0) {
        continue;
      }
      const optionLabels = Array.from(el.options)
        .map((opt) => (opt.text || opt.value).trim())
        .filter(Boolean);
      let match = resolveStandardFieldMatch(hint, "select", profile);
      if (!match && label) {
        const det = answerScreeningQuestion(label, profile, optionLabels);
        if (det.matched && det.answer && det.confidence >= 0.72) {
          match = { fieldName: label.slice(0, 40), value: det.answer };
        }
      }
      if (!match) {
        continue;
      }
      const normalized = match.value.trim().toLowerCase();
      const option =
        Array.from(el.options).find(
          (opt) =>
            opt.value.trim().toLowerCase() === normalized ||
            opt.text.trim().toLowerCase() === normalized
        ) ??
        Array.from(el.options).find((opt) =>
          opt.text.trim().toLowerCase().includes(normalized)
        );
      if (option) {
        el.value = option.value;
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
        filledFields.push(match.fieldName);
      }
    }
  }

  return {
    filledCount: filledFields.length,
    filledFields,
  };
}
