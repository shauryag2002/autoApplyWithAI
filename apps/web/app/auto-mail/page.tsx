"use client";

import { getProfileReadiness } from "@repo/shared";
import { Lock, LogIn, MailCheck, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { AppsScriptWizardCard } from "../../components/auto-mail/AppsScriptWizardCard";
import { GeminiPromptWizardCard } from "../../components/auto-mail/GeminiPromptWizardCard";
import { ProfileReadinessCard } from "../../components/auto-mail/ProfileReadinessCard";
import { VideoWalkthroughCard } from "../../components/auto-mail/VideoWalkthroughCard";
import { EmptyState } from "../../components/ui/EmptyState";
import { useAuth } from "../../hooks/useAuth";
import { useProfile } from "../../hooks/useProfile";

const STEPS_STORAGE_KEY = "autoapply_automail_steps_v1";

export default function AutoMailSetupPage() {
  const {
    token,
    loading: authLoading,
    error: authError,
    signInWithGoogle,
    signOut,
  } = useAuth();

  const { profile, loading, error, reload } = useProfile(token);

  const [stepDone, setStepDone] = useState<{ step1: boolean; step2: boolean }>({
    step1: false,
    step2: false,
  });

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STEPS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { step1?: boolean; step2?: boolean };
        setStepDone({
          step1: Boolean(parsed.step1),
          step2: Boolean(parsed.step2),
        });
      }
    } catch {
      // Ignore corrupt local state
    }
  }, []);

  const toggleStep = (key: "step1" | "step2") => {
    setStepDone((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        window.localStorage.setItem(STEPS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });
  };

  const readiness = profile ? getProfileReadiness(profile) : null;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <MailCheck className="h-5 w-5 text-emerald-400" />
            <h1 className="text-xl font-bold tracking-tight text-zinc-50">
              Daily Auto-Mail Setup (8 AM Drafts → 9 AM Send)
            </h1>
          </div>
          <p className="mt-1 text-xs text-zinc-400">
            Generate your personalized Gemini Scheduled Action prompt and set up
            your personal Google Apps Script sender—completely free.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {token ? (
            <>
              <button
                type="button"
                onClick={() => void reload()}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800 disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                />
                Sync Profile
              </button>

              <button
                type="button"
                onClick={signOut}
                className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-400 hover:text-zinc-100"
              >
                Sign Out
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              disabled={authLoading}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
            >
              <LogIn className="h-3.5 w-3.5" />
              {authLoading ? "Signing in..." : "Sign in with Google"}
            </button>
          )}
        </div>
      </header>

      {authError ? (
        <div className="mt-4 rounded-lg border border-red-500/30 bg-red-950/40 px-4 py-2.5 text-xs text-red-300">
          {authError}
        </div>
      ) : null}

      {error ? (
        <div className="mt-4 rounded-lg border border-red-500/30 bg-red-950/40 px-4 py-2.5 text-xs text-red-300">
          {error}
        </div>
      ) : null}

      {!token ? (
        <div className="mt-8">
          <EmptyState
            icon={<Lock className="h-5 w-5" />}
            title="Sign in with Google to generate your Auto-Mail prompt"
            description="We pull your saved resume link, skills, salary range, and project highlights from your profile so your Gemini prompt is ready to copy-paste."
            action={
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                disabled={authLoading}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
              >
                {authLoading ? "Signing in..." : "Sign in with Google"}
              </button>
            }
          />
        </div>
      ) : loading || !profile || !readiness ? (
        <div className="mt-8 space-y-4">
          <div className="h-32 animate-pulse rounded-xl border border-zinc-800 bg-zinc-900/50" />
          <div className="h-64 animate-pulse rounded-xl border border-zinc-800 bg-zinc-900/50" />
        </div>
      ) : (
        <main className="mt-6 space-y-6">
          <VideoWalkthroughCard />

          <ProfileReadinessCard
            ready={readiness.ready}
            missing={readiness.missing}
          />

          <GeminiPromptWizardCard
            profile={profile}
            disabled={!readiness.ready}
            completed={stepDone.step1}
            onToggleComplete={() => toggleStep("step1")}
          />

          <AppsScriptWizardCard
            completed={stepDone.step2}
            onToggleComplete={() => toggleStep("step2")}
          />
        </main>
      )}
    </div>
  );
}

