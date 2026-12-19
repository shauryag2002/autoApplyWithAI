"use client";

import { buildGmailAppsScript } from "@repo/shared";
import { AlertCircle, Check, Code2, Copy, ExternalLink } from "lucide-react";
import { useMemo, useState } from "react";

interface AppsScriptWizardCardProps {
  completed: boolean;
  onToggleComplete: () => void;
}

export function AppsScriptWizardCard({
  completed,
  onToggleComplete,
}: AppsScriptWizardCardProps) {
  const [sendHour, setSendHour] = useState(9);
  const [copied, setCopied] = useState(false);

  const scriptCode = useMemo(() => buildGmailAppsScript(sendHour), [sendHour]);

  const handleCopyCode = async () => {
    await navigator.clipboard.writeText(scriptCode);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <section className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-3">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-500/20 text-xs font-bold text-amber-300">
            2
          </span>
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">
              Auto-Send Drafts Every Day at {String(sendHour).padStart(2, "0")}:00 AM (Google Apps Script)
            </h2>
            <p className="text-[11px] text-zinc-400">
              Runs inside your own Google account — sends Gemini&apos;s drafts
              after giving you 1 hour to review them.
            </p>
          </div>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-zinc-300">
          <input
            type="checkbox"
            checked={completed}
            onChange={onToggleComplete}
            className="h-4 w-4 rounded border-zinc-700 bg-zinc-950 text-emerald-500 focus:ring-emerald-500"
          />
          <span>Step 2 Done</span>
        </label>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <a
          href="https://script.google.com/home"
          target="_blank"
          rel="noreferrer"
          className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-xs font-medium text-zinc-200 transition hover:border-emerald-500/40 hover:text-emerald-300"
        >
          <span>1. Open script.google.com</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </a>

        <a
          href="https://script.google.com/home/projects/create"
          target="_blank"
          rel="noreferrer"
          className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-xs font-medium text-emerald-300 transition hover:border-emerald-500/50"
        >
          <span>2. Create New Project</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </a>

        <div className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2 text-xs">
          <label className="text-zinc-400">Daily Send Hour (0-23)</label>
          <input
            type="number"
            min={0}
            max={23}
            value={sendHour}
            onChange={(e) =>
              setSendHour(Math.min(23, Math.max(0, Number(e.target.value) || 0)))
            }
            className="w-16 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-center text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
          />
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-300">
            <Code2 className="h-3.5 w-3.5 text-emerald-400" />
            Paste into <code className="text-emerald-300">Code.gs</code>
          </span>
          <button
            type="button"
            onClick={() => void handleCopyCode()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-zinc-100 transition hover:bg-zinc-700"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copied ? "Copied Code!" : "Copy Code"}
          </button>
        </div>

        <pre className="max-h-72 overflow-auto rounded-lg border border-zinc-800 bg-zinc-950 p-4 font-mono text-[11px] leading-relaxed text-zinc-200">
          {scriptCode}
        </pre>
      </div>

      <div className="rounded-lg border border-amber-500/30 bg-amber-950/20 p-4 text-xs text-amber-100/90 space-y-2">
        <div className="flex items-center gap-2 font-semibold text-amber-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          How to run both functions safely in Apps Script:
        </div>
        <ol className="list-decimal space-y-1.5 pl-4 text-[11px] text-amber-100/80">
          <li>
            Click <strong>Save (Ctrl+S)</strong>, choose{" "}
            <code className="rounded bg-black/40 px-1 py-0.5 text-amber-200">
              setupDailyDraftTrigger
            </code>{" "}
            in the toolbar dropdown, and click <strong>Run</strong>. Approve the
            Google permissions prompt once (<em>Advanced → Go to project</em>).
            This schedules{" "}
            <code className="rounded bg-black/40 px-1 py-0.5 text-amber-200">
              sendAllDrafts
            </code>{" "}
            to run automatically every day at{" "}
            <strong>{String(sendHour).padStart(2, "0")}:00 AM</strong>.
          </li>
          <li>
            Then select{" "}
            <code className="rounded bg-black/40 px-1 py-0.5 text-amber-200">
              sendAllDrafts
            </code>{" "}
            in the dropdown and click <strong>Run</strong> to test it
            immediately — <em>only when your Gmail Drafts folder contains drafts
            you are ready to send right now!</em>
          </li>
        </ol>
      </div>
    </section>
  );
}

