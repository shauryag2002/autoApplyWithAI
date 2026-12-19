import type { SavedJobDto } from "@repo/shared";
import type { AiRunnerLogEntry, AiRunnerState } from "../core/types";
import type { AgentResumePayload } from "../lib/domSnapshot";
import {
  fetchBackendResumePdf,
  fetchSavedJobsFromApi,
  fetchUserProfileFromApi,
  saveJobToApi,
  updateSavedJobStatusInApi,
} from "../services/api";
import {
  arrayBufferToBase64,
  getStoredResumeFileFromIdb,
  saveResumeBase64ToIdb,
} from "../services/naukriUpdaterStorage";
import {
  getAiAutoSubmitSetting,
  getAiFreeModeSetting,
  getAuthSession,
  getCachedUserProfile,
  markLocalJobSynced,
  saveAiRunnerState,
  setCachedUserProfile,
  upsertLocalSavedJob,
} from "../services/storage";
import { AutoApplyEngine } from "./AutoApplyEngine";

function createLog(
  level: AiRunnerLogEntry["level"],
  message: string
): AiRunnerLogEntry {
  return {
    timestamp: new Date().toLocaleTimeString(),
    level,
    message,
  };
}

export class SavedJobsQueueRunner {
  private readonly engine = new AutoApplyEngine();
  private abortController: AbortController | null = null;
  private isPaused = false;
  private pauseWaiters: Array<() => void> = [];
  private state: AiRunnerState = {
    mode: "idle",
    status: "idle",
    autoSubmit: true,
    aiFreeMode: false,
    totalJobs: 0,
    processedCount: 0,
    currentIndex: 0,
    appliedCount: 0,
    reviewCount: 0,
    failedCount: 0,
    lastMessage: "Ready to fill forms or run saved queue.",
    logs: [],
  };

  private async persistState(
    patch: Partial<AiRunnerState>,
    log?: AiRunnerLogEntry
  ): Promise<void> {
    this.state = {
      ...this.state,
      ...patch,
      logs: log ? [log, ...this.state.logs].slice(0, 40) : this.state.logs,
    };
    await saveAiRunnerState(this.state);
  }

  public async getState(): Promise<AiRunnerState> {
    const [autoSubmit, aiFreeMode] = await Promise.all([
      getAiAutoSubmitSetting(),
      getAiFreeModeSetting(),
    ]);
    this.state = { ...this.state, autoSubmit, aiFreeMode };
    return this.state;
  }

  public async setAutoSubmit(enabled: boolean): Promise<AiRunnerState> {
    this.state = { ...this.state, autoSubmit: enabled };
    await saveAiRunnerState(this.state);
    return this.state;
  }

  public async setAiFreeMode(enabled: boolean): Promise<AiRunnerState> {
    this.state = { ...this.state, aiFreeMode: enabled };
    await saveAiRunnerState(this.state);
    return this.state;
  }

  public async pause(): Promise<AiRunnerState> {
    if (this.state.status !== "running") {
      return this.state;
    }
    this.isPaused = true;
    await this.persistState(
      {
        status: "paused",
        lastMessage: "Paused queue runner.",
      },
      createLog("warn", "Queue paused by user")
    );
    return this.state;
  }

  public async resume(): Promise<AiRunnerState> {
    if (this.state.status !== "paused") {
      return this.state;
    }
    this.isPaused = false;
    const waiters = [...this.pauseWaiters];
    this.pauseWaiters = [];
    for (const wake of waiters) {
      wake();
    }
    await this.persistState(
      {
        status: "running",
        lastMessage: "Resuming queue runner...",
      },
      createLog("info", "Queue resumed")
    );
    return this.state;
  }

  public async stop(): Promise<AiRunnerState> {
    this.isPaused = false;
    const waiters = [...this.pauseWaiters];
    this.pauseWaiters = [];
    for (const wake of waiters) {
      wake();
    }
    this.abortController?.abort();
    await this.persistState(
      {
        status: "stopped",
        lastMessage: "Stopped by user.",
      },
      createLog("warn", "Stopped by user")
    );
    return this.state;
  }

  private async waitIfPaused(): Promise<boolean> {
    if (this.abortController?.signal.aborted) {
      return false;
    }
    if (!this.isPaused) {
      return true;
    }
    await new Promise<void>((resolve) => {
      this.pauseWaiters.push(resolve);
    });
    return !this.abortController?.signal.aborted;
  }

  private async loadResumePayload(
    accessToken: string
  ): Promise<AgentResumePayload | null> {
    const stored = await getStoredResumeFileFromIdb().catch(() => null);
    if (stored) {
      return {
        base64: arrayBufferToBase64(stored.buffer),
        fileName: stored.name,
        mimeType: stored.type || "application/pdf",
      };
    }

    // Fallback: check backend profile (stored PDF or public Drive URL) and cache into IndexedDB
    try {
      const remote = await fetchBackendResumePdf(accessToken);
      if (remote.available && remote.base64) {
        const fileName = remote.fileName || "resume.pdf";
        const mimeType = remote.mimeType || "application/pdf";
        await saveResumeBase64ToIdb({
          base64: remote.base64,
          fileName,
          mimeType,
        });
        await this.persistState(
          {},
          createLog(
            "info",
            `Synced resume PDF (${fileName}) from backend into IndexedDB`
          )
        );
        return {
          base64: remote.base64,
          fileName,
          mimeType,
        };
      }
      if (remote.reason) {
        await this.persistState(
          {},
          createLog("warn", `Backend resume unavailable: ${remote.reason}`)
        );
      }
    } catch {
      // Non-fatal if backend fetch fails; caller handles missing resume gracefully
    }

    return null;
  }

  private async loadPendingJobs(token: string): Promise<SavedJobDto[]> {
    const pending: SavedJobDto[] = [];
    let page = 1;
    let hasMore = true;

    while (hasMore && page <= 10) {
      const res = await fetchSavedJobsFromApi(token, {
        status: "PENDING",
        page,
        limit: 50,
      });
      pending.push(...res.items);
      hasMore = res.pageInfo.hasMore;
      page += 1;
    }

    return pending;
  }

  public async runSingleActiveTab(tabId: number): Promise<AiRunnerState> {
    if (
      this.state.status === "running" ||
      (this.state.mode === "batch" && this.state.status === "paused")
    ) {
      throw new Error("Another AI Auto-Apply task is already active.");
    }

    const session = await getAuthSession();
    if (!session?.accessToken) {
      throw new Error("Sign in with Google first to use AI Auto-Apply.");
    }

    const [autoSubmit, aiFreeMode] = await Promise.all([
      getAiAutoSubmitSetting(),
      getAiFreeModeSetting(),
    ]);
    let userProfile = await getCachedUserProfile();
    if (!userProfile) {
      userProfile = await fetchUserProfileFromApi(session.accessToken);
      await setCachedUserProfile(userProfile);
    }

    const resumeBlob = await this.loadResumePayload(session.accessToken);
    this.abortController = new AbortController();
    this.isPaused = false;

    const tabInfo = await chrome.tabs.get(tabId).catch(() => null);
    const title = tabInfo?.title || "Current Form";

    await this.persistState(
      {
        mode: "single",
        status: "running",
        autoSubmit,
        aiFreeMode,
        totalJobs: 1,
        processedCount: 0,
        currentIndex: 1,
        currentJobTitle: title,
        currentCompany: "Active Tab",
        appliedCount: 0,
        reviewCount: 0,
        failedCount: 0,
        lastMessage: `Filling active tab: ${title}`,
      },
      createLog("info", `Started Fill This Form on ${title}`)
    );

    try {
      const result = await this.engine.run({
        tabId,
        accessToken: session.accessToken,
        userProfile,
        resumeBlob,
        autoSubmit,
        aiFreeMode,
        maxSteps: 15,
        signal: this.abortController.signal,
        onStep: (step, maxSteps, summary) => {
          void this.persistState(
            {
              lastMessage: `Step ${step}/${maxSteps}: ${summary}`,
            },
            createLog("info", `Step ${step}/${maxSteps}: ${summary}`)
          );
        },
      });

      if (this.abortController.signal.aborted) {
        return this.state;
      }

      if (result.extractedEmails.length > 0 && tabInfo?.url) {
        const pageUrl = tabInfo.url;
        if (/^https?:\/\//i.test(pageUrl) && !pageUrl.includes("#instahyre=")) {
          let inferredCompany = "External Career Page";
          try {
            inferredCompany = new URL(pageUrl).hostname.replace(/^www\./, "");
          } catch {
            // Keep default company name
          }

          const draft = {
            source: "external" as const,
            title: title || "External Application",
            company: inferredCompany,
            externalUrl: pageUrl,
            hrEmails: result.extractedEmails,
          };

          await upsertLocalSavedJob(draft, false).catch(() => {});
          try {
            const saved = await saveJobToApi(session.accessToken, draft);
            await markLocalJobSynced(pageUrl);
            if (result.status === "APPLIED") {
              await updateSavedJobStatusInApi(session.accessToken, saved.id, {
                status: "APPLIED",
                notes: result.reason,
              }).catch(() => {});
            }
          } catch {
            // Keep local copy if API offline
          }

          await this.persistState(
            {},
            createLog(
              "success",
              `Saved recruiter email(s) to DB: ${result.extractedEmails.join(", ")}`
            )
          );
        }
      }

      if (result.status === "APPLIED") {
        await this.persistState(
          {
            status: "completed",
            processedCount: 1,
            appliedCount: 1,
            lastMessage: result.reason,
          },
          createLog("success", `Applied (${result.stepsExecuted} steps): ${result.reason}`)
        );
      } else if (result.status === "READY_FOR_REVIEW") {
        await this.persistState(
          {
            status: "completed",
            processedCount: 1,
            reviewCount: 1,
            lastMessage: result.reason,
          },
          createLog("warn", `Ready for review: ${result.reason}`)
        );
      } else if (result.status === "PAUSED") {
        await this.persistState(
          {
            status: "paused",
            processedCount: 1,
            reviewCount: 1,
            lastMessage: result.reason,
          },
          createLog("warn", `Paused: ${result.reason}`)
        );
      } else {
        await this.persistState(
          {
            status: "error",
            processedCount: 1,
            failedCount: 1,
            lastMessage: result.reason,
          },
          createLog("error", result.reason)
        );
      }
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : String(error);
      await this.persistState(
        {
          status: "error",
          lastMessage: msg,
        },
        createLog("error", msg)
      );
    } finally {
      this.abortController = null;
    }

    return this.state;
  }

  public async startBatchQueue(): Promise<AiRunnerState> {
    if (
      this.state.status === "running" ||
      (this.state.mode === "batch" && this.state.status === "paused")
    ) {
      return this.state;
    }

    const session = await getAuthSession();
    if (!session?.accessToken) {
      throw new Error("Sign in with Google first to auto-apply saved jobs.");
    }

    const [autoSubmit, aiFreeMode] = await Promise.all([
      getAiAutoSubmitSetting(),
      getAiFreeModeSetting(),
    ]);
    const userProfile = await fetchUserProfileFromApi(session.accessToken);
    await setCachedUserProfile(userProfile);

    const pendingJobs = await this.loadPendingJobs(session.accessToken);
    if (pendingJobs.length === 0) {
      await this.persistState(
        {
          mode: "batch",
          status: "completed",
          autoSubmit,
          aiFreeMode,
          totalJobs: 0,
          processedCount: 0,
          currentIndex: 0,
          lastMessage: "No PENDING saved jobs found in MongoDB.",
        },
        createLog("info", "No PENDING saved jobs found.")
      );
      return this.state;
    }

    const resumeBlob = await this.loadResumePayload(session.accessToken);
    this.abortController = new AbortController();
    this.isPaused = false;

    await this.persistState(
      {
        mode: "batch",
        status: "running",
        autoSubmit,
        aiFreeMode,
        totalJobs: pendingJobs.length,
        processedCount: 0,
        currentIndex: 0,
        appliedCount: 0,
        reviewCount: 0,
        failedCount: 0,
        lastMessage: `Queued ${pendingJobs.length} pending saved jobs...`,
      },
      createLog("info", `Started batch queue (${pendingJobs.length} pending jobs)`)
    );

    void this.executeBatchLoop(
      session.accessToken,
      pendingJobs,
      userProfile,
      resumeBlob,
      autoSubmit
    );

    return this.state;
  }

  private async executeBatchLoop(
    accessToken: string,
    jobs: SavedJobDto[],
    userProfile: Awaited<ReturnType<typeof fetchUserProfileFromApi>>,
    resumeBlob: AgentResumePayload | null,
    initialAutoSubmit: boolean
  ): Promise<void> {
    let appliedCount = 0;
    let reviewCount = 0;
    let failedCount = 0;

    try {
      for (let i = 0; i < jobs.length; i++) {
        const canContinue = await this.waitIfPaused();
        if (!canContinue || this.abortController?.signal.aborted) {
          return;
        }

        const job = jobs[i]!;
        const [autoSubmit, aiFreeMode] = await Promise.all([
          getAiAutoSubmitSetting().catch(() => initialAutoSubmit),
          getAiFreeModeSetting().catch(() => false),
        ]);

        await this.persistState({
          currentIndex: i + 1,
          currentJobTitle: job.title,
          currentCompany: job.company,
          autoSubmit,
          aiFreeMode,
          lastMessage: `Applying ${i + 1}/${jobs.length}: ${job.company}`,
        });

        let tabId: number | undefined;
        let keepTabOpen = false;

        try {
          const createdTab = await chrome.tabs.create({
            url: job.externalUrl,
            active: false,
          });
          tabId = createdTab.id;
          if (tabId === undefined) {
            throw new Error("Could not create tab for job URL");
          }

          const result = await this.engine.run({
            tabId,
            accessToken,
            userProfile,
            resumeBlob,
            autoSubmit,
            aiFreeMode,
            maxSteps: 15,
            jobContext: {
              title: job.title,
              company: job.company,
              location: job.location ?? undefined,
            },
            signal: this.abortController?.signal,
            waitIfPaused: () => this.waitIfPaused(),
            onStep: (step, maxSteps, summary) => {
              void this.persistState({
                lastMessage: `Applying ${i + 1}/${jobs.length}: ${job.company} (Step ${step}/${maxSteps}: ${summary})`,
              });
            },
          });

          if (this.abortController?.signal.aborted) {
            return;
          }

          const mergedEmails = Array.from(
            new Set([...job.hrEmails, ...result.extractedEmails])
          );
          const newlyFoundEmails = result.extractedEmails.filter(
            (email) => !job.hrEmails.includes(email)
          );
          if (newlyFoundEmails.length > 0) {
            await this.persistState(
              {},
              createLog(
                "info",
                `Found recruiter email(s) for ${job.company}: ${newlyFoundEmails.join(", ")}`
              )
            );
          }

          if (result.status === "APPLIED") {
            appliedCount += 1;
            await updateSavedJobStatusInApi(accessToken, job.id, {
              status: "APPLIED",
              notes: result.reason,
              ...(mergedEmails.length > 0 ? { hrEmails: mergedEmails } : {}),
            }).catch(() => {});

            await this.persistState(
              {
                processedCount: i + 1,
                appliedCount,
                lastMessage: `Applied ${i + 1}/${jobs.length}: ${job.company}`,
              },
              createLog("success", `Applied: ${job.title} (${job.company})`)
            );
          } else if (
            result.status === "READY_FOR_REVIEW" ||
            result.status === "PAUSED"
          ) {
            reviewCount += 1;
            keepTabOpen = true;
            await updateSavedJobStatusInApi(accessToken, job.id, {
              status: "NEEDS_REVIEW",
              notes: result.reason,
              ...(mergedEmails.length > 0 ? { hrEmails: mergedEmails } : {}),
            }).catch(() => {});

            await this.persistState(
              {
                processedCount: i + 1,
                reviewCount,
                lastMessage: `Kept tab open for review: ${job.company}`,
              },
              createLog(
                "warn",
                `Review needed (${job.company}): ${result.reason}`
              )
            );
          } else {
            failedCount += 1;
            await updateSavedJobStatusInApi(accessToken, job.id, {
              status: "FAILED",
              notes: result.reason,
              ...(mergedEmails.length > 0 ? { hrEmails: mergedEmails } : {}),
            }).catch(() => {});

            await this.persistState(
              {
                processedCount: i + 1,
                failedCount,
                lastMessage: `Failed ${job.company}: ${result.reason}`,
              },
              createLog("error", `Failed (${job.company}): ${result.reason}`)
            );
          }
        } catch (err: unknown) {
          failedCount += 1;
          const msg = err instanceof Error ? err.message : String(err);
          await updateSavedJobStatusInApi(accessToken, job.id, {
            status: "FAILED",
            notes: msg,
          }).catch(() => {});

          await this.persistState(
            {
              processedCount: i + 1,
              failedCount,
              lastMessage: `Failed ${job.company}: ${msg}`,
            },
            createLog("error", `Failed (${job.company}): ${msg}`)
          );
        } finally {
          if (tabId !== undefined && !keepTabOpen) {
            await chrome.tabs.remove(tabId).catch(() => {});
          }
        }
      }

      await this.persistState(
        {
          status: "completed",
          lastMessage: `Batch complete: ${appliedCount} applied, ${reviewCount} review, ${failedCount} failed.`,
        },
        createLog(
          "info",
          `Queue finished (${appliedCount} applied, ${reviewCount} review, ${failedCount} failed)`
        )
      );
    } finally {
      this.abortController = null;
    }
  }
}

