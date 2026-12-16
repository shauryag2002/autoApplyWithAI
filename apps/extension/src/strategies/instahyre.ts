import type { CreateSavedJobInput } from "@repo/shared";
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
  extractInstahyreJobDraft,
  isValidCapturedExternalUrl,
} from "../core/extractors";
import type {
  ApplicationOutcome,
  AutoApplyStrategy,
  CandidateProfile,
  JobTarget,
} from "../core/types";

const MODAL_ROOT_SELECTOR = ".application-modal-block";
const VIEW_JOB_SELECTORS = ["button.btn-interested", "button.btn-success"];
const BULK_APPLY_SELECTORS = [
  'button[ng-click="applyBulk()"]',
  'button[ng-click*="applyBulk"]',
];
const NORMAL_APPLY_SELECTORS = [
  '.apply:not(.apply-sourced)[ng-click*="submitChoice"] .new-btn',
  '.apply:not(.apply-sourced)[ng-click*="submitChoice"]',
  'button[ng-click*="submitChoice(opp, true)"]',
  'button[ng-click*="submitChoice(true)"]',
  'button[ng-click*="submitChoice(1)"]',
  'button.btn-interested[ng-click*="submitChoice"]',
  'button.btn-success[ng-click*="submitChoice"]',
  'button[ng-click*="submitChoice"]:not(.decline)',
  'button[ng-click*="apply"]:not(.sourced-careers-apply)',
];
const EXTERNAL_APPLY_SELECTORS = [
  ".apply-sourced button.sourced-careers-apply",
  ".apply-sourced .new-btn",
  '[ng-click*="applySourcedJob"]',
  ".apply-sourced",
  '.application-modal-block a[target="_blank"][href^="http"]',
];
const MODAL_CLOSE_SELECTORS = [
  ".application-modal-close",
  '[ng-click="closeApplyModal()"]',
  ".modal button.close",
  '[role="dialog"] button[aria-label*="Close"]',
  'button[ng-click*="close"]',
  ".modal-close",
];
const PAGINATION_CONTAINER_SELECTORS = [
  ".pagination",
  '[class*="pagination"]',
  ".facets-main ul.pager",
];
const NEXT_PAGE_DIRECT_SELECTORS = [
  '.pagination li.next:not(.disabled) a',
  '.pagination li.next:not(.disabled) button',
  '[ng-click*="nextPage"]:not([disabled])',
  'a[ng-click*="selectPage"][ng-click*="page + 1"]',
  'a[ng-click*="setPage"][ng-click*="next"]',
  'button[ng-click*="next"]:not([disabled])',
];
const ALL_MODAL_APPLY_SELECTORS = [
  ...BULK_APPLY_SELECTORS,
  ...NORMAL_APPLY_SELECTORS,
  ...EXTERNAL_APPLY_SELECTORS,
];

const REJECTED_TEXT_PATTERNS = [
  "not interested",
  "decline",
  "skip",
  "dismiss",
  "cancel",
  "close",
  "view job",
];

function isNegativeAction(element: HTMLElement): boolean {
  if (
    element.classList.contains("decline") ||
    element.classList.contains("not-interested") ||
    element.classList.contains("btn-not-interested") ||
    element.closest(".not-interested") !== null
  ) {
    return true;
  }

  const text = (element.textContent ?? "").trim().toLowerCase();
  if (REJECTED_TEXT_PATTERNS.some((pattern) => text.includes(pattern))) {
    return true;
  }

  const ngClick = (
    element.getAttribute("ng-click") ??
    element.parentElement?.getAttribute("ng-click") ??
    ""
  )
    .replace(/\s+/g, "")
    .toLowerCase();

  return (
    ngClick.includes("submitchoice(opp,false)") ||
    ngClick.includes("submitchoice(false)") ||
    ngClick.includes("submitchoice(0)") ||
    ngClick.includes("notinterested") ||
    ngClick.includes("reject")
  );
}

function isExternalApplyControl(element: HTMLElement): boolean {
  if (isNegativeAction(element)) {
    return false;
  }

  if (
    element.classList.contains("sourced-careers-apply") ||
    element.classList.contains("apply-sourced") ||
    element.closest(".apply-sourced") !== null ||
    (element.getAttribute("ng-click") ?? "").includes("applySourcedJob")
  ) {
    return true;
  }

  const text = (element.textContent ?? "").trim().toLowerCase();
  if (!text.includes("apply")) {
    return false;
  }

  if (element instanceof HTMLAnchorElement) {
    const href = element.getAttribute("href") ?? "";
    if (/^https?:\/\//i.test(href)) {
      return true;
    }
  }

  const parentText = (element.parentElement?.textContent ?? "").toLowerCase();
  return parentText.includes("via company site");
}

function isPositiveApplyButton(element: HTMLElement): boolean {
  if (isNegativeAction(element) || isExternalApplyControl(element)) {
    return false;
  }

  const text = (element.textContent ?? "").trim().toLowerCase();
  const ngClick = (
    element.getAttribute("ng-click") ??
    element.parentElement?.getAttribute("ng-click") ??
    ""
  )
    .replace(/\s+/g, "")
    .toLowerCase();

  return (
    text.includes("apply") ||
    ngClick.includes("applybulk") ||
    ngClick.includes("submitchoice(opp,true)") ||
    ngClick.includes("submitchoice(true)") ||
    ngClick.includes("submitchoice(1)") ||
    element.closest(".apply:not(.apply-sourced)") !== null
  );
}

function resolveDirectExternalUrl(element: HTMLElement): string | null {
  if (element instanceof HTMLAnchorElement && /^https?:\/\//i.test(element.href)) {
    return element.href;
  }
  const nestedAnchor = element.querySelector<HTMLAnchorElement>('a[href^="http"]');
  if (nestedAnchor?.href) {
    return nestedAnchor.href;
  }
  const dataHref =
    element.getAttribute("data-href") ?? element.getAttribute("data-url");
  if (dataHref && /^https?:\/\//i.test(dataHref)) {
    return dataHref;
  }
  return null;
}

export interface InstahyreStrategyOptions {
  onSaveExternalJob?: (job: CreateSavedJobInput) => Promise<void> | void;
  captureExternalApplyUrl?: (
    triggerExternalClick: () => void
  ) => Promise<string | null>;
}

/**
 * InstaHyre auto-apply strategy implementing the 5-method AutoApplyStrategy contract.
 * Saves external "via company site" jobs + HR emails for dashboard review, then skips to next job.
 */
export class InstahyreStrategy implements AutoApplyStrategy {
  public readonly id = "instahyre" as const;
  public readonly name = "InstaHyre";
  private sequence = 0;
  private pageAdvances = 0;
  private readonly maxPageAdvances = 100;
  private readonly savedModalSignatures = new Set<string>();
  private visitedViewButtons = new WeakSet<HTMLElement>();
  private readonly onSaveExternalJob?: (
    job: CreateSavedJobInput
  ) => Promise<void> | void;
  private readonly captureExternalApplyUrl?: (
    triggerExternalClick: () => void
  ) => Promise<string | null>;

  constructor(options: InstahyreStrategyOptions = {}) {
    this.onSaveExternalJob = options.onSaveExternalJob;
    this.captureExternalApplyUrl = options.captureExternalApplyUrl;
  }

  /** 1. Check whether the current tab URL is on InstaHyre. */
  public isSupportedPage(url: string): boolean {
    try {
      const parsed = new URL(url);
      return (
        parsed.hostname === "instahyre.com" ||
        parsed.hostname.endsWith(".instahyre.com")
      );
    } catch {
      return false;
    }
  }

  /** 2. Ensure a job modal is open (or click the first "View job" button). */
  public async initialize(signal?: AbortSignal): Promise<boolean> {
    throwIfAborted(signal);
    this.savedModalSignatures.clear();
    this.visitedViewButtons = new WeakSet<HTMLElement>();
    this.pageAdvances = 0;

    if (this.hasActionableModalControl()) {
      return true;
    }

    const viewButton = this.findNextViewJobButton();
    if (!viewButton) {
      return false;
    }

    this.visitedViewButtons.add(viewButton);
    triggerClick(viewButton);

    const applyControl = await waitForActionableElement(
      ALL_MODAL_APPLY_SELECTORS,
      2500,
      signal,
      (el) => isPositiveApplyButton(el) || this.isUnsavedExternalControl(el)
    );
    return applyControl !== null;
  }

  /** 3. Find bulk/single apply or external link in modal; advance cards and pages when done. */
  public async findNextJob(signal?: AbortSignal): Promise<JobTarget | null> {
    throwIfAborted(signal);

    // If modal is open without any actionable apply/external button, close it to advance on list
    if (this.isModalOpen() && !this.hasActionableModalControl()) {
      const closeButton = findFirstActionableElement(MODAL_CLOSE_SELECTORS);
      if (closeButton) {
        triggerClick(closeButton);
        await delay(300, signal);
      }
    }

    // If modal is closed, open the next unvisited card or paginate to the next page
    while (!this.isModalOpen()) {
      let nextViewButton = this.findNextViewJobButton();
      if (!nextViewButton) {
        const movedToNextPage = await this.goToNextPage(signal);
        if (!movedToNextPage) {
          return null;
        }
        nextViewButton = this.findNextViewJobButton();
        if (!nextViewButton) {
          return null;
        }
      }

      this.visitedViewButtons.add(nextViewButton);
      nextViewButton.scrollIntoView({ behavior: "smooth", block: "center" });
      triggerClick(nextViewButton);

      const loadedControl = await waitForActionableElement(
        ALL_MODAL_APPLY_SELECTORS,
        3500,
        signal,
        (el) => isPositiveApplyButton(el) || isExternalApplyControl(el)
      );
      if (!loadedControl) {
        if (this.isModalOpen()) {
          const closeButton = findFirstActionableElement(MODAL_CLOSE_SELECTORS);
          if (closeButton) {
            triggerClick(closeButton);
            await delay(250, signal);
          }
        }
        continue;
      }

      // If this card was already saved when the user started with an open modal, close and continue
      if (
        isExternalApplyControl(loadedControl) &&
        !this.isUnsavedExternalControl(loadedControl)
      ) {
        const closeButton = findFirstActionableElement(MODAL_CLOSE_SELECTORS);
        if (closeButton) {
          triggerClick(closeButton);
          await delay(250, signal);
          continue;
        }
        return null;
      }

      break;
    }

    const bulkApplyButton = findFirstActionableElement(
      BULK_APPLY_SELECTORS,
      isPositiveApplyButton
    );
    if (bulkApplyButton) {
      this.sequence += 1;
      return {
        id: `instahyre-bulk-${this.sequence}`,
        title: bulkApplyButton.textContent?.trim() || "Bulk Apply",
        kind: "bulk",
        element: bulkApplyButton,
      };
    }

    const normalApplyButton = findFirstActionableElement(
      NORMAL_APPLY_SELECTORS,
      isPositiveApplyButton
    );
    if (normalApplyButton) {
      this.sequence += 1;
      return {
        id: `instahyre-single-${this.sequence}`,
        title: normalApplyButton.textContent?.trim() || "Apply",
        kind: "single",
        element: normalApplyButton,
      };
    }

    const externalApplyControl = findFirstActionableElement(
      EXTERNAL_APPLY_SELECTORS,
      (el) => this.isUnsavedExternalControl(el)
    );
    if (externalApplyControl) {
      this.sequence += 1;
      return {
        id: `instahyre-external-${this.sequence}`,
        title: externalApplyControl.textContent?.trim() || "External Apply",
        kind: "external",
        element: externalApplyControl,
        externalUrl: resolveDirectExternalUrl(externalApplyControl) ?? undefined,
      };
    }

    return null;
  }

  /** 4. Validate target or extract job + HR emails when saving an external job. */
  public async fillApplicationForm(
    target: JobTarget,
    _profile?: CandidateProfile,
    signal?: AbortSignal
  ): Promise<boolean> {
    throwIfAborted(signal);

    if (
      !target.element.isConnected ||
      !isElementVisible(target.element) ||
      isElementDisabled(target.element)
    ) {
      return false;
    }

    if (target.kind === "external") {
      const modalRoot = this.getModalRoot(target.element);
      const directUrl =
        target.externalUrl ?? resolveDirectExternalUrl(target.element);
      if (isValidCapturedExternalUrl(directUrl)) {
        target.draft = extractInstahyreJobDraft(modalRoot, directUrl);
      }
      return true;
    }

    return isPositiveApplyButton(target.element);
  }

  /** 5. Click apply OR save external job to dashboard, close modal, and continue. */
  public async submitApplication(
    target: JobTarget,
    signal?: AbortSignal
  ): Promise<ApplicationOutcome> {
    throwIfAborted(signal);

    if (target.kind === "external") {
      const modalRoot = this.getModalRoot(target.element);
      const directUrl =
        target.externalUrl ?? resolveDirectExternalUrl(target.element);

      let resolvedExternalUrl = directUrl;
      if (!isValidCapturedExternalUrl(resolvedExternalUrl) && this.captureExternalApplyUrl) {
        resolvedExternalUrl = await this.captureExternalApplyUrl(() => {
          triggerClick(target.element);
        });
      }

      this.savedModalSignatures.add(this.currentModalSignature(modalRoot));

      const closeButton = findFirstActionableElement(MODAL_CLOSE_SELECTORS);

      if (!isValidCapturedExternalUrl(resolvedExternalUrl)) {
        if (closeButton) {
          triggerClick(closeButton);
        }
        return {
          status: "skipped",
          message: `${target.title ?? "External Apply"} — could not capture career URL; skipped without saving`,
        };
      }

      const draft = extractInstahyreJobDraft(modalRoot, resolvedExternalUrl);
      await this.onSaveExternalJob?.(draft);

      if (closeButton) {
        triggerClick(closeButton);
      }

      const hrNote =
        draft.hrEmails.length > 0
          ? ` (${draft.hrEmails.length} HR email${draft.hrEmails.length > 1 ? "s" : ""})`
          : "";

      return {
        status: "saved",
        message: `${draft.title} @ ${draft.company}${hrNote} [${draft.externalUrl}] — saved to Dashboard`,
      };
    }

    if (
      !target.element.isConnected ||
      isElementDisabled(target.element) ||
      !isPositiveApplyButton(target.element)
    ) {
      return {
        status: "skipped",
        message: `${target.title ?? "Apply button"} is no longer clickable`,
      };
    }

    triggerClick(target.element);

    return {
      status: "applied",
      message:
        target.kind === "bulk"
          ? `Bulk Apply clicked (${target.title ?? "Apply to jobs"})`
          : `Apply clicked (${target.title ?? "Single job"})`,
    };
  }

  private getModalRoot(element?: HTMLElement): ParentNode {
    return (
      element?.closest(MODAL_ROOT_SELECTOR) ??
      document.querySelector(MODAL_ROOT_SELECTOR) ??
      document
    );
  }

  private isModalOpen(): boolean {
    const modal = document.querySelector(MODAL_ROOT_SELECTOR);
    return modal !== null && isElementVisible(modal);
  }

  private hasActionableModalControl(): boolean {
    return (
      findFirstActionableElement(
        ALL_MODAL_APPLY_SELECTORS,
        (el) => isPositiveApplyButton(el) || this.isUnsavedExternalControl(el)
      ) !== null
    );
  }

  private isUnsavedExternalControl(element: HTMLElement): boolean {
    if (!isExternalApplyControl(element)) {
      return false;
    }
    const modalRoot = this.getModalRoot(element);
    return !this.savedModalSignatures.has(
      this.currentModalSignature(modalRoot)
    );
  }

  private currentModalSignature(modalRoot: ParentNode): string {
    const title =
      modalRoot
        .querySelector(".profile-heading .profile-info h1, h1, h2")
        ?.textContent?.trim() ?? "";
    const company =
      modalRoot
        .querySelector(".profile-heading .profile-info h2.company-name, .company-name")
        ?.textContent?.trim() ?? "";
    return `${company}::${title}`;
  }

  private findNextViewJobButton(): HTMLElement | null {
    const isValidViewButton = (element: HTMLElement) => {
      if (this.visitedViewButtons.has(element)) {
        return false;
      }
      if ((element.textContent ?? "").toLowerCase().includes("not interested")) {
        return false;
      }
      const card = element.closest(".employer-block");
      const cardTitle = card
        ?.querySelector(".employer-job-name h2.company-name, .employer-job-name")
        ?.textContent?.trim();
      if (cardTitle) {
        for (const sig of this.savedModalSignatures) {
          const [company = "", title = ""] = sig.split("::");
          if (company && title && cardTitle.includes(company) && cardTitle.includes(title)) {
            return false;
          }
        }
      }
      return true;
    };

    const directMatch = findFirstActionableElement(
      VIEW_JOB_SELECTORS,
      isValidViewButton
    );
    if (directMatch) {
      return directMatch;
    }

    const buttons = Array.from(document.querySelectorAll("button"));
    for (const button of buttons) {
      if (
        isElementVisible(button) &&
        !isElementDisabled(button) &&
        isValidViewButton(button) &&
        button.textContent?.includes("View job")
      ) {
        return button;
      }
    }

    return null;
  }

  private async goToNextPage(signal?: AbortSignal): Promise<boolean> {
    if (this.pageAdvances >= this.maxPageAdvances) {
      return false;
    }

    const nextPageButton = this.findNextPageButton();
    if (!nextPageButton) {
      return false;
    }

    const previousSignature = this.getListPageSignature();
    this.pageAdvances += 1;
    nextPageButton.scrollIntoView({ behavior: "smooth", block: "center" });
    triggerClick(nextPageButton);

    const start = Date.now();
    while (Date.now() - start < 10000) {
      throwIfAborted(signal);
      await delay(250, signal);

      const hasCards =
        document.querySelectorAll(".employer-block .employer-job-name").length > 0;
      if (!hasCards) {
        continue;
      }

      const nextSignature = this.getListPageSignature();
      if (nextSignature === previousSignature) {
        continue;
      }

      this.visitedViewButtons = new WeakSet<HTMLElement>();
      if (this.findNextViewJobButton()) {
        await delay(300, signal);
        return true;
      }
    }

    return false;
  }

  private getListPageSignature(): string {
    const heading =
      document
        .querySelector(".candidate-opportunities .heading h5")
        ?.textContent?.replace(/\s+/g, " ")
        .trim() ?? "";
    const cardTitles = Array.from(
      document.querySelectorAll(".employer-block .employer-job-name")
    )
      .slice(0, 3)
      .map((el) => el.textContent?.trim() ?? "")
      .join("|");
    return `${heading}::${cardTitles}`;
  }

  private findNextPageButton(): HTMLElement | null {
    const direct = findFirstActionableElement(
      NEXT_PAGE_DIRECT_SELECTORS,
      (el) => !el.closest("li.disabled")
    );
    if (direct) {
      return direct;
    }

    for (const containerSelector of PAGINATION_CONTAINER_SELECTORS) {
      const container = document.querySelector(containerSelector);
      if (!container) continue;

      const activeLi = container.querySelector("li.active");
      const nextSibling = activeLi?.nextElementSibling;
      if (
        nextSibling &&
        !nextSibling.classList.contains("disabled")
      ) {
        const clickable = nextSibling.querySelector<HTMLElement>("a, button");
        if (clickable && isElementVisible(clickable) && !isElementDisabled(clickable)) {
          return clickable;
        }
      }

      const candidates = Array.from(
        container.querySelectorAll<HTMLElement>("a, button")
      );
      for (const candidate of candidates) {
        if (
          !isElementVisible(candidate) ||
          isElementDisabled(candidate) ||
          candidate.closest("li.disabled")
        ) {
          continue;
        }
        const text = (candidate.textContent ?? "").trim().toLowerCase();
        const aria = (candidate.getAttribute("aria-label") ?? "").toLowerCase();
        if (
          /^(next|next\s*»|»|>|›)$/i.test(text) ||
          aria.includes("next")
        ) {
          return candidate;
        }
      }
    }

    return null;
  }
}
