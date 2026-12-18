"use client";

import {
  buildOutreachSystemPrompt,
  type EmailTone,
  type UserProfileDto,
} from "@repo/shared";
import { AlertTriangle, CheckCircle2, KeyRound, Sparkles, Trash2 } from "lucide-react";
import { useMemo } from "react";
import type { ProfileFormState } from "./profileFormTypes";

interface ProfileAiSettingsSectionProps {
  form: ProfileFormState;
  profile: UserProfileDto;
  requiresUserApiKey: boolean;
  onChange: <K extends keyof ProfileFormState>(
    key: K,
    value: ProfileFormState[K]
  ) => void;
}

export function ProfileAiSettingsSection({
  form,
  profile,
  requiresUserApiKey,
  onChange,
}: ProfileAiSettingsSectionProps) {
  const generatedPrompt = useMemo(
    () =>
      buildOutreachSystemPrompt({
        fullName: form.fullName,
        headline: form.headline,
        targetRoles: form.targetRoles,
        yearsOfExperience: form.yearsOfExperience
          ? Number(form.yearsOfExperience)
          : null,
        skills: form.skills,
        highlights: form.highlightsText
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean),
        expectedSalary: form.expectedSalary,
        preferredLocations: form.preferredLocations,
        remoteOnly: form.remoteOnly,
        workMode: form.workMode,
        resumeDriveUrl: form.resumeDriveUrl,
        portfolioUrl: form.portfolioUrl,
        githubUrl: form.githubUrl,
        linkedinUrl: form.linkedinUrl,
        leetcodeUrl: form.leetcodeUrl,
        telegramChannels: form.telegramChannels,
        emailTone: form.emailTone,
        dailyLimit: form.dailyLimit,
        additionalInfo: form.additionalInfo,
      }),
    [form]
  );

  const needsMandatoryKey =
    (requiresUserApiKey || !profile.geminiKeyAvailableInDb) &&
    !form.geminiApiKey.trim();

  return (
    <section className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-5">
      <div className="flex items-center gap-2 border-b border-zinc-800 pb-3">
        <Sparkles className="h-4 w-4 text-emerald-400" />
        <h2 className="text-sm font-semibold text-zinc-100">
          Gemini API Key & Outreach Schedule
        </h2>
      </div>

      <div
        id="tour-gemini-key"
        className={`rounded-lg border p-4 space-y-3 ${needsMandatoryKey
            ? "border-amber-500/40 bg-amber-950/20"
            : "border-zinc-800 bg-zinc-950/60"
          }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <KeyRound
              className={`h-4 w-4 ${needsMandatoryKey ? "text-amber-400" : "text-emerald-400"
                }`}
            />
            <span className="text-xs font-semibold text-zinc-100">
              Gemini API Key{" "}
              <span
                className={`ml-1 rounded px-1.5 py-0.5 text-[10px] font-medium ${needsMandatoryKey
                    ? "bg-amber-500/20 text-amber-300"
                    : "bg-emerald-500/15 text-emerald-300"
                  }`}
              >
                {needsMandatoryKey ? "Required now" : "Optional (active key in DB)"}
              </span>
            </span>
          </div>

          {profile.hasGeminiApiKey && !form.clearGeminiApiKey ? (
            <div className="flex items-center gap-2 text-[11px] text-zinc-400">
              <span>Saved: {profile.geminiApiKeyMasked}</span>
              <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-300">
                {profile.geminiKeyStatus}
              </span>
              <button
                type="button"
                onClick={() => onChange("clearGeminiApiKey", true)}
                className="inline-flex items-center gap-1 text-red-400 hover:text-red-300"
                title="Remove saved key"
              >
                <Trash2 className="h-3 w-3" />
                Remove
              </button>
            </div>
          ) : null}
        </div>

        {needsMandatoryKey ? (
          <div className="flex items-start gap-2 text-xs text-amber-200/90">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
            <p>
              No active Gemini key with remaining quota is currently available
              in the database (or your saved key reached its limit). Paste your
              free Gemini API key from Google AI Studio to run AI resume
              autofill and outreach.
            </p>
          </div>
        ) : (
          <div className="flex items-start gap-2 text-xs text-zinc-400">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
            <p>
              An active Gemini key is already available in the database, so
              adding your own key is optional unless shared quota runs out. Your
              key is encrypted with AES-256-GCM at rest.
            </p>
          </div>
        )}

        <input
          type="password"
          autoComplete="off"
          value={form.geminiApiKey}
          onChange={(e) => {
            onChange("geminiApiKey", e.target.value);
            if (e.target.value && form.clearGeminiApiKey) {
              onChange("clearGeminiApiKey", false);
            }
          }}
          placeholder={
            profile.hasGeminiApiKey
              ? "Enter a new Gemini API key to replace existing (AIza...)"
              : "Paste your Gemini API key (AIza...)"
          }
          className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-zinc-300">
            Email Tone
          </label>
          <select
            value={form.emailTone}
            onChange={(e) => onChange("emailTone", e.target.value as EmailTone)}
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
          >
            <option value="professional">Professional</option>
            <option value="concise">Short & Concise</option>
            <option value="enthusiastic">Enthusiastic</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-zinc-300">
            Daily Outreach Cap
          </label>
          <input
            type="number"
            min={1}
            max={100}
            value={form.dailyLimit}
            onChange={(e) =>
              onChange("dailyLimit", Math.max(1, Number(e.target.value) || 15))
            }
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-zinc-300">
            Preferred Run Hour (0-23)
          </label>
          <input
            type="number"
            min={0}
            max={23}
            value={form.scheduleHour}
            onChange={(e) =>
              onChange(
                "scheduleHour",
                Math.min(23, Math.max(0, Number(e.target.value) || 0))
              )
            }
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
          />
        </div>
      </div>

      <div id="tour-system-prompt" className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-xs font-medium text-zinc-300">
            Auto-Generated System Prompt Preview
          </label>
          <button
            type="button"
            onClick={() => onChange("customSystemPrompt", generatedPrompt)}
            className="text-[11px] text-emerald-400 hover:text-emerald-300"
          >
            Copy into custom override
          </button>
        </div>

        <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-lg border border-zinc-800 bg-zinc-950 p-3 font-mono text-[11px] leading-relaxed text-zinc-300">
          {generatedPrompt}
        </pre>

        <div className="space-y-1.5 pt-1">
          <label className="block text-xs font-medium text-zinc-300">
            Custom System Prompt Override (optional)
          </label>
          <textarea
            rows={4}
            value={form.customSystemPrompt}
            onChange={(e) => onChange("customSystemPrompt", e.target.value)}
            placeholder="Leave empty to automatically use the generated prompt above."
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 font-mono text-[11px] text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>
      </div>
    </section>
  );
}

