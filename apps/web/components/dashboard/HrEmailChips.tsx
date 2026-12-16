"use client";

import { Check, Copy, Mail, Plus } from "lucide-react";
import { useState } from "react";

interface HrEmailChipsProps {
  emails: string[];
  onAddEmail: (email: string) => Promise<void>;
}

export function HrEmailChips({ emails, onAddEmail }: HrEmailChipsProps) {
  const [copiedEmail, setCopiedEmail] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [draftEmail, setDraftEmail] = useState("");

  const handleCopy = async (email: string) => {
    await navigator.clipboard.writeText(email);
    setCopiedEmail(email);
    setTimeout(() => setCopiedEmail(null), 1500);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftEmail.trim()) return;
    await onAddEmail(draftEmail);
    setDraftEmail("");
    setAdding(false);
  };

  return (
    <div className="mt-3 rounded-lg border border-zinc-800/80 bg-zinc-950/60 p-2.5">
      <div className="mb-1.5 flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-zinc-400">
          <Mail className="h-3.5 w-3.5 text-blue-400" />
          HR / Recruiter Emails
        </span>
        <button
          type="button"
          onClick={() => setAdding((prev) => !prev)}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400 hover:text-emerald-300"
        >
          <Plus className="h-3 w-3" />
          Add email
        </button>
      </div>

      {emails.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {emails.map((email) => (
            <button
              key={email}
              type="button"
              onClick={() => void handleCopy(email)}
              className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-200 transition hover:border-zinc-700 hover:bg-zinc-800"
              title="Copy email"
            >
              <span>{email}</span>
              {copiedEmail === email ? (
                <Check className="h-3 w-3 text-emerald-400" />
              ) : (
                <Copy className="h-3 w-3 text-zinc-500" />
              )}
            </button>
          ))}
        </div>
      ) : (
        <p className="text-[11px] text-zinc-500">
          No HR email found in job description yet.
        </p>
      )}

      {adding ? (
        <form onSubmit={(e) => void handleSubmit(e)} className="mt-2 flex gap-1.5">
          <input
            type="email"
            required
            value={draftEmail}
            onChange={(e) => setDraftEmail(e.target.value)}
            placeholder="hr@company.com"
            className="flex-1 rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-500"
          >
            Save
          </button>
        </form>
      ) : null}
    </div>
  );
}

