"use client";

import { Lock } from "lucide-react";
import { DashboardHeader } from "../../components/dashboard/DashboardHeader";
import { FilterToolbar } from "../../components/dashboard/FilterToolbar";
import { HrDirectoryPanel } from "../../components/dashboard/HrDirectoryPanel";
import { SavedJobList } from "../../components/dashboard/SavedJobList";
import { StatsOverview } from "../../components/dashboard/StatsOverview";
import { EmptyState } from "../../components/ui/EmptyState";
import { useAuth } from "../../hooks/useAuth";
import { useSavedJobs } from "../../hooks/useSavedJobs";

export default function DashboardPage() {
  const {
    token,
    user,
    loading: authLoading,
    error: authError,
    signInWithGoogle,
    signOut,
  } = useAuth();

  const {
    items,
    counts,
    hrEmails,
    statusFilter,
    setStatusFilter,
    search,
    setSearch,
    hasMore,
    totalFiltered,
    loading: jobsLoading,
    loadingMore,
    error: jobsError,
    reload,
    loadMore,
    changeStatus,
    addHrEmail,
    removeJob,
  } = useSavedJobs(token);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <DashboardHeader
        user={user}
        authLoading={authLoading}
        refreshing={jobsLoading}
        onSignIn={() => void signInWithGoogle()}
        onSignOut={signOut}
        onRefresh={() => void reload()}
      />

      {authError ? (
        <div className="mt-4 rounded-lg border border-red-500/30 bg-red-950/40 px-4 py-2.5 text-xs text-red-300">
          {authError}
        </div>
      ) : null}

      {jobsError ? (
        <div className="mt-4 rounded-lg border border-red-500/30 bg-red-950/40 px-4 py-2.5 text-xs text-red-300">
          {jobsError}
        </div>
      ) : null}

      {!token ? (
        <div className="mt-8">
          <EmptyState
            icon={<Lock className="h-5 w-5" />}
            title="Sign in with Google to view your saved jobs"
            description="Jobs saved from external Apply links in the Chrome extension—along with extracted HR emails—sync directly to your MongoDB account here."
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
      ) : (
        <main className="mt-6 space-y-6">
          <StatsOverview counts={counts} />

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="space-y-4 lg:col-span-2">
              <FilterToolbar
                statusFilter={statusFilter}
                search={search}
                onStatusChange={setStatusFilter}
                onSearchChange={setSearch}
              />

              <SavedJobList
                items={items}
                loading={jobsLoading}
                loadingMore={loadingMore}
                hasMore={hasMore}
                totalFiltered={totalFiltered}
                onLoadMore={loadMore}
                onStatusChange={changeStatus}
                onAddHrEmail={addHrEmail}
                onDelete={removeJob}
              />
            </div>

            <div>
              <HrDirectoryPanel hrEmails={hrEmails} />
            </div>
          </div>
        </main>
      )}
    </div>
  );
}

