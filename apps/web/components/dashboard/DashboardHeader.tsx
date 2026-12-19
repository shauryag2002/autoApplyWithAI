"use client";

import type { AuthUser } from "@repo/shared";
import { RefreshCw, Sparkles } from "lucide-react";

interface DashboardHeaderProps {
  user: AuthUser | null;
  refreshing: boolean;
  onRefresh: () => void;
}

export function DashboardHeader({
  user,
  refreshing,
  onRefresh,
}: DashboardHeaderProps) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-5">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 shrink-0 text-emerald-400" />
          <h1 className="text-xl font-bold tracking-tight text-zinc-50">
            AutoApply Saved Jobs Dashboard
          </h1>
        </div>
        <p className="mt-1 text-xs text-zinc-400">
          Review pending external company-site applications and collected HR
          emails.
        </p>
      </div>

      {user ? (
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
      ) : null}
    </header>
  );
}
