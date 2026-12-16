export type JobBoardId = "instahyre" | "wellfound" | "uplers";

export interface JobTarget {
  id: string;
  title?: string;
  kind: "bulk" | "single" | "card" | "modal";
  element: HTMLElement;
}

export type ApplicationOutcomeStatus = "applied" | "skipped" | "completed" | "failed";

export interface ApplicationOutcome {
  status: ApplicationOutcomeStatus;
  message: string;
}

export interface CandidateProfile {
  coverLetter?: string;
}

/**
 * Strategy interface for job-board auto-apply implementations.
 * Each platform (InstaHyre, Wellfound, Uplers) implements these 5 methods.
 */
export interface AutoApplyStrategy {
  readonly id: JobBoardId;
  readonly name: string;

  /** 1. Determine whether this strategy supports the given page URL. */
  isSupportedPage(url: string): boolean;

  /** 2. Perform initial page setup (such as opening the job modal or selecting the first card). */
  initialize(signal?: AbortSignal): Promise<boolean>;

  /** 3. Locate the next unapplied job or apply control on the page. */
  findNextJob(signal?: AbortSignal): Promise<JobTarget | null>;

  /** 4. Populate any required application inputs before submission. */
  fillApplicationForm(
    target: JobTarget,
    profile?: CandidateProfile,
    signal?: AbortSignal
  ): Promise<boolean>;

  /** 5. Execute the submission action and return the application result. */
  submitApplication(
    target: JobTarget,
    signal?: AbortSignal
  ): Promise<ApplicationOutcome>;
}

export type AutoApplyRunStatus =
  | "idle"
  | "running"
  | "completed"
  | "stopped"
  | "error";

export interface AutoApplyLogEntry {
  timestamp: string;
  level: "info" | "success" | "warn" | "error";
  message: string;
}

export interface AutoApplyConfig {
  actionDelayMs: number;
  maxApplications: number;
  profile?: CandidateProfile;
}

export interface AutoApplyState {
  strategyId: JobBoardId;
  strategyName: string;
  status: AutoApplyRunStatus;
  appliedCount: number;
  skippedCount: number;
  lastMessage: string;
  logs: AutoApplyLogEntry[];
}

export type ExtensionMessage =
  | { type: "GET_STATUS" }
  | { type: "START_AUTO_APPLY"; config?: Partial<AutoApplyConfig> }
  | { type: "STOP_AUTO_APPLY" };

export interface ExtensionStatusResponse {
  ok: boolean;
  state?: AutoApplyState;
  error?: string;
}

