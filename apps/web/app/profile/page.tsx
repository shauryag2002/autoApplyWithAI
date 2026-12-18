"use client";

import { HelpCircle, Lock, LogIn, RefreshCw, Sparkles } from "lucide-react";
import { useState } from "react";
import { ProfileEditForm } from "../../components/profile/ProfileEditForm";
import { ProfileSummaryView } from "../../components/profile/ProfileSummaryView";
import { EmptyState } from "../../components/ui/EmptyState";
import { useAuth } from "../../hooks/useAuth";
import { useProfile } from "../../hooks/useProfile";
import { useProfileTour } from "../../hooks/useProfileTour";

export default function ProfilePage() {
  const {
    token,
    user,
    loading: authLoading,
    error: authError,
    signInWithGoogle,
    signOut,
  } = useAuth();

  const {
    profile,
    loading,
    saving,
    autofilling,
    error,
    setError,
    requiresUserApiKey,
    reload,
    saveProfile,
    runResumeAutofill,
  } = useProfile(token);

  const [isEditing, setIsEditing] = useState(false);

  const { startTour } = useProfileTour(Boolean(token && profile), isEditing);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <header
        id="tour-profile-header"
        className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-5"
      >
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-emerald-400" />
            <h1 className="text-xl font-bold tracking-tight text-zinc-50">
              Candidate Profile & AI Outreach Setup
            </h1>
          </div>
          <p className="mt-1 text-xs text-zinc-400">
            Manage your resume, target roles, salary expectations, Telegram
            channels, and Gemini API configuration.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {token && profile ? (
            <>
              <button
                type="button"
                onClick={startTour}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800"
              >
                <HelpCircle className="h-3.5 w-3.5 text-emerald-400" />
                Guided Tour
              </button>

              <button
                type="button"
                onClick={() => void reload()}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800 disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                />
                Refresh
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
            title="Sign in with Google to set up your Profile"
            description="Your candidate preferences, Google Drive resume link, and encrypted Gemini API key sync safely to MongoDB."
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
      ) : loading || !profile ? (
        <div className="mt-8 space-y-4">
          <div className="h-28 animate-pulse rounded-xl border border-zinc-800 bg-zinc-900/50" />
          <div className="h-64 animate-pulse rounded-xl border border-zinc-800 bg-zinc-900/50" />
        </div>
      ) : (
        <main className="mt-6">
          {isEditing ? (
            <ProfileEditForm
              profile={profile}
              saving={saving}
              autofilling={autofilling}
              requiresUserApiKey={requiresUserApiKey}
              autofillError={error}
              onClearError={() => setError(null)}
              onSave={saveProfile}
              onAutofill={runResumeAutofill}
              onCancel={() => {
                setError(null);
                setIsEditing(false);
              }}
            />
          ) : (
            <ProfileSummaryView
              authUser={user}
              profile={profile}
              onEdit={() => {
                setError(null);
                setIsEditing(true);
              }}
            />
          )}
        </main>
      )}
    </div>
  );
}

