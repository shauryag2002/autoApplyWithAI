"use client";

import { Clock, PlayCircle, Send, Sparkles } from "lucide-react";

interface VideoWalkthroughCardProps {
  videoEmbedUrl?: string;
}

export function VideoWalkthroughCard({
  videoEmbedUrl,
}: VideoWalkthroughCardProps) {
  return (
    <section className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-3">
        <div className="flex items-center gap-2">
          <PlayCircle className="h-4 w-4 text-emerald-400" />
          <h2 className="text-sm font-semibold text-zinc-100">
            How the Free 8:00 AM + 9:00 AM Auto-Mailing System Works
          </h2>
        </div>
        <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-medium text-emerald-300">
          100% Free • Zero Server Limits
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3.5 space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
            <Sparkles className="h-3.5 w-3.5" />
            8:00 AM — Gemini Creates Drafts
          </div>
          <p className="text-[11px] leading-relaxed text-zinc-400">
            Gemini Scheduled Actions searches jobs, verifies HR email domains
            against company websites, checks past 14-day bounces, and saves
            plain-text Gmail drafts with your Drive resume attached.
          </p>
        </div>

        <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3.5 space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-300">
            <Clock className="h-3.5 w-3.5" />
            8:00 – 9:00 AM — Review Window
          </div>
          <p className="text-[11px] leading-relaxed text-zinc-400">
            Because Gemini saves emails as <strong>Gmail Drafts</strong> first,
            you have 1 full hour to inspect, tweak, or delete any draft before
            anything is actually sent.
          </p>
        </div>

        <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3.5 space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
            <Send className="h-3.5 w-3.5" />
            9:00 AM — Apps Script Auto-Sends
          </div>
          <p className="text-[11px] leading-relaxed text-zinc-400">
            Your personal Google Apps Script trigger wakes up at 9:00 AM every
            day and sends all pending drafts from your own Gmail account with a
            1-second spacing between messages.
          </p>
        </div>
      </div>

      {videoEmbedUrl ? (
        <div className="aspect-video w-full overflow-hidden rounded-lg border border-zinc-800 bg-black">
          <iframe
            src={videoEmbedUrl}
            title="Auto-Mail Setup Video Walkthrough"
            allowFullScreen
            className="h-full w-full"
          />
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-dashed border-zinc-700 bg-zinc-950/60 px-4 py-3 text-xs text-zinc-400">
          <div className="flex items-center gap-2">
            <PlayCircle className="h-4 w-4 shrink-0 text-zinc-500" />
            <span>
              <strong>Video Walkthrough:</strong> Follow Steps 1 &amp; 2 below
              to finish setup in under 3 minutes (walkthrough video embed coming
              soon).
            </span>
          </div>
        </div>
      )}
    </section>
  );
}

