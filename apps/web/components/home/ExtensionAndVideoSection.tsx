"use client";

import { ArrowRight, ExternalLink, PlayCircle, Puzzle } from "lucide-react";
import Link from "next/link";
import { ScrollReveal } from "./ScrollReveal";

const CHROME_STORE_URL =
  "https://chromewebstore.google.com/detail/autoapply-extension/aeinplfghmanphmkbejfkpfdidicpjep";
const VIDEO_EMBED_URL = "https://www.youtube.com/embed/J27JjZiu_Ro?rel=0";
const VIDEO_WATCH_URL = "https://youtu.be/J27JjZiu_Ro";

export function ExtensionAndVideoSection() {
  return (
    <>
      <section className="border-b border-zinc-800/80 py-20 sm:py-28">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            {/* Embedded walkthrough */}
            <ScrollReveal className="min-w-0 lg:col-span-7">
              <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/60 p-3">
                <div className="mb-2.5 flex items-center justify-between px-1">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-200">
                    <PlayCircle className="h-3.5 w-3.5 text-emerald-400" />
                    3-Minute Setup Walkthrough
                  </span>
                  <a
                    href={VIDEO_WATCH_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-zinc-100"
                  >
                    YouTube <ExternalLink className="h-3 w-3" />
                  </a>
                </div>

                <div className="aspect-video w-full overflow-hidden rounded-lg border border-zinc-800 bg-black">
                  <iframe
                    src={VIDEO_EMBED_URL}
                    title="AutoApply Daily Auto-Mail Setup Walkthrough"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                    className="h-full w-full"
                  />
                </div>
              </div>
            </ScrollReveal>

            {/* Chrome Extension + CTAs */}
            <ScrollReveal delay={0.1} className="min-w-0 space-y-6 lg:col-span-5">
              <p className="font-mono text-[11px] uppercase tracking-widest text-emerald-400">
                Ready to Try Today
              </p>
              <h2 className="text-2xl font-semibold tracking-[-0.03em] text-zinc-50 sm:text-3xl">
                Watch the full setup in 3 minutes, or start right from your browser.
              </h2>
              <p className="text-sm leading-relaxed text-zinc-400">
                Use the Chrome extension to auto-apply on Instahyre and collect
                external career links &amp; HR contacts into your dashboard, then
                automate daily outreach via your own Gemini + Apps Script flow.
              </p>

              <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
                <a
                  href={CHROME_STORE_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-between rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-3 text-xs font-semibold text-zinc-100 transition hover:border-zinc-500"
                >
                  <span className="inline-flex items-center gap-2">
                    <Puzzle className="h-4 w-4 text-emerald-400" />
                    Install AutoApply Extension
                  </span>
                  <ExternalLink className="h-3.5 w-3.5 text-zinc-400" />
                </a>

                <Link
                  href="/profile"
                  className="inline-flex items-center justify-between rounded-lg bg-zinc-100 px-4 py-3 text-xs font-semibold text-zinc-950 transition hover:bg-white"
                >
                  <span>1. Fill Profile &amp; Autofill with Resume</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>

                <Link
                  href="/auto-mail"
                  className="inline-flex items-center justify-between rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
                >
                  <span>2. Generate 8 AM Prompt &amp; 9 AM Script</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      <footer className="py-10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-zinc-500 sm:px-6">
          <p>AutoApply AI — Job Board Strategy Extension &amp; Daily Outreach</p>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/dashboard" className="hover:text-zinc-200">
              Saved Jobs
            </Link>
            <Link href="/profile" className="hover:text-zinc-200">
              Profile
            </Link>
            <Link href="/auto-mail" className="hover:text-zinc-200">
              Auto-Mail Setup
            </Link>
            <Link href="/privacy" className="hover:text-zinc-200">
              Privacy
            </Link>
          </div>
        </div>
      </footer>
    </>
  );
}
