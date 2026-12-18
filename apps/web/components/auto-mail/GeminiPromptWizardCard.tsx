"use client";

import {
  buildGeminiScheduledPrompt,
  DEFAULT_JOB_PLATFORMS,
  type UserProfileDto,
  type WorkMode,
} from "@repo/shared";
import { Check, Copy, ExternalLink, RotateCcw, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

interface GeminiPromptWizardCardProps {
  profile: UserProfileDto;
  disabled: boolean;
  completed: boolean;
  onToggleComplete: () => void;
}

export function GeminiPromptWizardCard({
  profile,
  disabled,
  completed,
  onToggleComplete,
}: GeminiPromptWizardCardProps) {
  const [openingCountLabel, setOpeningCountLabel] = useState(
    String(profile.dailyLimit ? `${Math.max(1, profile.dailyLimit - 2)} to ${profile.dailyLimit}` : "8 to 10")
  );
  const [workMode, setWorkMode] = useState<WorkMode>(
    profile.workMode ?? (profile.remoteOnly ? "remote" : "any")
  );
  const [scheduleHour, setScheduleHour] = useState<number>(profile.scheduleHour ?? 8);
  const [lookbackDays, setLookbackDays] = useState<number>(14);
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>([
    ...DEFAULT_JOB_PLATFORMS,
  ]);
  const [customText, setCustomText] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const generatedPrompt = useMemo(
    () =>
      buildGeminiScheduledPrompt(profile, {
        openingCountLabel,
        workMode,
        scheduleHour,
        lookbackDays,
        platforms: selectedPlatforms,
      }),
    [profile, openingCountLabel, workMode, scheduleHour, lookbackDays, selectedPlatforms]
  );

  useEffect(() => {
    setCustomText(null);
  }, [generatedPrompt]);

  const activePrompt = customText ?? generatedPrompt;

  const togglePlatform = (platform: string) => {
    setSelectedPlatforms((prev) =>
      prev.includes(platform)
        ? prev.filter((item) => item !== platform)
        : [...prev, platform]
    );
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(activePrompt);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleCopyAndOpenGemini = async () => {
    await handleCopy();
    window.open("https://gemini.google.com/app", "_blank", "noopener,noreferrer");
  };

  return (
    <section
      className={`rounded-xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-5 ${
        disabled ? "opacity-60" : ""
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-3">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500/20 text-xs font-bold text-emerald-300">
            1
          </span>
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">
              Schedule Daily Draft Creation in Gemini (8:00 AM)
            </h2>
            <p className="text-[11px] text-zinc-400">
              Deterministic prompt generated strictly from your saved profile —
              no AI credits spent.
            </p>
          </div>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-zinc-300">
          <input
            type="checkbox"
            checked={completed}
            onChange={onToggleComplete}
            className="h-4 w-4 rounded border-zinc-700 bg-zinc-950 text-emerald-500 focus:ring-emerald-500"
          />
          <span>Step 1 Done</span>
        </label>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-zinc-300">
            Fresh Openings / Day
          </label>
          <input
            type="text"
            value={openingCountLabel}
            onChange={(e) => setOpeningCountLabel(e.target.value)}
            placeholder="e.g. 8 to 10"
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-zinc-300">
            Work Mode
          </label>
          <select
            value={workMode}
            onChange={(e) => setWorkMode(e.target.value as WorkMode)}
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
          >
            <option value="onsite">Onsite</option>
            <option value="remote">Remote</option>
            <option value="hybrid">Hybrid</option>
            <option value="any">Any</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-zinc-300">
            Gemini Schedule Hour
          </label>
          <input
            type="number"
            min={0}
            max={23}
            value={scheduleHour}
            onChange={(e) =>
              setScheduleHour(
                Math.min(23, Math.max(0, Number(e.target.value) || 0))
              )
            }
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-zinc-300">
            Bounce/Dedup Lookback (Days)
          </label>
          <input
            type="number"
            min={1}
            max={60}
            value={lookbackDays}
            onChange={(e) =>
              setLookbackDays(Math.max(1, Number(e.target.value) || 14))
            }
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-zinc-300">
          Job Sources Included
        </label>
        <div className="flex flex-wrap gap-1.5">
          {DEFAULT_JOB_PLATFORMS.map((platform) => {
            const active = selectedPlatforms.includes(platform);
            return (
              <button
                key={platform}
                type="button"
                onClick={() => togglePlatform(platform)}
                className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition ${
                  active
                    ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                    : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {platform}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-xs font-medium text-zinc-300">
            Your Personalized Gemini Prompt
          </label>
          {customText !== null ? (
            <button
              type="button"
              onClick={() => setCustomText(null)}
              className="inline-flex items-center gap-1 text-[11px] text-emerald-400 hover:text-emerald-300"
            >
              <RotateCcw className="h-3 w-3" />
              Reset to Generated
            </button>
          ) : null}
        </div>

        <textarea
          rows={15}
          value={activePrompt}
          onChange={(e) => setCustomText(e.target.value)}
          disabled={disabled}
          className="w-full rounded-lg border border-zinc-800 bg-zinc-950 p-3.5 font-mono text-[11px] leading-relaxed text-zinc-200 focus:border-emerald-500 focus:outline-none disabled:cursor-not-allowed"
        />
      </div>

      <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3.5 text-xs text-zinc-300 space-y-1.5">
        <p className="font-semibold text-zinc-100">
          What to do in Gemini after clicking below:
        </p>
        <ol className="list-decimal space-y-1 pl-4 text-[11px] text-zinc-400">
          <li>
            In Gemini (<strong>Settings → Apps</strong>), make sure{" "}
            <strong>Google Workspace (Gmail + Google Drive)</strong> is enabled.
          </li>
          <li>
            Paste the copied prompt (<strong>Ctrl+V</strong> /{" "}
            <strong>Cmd+V</strong>) into a new chat and submit so Gemini
            schedules it daily at{" "}
            <strong>{String(scheduleHour).padStart(2, "0")}:00 AM</strong>.
          </li>
          <li>
            Verify your drafts appear in Gmail Drafts with your PDF attached.
          </li>
        </ol>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          disabled={disabled}
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-2 text-xs font-semibold text-zinc-100 transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {copied ? (
            <Check className="h-3.5 w-3.5 text-emerald-400" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
          {copied ? "Copied Prompt!" : "Copy Prompt"}
        </button>

        <button
          type="button"
          disabled={disabled}
          onClick={() => void handleCopyAndOpenGemini()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Copy Prompt & Open Gemini
          <ExternalLink className="h-3.5 w-3.5" />
        </button>
      </div>
    </section>
  );
}

