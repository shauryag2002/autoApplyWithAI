"use client";

import type { ProfileReadinessItem } from "@repo/shared";
import { AlertTriangle, ArrowRight, CheckCircle2 } from "lucide-react";
import Link from "next/link";

interface ProfileReadinessCardProps {
  ready: boolean;
  missing: ProfileReadinessItem[];
}

export function ProfileReadinessCard({
  ready,
  missing,
}: ProfileReadinessCardProps) {
  if (ready) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-950/20 px-4 py-3">
        <div className="flex items-center gap-2.5 text-xs text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>
            Profile complete — your resume Drive ID, target roles, skills,
            salary, and highlights are synced into the Gemini prompt below.
          </span>
        </div>
        <Link
          href="/profile"
          className="inline-flex items-center gap-1 text-xs font-medium text-emerald-300 hover:text-emerald-200"
        >
          Edit Profile <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-amber-500/40 bg-amber-950/20 p-5 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
          <div>
            <h2 className="text-sm font-semibold text-amber-200">
              Complete Your Profile First Before Generating Your Prompt
            </h2>
            <p className="mt-1 text-xs text-amber-100/80">
              Your Gemini prompt uses your real skills, target roles, resume
              Drive ID, and project highlights so HR emails look genuine and
              verified. Fill in the missing items below (or use{" "}
              <strong>Autofill with Resume</strong> on your profile page):
            </p>
          </div>
        </div>

        <Link
          href="/profile"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-amber-400"
        >
          Fill Profile Info
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <ul className="grid grid-cols-1 gap-1.5 pl-7 sm:grid-cols-2">
        {missing.map((item) => (
          <li
            key={item.field}
            className="flex items-center gap-2 text-xs text-amber-200"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
            {item.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

