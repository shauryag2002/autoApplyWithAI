"use client";

import { Check, Copy, Mail } from "lucide-react";
import { useState } from "react";

interface HrDirectoryPanelProps {
  hrEmails: string[];
}

export function HrDirectoryPanel({ hrEmails }: HrDirectoryPanelProps) {
  const [copiedAll, setCopiedAll] = useState(false);

  const handleCopyAll = async () => {
    if (hrEmails.length === 0) return;
    await navigator.clipboard.writeText(hrEmails.join(", "));
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 1800);
  };

  return (
    <aside className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Mail className="h-4 w-4 text-emerald-400" />
          <h2 className="text-sm font-semibold text-zinc-100">
            HR Email Directory
          </h2>
        </div>
        <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-[11px] font-semibold text-zinc-300">
          {hrEmails.length}
        </span>
      </div>

      <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
        Collected from saved job descriptions for future direct email outreach.
      </p>

      <button
        type="button"
        onClick={() => void handleCopyAll()}
        disabled={hrEmails.length === 0}
        className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {copiedAll ? (
          <>
            <Check className="h-3.5 w-3.5 text-emerald-400" />
            Copied all emails
          </>
        ) : (
          <>
            <Copy className="h-3.5 w-3.5" />
            Copy All HR Emails
          </>
        )}
      </button>

      <div className="mt-3 max-h-80 space-y-1.5 overflow-y-auto">
        {hrEmails.length > 0 ? (
          hrEmails.map((email) => (
            <div
              key={email}
              className="truncate rounded-md border border-zinc-800/80 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-300"
            >
              {email}
            </div>
          ))
        ) : (
          <p className="py-4 text-center text-xs text-zinc-500">
            No HR emails collected yet.
          </p>
        )}
      </div>
    </aside>
  );
}

