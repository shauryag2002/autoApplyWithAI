"use client";

import {
  CheckCircle2,
  Clock,
  ExternalLink,
  FileUp,
  Laptop,
  Puzzle,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { ScrollReveal } from "./ScrollReveal";

const CHROME_STORE_URL =
  "https://chromewebstore.google.com/detail/autoapply-extension/aeinplfghmanphmkbejfkpfdidicpjep";

type BoostModeKey = "headline" | "resume";

const MODE_DETAILS: Record<
  BoostModeKey,
  {
    badge: string;
    title: string;
    description: string;
    steps: string[];
  }
> = {
  headline: {
    badge: "ZERO SETUP",
    title: "Resume Headline Micro-Tweak",
    description:
      "Opens naukri.com/mnjuser/profile silently in a background tab, toggles a single trailing period on your Resume Headline, and saves.",
    steps: [
      "Reuses your active Chrome Naukri login session — zero OTPs or passwords",
      "Triggers Naukri's freshness signal so recruiters see 'Updated today'",
      "Closes the background tab immediately after saving",
    ],
  },
  resume: {
    badge: "INDEXEDDB PDF",
    title: "Direct PDF Resume Re-Upload",
    description:
      "Store your PDF resume once inside extension-local IndexedDB. Each morning at 9:00 AM, AutoApply reconstructs a native File via DataTransfer and uploads it to #attachCV.",
    steps: [
      "Resume binary never leaves your browser until uploaded directly to Naukri",
      "Dispatches real input & change events on your profile file input",
      "Runs standalone or combined with Headline refresh",
    ],
  },
};

export function NaukriBoostSection() {
  const [selectedMode, setSelectedMode] = useState<BoostModeKey>("headline");
  const activeDetail = MODE_DETAILS[selectedMode];

  return (
    <section className="border-b border-zinc-800/80 py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
          {/* Left editorial copy */}
          <ScrollReveal className="min-w-0 space-y-6 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 font-mono text-[11px] text-emerald-300">
              <RefreshCw className="h-3 w-3" />
              NEW IN EXTENSION • 09:00 AM NAUKRI BOOST
            </div>

            <h2 className="text-2xl font-semibold tracking-[-0.03em] text-zinc-50 sm:text-4xl sm:leading-[1.12]">
              Stay at the top of Naukri recruiter searches every morning at 9:00 AM.
            </h2>

            <p className="text-sm leading-relaxed text-zinc-400 sm:text-base">
              Recruiter filters prioritize recently updated profiles. Instead of
              relying on fragile cloud scripts that trigger CAPTCHAs and OTPs,
              AutoApply schedules a daily <span className="font-mono text-zinc-200">chrome.alarms</span>{" "}
              refresh right inside your browser on your own Indian IP.
            </p>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-zinc-800/80 bg-zinc-900/50 p-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-zinc-100">
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                  Zero Login / Anti-Bot Issues
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-400">
                  Uses your existing Naukri session inside Chrome—no stored
                  passwords, no OTP prompts.
                </p>
              </div>

              <div className="rounded-lg border border-zinc-800/80 bg-zinc-900/50 p-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-zinc-100">
                  <Laptop className="h-4 w-4 text-emerald-400" />
                  Catch-Up on Wake
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-400">
                  If your laptop is closed at 9:00 AM, the refresh automatically
                  fires as soon as you open Chrome.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href={CHROME_STORE_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-lg bg-zinc-100 px-5 py-2.5 text-xs font-semibold text-zinc-950 transition hover:bg-white"
              >
                <Puzzle className="h-3.5 w-3.5" />
                Enable in Chrome Extension
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <span className="font-mono text-[11px] text-zinc-500">
                Includes &quot;Run Now&quot; button to test anytime
              </span>
            </div>
          </ScrollReveal>

          {/* Right interactive mode inspector */}
          <ScrollReveal delay={0.1} className="min-w-0 lg:col-span-6">
            <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/70 shadow-xl">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 bg-zinc-950/90 px-4 py-3">
                <div className="flex items-center gap-2 font-mono text-[11px] text-zinc-300">
                  <Clock className="h-3.5 w-3.5 text-emerald-400" />
                  <span>DAILY SCHEDULE: 09:00 AM</span>
                </div>

                <div className="flex rounded-lg border border-zinc-800 bg-zinc-900 p-0.5">
                  {(
                    [
                      { id: "headline", label: "Headline Tweak" },
                      { id: "resume", label: "PDF Re-Upload" },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedMode(item.id)}
                      className={`relative rounded-md px-2.5 py-1 font-mono text-[11px] transition ${selectedMode === item.id
                          ? "text-zinc-950"
                          : "text-zinc-400 hover:text-zinc-200"
                        }`}
                    >
                      {selectedMode === item.id ? (
                        <motion.span
                          layoutId="naukri-boost-mode-pill"
                          transition={{ type: "spring", stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-md bg-zinc-100"
                        />
                      ) : null}
                      <span className="relative z-10 font-medium">{item.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-4 p-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-zinc-100">
                    {activeDetail.title}
                  </h3>
                  <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                    {activeDetail.badge}
                  </span>
                </div>

                <p className="text-xs leading-relaxed text-zinc-400">
                  {activeDetail.description}
                </p>

                <ul className="space-y-2 border-t border-zinc-800/80 pt-3">
                  {activeDetail.steps.map((step) => (
                    <li
                      key={step}
                      className="flex items-start gap-2 text-xs text-zinc-300"
                    >
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>

                <div className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 font-mono text-zinc-400">
                    <FileUp className="h-3.5 w-3.5 text-emerald-400" />
                    naukri.com/mnjuser/profile
                  </span>
                  <span className="font-mono text-emerald-300">active: false</span>
                </div>
              </div>
            </div>
          </ScrollReveal>
        </div>
      </div>
    </section>
  );
}

