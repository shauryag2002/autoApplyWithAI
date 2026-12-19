"use client";

import { ArrowRight, Check, Clock, ExternalLink, FileText, LogIn, MailCheck, Puzzle, RefreshCw, Sparkles } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { useAuth } from "../../hooks/useAuth";

const CHROME_STORE_URL =
  "https://chromewebstore.google.com/detail/autoapply-extension/aeinplfghmanphmkbejfkpfdidicpjep";

type PreviewTab = "extension" | "automail" | "naukri-boost";

interface HeroSectionProps {
  onSignIn?: () => void;
  authLoading?: boolean;
}

export function HeroSection({ onSignIn, authLoading = false }: HeroSectionProps) {
  const { user, token } = useAuth();
  const [activeTab, setActiveTab] = useState<PreviewTab>("extension");

  return (
    <section className="relative overflow-hidden border-b border-zinc-800/80">
      {/* Subtle architectural grid & soft spotlight */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:48px_48px]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(255,255,255,0.05),transparent_65%)]"
      />

      <div className="relative mx-auto max-w-6xl px-4 pb-20 pt-16 sm:px-6 sm:pb-24 sm:pt-20">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
          {/* Left editorial column */}
          <div className="min-w-0 space-y-7 lg:col-span-6">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-wrap items-center gap-2.5"
            >
              <span className="inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/80 px-3 py-1 font-mono text-[11px] text-zinc-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                EXTENSION + 9 AM NAUKRI BOOST + DAILY OUTREACH
              </span>

              {token && user ? (
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-medium text-emerald-300 transition hover:bg-emerald-500/20"
                >
                  Open Dashboard ({user.name ?? user.email})
                  <ArrowRight className="h-3 w-3" />
                </Link>
              ) : null}
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
              className="text-4xl font-semibold tracking-[-0.035em] text-zinc-50 sm:text-5xl sm:leading-[1.08]"
            >
              Apply across job boards, save external career links, and mail HRs while you sleep.
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
              className="max-w-xl text-sm leading-relaxed text-zinc-400 sm:text-base"
            >
              AutoApply automates InstaHyre &amp; Naukri applications, refreshes
              your Naukri profile &amp; resume at{" "}
              <span className="font-mono text-zinc-200">09:00 AM</span> daily right
              from your logged-in Chrome browser, and pairs Gemini drafts at{" "}
              <span className="font-mono text-zinc-200">08:00</span> with Apps Script sends at{" "}
              <span className="font-mono text-zinc-200">09:00</span>.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-wrap items-center gap-3"
            >
              <Link
                href="/auto-mail"
                className="inline-flex items-center gap-2 rounded-lg bg-zinc-100 px-5 py-2.5 text-xs font-semibold text-zinc-950 transition hover:bg-white"
              >
                <MailCheck className="h-3.5 w-3.5" />
                Set Up 8 AM / 9 AM Auto-Mail
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>

              <a
                href={CHROME_STORE_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900/80 px-4 py-2.5 text-xs font-medium text-zinc-200 transition hover:border-zinc-700 hover:bg-zinc-900"
              >
                <Puzzle className="h-3.5 w-3.5 text-emerald-400" />
                Chrome Web Store
                <ExternalLink className="h-3 w-3 text-zinc-500" />
              </a>

              {onSignIn ? (
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={authLoading}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20 disabled:opacity-50"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  {authLoading ? "Signing in..." : "Sign in with Google"}
                </button>
              ) : (
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-1.5 px-2 py-2 text-xs font-medium text-zinc-400 transition hover:text-zinc-100"
                >
                  Saved Jobs Dashboard
                  <ArrowRight className="h-3 w-3" />
                </Link>
              )}
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.55, delay: 0.24 }}
              className="grid grid-cols-3 gap-4 border-t border-zinc-800/80 pt-6 text-xs"
            >
              <div>
                <p className="font-mono text-lg font-semibold text-zinc-100">0 ₹</p>
                <p className="text-[11px] text-zinc-500">Zero paid email APIs</p>
              </div>
              <div>
                <p className="font-mono text-lg font-semibold text-zinc-100">14d</p>
                <p className="text-[11px] text-zinc-500">Bounce &amp; dedup guard</p>
              </div>
              <div>
                <p className="font-mono text-lg font-semibold text-zinc-100">60m</p>
                <p className="text-[11px] text-zinc-500">Draft review window</p>
              </div>
            </motion.div>
          </div>

          {/* Right interactive product surface */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
            className="min-w-0 lg:col-span-6"
          >
            <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/70 shadow-2xl">
              {/* Top Window Bar + Interactive Mode Switcher */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 bg-zinc-950/90 px-4 py-3">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
                  <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
                  <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
                  <span className="ml-2 font-mono text-[11px] text-zinc-500">
                    workspace-preview
                  </span>
                </div>

                <div className="flex rounded-lg border border-zinc-800 bg-zinc-900 p-0.5">
                  {(
                    [
                      { id: "extension", label: "01 Extension" },
                      { id: "automail", label: "02 Mailer" },
                      { id: "naukri-boost", label: "03 9 AM Boost" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`relative rounded-md px-2.5 py-1 font-mono text-[11px] transition ${
                        activeTab === tab.id
                          ? "text-zinc-950"
                          : "text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      {activeTab === tab.id ? (
                        <motion.span
                          layoutId="hero-preview-pill"
                          transition={{ type: "spring", stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-md bg-zinc-100"
                        />
                      ) : null}
                      <span className="relative z-10 font-medium">{tab.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-5">
                <AnimatePresence mode="wait">
                  {activeTab === "extension" ? (
                    <motion.div
                      key="extension"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.2 }}
                      className="space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-mono text-[11px] text-zinc-400">
                          STRATEGY: InstahyreStrategy
                        </span>
                        <span className="inline-flex items-center gap-1 rounded bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                          RUNNING • PAGE 1 → 2
                        </span>
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5">
                          <div>
                            <p className="text-xs font-medium text-zinc-100">
                              Frontend Engineer (React / Next.js)
                            </p>
                            <p className="text-[11px] text-zinc-500">
                              Direct in-modal apply completed
                            </p>
                          </div>
                          <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                            <Check className="h-3 w-3" /> Applied
                          </span>
                        </div>

                        <div className="flex items-center justify-between rounded-lg border border-amber-500/30 bg-amber-950/15 px-3.5 py-2.5">
                          <div className="min-w-0 pr-3">
                            <p className="text-xs font-medium text-zinc-100">
                              Full Stack Developer — External Career Portal
                            </p>
                            <p className="truncate font-mono text-[10px] text-amber-300/80">
                              Saved externalUrl + HR email → /dashboard
                            </p>
                          </div>
                          <span className="shrink-0 rounded border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-300">
                            Saved
                          </span>
                        </div>

                        <div className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5">
                          <div>
                            <p className="text-xs font-medium text-zinc-100">
                              React Native Engineer
                            </p>
                            <p className="text-[11px] text-zinc-500">
                              Advancing automatically after batch finishes
                            </p>
                          </div>
                          <span className="font-mono text-[10px] text-zinc-400">
                            QUEUED
                          </span>
                        </div>
                      </div>
                    </motion.div>
                  ) : activeTab === "automail" ? (
                    <motion.div
                      key="automail"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.2 }}
                      className="space-y-3"
                    >
                      <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-3.5">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-emerald-300">
                            <Sparkles className="h-3 w-3" /> 08:00 AM • GEMINI
                          </span>
                          <span className="text-[10px] text-zinc-500">
                            Workspace Extensions
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs font-medium text-zinc-100">
                          Searches openings, verifies primary HR domains, attaches PDF resume
                        </p>
                        <div className="mt-2 flex items-center gap-2 font-mono text-[10px] text-zinc-400">
                          <FileText className="h-3 w-3 text-emerald-400" />
                          <span>8–10 plain-text drafts saved in Gmail</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-center gap-2 py-0.5 font-mono text-[10px] text-zinc-500">
                        <Clock className="h-3 w-3 text-sky-400" />
                        <span>1 hour window to review or delete drafts</span>
                      </div>

                      <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-3.5">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-amber-300">
                            <MailCheck className="h-3 w-3" /> 09:00 AM • APPS SCRIPT
                          </span>
                          <span className="font-mono text-[10px] text-zinc-500">
                            Code.gs trigger
                          </span>
                        </div>
                        <pre className="mt-2 overflow-x-auto font-mono text-[10px] leading-relaxed text-zinc-300">
{`ScriptApp.newTrigger("sendAllDrafts")
  .timeBased().everyDays(1).atHour(9).create();`}
                        </pre>
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="naukri-boost"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.2 }}
                      className="space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-mono text-[11px] text-zinc-400">
                          chrome.alarms • DAILY 09:00
                        </span>
                        <span className="inline-flex items-center gap-1 rounded bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                          INDIAN IP • ZERO OTPs
                        </span>
                      </div>

                      <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-3.5">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-emerald-300">
                            <RefreshCw className="h-3 w-3" /> NAUKRI PROFILE BOOST
                          </span>
                          <span className="text-[10px] text-zinc-500">
                            Background Tab
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs font-medium text-zinc-100">
                          Opens naukri.com/mnjuser/profile silently at 9 AM, tweaks Resume Headline &amp; re-uploads your PDF from IndexedDB
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-[11px]">
                        <div className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2">
                          <p className="font-mono text-[10px] text-zinc-500">MODE 01</p>
                          <p className="mt-0.5 font-medium text-zinc-200">
                            Headline `.` Toggle
                          </p>
                        </div>
                        <div className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2">
                          <p className="font-mono text-[10px] text-zinc-500">MODE 02</p>
                          <p className="mt-0.5 font-medium text-zinc-200">
                            PDF DataTransfer
                          </p>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
