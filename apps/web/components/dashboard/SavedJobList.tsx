"use client";

import type { SavedJobDto, SavedJobStatus } from "@repo/shared";
import { Bookmark } from "lucide-react";
import { EmptyState } from "../ui/EmptyState";
import { SavedJobCard } from "./SavedJobCard";

interface SavedJobListProps {
  items: SavedJobDto[];
  loading: boolean;
  onStatusChange: (id: string, status: SavedJobStatus) => Promise<void>;
  onAddHrEmail: (job: SavedJobDto, email: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function SavedJobList({
  items,
  loading,
  onStatusChange,
  onAddHrEmail,
  onDelete,
}: SavedJobListProps) {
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
    </div>
  );
}

