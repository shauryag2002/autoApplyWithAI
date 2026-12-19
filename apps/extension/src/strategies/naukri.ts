import {
  answerScreeningQuestion,
  type AnswerQuestionRequest,
  type AnswerQuestionResponse,
  type CreateSavedJobInput,
  type UserProfileDto,
} from "@repo/shared";
import {
  delay,
  findFirstActionableElement,
  isElementDisabled,
  isElementVisible,
  throwIfAborted,
  triggerClick,
  waitForActionableElement,
} from "../core/dom";
import {
  extractNaukriJobDraft,
  isValidCapturedExternalUrl,
} from "../core/extractors";
import type {
  ApplicationOutcome,
  AutoApplyStrategy,
  CandidateProfile,
  JobTarget,
} from "../core/types";

const LIST_CONTAINER_SELECTOR = "#listContainer";
const JOB_CARD_SELECTOR = ".srp-jobtuple-wrapper";
const JOB_HEADER_SELECTOR = "#job_header";

const COMPANY_SITE_BTN_SELECTORS = [
  "#company-site-button",
  "button.company-site-button",
  'button[class*="company-site-button"]',
];

const DIRECT_APPLY_BTN_SELECTORS = [
  "#apply-button",
  "button.apply-button",
  'button[class*="apply-button"]',
];

const ALREADY_APPLIED_SELECTORS = [
  "#already-applied",
  ".already-applied",
  "#job_header [class*='applied']",
];

const QUESTIONNAIRE_SELECTORS = [
  ".chatbot_Drawer",
  ".chatbot_DrawerContentWrapper",
  '[class*="chatbot"]',
  '[class*="questionnaire"]',
  '[role="dialog"] textarea',
];

const PAGINATION_LINK_SELECTORS = [
  'nav[aria-label="Pagination"] a',
  ".styles_pagination__oIvXh a",
  '[class*="pagination"] a',
];

export interface NaukriJobMeta {
  title?: string;
  company?: string;
  location?: string;
}

export interface NaukriStrategyDependencies {
  onSaveExternalJob?: (job: CreateSavedJobInput) => Promise<void>;
  captureExternalApplyUrl?: (
    triggerExternalClick: () => void,
    restoreFocus?: boolean,
    pendingJobDraft?: CreateSavedJobInput
  ) => Promise<string | null>;
  processJobInBackgroundTab?: (
    jobUrl: string,
    fallbackMeta?: NaukriJobMeta
  ) => Promise<ApplicationOutcome>;
  onDebugLog?: (scope: string, message: string, rawDom?: string) => void;
  getUserProfile?: (forceRefresh?: boolean) => Promise<UserProfileDto | null>;
  answerQuestionFallback?: (
    request: AnswerQuestionRequest
  ) => Promise<AnswerQuestionResponse | null>;
}

function isNaukriHostname(hostname: string): boolean {
  return hostname === "naukri.com" || hostname.endsWith(".naukri.com");
}

function isNaukriListingUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      isNaukriHostname(parsed.hostname) &&
      parsed.pathname.includes("/job-listings-")
    );
  } catch {
    return false;
  }
}

function getCardFingerprint(): string {
  return Array.from(document.querySelectorAll(JOB_CARD_SELECTOR))
    .map(
      (el) =>
        el.getAttribute("data-job-id") ||
        el.querySelector<HTMLAnchorElement>("a.title")?.href ||
        ""
    )
    .filter(Boolean)
    .join("|");
}

function readSingleJobMeta(): NaukriJobMeta {
  const title =
    document
      .querySelector(
        "#job_header h1.styles_jd-header-title__rZwM1, #job_header header h1, #job_header h1"
      )
      ?.textContent?.trim() || undefined;
  const company =
    document
      .querySelector(
        "#job_header .styles_jd-header-comp-name__MvqAI a, #job_header .styles_jd-header-comp-name__MvqAI"
      )
      ?.textContent?.trim() || undefined;
  const location =
    document
      .querySelector(
        "#job_header .styles_jhc__location__W_pVs, #job_header .styles_jhc__loc___Du2H"
      )
      ?.textContent?.trim() || undefined;
  return { title, company, location };
}

function isAlreadyAppliedOnJobPage(): boolean {
  for (const selector of ALREADY_APPLIED_SELECTORS) {
    const el = document.querySelector(selector);
    if (el && isElementVisible(el)) {
      const txt = (el.textContent ?? "").trim().toLowerCase();
      if (txt.includes("applied")) {
        return true;
      }
    }
  }

  const container = document.querySelector(
    "#job_header .styles_jhc__apply-button-container__5Bqnb, #job_header"
  );
  if (!container) return false;

  const buttons = Array.from(container.querySelectorAll("button, span"));
  return buttons.some((el) => {
    if (!isElementVisible(el)) return false;
    const text = (el.textContent ?? "").trim().toLowerCase();
    return text === "applied" || text === "already applied";
  });
}

function isLoginModalVisible(): boolean {
  const dialog = document.querySelector(
    '.naukri-drawer, [class*="loginLayer"], #login_Layer, input[placeholder*="Email ID / Username"]'
  );
  return Boolean(dialog && isElementVisible(dialog));
}

function findChatbotDrawer(): HTMLElement | null {
  for (const selector of QUESTIONNAIRE_SELECTORS) {
    const el = document.querySelector<HTMLElement>(selector);
    if (el && isElementVisible(el)) {
      return el;
    }
  }
  const chatInput = document.querySelector<HTMLElement>(
    'input[placeholder*="Type message here"], textarea[placeholder*="Type message here"]'
  );
  if (chatInput && isElementVisible(chatInput)) {
    return (
      chatInput.closest<HTMLElement>('[class*="Drawer"], [role="dialog"], aside') ??
      chatInput.parentElement?.parentElement ??
      document.body
    );
  }
  return null;
}

function setReactInputValue(
  element: HTMLInputElement | HTMLTextAreaElement,
  value: string
): void {
  const proto =
    element instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, "value");
  element.focus();
  if (descriptor?.set) {
    descriptor.set.call(element, value);
  } else {
    element.value = value;
  }
  element.dispatchEvent(new Event("input", { bubbles: true }));
  element.dispatchEvent(new Event("change", { bubbles: true }));
}

function extractChatbotQuestionAndOptions(
  drawer: HTMLElement,
  submittedAnswers: Set<string>
): {
  question: string | null;
  options: Array<{ label: string; element: HTMLElement }>;
  inputEl: HTMLInputElement | HTMLTextAreaElement | null;
  saveBtn: HTMLElement | null;
} {
  const ignoredPhrases = [
    "thank you for showing interest",
    "kindly answer all the recruiter",
    "type message here",
  ];
  const controlWords = new Set(["save", "send", "submit", "skip", "close", "cancel"]);

  const rawOptions: Array<{ label: string; element: HTMLElement }> = [];
  const optionCandidates = Array.from(
    drawer.querySelectorAll<HTMLElement>(
      'button, label, [role="radio"], [class*="option"], [class*="chip"]'
    )
  );
  let saveBtn: HTMLElement | null = null;

  for (const el of optionCandidates) {
    if (!isElementVisible(el)) continue;
    const text = (el.textContent ?? "").replace(/\s+/g, " ").trim();
    const lower = text.toLowerCase();
    if (!text) continue;
    if (lower === "save" || lower === "send" || lower === "submit") {
      saveBtn = el;
      continue;
    }
    if (!controlWords.has(lower) && text.length <= 80 && el.tagName !== "DIV") {
      rawOptions.push({ label: text, element: el });
    }
  }

  const inputEl = drawer.querySelector<HTMLInputElement | HTMLTextAreaElement>(
    'input[placeholder*="Type message here"], textarea[placeholder*="Type message here"], input[type="text"], textarea'
  );

  const bubbles = Array.from(
    drawer.querySelectorAll<HTMLElement>(
      '[class*="botMsg"], [class*="botItem"], [class*="message"], li, p, div'
    )
  );

  let latestQuestion: string | null = null;
  for (const bubble of bubbles) {
    if (!isElementVisible(bubble)) continue;
    if (bubble.querySelector("input, textarea, button, p, li")) continue;

    const text = (bubble.textContent ?? "").replace(/\s+/g, " ").trim();
    const lower = text.toLowerCase();
    if (!text || text.length < 4 || text.length > 500) continue;
    if (controlWords.has(lower)) continue;
    if (ignoredPhrases.some((phrase) => lower.includes(phrase))) continue;
    if (submittedAnswers.has(lower)) continue;
    if (rawOptions.some((o) => o.label.toLowerCase() === lower)) continue;

    latestQuestion = text;
  }

  return { question: latestQuestion, options: rawOptions, inputEl, saveBtn };
}

function hasAnyJobDetailDom(): boolean {
  if (document.querySelector(JOB_HEADER_SELECTOR)) {
    return true;
  }
  const selectors = [
    ...COMPANY_SITE_BTN_SELECTORS,
    ...DIRECT_APPLY_BTN_SELECTORS,
    ...ALREADY_APPLIED_SELECTORS,
  ];
  return selectors.some((sel) => Boolean(document.querySelector(sel)));
}

function isApplyConfirmationPage(): boolean {
  const title = (document.title || "").toLowerCase();
  if (title.includes("apply confirmation")) {
    return true;
  }
  const body = (document.body?.innerText || "").toLowerCase();
  return body.includes("redirected to the company website");
}

function summarizeMissingDom(): string {
  const title = (document.title || "").replace(/\s+/g, " ").trim().slice(0, 40);
  const bodyText = (document.body?.innerText || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 90);
  return `title="${title}" body="${bodyText}"`;
}

export class NaukriStrategy implements AutoApplyStrategy {
  public readonly id = "naukri" as const;
  public readonly name = "Naukri";

  private readonly deps: NaukriStrategyDependencies;
  private processedJobIds = new Set<string>();
  private singlePageAttempted = false;
  private currentMeta: NaukriJobMeta = {};
  private restoreFocusOnCapture = true;
  private cachedProfile: UserProfileDto | null = null;

  constructor(deps: NaukriStrategyDependencies = {}) {
    this.deps = deps;
  }

  public setRestoreFocusOnCapture(restoreFocus: boolean): void {
    this.restoreFocusOnCapture = restoreFocus;
  }

  public isSupportedPage(url: string): boolean {
    try {
      const parsed = new URL(url);
      if (!isNaukriHostname(parsed.hostname)) {
        return false;
      }
      if (
        parsed.pathname.startsWith("/nlogin") ||
        parsed.hostname.startsWith("login.")
      ) {
        return false;
      }
      return (
        parsed.pathname.includes("/job-listings-") ||
        parsed.pathname.includes("-jobs") ||
        parsed.searchParams.has("k") ||
        Boolean(
          typeof document !== "undefined" &&
            (document.querySelector(LIST_CONTAINER_SELECTOR) ||
              document.querySelector(JOB_HEADER_SELECTOR))
        )
      );
    } catch {
      return false;
    }
  }

  public async initialize(
    signal?: AbortSignal,
    timeoutMs = 8000
  ): Promise<boolean> {
    this.processedJobIds.clear();
    this.singlePageAttempted = false;
    this.currentMeta = {};

    if (this.deps.getUserProfile) {
      this.cachedProfile = await this.deps.getUserProfile(timeoutMs >= 8000);
    }

    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      throwIfAborted(signal);
      if (isApplyConfirmationPage()) {
        return true;
      }
      if (hasAnyJobDetailDom() || document.querySelector(JOB_CARD_SELECTOR)) {
        return true;
      }
      await delay(200, signal);
    }

    return false;
  }

  public async findNextJob(signal?: AbortSignal): Promise<JobTarget | null> {
    throwIfAborted(signal);

    // 1. Single job detail page (/job-listings-... or JD DOM present)
    const isDetailUrl = isNaukriListingUrl(window.location.href);
    const header =
      document.querySelector<HTMLElement>(JOB_HEADER_SELECTOR) ??
      (isDetailUrl ? document.body : null);
    if (header && (document.querySelector(JOB_HEADER_SELECTOR) || hasAnyJobDetailDom() || isDetailUrl)) {
      if (this.singlePageAttempted) {
        return null;
      }

      const meta = readSingleJobMeta();
      const jobId = window.location.pathname;

      if (isAlreadyAppliedOnJobPage()) {
        return {
          id: `${jobId}:already-applied`,
          title: meta.title ?? "Naukri Job",
          kind: "single",
          element: header,
        };
      }

      const actionBtn = await waitForActionableElement(
        [...COMPANY_SITE_BTN_SELECTORS, ...DIRECT_APPLY_BTN_SELECTORS],
        5000,
        signal
      );

      if (!actionBtn) {
        if (isAlreadyAppliedOnJobPage()) {
          return {
            id: `${jobId}:already-applied`,
            title: meta.title ?? "Naukri Job",
            kind: "single",
            element: header,
          };
        }
        return null;
      }

      const isCompanySite =
        actionBtn.id === "company-site-button" ||
        actionBtn.classList.contains("company-site-button") ||
        (actionBtn.textContent ?? "").toLowerCase().includes("company site");

      return {
        id: jobId,
        title: meta.title ?? "Naukri Job",
        kind: isCompanySite ? "external" : "single",
        element: actionBtn,
        externalUrl: window.location.href,
      };
    }

    // 2. Search results page (#listContainer)
    for (let pageAttempt = 0; pageAttempt < 2; pageAttempt++) {
      const cards = Array.from(
        document.querySelectorAll<HTMLElement>(JOB_CARD_SELECTOR)
      );

      for (const card of cards) {
        throwIfAborted(signal);
        const titleLink = card.querySelector<HTMLAnchorElement>("a.title");
        if (!titleLink?.href) {
          continue;
        }

        const jobId = card.getAttribute("data-job-id") || titleLink.href;
        if (this.processedJobIds.has(jobId)) {
          continue;
        }

        const title =
          titleLink.getAttribute("title")?.trim() ||
          titleLink.textContent?.trim() ||
          "Naukri Role";
        const company =
          card
            .querySelector("a.comp-name")
            ?.getAttribute("title")
            ?.trim() ||
          card.querySelector("a.comp-name")?.textContent?.trim() ||
          "";
        const location =
          card
            .querySelector(".locWdth")
            ?.getAttribute("title")
            ?.trim() ||
          card.querySelector(".locWdth")?.textContent?.trim() ||
          "";

        const cardTitleLower = title.toLowerCase();
        const cardCompanyLower = company.toLowerCase();
        const skipByKeyword = (this.cachedProfile?.skipKeywords ?? []).some((kw) =>
          cardTitleLower.includes(kw.toLowerCase())
        );
        const skipByCompany = (this.cachedProfile?.skipCompanies ?? []).some((c) =>
          cardCompanyLower.includes(c.toLowerCase())
        );
        if (skipByKeyword || skipByCompany) {
          this.processedJobIds.add(jobId);
          this.deps.onDebugLog?.(
            "naukri.filter",
            `Filtered card "${title}" (${company}) by skip rules`
          );
          continue;
        }

        return {
          id: jobId,
          title,
          kind: "card",
          element: card,
          externalUrl: titleLink.href,
          draft: {
            source: "naukri",
            title,
            company: company || "Company on Naukri",
            ...(location ? { location } : {}),
            jobUrl: titleLink.href,
            externalUrl: titleLink.href,
            hrEmails: [],
          },
        };
      }

      const advanced = await this.goToNextPage(signal);
      if (!advanced) {
        break;
      }
    }

    return null;
  }

  public async fillApplicationForm(
    target: JobTarget,
    _profile?: CandidateProfile,
    signal?: AbortSignal
  ): Promise<boolean> {
    throwIfAborted(signal);
    if (target.kind === "card") {
      this.currentMeta = {
        title: target.draft?.title ?? target.title,
        company: target.draft?.company,
        location: target.draft?.location,
      };
      return Boolean(target.externalUrl);
    }

    this.currentMeta = readSingleJobMeta();
    return true;
  }

  public async submitApplication(
    target: JobTarget,
    signal?: AbortSignal
  ): Promise<ApplicationOutcome> {
    throwIfAborted(signal);

    // Search-page card: open in background tab, apply/capture there, and return outcome
    if (target.kind === "card") {
      this.processedJobIds.add(target.id);

      if (!target.externalUrl || !this.deps.processJobInBackgroundTab) {
        return {
          status: "skipped",
          message: `Skipped ${target.title ?? target.id} (missing job URL or worker)`,
        };
      }

      return this.deps.processJobInBackgroundTab(
        target.externalUrl,
        this.currentMeta
      );
    }

    this.singlePageAttempted = true;

    if (target.id.endsWith(":already-applied") || isAlreadyAppliedOnJobPage()) {
      return {
        status: "skipped",
        message: `Already applied: ${target.title ?? "Naukri job"}`,
      };
    }

    if (target.kind === "external") {
      return this.handleExternalCompanySite(target, signal);
    }

    return this.handleDirectApply(target, signal);
  }

  public async runSingleJobPass(
    fallbackMeta?: NaukriJobMeta,
    signal?: AbortSignal
  ): Promise<ApplicationOutcome> {
    const initialized = await this.initialize(signal, 4500);
    if (!initialized) {
      return {
        status: "skipped",
        message: `Naukri job page did not render (${summarizeMissingDom()})`,
      };
    }

    if (isApplyConfirmationPage()) {
      return {
        status: "skipped",
        message: `Already redirected earlier: ${fallbackMeta?.title ?? "Naukri job"}`,
      };
    }

    const target = await this.findNextJob(signal);
    if (!target) {
      return {
        status: "skipped",
        message: `No Apply button found for ${fallbackMeta?.title ?? "job"} (${summarizeMissingDom()})`,
      };
    }

    await this.fillApplicationForm(target, undefined, signal);
    const meta = readSingleJobMeta();
    this.currentMeta = {
      title: meta.title ?? fallbackMeta?.title,
      company: meta.company ?? fallbackMeta?.company,
      location: meta.location ?? fallbackMeta?.location,
    };

    return this.submitApplication(target, signal);
  }

  private async handleExternalCompanySite(
    target: JobTarget,
    signal?: AbortSignal
  ): Promise<ApplicationOutcome> {
    const prebuiltDraft = extractNaukriJobDraft(document, window.location.href, {
      ...this.currentMeta,
      jobUrl: window.location.href,
    });

    const headerEl = document.querySelector(JOB_HEADER_SELECTOR);
    this.deps.onDebugLog?.(
      "naukri.jdDom",
      `url="${window.location.href}" btnId="${target.element.id}" title="${prebuiltDraft.title}" company="${prebuiltDraft.company}"`,
      headerEl?.outerHTML ?? document.body?.innerHTML?.slice(0, 3000)
    );

    let capturedUrl: string | null = null;

    if (this.deps.captureExternalApplyUrl) {
      capturedUrl = await this.deps.captureExternalApplyUrl(
        () => {
          triggerClick(target.element);
        },
        this.restoreFocusOnCapture,
        prebuiltDraft
      );
    } else {
      triggerClick(target.element);
    }

    throwIfAborted(signal);

    if (
      isValidCapturedExternalUrl(capturedUrl) &&
      !isNaukriListingUrl(capturedUrl) &&
      !isNaukriHostnameSafe(capturedUrl)
    ) {
      const draft: CreateSavedJobInput = {
        ...prebuiltDraft,
        externalUrl: capturedUrl,
      };

      if (this.deps.onSaveExternalJob) {
        await this.deps.onSaveExternalJob(draft);
      }

      return {
        status: "saved",
        message: `Saved external link: ${draft.title} (${draft.company})`,
      };
    }

    if (isLoginModalVisible()) {
      return {
        status: "failed",
        message: "Naukri login required before applying to company-site jobs.",
      };
    }

    return {
      status: "skipped",
      message: `Skipped ${target.title ?? "job"} (could not capture company-site redirect URL)`,
    };
  }

  private async handleDirectApply(
    target: JobTarget,
    signal?: AbortSignal
  ): Promise<ApplicationOutcome> {
    target.element.scrollIntoView({ block: "center", behavior: "instant" });
    triggerClick(target.element);

    const start = Date.now();
    while (Date.now() - start < 3500) {
      throwIfAborted(signal);

      if (isLoginModalVisible()) {
        return {
          status: "failed",
          message: "Please sign in to Naukri before running AutoApply.",
        };
      }

      const drawer = findChatbotDrawer();
      if (drawer) {
        return this.handleChatbotDrawer(target, signal);
      }

      if (isAlreadyAppliedOnJobPage()) {
        return {
          status: "applied",
          message: `Applied on Naukri: ${target.title ?? "Job"}`,
        };
      }

      await delay(250, signal);
    }

    // Check if the Apply button disappeared or became disabled after submit
    const stillVisible = findFirstActionableElement(DIRECT_APPLY_BTN_SELECTORS);
    if (!stillVisible) {
      return {
        status: "applied",
        message: `Applied on Naukri: ${target.title ?? "Job"}`,
      };
    }

    return {
      status: "skipped",
      message: `Unclear apply confirmation for ${target.title ?? "job"}; skipped`,
    };
  }

  private async handleChatbotDrawer(
    target: JobTarget,
    signal?: AbortSignal
  ): Promise<ApplicationOutcome> {
    const profile = this.deps.getUserProfile
      ? await this.deps.getUserProfile()
      : null;

    if (!profile) {
      return {
        status: "skipped",
        message: `Skipped ${target.title ?? "job"} (sign in to extension to auto-answer screening questions)`,
      };
    }

    const submittedAnswers = new Set<string>();
    const askedQuestions = new Set<string>();
    let answeredCount = 0;

    for (let turn = 0; turn < 10; turn++) {
      throwIfAborted(signal);

      if (isAlreadyAppliedOnJobPage()) {
        return {
          status: "applied",
          message: `Applied on Naukri (${answeredCount} questions auto-answered): ${target.title ?? "Job"}`,
        };
      }

      const drawer = findChatbotDrawer();
      if (!drawer) {
        break;
      }

      const state = extractChatbotQuestionAndOptions(drawer, submittedAnswers);
      if (!state.question) {
        await delay(350, signal);
        continue;
      }

      const qKey = state.question.toLowerCase();
      if (askedQuestions.has(qKey)) {
        await delay(350, signal);
        continue;
      }

      const optionLabels = state.options.map((o) => o.label);
      const det = answerScreeningQuestion(state.question, profile, optionLabels);
      let finalAnswer = det.matched ? det.answer : null;
      let answerSource: string = det.source;

      if (!finalAnswer && profile.aiFallbackEnabled && this.deps.answerQuestionFallback) {
        const aiRes = await this.deps.answerQuestionFallback({
          question: state.question,
          options: optionLabels.length > 0 ? optionLabels : undefined,
          jobTitle: target.title,
          company: this.currentMeta.company,
        });
        if (aiRes?.matched && aiRes.answer) {
          finalAnswer = aiRes.answer;
          answerSource = aiRes.source;
        }
      }

      this.deps.onDebugLog?.(
        "naukri.chatbot",
        `Q: "${state.question}" | options=${JSON.stringify(optionLabels)} | ans="${finalAnswer ?? "UNMATCHED"}" (${answerSource})`
      );

      if (!finalAnswer) {
        return {
          status: "skipped",
          message: `Skipped ${target.title ?? "job"} (unanswered: "${state.question.slice(0, 75)}")`,
        };
      }

      askedQuestions.add(qKey);
      submittedAnswers.add(finalAnswer.toLowerCase());

      const matchingOption = state.options.find(
        (o) => o.label.toLowerCase() === finalAnswer!.toLowerCase()
      );
      if (matchingOption) {
        triggerClick(matchingOption.element);
      } else if (state.inputEl) {
        setReactInputValue(state.inputEl, finalAnswer);
      }

      await delay(300, signal);

      if (state.saveBtn && !isElementDisabled(state.saveBtn)) {
        triggerClick(state.saveBtn);
      } else if (state.inputEl) {
        state.inputEl.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Enter", code: "Enter", bubbles: true })
        );
      }

      answeredCount++;
      await delay(950, signal);
    }

    if (isAlreadyAppliedOnJobPage() || !findChatbotDrawer()) {
      return {
        status: "applied",
        message: `Applied on Naukri (${answeredCount} questions auto-answered): ${target.title ?? "Job"}`,
      };
    }

    return {
      status: "skipped",
      message: `Skipped ${target.title ?? "job"} (chatbot stayed open after ${answeredCount} answers)`,
    };
  }

  private async goToNextPage(signal?: AbortSignal): Promise<boolean> {
    const beforeFingerprint = getCardFingerprint();
    const links = Array.from(
      document.querySelectorAll<HTMLAnchorElement>(
        PAGINATION_LINK_SELECTORS.join(", ")
      )
    );

    const nextLink =
      links.find(
        (el) =>
          isElementVisible(el) &&
          !isElementDisabled(el) &&
          el.textContent?.trim().toLowerCase() === "next" &&
          Boolean(el.getAttribute("href"))
      ) ?? null;

    if (!nextLink) {
      return false;
    }

    nextLink.scrollIntoView({ block: "center", behavior: "instant" });
    triggerClick(nextLink);

    const start = Date.now();
    while (Date.now() - start < 9000) {
      throwIfAborted(signal);
      await delay(300, signal);
      const afterFingerprint = getCardFingerprint();
      if (afterFingerprint && afterFingerprint !== beforeFingerprint) {
        return true;
      }
    }

    return false;
  }
}

function isNaukriHostnameSafe(url: string): boolean {
  try {
    return isNaukriHostname(new URL(url).hostname);
  } catch {
    return false;
  }
}

