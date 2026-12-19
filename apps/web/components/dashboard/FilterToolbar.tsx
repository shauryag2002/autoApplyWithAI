"use client";

import { Search } from "lucide-react";
import type { StatusFilter } from "../../hooks/useSavedJobs";
import { cn } from "../../lib/cn";

const TABS: { label: string; value: StatusFilter }[] = [
  { label: "Pending", value: "PENDING" },
  { label: "Needs Review", value: "NEEDS_REVIEW" },
  { label: "Applied", value: "APPLIED" },
  { label: "Failed", value: "FAILED" },
  { label: "Archived", value: "ARCHIVED" },
  { label: "All", value: "ALL" },
];

interface FilterToolbarProps {
  statusFilter: StatusFilter;
  search: string;
  onStatusChange: (status: StatusFilter) => void;
  onSearchChange: (value: string) => void;
}

export function FilterToolbar({
  statusFilter,
  search,
  onStatusChange,
  onSearchChange,
}: FilterToolbarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="inline-flex rounded-lg border border-zinc-800 bg-zinc-900 p-1">
        {TABS.map((tab) => (
          <button
            key={tab.value}
            type="button"
            onClick={() => onStatusChange(tab.value)}
            className={cn(
              "rounded-md px-3 py-1.5 text-xs font-semibold transition",
              statusFilter === tab.value
                ? "bg-zinc-800 text-zinc-50"
                : "text-zinc-400 hover:text-zinc-200"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="relative min-w-[240px] flex-1 sm:max-w-xs">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
        <input
          type="search"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search role, company, or HR email..."
          className="w-full rounded-lg border border-zinc-800 bg-zinc-900 py-1.5 pl-9 pr-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
        />
      </div>
    </div>
  );
}

