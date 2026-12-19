import type { SavedJobStatus } from "@repo/shared";
import { cn } from "../../lib/cn";

const STATUS_STYLES: Record<SavedJobStatus, string> = {
  PENDING: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  APPLIED: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  NEEDS_REVIEW: "border-sky-500/30 bg-sky-500/10 text-sky-300",
  FAILED: "border-red-500/30 bg-red-500/10 text-red-300",
  ARCHIVED: "border-zinc-700 bg-zinc-800 text-zinc-400",
};

interface StatusBadgeProps {
  status: SavedJobStatus;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide",
        STATUS_STYLES[status]
      )}
    >
      {status}
    </span>
  );
}

