"use client";

import {
  Briefcase,
  CheckCircle2,
  FileSearch,
  MailCheck,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import {
  AnimatePresence,
  motion,
  useInView,
  useScroll,
  useSpring,
} from "motion/react";
import { useEffect, useRef, useState } from "react";
import { ScrollReveal } from "./ScrollReveal";

interface WorkflowStep {
  index: string;
  tag: string;
  title: string;
  description: string;
  bullets: string[];
  previewTitle: string;
  previewBadge: string;
  previewRows: Array<{ label: string; value: string; accent?: boolean }>;
}

const WORKFLOW_STEPS: WorkflowStep[] = [
  {
    index: "01",
    tag: "BROWSER EXTENSION",
    title: "Run InstaHyre & Naukri auto-apply without redirect roadblocks",
    description:
      "Pluggable board strategies apply directly, answer screening chats deterministically from your profile, capture company-site URLs, and advance across pages automatically.",
    bullets: [
      "Supports both InstaHyre & Naukri with a shared Strategy interface",
      "Intercepts external ATS redirects cleanly and saves links to /dashboard",
    ],
    previewTitle: "Chrome Extension • Strategy Runner",
    previewBadge: "ACTIVE TAB",
    previewRows: [
      { label: "Active Strategies", value: "InstaHyre + Naukri" },
      { label: "In-Modal & Chatbot", value: "Submitted & answered", accent: true },
      { label: "External ATS Redirect", value: "Saved to /dashboard" },
    ],
  },
  {
    index: "02",
    tag: "PROFILE & RESUME AI",
    title: "Parse your PDF resume once into a structured candidate profile",
    description:
      "Upload your PDF or paste a public Google Drive link. Gemini extracts your target roles, skills, experience summary, highlights, and links while encrypting optional user keys with AES-256-GCM.",
    bullets: [
      "Supports Google Drive file and folder links cleanly",
      "Validates required outreach fields before saving edits",
    ],
    previewTitle: "/profile • Resume Autofill",
    previewBadge: "AI PARSED",
    previewRows: [
      { label: "Target Roles", value: "Frontend / Full Stack / RN" },
      { label: "Expected CTC", value: "6–15 LPA", accent: true },
      { label: "Resume Source", value: "Drive ID + Filename synced" },
    ],
  },
  {
    index: "03",
    tag: "08:00 AM GEMINI SCHEDULE",
    title: "Generate a zero-AI deterministic prompt for verified HR drafts",
    description:
      "AutoApply compiles your saved profile into a strict prompt for Gemini Scheduled Actions: search last 14 days for bounces, verify live primary company domains, and save plain-text drafts with your resume attached.",
    bullets: [
      "Bans tracking/Google redirect URL wrappers completely",
      "Searches web job boards + your configured Telegram channels",
    ],
    previewTitle: "/auto-mail • Prompt Compiler",
    previewBadge: "08:00 AM",
    previewRows: [
      { label: "Dedup Window", value: "14 days (Sent + Bounces)" },
      { label: "Recipient Check", value: "Verbatim on careers page", accent: true },
      { label: "Output Format", value: "Plain-text Gmail Draft + PDF" },
    ],
  },
  {
    index: "04",
    tag: "09:00 AM APPS SCRIPT",
    title: "Review for an hour, then send automatically from your Gmail",
    description:
      "Install two functions once in script.google.com. At 9:00 AM daily, sendAllDrafts() dispatches your queued Gmail drafts with 1-second spacing—with zero third-party mail servers.",
    bullets: [
      "1-hour buffer (8 AM → 9 AM) to delete or edit any draft",
      "Runs natively inside your Google account via ScriptApp triggers",
    ],
    previewTitle: "script.google.com • Code.gs",
    previewBadge: "09:00 AM",
    previewRows: [
      { label: "Trigger Handler", value: "sendAllDrafts()" },
      { label: "Daily Schedule", value: "everyDays(1).atHour(9)", accent: true },
      { label: "Rate Spacing", value: "Utilities.sleep(1000)" },
    ],
  },
  {
    index: "05",
    tag: "09:00 AM NAUKRI BOOST",
    title: "Refresh your Naukri profile & PDF resume automatically every morning",
    description:
      "Scheduled via chrome.alarms inside your browser so your Indian IP & existing session bypass OTPs completely. Toggles your Resume Headline or re-uploads your local IndexedDB PDF at 9:00 AM.",
    bullets: [
      "Background tab opens /mnjuser/profile, updates, and closes cleanly",
      "PDF stored privately in browser IndexedDB — never sent to third-party servers",
    ],
    previewTitle: "Extension Alarm • 09:00 AM",
    previewBadge: "CHROME ALARMS",
    previewRows: [
      { label: "Schedule", value: "Daily 09:00 AM (local)" },
      { label: "Headline + PDF", value: "Refreshed on naukri.com", accent: true },
      { label: "Login & OTP", value: "Uses active Chrome session" },
    ],
  },
];

function StepObserver({
  step,
  isActive,
  onActivate,
}: {
  step: WorkflowStep;
  isActive: boolean;
  onActivate: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: "-42% 0px -42% 0px" });

  useEffect(() => {
    if (inView) {
      onActivate();
    }
  }, [inView, onActivate]);

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0.45 }}
      animate={{ opacity: isActive ? 1 : 0.45 }}
      transition={{ duration: 0.3 }}
      onClick={onActivate}
      className={`cursor-pointer rounded-xl border p-6 transition ${
        isActive
          ? "border-zinc-700 bg-zinc-900/75"
          : "border-zinc-800/70 bg-zinc-950/50 hover:border-zinc-800"
      }`}
    >
      <div className="flex items-center gap-2.5 font-mono text-[11px]">
        <span
          className={`rounded px-2 py-0.5 font-semibold ${
            isActive
              ? "bg-emerald-500/15 text-emerald-300"
              : "bg-zinc-800 text-zinc-400"
          }`}
        >
          {step.index}
        </span>
        <span className="tracking-wider text-zinc-500">{step.tag}</span>
      </div>

      <h3 className="mt-3 text-lg font-semibold tracking-tight text-zinc-100">
        {step.title}
      </h3>
      <p className="mt-2 text-xs leading-relaxed text-zinc-400 sm:text-sm">
        {step.description}
      </p>

      <ul className="mt-4 space-y-1.5 border-t border-zinc-800/80 pt-3">
        {step.bullets.map((bullet) => (
          <li
            key={bullet}
            className="flex items-start gap-2 text-xs text-zinc-300"
          >
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
            <span>{bullet}</span>
          </li>
        ))}
      </ul>
    </motion.div>
  );
}

const STEP_ICONS = [Briefcase, FileSearch, Sparkles, MailCheck, RefreshCw] as const;

export function WorkflowScrollSection() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start center", "end center"],
  });
  const railScaleY = useSpring(scrollYProgress, {
    stiffness: 160,
    damping: 26,
  });

  const activeStep = WORKFLOW_STEPS[activeIndex] ?? WORKFLOW_STEPS[0]!;
  const ActiveIcon = STEP_ICONS[activeIndex] ?? Briefcase;

  return (
    <section
      ref={containerRef}
      className="border-b border-zinc-800/80 py-20 sm:py-28"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <ScrollReveal className="max-w-2xl">
          <p className="font-mono text-[11px] uppercase tracking-widest text-emerald-400">
            End-to-End Architecture
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-zinc-50 sm:text-3xl">
            Five clear steps across job boards, profile freshness, and inbox outreach.
          </h2>
        </ScrollReveal>

        <div className="mt-12 grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Left: Scroll-observed steps with animated vertical rail */}
          <div className="relative min-w-0 pl-5 lg:col-span-6">
            <div
              aria-hidden
              className="absolute bottom-2 left-0 top-2 w-[2px] bg-zinc-800"
            />
            <motion.div
              aria-hidden
              style={{ scaleY: railScaleY }}
              className="absolute bottom-2 left-0 top-2 w-[2px] origin-top bg-emerald-400"
            />

            <div className="space-y-6">
              {WORKFLOW_STEPS.map((step, idx) => (
                <StepObserver
                  key={step.index}
                  step={step}
                  isActive={activeIndex === idx}
                  onActivate={() => setActiveIndex(idx)}
                />
              ))}
            </div>
          </div>

          {/* Right: Sticky interactive preview driven by scroll position */}
          <div className="min-w-0 lg:col-span-6">
            <div className="lg:sticky lg:top-24">
              <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/70">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 bg-zinc-950/80 px-5 py-3.5">
                  <div className="flex items-center gap-2">
                    <ActiveIcon className="h-4 w-4 text-emerald-400" />
                    <span className="font-mono text-xs font-medium text-zinc-200">
                      {activeStep.previewTitle}
                    </span>
                  </div>
                  <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                    {activeStep.previewBadge}
                  </span>
                </div>

                <div className="p-6">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeStep.index}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                      className="space-y-4"
                    >
                      <div className="flex items-baseline gap-3">
                        <span className="font-mono text-3xl font-bold text-zinc-700">
                          {activeStep.index}
                        </span>
                        <h4 className="text-base font-semibold text-zinc-100">
                          {activeStep.title}
                        </h4>
                      </div>

                      <div className="space-y-2.5 pt-2">
                        {activeStep.previewRows.map((row) => (
                          <div
                            key={row.label}
                            className="flex items-center justify-between gap-4 rounded-lg border border-zinc-800 bg-zinc-950 px-4 py-3 text-xs"
                          >
                            <span className="text-zinc-400">{row.label}</span>
                            <span
                              className={`font-mono font-medium ${
                                row.accent
                                  ? "text-emerald-300"
                                  : "text-zinc-100"
                              }`}
                            >
                              {row.value}
                            </span>
                          </div>
                        ))}
                      </div>

                      {/* Step progress dots */}
                      <div className="flex items-center gap-2 pt-3">
                        {WORKFLOW_STEPS.map((s, idx) => (
                          <button
                            key={s.index}
                            type="button"
                            onClick={() => setActiveIndex(idx)}
                            aria-label={`Preview step ${s.index}`}
                            className={`h-1.5 rounded-full transition-all ${
                              activeIndex === idx
                                ? "w-8 bg-emerald-400"
                                : "w-3 bg-zinc-800 hover:bg-zinc-700"
                            }`}
                          />
                        ))}
                      </div>
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

