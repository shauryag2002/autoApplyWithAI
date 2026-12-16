"use client";

import type { SavedJobDto, SavedJobStatus } from "@repo/shared";
import { Bookmark, Loader2 } from "lucide-react";
import { useEffect, useRef } from "react";
import { EmptyState } from "../ui/EmptyState";
import { SavedJobCard } from "./SavedJobCard";

interface SavedJobListProps {
  items: SavedJobDto[];
  loading: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  totalFiltered: number;
  onLoadMore: () => Promise<void>;
  onStatusChange: (id: string, status: SavedJobStatus) => Promise<void>;
  onAddHrEmail: (job: SavedJobDto, email: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function SavedJobList({
  items,
  loading,
  loadingMore,
  hasMore,
  totalFiltered,
  onLoadMore,
  onStatusChange,
  onAddHrEmail,
  onDelete,
}: SavedJobListProps) {
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !hasMore || loading || loadingMore) {
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          void onLoadMore();
        }
      },
      { rootMargin: "200px" }
    );

    observer.observe(sentinel);
    return () => {
      observer.disconnect();
    };
  }, [hasMore, loading, loadingMore, onLoadMore]);

  if (loading && items.length === 0) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((row) => (
          <div
            key={row}
            className="h-36 animate-pulse rounded-xl border border-zinc-800 bg-zinc-900/50"
          />
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <EmptyState
        icon={<Bookmark className="h-5 w-5" />}
        title="No saved jobs in this view"
        description="When the InstaHyre extension finds an external 'via company site' Apply link, it automatically saves the job and any extracted HR emails here."
      />
    );
  }

  return (
    <div className="space-y-3">
      {items.map((job) => (
        <SavedJobCard
          key={job.id}
          job={job}
          onStatusChange={onStatusChange}
          onAddHrEmail={onAddHrEmail}
          onDelete={onDelete}
        />
      ))}

      <div ref={sentinelRef} className="pt-2 text-center">
        {loadingMore ? (
          <div className="inline-flex items-center gap-2 text-xs text-zinc-400">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" />
            Loading more saved jobs...
          </div>
        ) : hasMore ? (
          <button
            type="button"
            onClick={() => void onLoadMore()}
            className="rounded-lg border border-zinc-800 bg-zinc-900 px-4 py-1.5 text-xs font-medium text-zinc-300 transition hover:bg-zinc-800"
          >
            Load more ({items.length} of {totalFiltered})
          </button>
        ) : (
          <p className="text-[11px] text-zinc-500">
            Showing all {items.length} of {totalFiltered} jobs
          </p>
        )}
      </div>
    </div>
  );
}
