"use client";

import { ArrowRight, Code2, FileCheck2, Lock, ShieldCheck } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { ScrollReveal } from "./ScrollReveal";

type CodeTab = "prompt" | "script";

const SAFEGUARDS = [
  {
    icon: ShieldCheck,
    title: "Strict Domain Verification",
    body: "Instructs Gemini to confirm HR emails verbatim on the company careers page and reject mismatched legacy domains.",
  },
  {
    icon: FileCheck2,
    title: "Zero Redirect Wrappers",
    body: "Bans tracking wrappers such as google.com/url?q= so portfolio, GitHub, and project links arrive raw and clean.",
  },
  {
    icon: Lock,
    title: "AES-256-GCM Encrypted Keys",
    body: "Optional Gemini API keys for resume parsing are encrypted at rest in MongoDB and never sent back unmasked.",
  },
  {
    icon: Code2,
    title: "No Server Email Access Needed",
    body: "Your Gmail stays untouched by external servers—only your own Apps Script project dispatches your queued drafts.",
  },
] as const;

export function SystemDetailsSection() {
  const [tab, setTab] = useState<CodeTab>("script");

  return (
    <section className="border-b border-zinc-800/80 py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-12">
          <ScrollReveal className="min-w-0 space-y-6 lg:col-span-5">
            <p className="font-mono text-[11px] uppercase tracking-widest text-emerald-400">
              Built for Deliverability &amp; Control
            </p>
            <h2 className="text-2xl font-semibold tracking-[-0.03em] text-zinc-50 sm:text-3xl">
              Zero spam blasts. Every draft is verified before it leaves Gmail.
            </h2>
            <p className="text-sm leading-relaxed text-zinc-400">
              Typical automation scripts send unverified emails from third-party
              SMTP servers. AutoApply separates discovery from sending so you keep
              full deliverability on your own Gmail account.
            </p>

            <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-2 lg:grid-cols-1">
              {SAFEGUARDS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="flex items-start gap-3 rounded-lg border border-zinc-800/80 bg-zinc-900/40 p-3.5"
                  >
                    <Icon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    <div>
                      <h3 className="text-xs font-semibold text-zinc-100">
                        {item.title}
                      </h3>
                      <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">
                        {item.body}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </ScrollReveal>

          <ScrollReveal delay={0.1} className="min-w-0 lg:col-span-7">
            <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/70">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 bg-zinc-950 px-4 py-3">
                <div className="flex rounded-lg border border-zinc-800 bg-zinc-900 p-0.5">
                  {(
                    [
                      { id: "script", label: "Code.gs (9:00 AM)" },
                      { id: "prompt", label: "Gemini Prompt (8:00 AM)" },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTab(item.id)}
                      className={`relative rounded-md px-3 py-1 font-mono text-[11px] transition ${
                        tab === item.id
                          ? "text-zinc-950"
                          : "text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      {tab === item.id ? (
                        <motion.span
                          layoutId="code-inspector-pill"
                          transition={{ type: "spring", stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-md bg-zinc-100"
                        />
                      ) : null}
                      <span className="relative z-10 font-medium">{item.label}</span>
                    </button>
                  ))}
                </div>

                <Link
                  href="/auto-mail"
                  className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300"
                >
                  Generate yours
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="p-5">
                <AnimatePresence mode="wait">
                  {tab === "script" ? (
                    <motion.pre
                      key="script"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-x-auto font-mono text-[11px] leading-relaxed text-zinc-300"
                    >
{`function sendAllDrafts() {
  var drafts = GmailApp.getDrafts();
  if (drafts.length === 0) return;

  for (var i = 0; i < drafts.length; i++) {
    drafts[i].send();
    Utilities.sleep(1000); // avoid Gmail rate limits
  }
}

function setupDailyDraftTrigger() {
  ScriptApp.newTrigger("sendAllDrafts")
    .timeBased()
    .everyDays(1)
    .atHour(9)
    .create();
}`}
                    </motion.pre>
                  ) : (
                    <motion.pre
                      key="prompt"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-x-auto whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-zinc-300"
                    >
{`Schedule this task to run daily at 08:00 (Asia/Kolkata).

Objective: Find 8 to 10 fresh, active job openings with verified HR email addresses and create plain-text Gmail drafts with resume PDF attached.

Functional Steps:
1. Search sent mail, drafts & bounce notifications from the past 14 days to prevent duplicate or bounced sends.
2. Locate resume PDF from your configured Google Drive ID.
3. Search job boards + configured Telegram channels for explicit HR contacts.
4. Confirm each recipient email verbatim on the company careers page & live primary domain.
5. Draft plain-text emails using raw destination URLs only.`}
                    </motion.pre>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </ScrollReveal>
        </div>
      </div>
    </section>
  );
}

