import {
  findFirstActionableElement,
  isElementDisabled,
  isElementVisible,
  throwIfAborted,
  triggerClick,
  waitForActionableElement,
} from "../core/dom";
import type {
  ApplicationOutcome,
  AutoApplyStrategy,
  CandidateProfile,
  JobTarget,
} from "../core/types";

const VIEW_JOB_SELECTORS = ["button.btn-interested", "button.btn-success"];
const BULK_APPLY_SELECTORS = [
  'button[ng-click="applyBulk()"]',
  'button[ng-click*="applyBulk"]',
];
const NORMAL_APPLY_SELECTORS = [
  '.apply[ng-click*="submitChoice"] .new-btn',
  '.apply[ng-click*="submitChoice"]',
  'button[ng-click*="submitChoice(true)"]',
  'button[ng-click*="submitChoice(1)"]',
  'button.btn-interested[ng-click*="submitChoice"]',
  'button.btn-success[ng-click*="submitChoice"]',
  'button[ng-click*="submitChoice"]',
  'button[ng-click*="apply"]',
];
const ALL_APPLY_SELECTORS = [...BULK_APPLY_SELECTORS, ...NORMAL_APPLY_SELECTORS];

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
  const text = (element.textContent ?? "").trim().toLowerCase();
  if (REJECTED_TEXT_PATTERNS.some((pattern) => text.includes(pattern))) {
    return true;
  }

  const ngClick = (element.getAttribute("ng-click") ?? "")
    .replace(/\s+/g, "")
    .toLowerCase();
  if (
    ngClick.includes("submitchoice(false)") ||
    ngClick.includes("submitchoice(0)") ||
    ngClick.includes("notinterested") ||
    ngClick.includes("reject")
  ) {
    return true;
  }

  return (
    element.classList.contains("not-interested") ||
    element.classList.contains("btn-not-interested") ||
    element.closest(".not-interested") !== null
  );
}

function isPositiveApplyButton(element: HTMLElement): boolean {
  if (isNegativeAction(element)) {
    return false;
  }

  const text = (element.textContent ?? "").trim().toLowerCase();
  const ngClick = (element.getAttribute("ng-click") ?? "")
    .replace(/\s+/g, "")
    .toLowerCase();

  return (
    text.includes("apply") ||
    ngClick.includes("applybulk") ||
    ngClick.includes("submitchoice(true)") ||
    ngClick.includes("submitchoice(1)") ||
    element.closest(".apply") !== null
  );
}

/**
 * InstaHyre auto-apply strategy implementing the 5-method AutoApplyStrategy contract.
 * Derived from imsks/instahyre.js automation flow.
 */
export class InstahyreStrategy implements AutoApplyStrategy {
  public readonly id = "instahyre" as const;
  public readonly name = "InstaHyre";
  private sequence = 0;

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

  /** 2. Open the initial job modal by clicking "View job" if not already open. */
  public async initialize(signal?: AbortSignal): Promise<boolean> {
    throwIfAborted(signal);

    if (findFirstActionableElement(ALL_APPLY_SELECTORS, isPositiveApplyButton)) {
      return true;
    }

    const viewButton = this.findViewJobButton();
    if (!viewButton) {
      return false;
    }

    triggerClick(viewButton);
    const applyControl = await waitForActionableElement(
      ALL_APPLY_SELECTORS,
      2500,
      signal,
      isPositiveApplyButton
    );
    return applyControl !== null;
  }

  /** 3. Find either the bulk-apply modal button or a single-apply button. */
  public async findNextJob(signal?: AbortSignal): Promise<JobTarget | null> {
    throwIfAborted(signal);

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

    return null;
  }

  /** 4. InstaHyre uses 1-click / bulk apply; verify the control is still actionable. */
  public async fillApplicationForm(
    target: JobTarget,
    _profile?: CandidateProfile,
    signal?: AbortSignal
  ): Promise<boolean> {
    throwIfAborted(signal);
    return (
      target.element.isConnected &&
      isElementVisible(target.element) &&
      !isElementDisabled(target.element) &&
      isPositiveApplyButton(target.element)
    );
  }

  /** 5. Click the apply action and report the outcome. */
  public async submitApplication(
    target: JobTarget,
    signal?: AbortSignal
  ): Promise<ApplicationOutcome> {
    throwIfAborted(signal);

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

  private findViewJobButton(): HTMLElement | null {
    const isValidViewButton = (element: HTMLElement) =>
      !(element.textContent ?? "").toLowerCase().includes("not interested");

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
}

