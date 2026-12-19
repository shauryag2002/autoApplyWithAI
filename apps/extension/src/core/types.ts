import type {
  AnswerQuestionRequest,
  AnswerQuestionResponse,
  AuthUser,
  AutoApplyStepAction,
  CreateSavedJobInput,
  DomSnapshot,
  UserProfileDto,
} from "@repo/shared";
import type { AgentResumePayload } from "../lib/domSnapshot";

export type JobBoardId = "instahyre" | "naukri" | "wellfound" | "uplers";

export interface JobTarget {
  id: string;
  title?: string;
  kind: "bulk" | "single" | "card" | "modal" | "external";
  element: HTMLElement;
  externalUrl?: string;
  draft?: CreateSavedJobInput;
}

export type ApplicationOutcomeStatus =
  | "applied"
  | "saved"
  | "skipped"
  | "completed"
  | "failed";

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

  /** 4. Populate any required application inputs or extract metadata before submitting. */
  fillApplicationForm(
    target: JobTarget,
    profile?: CandidateProfile,
    signal?: AbortSignal
  ): Promise<boolean>;

  /** 5. Execute the submission (or save external job) and return the outcome. */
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
  savedCount: number;
  skippedCount: number;
  lastMessage: string;
  logs: AutoApplyLogEntry[];
}

export interface LocalSavedJob extends CreateSavedJobInput {
  localId: string;
  savedAt: string;
  synced: boolean;
}

export interface AuthSession {
  accessToken: string;
  user: AuthUser;
}

export type NaukriUpdaterMode = "headline" | "resume" | "both";

export interface NaukriUpdaterConfig {
  enabled: boolean;
  hour: number;
  minute: number;
  mode: NaukriUpdaterMode;
  resumeFileName?: string;
  resumeFileSize?: number;
  resumeUploadedAt?: string;
}

export interface NaukriUpdaterStatus {
  isRunning?: boolean;
  lastRunAt?: string;
  lastResult?: "success" | "skipped" | "error";
  lastMessage?: string;
  nextRunAt?: string;
}

export interface NaukriUpdaterSnapshot {
  config: NaukriUpdaterConfig;
  status: NaukriUpdaterStatus;
}

export interface AiRunnerLogEntry {
  timestamp: string;
  level: "info" | "success" | "warn" | "error";
  message: string;
}

export type AiRunnerMode = "idle" | "single" | "batch";

export type AiRunnerStatus =
  | "idle"
  | "running"
  | "paused"
  | "stopped"
  | "completed"
  | "error";

export interface AiRunnerState {
  mode: AiRunnerMode;
  status: AiRunnerStatus;
  autoSubmit: boolean;
  aiFreeMode: boolean;
  totalJobs: number;
  processedCount: number;
  currentIndex: number;
  currentJobTitle?: string;
  currentCompany?: string;
  appliedCount: number;
  reviewCount: number;
  failedCount: number;
  lastMessage: string;
  logs: AiRunnerLogEntry[];
}

export type ExtensionMessage =
  | { type: "GET_STATUS" }
  | { type: "START_AUTO_APPLY"; config?: Partial<AutoApplyConfig> }
  | { type: "STOP_AUTO_APPLY" }
  | { type: "SAVE_EXTERNAL_JOB"; job: CreateSavedJobInput }
  | {
      type: "START_EXTERNAL_TAB_CAPTURE";
      restoreFocus?: boolean;
      pendingJobDraft?: CreateSavedJobInput;
    }
  | { type: "FINISH_EXTERNAL_TAB_CAPTURE"; timeoutMs?: number }
  | {
      type: "RESOLVE_AND_OPEN_CAREER_URL";
      targetUrl: string;
      draft: CreateSavedJobInput;
      waitMs?: number;
    }
  | {
      type: "PROCESS_NAUKRI_JOB_TAB";
      jobUrl: string;
      title?: string;
      company?: string;
      location?: string;
    }
  | {
      type: "RUN_NAUKRI_SINGLE_JOB";
      fallbackMeta?: { title?: string; company?: string; location?: string };
    }
  | {
      type: "NAUKRI_DEBUG_LOG";
      scope: string;
      message: string;
      rawDom?: string;
    }
  | { type: "GET_AUTH_SESSION" }
  | { type: "GOOGLE_SIGN_IN" }
  | { type: "GOOGLE_SIGN_OUT" }
  | { type: "GET_SAVED_SUMMARY" }
  | { type: "GET_USER_PROFILE"; forceRefresh?: boolean }
  | { type: "ANSWER_SCREENING_QUESTION"; request: AnswerQuestionRequest }
  | { type: "GET_NAUKRI_UPDATER_STATE" }
  | {
      type: "UPDATE_NAUKRI_UPDATER_CONFIG";
      patch: Partial<NaukriUpdaterConfig>;
    }
  | { type: "RUN_NAUKRI_PROFILE_REFRESH_NOW" }
  | {
      type: "RUN_NAUKRI_PROFILE_REFRESH";
      mode: NaukriUpdaterMode;
      resumeBase64?: string;
      resumeFileName?: string;
      resumeMimeType?: string;
    }
  | {
      type: "PREFILL_STANDARD_FIELDS";
      profile: UserProfileDto;
      resume?: AgentResumePayload | null;
    }
  | { type: "CAPTURE_DOM_SNAPSHOT" }
  | {
      type: "EXECUTE_AGENT_ACTION";
      action: AutoApplyStepAction;
      resume?: AgentResumePayload;
    }
  | { type: "HIGHLIGHT_SUBMIT_TARGET"; targetId: string }
  | { type: "CHECK_CONFIRMATION_STATE" }
  | { type: "GET_AI_ENGINE_STATE" }
  | { type: "SET_AI_AUTO_SUBMIT"; autoSubmit: boolean }
  | { type: "SET_AI_FREE_MODE"; aiFreeMode: boolean }
  | { type: "FILL_ACTIVE_TAB_FORM"; tabId: number }
  | { type: "START_SAVED_JOBS_RUNNER" }
  | { type: "PAUSE_SAVED_JOBS_RUNNER" }
  | { type: "RESUME_SAVED_JOBS_RUNNER" }
  | { type: "STOP_SAVED_JOBS_RUNNER" };

export interface ExtensionStatusResponse {
  ok: boolean;
  state?: AutoApplyState;
  session?: AuthSession | null;
  capturedUrl?: string | null;
  outcome?: ApplicationOutcome;
  userProfile?: UserProfileDto | null;
  answerResult?: AnswerQuestionResponse;
  naukriUpdater?: NaukriUpdaterSnapshot;
  domSnapshot?: DomSnapshot;
  prefillResult?: { filledCount: number; filledFields: string[] };
  actionResult?: { ok: boolean; detail: string };
  confirmed?: boolean;
  aiRunnerState?: AiRunnerState;
  savedSummary?: {
    pendingCount: number;
    hrEmailCount: number;
  };
  error?: string;
}
