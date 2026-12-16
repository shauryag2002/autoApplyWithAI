import { delay, throwIfAborted } from "./dom";
import type {
  AutoApplyConfig,
  AutoApplyLogEntry,
  AutoApplyState,
  AutoApplyStrategy,
} from "./types";

const DEFAULT_CONFIG: AutoApplyConfig = {
  actionDelayMs: 2500,
  maxApplications: 1000,
};

const MAX_LOG_ENTRIES = 30;

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

/**
 * Strategy Pattern context that orchestrates any 5-method AutoApplyStrategy.
 */
export class AutoApply {
  private readonly strategy: AutoApplyStrategy;
  private config: AutoApplyConfig;
  private abortController: AbortController | null = null;
  private state: AutoApplyState;
  private readonly listeners = new Set<(state: AutoApplyState) => void>();

  constructor(
    strategy: AutoApplyStrategy,
    config: Partial<AutoApplyConfig> = {}
  ) {
    this.strategy = strategy;
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.state = {
      strategyId: strategy.id,
      strategyName: strategy.name,
      status: "idle",
      appliedCount: 0,
      savedCount: 0,
      skippedCount: 0,
      lastMessage: "Ready to start",
      logs: [],
    };
  }

  public getStrategy(): AutoApplyStrategy {
    return this.strategy;
  }

  public getState(): AutoApplyState {
    return {
      ...this.state,
      logs: [...this.state.logs],
    };
  }

  public isRunning(): boolean {
    return this.state.status === "running";
  }

  public subscribe(listener: (state: AutoApplyState) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public updateConfig(config: Partial<AutoApplyConfig>): void {
    this.config = {
      ...this.config,
      ...config,
      actionDelayMs: Math.max(
        500,
        config.actionDelayMs ?? this.config.actionDelayMs
      ),
      maxApplications: Math.max(
        1,
        config.maxApplications ?? this.config.maxApplications
      ),
    };
  }

  public stop(): void {
    if (!this.abortController) {
      return;
    }
    this.abortController.abort();
    this.abortController = null;
    this.setState({ status: "stopped" });
    this.appendLog("warn", "Auto-apply stopped by user");
  }

  public async start(
    configOverride?: Partial<AutoApplyConfig>
  ): Promise<AutoApplyState> {
    if (this.isRunning()) {
      return this.getState();
    }

    if (configOverride) {
      this.updateConfig(configOverride);
    }

    const currentUrl = window.location.href;
    if (!this.strategy.isSupportedPage(currentUrl)) {
      this.setState({ status: "error" });
      this.appendLog(
        "error",
        `Current page is not supported by ${this.strategy.name}`
      );
      return this.getState();
    }

    this.abortController = new AbortController();
    const { signal } = this.abortController;

    this.state = {
      strategyId: this.strategy.id,
      strategyName: this.strategy.name,
      status: "running",
      appliedCount: 0,
      savedCount: 0,
      skippedCount: 0,
      lastMessage: `Starting ${this.strategy.name} auto-apply...`,
      logs: [],
    };
    this.appendLog("info", `Starting ${this.strategy.name} auto-apply...`);

    try {
      const initialized = await this.strategy.initialize(signal);
      if (!initialized) {
        this.setState({ status: "completed" });
        this.appendLog(
          "warn",
          "No job modal or actionable jobs found on this page."
        );
        return this.getState();
      }

      this.appendLog(
        "info",
        `${this.strategy.name} initialized; scanning jobs...`
      );

      while (
        this.state.appliedCount + this.state.savedCount <
        this.config.maxApplications
      ) {
        throwIfAborted(signal);

        const target = await this.strategy.findNextJob(signal);
        if (!target) {
          this.setState({ status: "completed" });
          this.appendLog(
            "success",
            `Finished. Applied: ${this.state.appliedCount}, Saved: ${this.state.savedCount}`
          );
          break;
        }

        const isFormReady = await this.strategy.fillApplicationForm(
          target,
          this.config.profile,
          signal
        );

        if (!isFormReady) {
          this.setState({
            skippedCount: this.state.skippedCount + 1,
          });
          this.appendLog(
            "warn",
            `Skipped ${target.title ?? target.id} (form not ready)`
          );
          await delay(this.config.actionDelayMs, signal);
          continue;
        }

        const outcome = await this.strategy.submitApplication(target, signal);

        if (outcome.status === "applied") {
          const nextCount = this.state.appliedCount + 1;
          this.setState({ appliedCount: nextCount });
          this.appendLog("success", `[${nextCount}] ${outcome.message}`);
        } else if (outcome.status === "saved") {
          const nextSaved = this.state.savedCount + 1;
          this.setState({ savedCount: nextSaved });
          this.appendLog("info", `[Saved #${nextSaved}] ${outcome.message}`);
        } else if (outcome.status === "skipped") {
          this.setState({ skippedCount: this.state.skippedCount + 1 });
          this.appendLog("warn", outcome.message);
        } else if (outcome.status === "completed") {
          this.setState({ status: "completed" });
          this.appendLog("success", outcome.message);
          break;
        } else {
          this.setState({ status: "error" });
          this.appendLog("error", outcome.message);
          break;
        }

        await delay(this.config.actionDelayMs, signal);
      }

      if (
        this.state.status === "running" &&
        this.state.appliedCount + this.state.savedCount >=
          this.config.maxApplications
      ) {
        this.setState({ status: "completed" });
        this.appendLog(
          "info",
          `Reached max actions limit (${this.config.maxApplications})`
        );
      }
    } catch (error) {
      if (isAbortError(error)) {
        if (this.state.status !== "stopped") {
          this.setState({ status: "stopped" });
        }
      } else {
        const message =
          error instanceof Error ? error.message : "Unexpected auto-apply error";
        this.setState({ status: "error" });
        this.appendLog("error", message);
      }
    } finally {
      this.abortController = null;
    }

    return this.getState();
  }

  private setState(partial: Partial<AutoApplyState>): void {
    this.state = {
      ...this.state,
      ...partial,
    };
    this.emit();
  }

  private appendLog(
    level: AutoApplyLogEntry["level"],
    message: string
  ): void {
    const entry: AutoApplyLogEntry = {
      timestamp: new Date().toLocaleTimeString(),
      level,
      message,
    };
    const logs = [...this.state.logs, entry].slice(-MAX_LOG_ENTRIES);
    this.state = {
      ...this.state,
      lastMessage: message,
      logs,
    };
    this.emit();
  }

  private emit(): void {
    const snapshot = this.getState();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }
}
