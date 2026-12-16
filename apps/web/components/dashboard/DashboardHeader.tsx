"use client";

import type { AuthUser } from "@repo/shared";
import { LogIn, LogOut, RefreshCw, Sparkles } from "lucide-react";

interface DashboardHeaderProps {
  user: AuthUser | null;
  authLoading: boolean;
  refreshing: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onRefresh: () => void;
}

export function DashboardHeader({
  user,
  authLoading,
  refreshing,
  onSignIn,
  onSignOut,
  onRefresh,
}: DashboardHeaderProps) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-5">
      <div>
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-emerald-400" />
          <h1 className="text-xl font-bold tracking-tight text-zinc-50">
            AutoApply Saved Jobs Dashboard
          </h1>
        </div>
        <p className="mt-1 text-xs text-zinc-400">
          Review pending external company-site applications and collected HR
          emails.
        </p>
      </div>

      <div className="flex items-center gap-2.5">
        {user ? (
          <>
            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
              Refresh
            </button>

            <div className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5">
              {user.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={user.avatarUrl}
                  alt={user.name ?? user.email}
                  className="h-5 w-5 rounded-full"
                />
              ) : null}
              <span className="text-xs font-medium text-zinc-200">
                {user.name ?? user.email}
              </span>
              <button
                type="button"
                onClick={onSignOut}
                className="ml-1 inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-zinc-100"
                title="Sign out"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          </>
        ) : (
          <button
            type="button"
            onClick={onSignIn}
            disabled={authLoading}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
          >
            <LogIn className="h-3.5 w-3.5" />
            {authLoading ? "Signing in..." : "Sign in with Google"}
          </button>
        )}
      </div>
    </header>
  );
}
