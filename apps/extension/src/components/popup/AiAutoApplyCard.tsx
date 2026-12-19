import {
  Bot,
  Pause,
  Play,
  Sparkles,
  Square,
  Wand2,
} from "lucide-react";
import type { AiRunnerState } from "../../core/types";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Card } from "../ui/card";

interface AiAutoApplyCardProps {
  runnerState: AiRunnerState | null;
  activeTabId: number | null;
  isAuthenticated: boolean;
  onToggleAutoSubmit: (enabled: boolean) => void;
  onToggleAiFreeMode: (enabled: boolean) => void;
  onFillCurrentForm: () => void;
  onStartBatch: () => void;
  onPauseBatch: () => void;
  onResumeBatch: () => void;
  onStopBatch: () => void;
}

const STATUS_LABEL_STYLES: Record<AiRunnerState["status"], string> = {
  idle: "border-zinc-700 bg-zinc-900 text-zinc-400",
  running: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
  paused: "border-amber-500/40 bg-amber-500/15 text-amber-300",
  stopped: "border-zinc-700 bg-zinc-800 text-zinc-300",
  completed: "border-sky-500/40 bg-sky-500/15 text-sky-300",
  error: "border-red-500/40 bg-red-500/15 text-red-300",
};

export function AiAutoApplyCard({
  runnerState,
  activeTabId,
  isAuthenticated,
  onToggleAutoSubmit,
  onToggleAiFreeMode,
  onFillCurrentForm,
  onStartBatch,
  onPauseBatch,
  onResumeBatch,
  onStopBatch,
}: AiAutoApplyCardProps) {
  const status = runnerState?.status ?? "idle";
  const isRunning = status === "running";
  const isPaused = status === "paused" && runnerState?.mode === "batch";
  const isBusy = isRunning || isPaused;
  const autoSubmit = runnerState?.autoSubmit ?? true;
  const aiFreeMode = runnerState?.aiFreeMode ?? false;

  const progressText =
    runnerState?.mode === "batch" && runnerState.totalJobs > 0
      ? `Applying ${runnerState.currentIndex || 1}/${runnerState.totalJobs}: ${runnerState.currentCompany ?? "Job"}`
      : runnerState?.lastMessage;

  return (
    <Card className="mt-2.5 border-zinc-800 bg-zinc-900/75 p-3 text-zinc-100 shadow-none">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5">
            <Bot className="h-3.5 w-3.5 text-emerald-400" />
            <h2 className="text-xs font-semibold text-zinc-100">
              AI Universal Auto-Apply
            </h2>
          </div>
          <p className="mt-0.5 text-[10px] text-zinc-400">
            Works on any external career portal or saved queue
          </p>
        </div>

        <Badge
          variant="outline"
          className={`rounded-full px-2 py-0.5 text-[9px] font-semibold uppercase ${STATUS_LABEL_STYLES[status]}`}
        >
          {status}
        </Badge>
      </div>

      {/* Global Auto-Submit + AI-Free Mode Toggles */}
      <div className="mt-2.5 space-y-1.5">
        <div className="flex items-center justify-between rounded-md border border-zinc-800 bg-zinc-950/80 px-2.5 py-1.5">
          <div>
            <p className="text-[11px] font-medium text-zinc-200">Auto-Submit</p>
            <p className="text-[9px] text-zinc-500">
              {autoSubmit
                ? "Clicks final Submit and closes completed tabs"
                : "Stops & highlights Submit button for your review"}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={autoSubmit}
            onClick={() => onToggleAutoSubmit(!autoSubmit)}
            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition ${autoSubmit
                ? "border-emerald-500/60 bg-emerald-600"
                : "border-zinc-700 bg-zinc-800"
              }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition ${autoSubmit ? "translate-x-4" : "translate-x-0.5"
                }`}
            />
          </button>
        </div>

        <div className="flex items-center justify-between rounded-md border border-zinc-800 bg-zinc-950/80 px-2.5 py-1.5">
          <div>
            <p className="text-[11px] font-medium text-zinc-200">
              AI-Free Only Mode
            </p>
            <p className="text-[9px] text-zinc-500">
              {aiFreeMode
                ? "0 LLM calls — records new questions to /profile"
                : "Uses Question Bank first, AI fallback only if needed"}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={aiFreeMode}
            onClick={() => onToggleAiFreeMode(!aiFreeMode)}
            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition ${aiFreeMode
                ? "border-emerald-500/60 bg-emerald-600"
                : "border-zinc-700 bg-zinc-800"
              }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition ${aiFreeMode ? "translate-x-4" : "translate-x-0.5"
                }`}
            />
          </button>
        </div>
      </div>

      {/* Mode 1 (Batch) & Mode 2 (Single Tab) Actions */}
      <div className="mt-2.5 space-y-2">
        <div className="flex gap-1.5">
          {!isBusy ? (
            <Button
              type="button"
              disabled={!isAuthenticated}
              onClick={onStartBatch}
              className="h-8 flex-1 bg-emerald-600 px-2.5 text-[11px] font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Auto-Apply Saved Jobs
            </Button>
          ) : (
            <>
              {isRunning ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={onPauseBatch}
                  className="h-8 flex-1 border-amber-500/40 bg-amber-950/30 text-[11px] font-semibold text-amber-300 hover:bg-amber-950/50"
                >
                  <Pause className="h-3.5 w-3.5" />
                  Pause
                </Button>
              ) : (
                <Button
                  type="button"
                  onClick={onResumeBatch}
                  className="h-8 flex-1 bg-emerald-600 text-[11px] font-semibold text-white hover:bg-emerald-500"
                >
                  <Play className="h-3.5 w-3.5" />
                  Resume
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                onClick={onStopBatch}
                className="h-8 border-red-500/40 bg-red-950/30 px-2.5 text-[11px] font-semibold text-red-300 hover:bg-red-950/50"
              >
                <Square className="h-3 w-3" />
                Stop
              </Button>
            </>
          )}
        </div>

        <Button
          type="button"
          variant="outline"
          disabled={!isAuthenticated || activeTabId === null || isBusy}
          onClick={onFillCurrentForm}
          className="h-8 w-full border-zinc-700 bg-zinc-950 text-[11px] font-semibold text-zinc-100 hover:border-emerald-500/50 hover:bg-zinc-900 disabled:opacity-50"
        >
          <Wand2 className="h-3.5 w-3.5 text-emerald-400" />
          Fill This Form (Active Tab)
        </Button>
      </div>

      {!isAuthenticated ? (
        <p className="mt-2 text-[10px] text-amber-300/90">
          Sign in with Google above to load your profile and saved jobs.
        </p>
      ) : null}

      {/* Live Progress, Counts & Agent Log */}
      {runnerState &&
        (runnerState.totalJobs > 0 ||
          isBusy ||
          status !== "idle" ||
          runnerState.logs.length > 0) ? (
        <div className="mt-2.5 space-y-1.5 rounded-md border border-zinc-800/90 bg-zinc-950/70 p-2">
          <p className="break-words text-[10px] font-medium leading-snug text-zinc-200">
            {progressText}
          </p>
          <div className="flex items-center gap-3 text-[10px] text-zinc-400">
            <span className="text-emerald-400">
              Applied: {runnerState.appliedCount}
            </span>
            <span className="text-sky-400">
              Review: {runnerState.reviewCount}
            </span>
            <span className="text-red-400">
              Failed: {runnerState.failedCount}
            </span>
          </div>
          {runnerState.logs.length > 0 ? (
            <div className="max-h-24 space-y-1 overflow-y-auto border-t border-zinc-800/80 pt-1.5 text-[10px]">
              {runnerState.logs.slice(0, 12).map((entry, idx) => (
                <div
                  key={`${entry.timestamp}-${idx}`}
                  className={
                    entry.level === "error"
                      ? "text-red-400"
                      : entry.level === "warn"
                        ? "text-amber-300"
                        : entry.level === "success"
                          ? "text-emerald-400"
                          : "text-zinc-400"
                  }
                >
                  <span className="text-zinc-600">[{entry.timestamp}]</span>{" "}
                  {entry.message}
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </Card>
  );
}

