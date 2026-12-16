"use client";

import type { SavedJobDto, SavedJobStatus } from "@repo/shared";
import {
  Archive,
  Building2,
  CheckCircle2,
  ExternalLink,
  MapPin,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { StatusBadge } from "../ui/StatusBadge";
import { HrEmailChips } from "./HrEmailChips";

interface SavedJobCardProps {
  job: SavedJobDto;
  onStatusChange: (id: string, status: SavedJobStatus) => Promise<void>;
  onAddHrEmail: (job: SavedJobDto, email: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function SavedJobCard({
  job,
  onStatusChange,
  onAddHrEmail,
  onDelete,
}: SavedJobCardProps) {
  return (
    <article className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4 transition hover:border-zinc-700">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-zinc-50">{job.title}</h3>
            <StatusBadge status={job.status} />
            <span className="rounded-md border border-zinc-800 bg-zinc-950 px-2 py-0.5 text-[10px] font-medium uppercase text-zinc-400">
              {job.source}
            </span>
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-zinc-400">
            <span className="inline-flex items-center gap-1 text-zinc-300">
              <Building2 className="h-3.5 w-3.5 text-zinc-500" />
              {job.company}
            </span>
            {job.location ? (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-zinc-500" />
                {job.location}
              </span>
            ) : null}
            <span className="text-[11px] text-zinc-500">
              Saved {new Date(job.savedAt).toLocaleDateString()}
            </span>
          </div>
        </div>

        <a
          href={job.externalUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-500"
        >
          Open & Apply
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>

      <HrEmailChips
        emails={job.hrEmails}
        onAddEmail={(email) => onAddHrEmail(job, email)}
      />

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/80 pt-3">
        <div className="flex flex-wrap gap-2">
          {job.status !== "APPLIED" ? (
            <button
              type="button"
              onClick={() => void onStatusChange(job.id, "APPLIED")}
              className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Mark Applied
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void onStatusChange(job.id, "PENDING")}
              className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-800 px-2.5 py-1 text-xs font-medium text-zinc-200 hover:bg-zinc-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Move to Pending
            </button>
          )}

          {job.status !== "ARCHIVED" ? (
            <button
              type="button"
              onClick={() => void onStatusChange(job.id, "ARCHIVED")}
              className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-xs font-medium text-zinc-400 hover:text-zinc-200"
            >
              <Archive className="h-3.5 w-3.5" />
              Archive
            </button>
          ) : null}
        </div>

        <button
          type="button"
          onClick={() => void onDelete(job.id)}
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-zinc-500 transition hover:bg-red-950/40 hover:text-red-400"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Remove
        </button>
      </div>
    </article>
  );
}

