import {
  buildAutoApplyPrompt,
  parseAutoApplyBatchPlan,
  type AiProviderConfigDto,
  type AutoApplyBatchPlan,
  type AutoApplyHistoryItem,
  type AutoApplyStepAction,
  type AutoApplyStepRequest,
  type DomSnapshot,
  type DomSnapshotElement,
  type UserProfileDto,
} from "@repo/shared";
import { AtsStrategyRegistry } from "../ats/stubs";
import type { ExtensionMessage, ExtensionStatusResponse } from "../core/types";
import type { AgentResumePayload } from "../lib/domSnapshot";
import {
  fetchAiProvidersFromApi,
  learnQuestionViaApi,
  requestAiAutoApplyPlan,
  resolveQuestionsBatchViaApi,
} from "../services/api";

export type AutoApplyEngineResultStatus =
  | "APPLIED"
  | "READY_FOR_REVIEW"
  | "PAUSED"
  | "FAILED";

export interface AutoApplyEngineResult {
  status: AutoApplyEngineResultStatus;
  reason: string;
  stepsExecuted: number;
  extractedEmails: string[];
}

export interface AutoApplyEngineParams {
  tabId: number;
  accessToken: string;
  userProfile: UserProfileDto;
  resumeBlob: AgentResumePayload | null;
  autoSubmit: boolean;
  aiFreeMode?: boolean;
  maxSteps?: number;
  jobContext?: {
    title?: string;
    company?: string;
    location?: string;
  };
  signal?: AbortSignal;
  waitIfPaused?: () => Promise<boolean>;
  onStep?: (step: number, maxSteps: number, summary: string) => void;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForTabReady(tabId: number, timeoutMs = 12000): Promise<void> {
  const existing = await chrome.tabs.get(tabId).catch(() => null);
  if (!existing || existing.status === "complete") {
    return;
  }

  await new Promise<void>((resolve) => {
    const timer = setTimeout(() => {
      chrome.tabs.onUpdated.removeListener(onUpdated);
      resolve();
    }, timeoutMs);

    const onUpdated = (
      updatedTabId: number,
      changeInfo: chrome.tabs.TabChangeInfo
    ) => {
      if (updatedTabId === tabId && changeInfo.status === "complete") {
        clearTimeout(timer);
        chrome.tabs.onUpdated.removeListener(onUpdated);
        resolve();
      }
    };

    chrome.tabs.onUpdated.addListener(onUpdated);
  });
}

async function sendTabMessageWithRetry(
  tabId: number,
  message: ExtensionMessage,
  retries = 6
): Promise<ExtensionStatusResponse | undefined> {
  let injectedScript = false;

  for (let attempt = 0; attempt < retries; attempt++) {
    await waitForTabReady(tabId, 10000);

    const res = await new Promise<ExtensionStatusResponse | undefined>(
      (resolve) => {
        chrome.tabs.sendMessage(
          tabId,
          message,
          (response?: ExtensionStatusResponse) => {
            if (chrome.runtime.lastError) {
              resolve(undefined);
              return;
            }
            resolve(response);
          }
        );
      }
    );

    if (res) {
      return res;
    }

    if (!injectedScript && chrome.scripting?.executeScript) {
      injectedScript = true;
      await chrome.scripting
        .executeScript({
          target: { tabId },
          files: ["assets/ai-agent-inject.js"],
        })
        .catch(() => {});
      await sleep(150);
      continue;
    }

    await sleep(600);
  }

  return undefined;
}

function describeAction(action: AutoApplyStepAction): string {
  switch (action.action) {
    case "click":
      return `Click ${action.targetId}${action.note ? ` (${action.note})` : ""}`;
    case "type":
      return `Type into ${action.targetId}${action.note ? ` (${action.note})` : ""}`;
    case "select":
      return `Select "${action.value}" on ${action.targetId}`;
    case "upload_resume":
      return `Upload resume PDF on ${action.targetId}`;
    case "ready_to_submit":
      return `Ready to submit on ${action.targetId}`;
    case "done":
      return `Done: ${action.reason}`;
    case "pause":
      return `Paused (${action.reason}): ${action.detail ?? ""}`;
  }
}

function collectEmptyQuestionsForBackend(
  snapshot: DomSnapshot
): Array<{ targetId: string; label: string; options?: string[]; tag: string }> {
  const out: Array<{
    targetId: string;
    label: string;
    options?: string[];
    tag: string;
  }> = [];

  for (const el of snapshot.elements) {
    if (el.disabled) continue;
    const isTextLike =
      (el.tag === "input" &&
        !["hidden", "password", "submit", "button", "checkbox", "radio", "file"].includes(
          el.type ?? "text"
        )) ||
      el.tag === "textarea";
    const isSelect = el.tag === "select";

    if (!isTextLike && !isSelect) continue;
    if (isTextLike && el.value?.trim()) continue;
    if (isSelect && el.value?.trim() && !/select|choose|--/i.test(el.value)) {
      continue;
    }

    const label = (el.label || el.placeholder || "").trim();
    if (!label) continue;

    out.push({
      targetId: el.id,
      label,
      ...(el.options?.length ? { options: el.options } : {}),
      tag: el.tag,
    });
  }

  return out;
}

function findDeterministicSubmitElement(
  snapshot: DomSnapshot
): DomSnapshotElement | null {
  const unfilled = collectEmptyQuestionsForBackend(snapshot);
  if (unfilled.length > 0) {
    return null;
  }

  for (const el of snapshot.elements) {
    if (el.disabled) continue;
    const isButton =
      el.tag === "button" ||
      (el.tag === "input" && (el.type === "submit" || el.type === "button")) ||
      el.role === "button";
    if (!isButton) continue;

    const label = (el.label || el.value || "").trim();
    if (
      /^(submit(\s+application|\s+form)?|send\s+application|submit\s+your\s+application|complete\s+application)$/i.test(
        label
      )
    ) {
      return el;
    }
  }
  return null;
}

function findDeterministicApplyEntryButton(
  snapshot: DomSnapshot
): DomSnapshotElement | null {
  const hasAnyInputs = snapshot.elements.some(
    (el) =>
      (el.tag === "input" &&
        !["hidden", "submit", "button", "search"].includes(el.type ?? "text")) ||
      el.tag === "textarea" ||
      el.tag === "select"
  );
  if (hasAnyInputs) return null;

  for (const el of snapshot.elements) {
    if (el.disabled) continue;
    const isClickable =
      el.tag === "button" || el.tag === "a" || el.role === "button";
    if (!isClickable) continue;
    const label = (el.label || "").trim();
    if (/^(apply\s+now|apply\s+for\s+this\s+job|apply\s+online|apply)$/i.test(label)) {
      return el;
    }
  }
  return null;
}

async function callLocalOllamaPlan(
  profile: UserProfileDto,
  input: AutoApplyStepRequest,
  ollamaConfig: AiProviderConfigDto
): Promise<AutoApplyBatchPlan> {
  const baseUrl =
    ollamaConfig.apiKeyMasked && ollamaConfig.apiKeyMasked.startsWith("http")
      ? ollamaConfig.apiKeyMasked.replace(/\/+$/, "")
      : "http://localhost:11434/v1";
  const endpoint = `${baseUrl}/chat/completions`;
  const prompt = buildAutoApplyPrompt(profile, input);

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: ollamaConfig.model || "qwen2.5:3b",
      messages: [
        {
          role: "system",
          content:
            "You are a precise browser form-filling agent. Return ONLY valid JSON with an 'actions' array.",
        },
        { role: "user", content: prompt },
      ],
      temperature: 0.1,
      format: "json",
    }),
  });

  if (!response.ok) {
    throw new Error(`Local Ollama HTTP ${response.status}`);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string | null } }>;
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("Local Ollama returned an empty response");
  }

  const cleaned = content
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const rawParsed = JSON.parse(cleaned) as Record<string, unknown>;
  return parseAutoApplyBatchPlan(rawParsed);
}

export class AutoApplyEngine {
  private readonly strategyRegistry = new AtsStrategyRegistry();

  private async decideNextPlan(
    params: AutoApplyEngineParams,
    stepInput: AutoApplyStepRequest,
    providers: AiProviderConfigDto[]
  ): Promise<AutoApplyBatchPlan> {
    const ollamaConfig = providers.find((p) => p.provider === "ollama");
    const firstCloud = providers.find(
      (p) => p.provider !== "ollama" && p.enabled
    );
    const preferOllamaFirst = Boolean(
      ollamaConfig?.enabled &&
        (!firstCloud || ollamaConfig.priority < firstCloud.priority)
    );

    if (preferOllamaFirst && ollamaConfig) {
      try {
        return await callLocalOllamaPlan(
          params.userProfile,
          stepInput,
          ollamaConfig
        );
      } catch {
        // Fall through cleanly to cloud orchestrator
      }
    }

    try {
      return await requestAiAutoApplyPlan(params.accessToken, stepInput);
    } catch (cloudErr: unknown) {
      if (!preferOllamaFirst && ollamaConfig?.enabled) {
        try {
          return await callLocalOllamaPlan(
            params.userProfile,
            stepInput,
            ollamaConfig
          );
        } catch {
          // Throw original cloud error if Ollama fallback is also offline
        }
      }
      throw cloudErr;
    }
  }

  public async run(params: AutoApplyEngineParams): Promise<AutoApplyEngineResult> {
    const maxSteps = params.maxSteps ?? 15;
    const history: AutoApplyHistoryItem[] = [];
    const prefilledUrls = new Set<string>();
    const backendResolvedUrls = new Set<string>();
    const discoveredEmails = new Set<string>();
    const candidateEmail = params.userProfile?.email?.trim().toLowerCase();
    let stepsExecuted = 0;

    const providers = params.aiFreeMode
      ? []
      : await fetchAiProvidersFromApi(params.accessToken).catch(
          () => [] as AiProviderConfigDto[]
        );

    const collectEmailsFromSnapshot = (snap?: DomSnapshot) => {
      for (const rawEmail of snap?.extractedEmails ?? []) {
        const normalized = rawEmail.trim().toLowerCase();
        if (normalized && normalized !== candidateEmail) {
          discoveredEmails.add(normalized);
        }
      }
    };

    const finish = (
      status: AutoApplyEngineResultStatus,
      reason: string,
      stepsCount = stepsExecuted
    ): AutoApplyEngineResult => ({
      status,
      reason,
      stepsExecuted: stepsCount,
      extractedEmails: Array.from(discoveredEmails),
    });

    if (!params.userProfile) {
      return finish("FAILED", "Missing user profile", 0);
    }

    for (let step = 1; step <= maxSteps; step++) {
      if (params.signal?.aborted) {
        return finish("PAUSED", "Stopped by user");
      }

      if (params.waitIfPaused) {
        const shouldContinue = await params.waitIfPaused();
        if (!shouldContinue || params.signal?.aborted) {
          return finish("PAUSED", "Stopped by user");
        }
      }

      await waitForTabReady(params.tabId, 12000);
      if (step > 1) {
        await sleep(450);
      }

      let snapshotRes = await sendTabMessageWithRetry(params.tabId, {
        type: "CAPTURE_DOM_SNAPSHOT",
      });

      let snapshot: DomSnapshot | undefined = snapshotRes?.domSnapshot;
      if (!snapshot) {
        return finish(
          "FAILED",
          "Page agent did not respond (reload this page once if it was open before installing)"
        );
      }

      collectEmailsFromSnapshot(snapshot);

      // Tier 1: Local deterministic profile + screening matcher + resume upload (0 AI calls)
      if (!prefilledUrls.has(snapshot.url)) {
        prefilledUrls.add(snapshot.url);
        const prefillRes = await sendTabMessageWithRetry(
          params.tabId,
          {
            type: "PREFILL_STANDARD_FIELDS",
            profile: params.userProfile,
            resume: params.resumeBlob,
          },
          2
        );
        const filledFields = prefillRes?.prefillResult?.filledFields ?? [];
        if (filledFields.length > 0) {
          const summary = `Auto-filled ${filledFields.length} fields locally (0 AI): ${filledFields.join(", ")}`;
          params.onStep?.(step, maxSteps, summary);
          history.push({
            step,
            action: "prefill",
            result: summary,
          });
          await sleep(250);
          snapshotRes = await sendTabMessageWithRetry(
            params.tabId,
            { type: "CAPTURE_DOM_SNAPSHOT" },
            2
          );
          if (snapshotRes?.domSnapshot) {
            snapshot = snapshotRes.domSnapshot;
            collectEmailsFromSnapshot(snapshot);
          }
        }
      }

      // Tier 2: Backend Community Question Bank + variant matcher (0 AI calls; records unseen questions)
      let recordedNewQuestions = 0;
      if (!backendResolvedUrls.has(snapshot.url)) {
        backendResolvedUrls.add(snapshot.url);
        const emptyQuestions = collectEmptyQuestionsForBackend(snapshot);
        if (emptyQuestions.length > 0) {
          const resolved = await resolveQuestionsBatchViaApi(
            params.accessToken,
            {
              url: snapshot.url,
              questions: emptyQuestions.map((q) => ({
                targetId: q.targetId,
                label: q.label,
                ...(q.options ? { options: q.options } : {}),
              })),
            }
          ).catch(() => null);

          if (resolved) {
            recordedNewQuestions = resolved.recordedNewCount;
            const qTagMap = new Map(emptyQuestions.map((q) => [q.targetId, q.tag]));
            let dbFilledCount = 0;

            for (const match of resolved.matches) {
              if (!match.matched || !match.answer) continue;
              const tag = qTagMap.get(match.targetId);
              const execAction: AutoApplyStepAction =
                tag === "select"
                  ? {
                      action: "select",
                      targetId: match.targetId,
                      value: match.answer,
                    }
                  : {
                      action: "type",
                      targetId: match.targetId,
                      value: match.answer,
                    };

              const execRes = await sendTabMessageWithRetry(
                params.tabId,
                { type: "EXECUTE_AGENT_ACTION", action: execAction },
                1
              );
              if (execRes?.actionResult?.ok) {
                dbFilledCount += 1;
                history.push({
                  step,
                  action: execAction.action,
                  targetId: match.targetId,
                  value: match.answer.slice(0, 120),
                  result: `Resolved from DB (${match.source})`,
                });
              }
            }

            if (dbFilledCount > 0 || recordedNewQuestions > 0) {
              const summaryParts: string[] = [];
              if (dbFilledCount > 0) {
                summaryParts.push(
                  `DB Question Bank filled ${dbFilledCount} field(s) (0 AI)`
                );
              }
              if (recordedNewQuestions > 0) {
                summaryParts.push(
                  `Saved ${recordedNewQuestions} new question(s) to /profile Community Bank`
                );
              }
              params.onStep?.(step, maxSteps, summaryParts.join(" • "));

              await sleep(250);
              snapshotRes = await sendTabMessageWithRetry(
                params.tabId,
                { type: "CAPTURE_DOM_SNAPSHOT" },
                2
              );
              if (snapshotRes?.domSnapshot) {
                snapshot = snapshotRes.domSnapshot;
                collectEmailsFromSnapshot(snapshot);
              }
            }
          }
        }
      }

      if (snapshot.elements.length === 0) {
        return finish(
          "FAILED",
          "No visible interactive form fields detected on this page (form may be inside a cross-origin iframe)."
        );
      }

      const atsStrategy = this.strategyRegistry.resolve(snapshot.url, snapshot);
      if (step === 1 && atsStrategy.runFastPath) {
        const fastPathResult = await atsStrategy.runFastPath(params.tabId, snapshot);
        if (fastPathResult.handled) {
          return finish(
            "APPLIED",
            fastPathResult.reason || `Completed via ${atsStrategy.name}`,
            1
          );
        }
      }

      if (snapshot.hasCaptchaFrame) {
        return finish(
          "PAUSED",
          "CAPTCHA detected — manual verification required"
        );
      }

      if (snapshot.hasLoginWall) {
        return finish("PAUSED", "Login or account sign-in wall detected");
      }

      // Check confirmation state deterministically (0 AI calls)
      const earlyConfirmRes = await sendTabMessageWithRetry(
        params.tabId,
        { type: "CHECK_CONFIRMATION_STATE" },
        1
      );
      if (earlyConfirmRes?.confirmed) {
        return finish("APPLIED", "Application submitted and confirmed");
      }

      // Deterministic Submit Fast-Path: if all fields are filled and Submit is visible, 0 LLM calls needed!
      const deterministicSubmit = findDeterministicSubmitElement(snapshot);
      if (deterministicSubmit) {
        stepsExecuted = step;
        if (!params.autoSubmit) {
          await sendTabMessageWithRetry(
            params.tabId,
            {
              type: "HIGHLIGHT_SUBMIT_TARGET",
              targetId: deterministicSubmit.id,
            },
            2
          );
          return finish(
            "READY_FOR_REVIEW",
            "All fields filled without AI; review and click Submit manually."
          );
        }

        const clickRes = await sendTabMessageWithRetry(
          params.tabId,
          {
            type: "EXECUTE_AGENT_ACTION",
            action: { action: "click", targetId: deterministicSubmit.id },
          },
          2
        );
        if (clickRes?.actionResult?.ok) {
          await waitForTabReady(params.tabId, 8000);
          await sleep(1800);
          const confirmAfter = await sendTabMessageWithRetry(
            params.tabId,
            { type: "CHECK_CONFIRMATION_STATE" },
            2
          );
          if (confirmAfter?.confirmed) {
            return finish(
              "APPLIED",
              "Submitted deterministically with zero AI calls!"
            );
          }
        }
      }

      // If AI-Free Mode is enabled, never call any LLM; allow deterministic Apply button click, else pause cleanly
      if (params.aiFreeMode) {
        const applyEntry = findDeterministicApplyEntryButton(snapshot);
        if (applyEntry) {
          stepsExecuted = step;
          params.onStep?.(
            step,
            maxSteps,
            `[AI-Free] Clicking "${applyEntry.label}" (${applyEntry.id})`
          );
          await sendTabMessageWithRetry(
            params.tabId,
            {
              type: "EXECUTE_AGENT_ACTION",
              action: { action: "click", targetId: applyEntry.id },
            },
            2
          );
          await waitForTabReady(params.tabId, 8000);
          await sleep(900);
          continue;
        }

        const remainingEmpty = collectEmptyQuestionsForBackend(snapshot);
        const reason =
          remainingEmpty.length > 0
            ? `AI-Free Mode: ${remainingEmpty.length} unanswered question(s) recorded to /profile Community Bank. Answer them (with "Fill with AI" on /profile) so future runs stay 100% AI-free.`
            : "AI-Free Mode: Form requires manual navigation or review.";
        return finish("PAUSED", reason);
      }

      // Tier 3: LLM fallback only for remaining complex questions / navigation
      params.onStep?.(
        step,
        maxSteps,
        `[${atsStrategy.name}] Planning batch for remaining fields...`
      );

      let plan: AutoApplyBatchPlan;
      try {
        plan = await this.decideNextPlan(
          params,
          {
            url: snapshot.url,
            pageTitle: snapshot.pageTitle,
            snapshot,
            actionHistory: history,
            autoSubmit: params.autoSubmit,
            hasStoredResume: Boolean(params.resumeBlob),
            ...(params.jobContext ? { jobContext: params.jobContext } : {}),
          },
          providers
        );
      } catch (error: unknown) {
        return finish(
          "FAILED",
          error instanceof Error
            ? error.message
            : "Failed to get AI action plan"
        );
      }

      stepsExecuted = step;
      const elementMap = new Map(snapshot.elements.map((el) => [el.id, el]));

      for (const decision of plan.actions) {
        if (params.signal?.aborted) {
          return finish("PAUSED", "Stopped by user");
        }

        params.onStep?.(step, maxSteps, describeAction(decision));

        if (decision.action === "pause") {
          return finish(
            "PAUSED",
            decision.detail || `Paused (${decision.reason})`
          );
        }

        if (decision.action === "done") {
          const hasUnfilledInputs = snapshot.elements.some(
            (el) =>
              (el.tag === "input" || el.tag === "textarea" || el.tag === "select") &&
              el.type !== "hidden" &&
              el.type !== "submit" &&
              el.type !== "button" &&
              !el.value
          );
          if (history.length === 0 && hasUnfilledInputs) {
            const confirmRes = await sendTabMessageWithRetry(
              params.tabId,
              { type: "CHECK_CONFIRMATION_STATE" },
              1
            );
            if (!confirmRes?.confirmed) {
              history.push({
                step,
                action: "done",
                result:
                  "Rejected premature done: form still has empty input fields to fill.",
              });
              break;
            }
          }
          return finish("APPLIED", decision.reason);
        }

        if (decision.action === "ready_to_submit") {
          if (!params.autoSubmit) {
            await sendTabMessageWithRetry(
              params.tabId,
              {
                type: "HIGHLIGHT_SUBMIT_TARGET",
                targetId: decision.targetId,
              },
              2
            );
            return finish(
              "READY_FOR_REVIEW",
              decision.note ||
                "Form filled; review and click Submit manually (Auto-Submit is OFF)."
            );
          }

          const clickSubmitRes = await sendTabMessageWithRetry(
            params.tabId,
            {
              type: "EXECUTE_AGENT_ACTION",
              action: { action: "click", targetId: decision.targetId },
            },
            2
          );

          if (!clickSubmitRes?.actionResult?.ok) {
            history.push({
              step,
              action: "ready_to_submit",
              targetId: decision.targetId,
              result:
                clickSubmitRes?.actionResult?.detail ??
                "Failed to click submit button",
            });
            break;
          }

          await waitForTabReady(params.tabId, 8000);
          await sleep(1800);

          const confirmRes = await sendTabMessageWithRetry(
            params.tabId,
            { type: "CHECK_CONFIRMATION_STATE" },
            2
          );
          if (confirmRes?.confirmed) {
            return finish("APPLIED", "Application submitted and confirmed");
          }

          history.push({
            step,
            action: "ready_to_submit",
            targetId: decision.targetId,
            result: "Clicked final submit button; verifying confirmation page",
          });
          break;
        }

        const execRes = await sendTabMessageWithRetry(
          params.tabId,
          {
            type: "EXECUTE_AGENT_ACTION",
            action: decision,
            ...(decision.action === "upload_resume" && params.resumeBlob
              ? { resume: params.resumeBlob }
              : {}),
          },
          2
        );

        const actionDetail =
          execRes?.actionResult?.detail ??
          execRes?.error ??
          "No response from page";

        history.push({
          step,
          action: decision.action,
          targetId: decision.targetId,
          ...(decision.action === "type" || decision.action === "select"
            ? { value: decision.value.slice(0, 180) }
            : {}),
          result: actionDetail,
        });

        // Self-learning: save AI-answered question + answer into MongoDB so future runs are AI-free
        if (
          execRes?.actionResult?.ok &&
          (decision.action === "type" || decision.action === "select") &&
          decision.value.trim().length > 0 &&
          decision.value.trim().length <= 250
        ) {
          const targetMeta = elementMap.get(decision.targetId);
          const qLabel = (targetMeta?.label || targetMeta?.placeholder || "").trim();
          if (qLabel.length >= 5) {
            void learnQuestionViaApi(params.accessToken, {
              question: qLabel,
              answer: decision.value.trim(),
              category: "custom",
              url: snapshot.url,
              saveToUserProfile: true,
            });
          }
        }

        if (decision.action === "click") {
          await waitForTabReady(params.tabId, 6000);
          await sleep(600);
          const latestTab = await chrome.tabs.get(params.tabId).catch(() => null);
          if (latestTab?.url && latestTab.url !== snapshot.url) {
            break;
          }
          if (!execRes?.actionResult?.ok) {
            break;
          }
        } else if (decision.action === "upload_resume") {
          await sleep(700);
        } else {
          await sleep(150);
        }
      }
    }

    return finish(
      "FAILED",
      `Reached max steps (${maxSteps}) before application confirmation`
    );
  }
}
