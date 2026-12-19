"use client";

import {
  buildOutreachSystemPrompt,
  type AuthUser,
  type UserProfileDto,
} from "@repo/shared";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  ExternalLink,
  FileText,
  KeyRound,
  Mail,
  MapPin,
  Pencil,
  Send,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { ProfileCommunityQuestions } from "./ProfileCommunityQuestions";

interface ProfileSummaryViewProps {
  authUser: AuthUser | null;
  profile: UserProfileDto;
  onEdit: () => void;
  onProfileSynced?: () => void;
}

export function ProfileSummaryView({
  authUser,
  profile,
  onEdit,
  onProfileSynced,
}: ProfileSummaryViewProps) {
  const effectivePrompt =
    profile.customSystemPrompt?.trim() ||
    buildOutreachSystemPrompt({
      fullName: profile.fullName,
      headline: profile.headline,
      targetRoles: profile.targetRoles,
      yearsOfExperience: profile.yearsOfExperience,
      skills: profile.skills,
      highlights: profile.highlights,
      expectedSalary: profile.expectedSalary,
      preferredLocations: profile.preferredLocations,
      remoteOnly: profile.remoteOnly,
      workMode: profile.workMode,
      resumeDriveUrl: profile.resumeDriveUrl,
      portfolioUrl: profile.portfolioUrl,
      githubUrl: profile.githubUrl,
      linkedinUrl: profile.linkedinUrl,
      leetcodeUrl: profile.leetcodeUrl,
      telegramChannels: profile.telegramChannels,
      emailTone: profile.emailTone,
      dailyLimit: profile.dailyLimit,
      additionalInfo: profile.additionalInfo,
    });

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
        <div className="flex items-center gap-4">
          {authUser?.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={authUser.avatarUrl}
              alt={profile.fullName ?? profile.email}
              className="h-14 w-14 rounded-full border border-zinc-700 object-cover"
            />
          ) : (
            <div className="flex h-14 w-14 items-center justify-center rounded-full border border-zinc-700 bg-zinc-800 text-lg font-bold text-emerald-400">
              {(profile.fullName ?? profile.email).charAt(0).toUpperCase()}
            </div>
          )}

          <div>
            <h2 className="text-lg font-bold text-zinc-50">
              {profile.fullName || "Unnamed Candidate"}
            </h2>
            <p className="text-xs text-zinc-300">
              {profile.headline || "Add a headline and target roles in Edit Profile"}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] text-zinc-400">
              <span className="inline-flex items-center gap-1">
                <Mail className="h-3 w-3 text-zinc-500" />
                {profile.email}
              </span>
              {profile.phone ? <span>{profile.phone}</span> : null}
              {profile.yearsOfExperience !== null &&
                profile.yearsOfExperience !== undefined ? (
                <span>{profile.yearsOfExperience} yrs exp</span>
              ) : null}
            </div>
          </div>
        </div>

        <button
          id="tour-edit-btn"
          type="button"
          onClick={onEdit}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500"
        >
          <Pencil className="h-3.5 w-3.5" />
          Edit Profile & AI Autofill
        </button>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-6 lg:col-span-2">
          <section className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Target Roles & Skills
            </h3>

            <div className="space-y-2">
              <p className="text-[11px] font-medium text-zinc-400">
                Target Roles
              </p>
              {profile.targetRoles.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {profile.targetRoles.map((role) => (
                    <span
                      key={role}
                      className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-300"
                    >
                      {role}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-zinc-500">No target roles set yet.</p>
              )}
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-medium text-zinc-400">Skills</p>
              {profile.skills.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {profile.skills.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-md border border-zinc-700 bg-zinc-800 px-2 py-0.5 text-[11px] text-zinc-200"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-zinc-500">
                  No skills added yet. Try Autofill with Resume inside Edit Profile.
                </p>
              )}
            </div>

            {profile.highlights.length > 0 ? (
              <div className="space-y-1.5 pt-1">
                <p className="text-[11px] font-medium text-zinc-400">
                  Key Highlights
                </p>
                <ul className="list-disc space-y-1 pl-4 text-xs text-zinc-300">
                  {profile.highlights.map((item, idx) => (
                    <li key={`${idx}-${item}`}>{item}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {profile.additionalInfo ? (
              <div className="space-y-1 border-t border-zinc-800 pt-3">
                <p className="text-[11px] font-medium text-zinc-400">
                  Additional Candidate Notes
                </p>
                <p className="whitespace-pre-wrap text-xs text-zinc-300">
                  {profile.additionalInfo}
                </p>
              </div>
            ) : null}
          </section>

          <section className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                <Bot className="h-3.5 w-3.5 text-emerald-400" />
                Active AI Outreach System Prompt
              </h3>
              <span className="rounded bg-zinc-800 px-2 py-0.5 text-[10px] text-zinc-400">
                {profile.customSystemPrompt?.trim()
                  ? "Custom Override"
                  : "Auto-Generated"}
              </span>
            </div>
            <pre className="max-h-56 overflow-auto whitespace-pre-wrap rounded-lg border border-zinc-800 bg-zinc-950 p-3 font-mono text-[11px] leading-relaxed text-zinc-300">
              {effectivePrompt}
            </pre>
          </section>
        </div>

        <div className="space-y-6">
          <section className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-3.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Preferences & Links
            </h3>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-zinc-400">Expected CTC</span>
                <span className="font-medium text-zinc-100">
                  {profile.expectedSalary || "Not set"}
                </span>
              </div>

              <div className="flex justify-between gap-2">
                <span className="text-zinc-400">Work Mode</span>
                <span className="capitalize font-medium text-zinc-100">
                  {profile.workMode === "any" ? "Flexible (All)" : profile.workMode}
                </span>
              </div>

              <div className="flex items-start justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-zinc-400">
                  <MapPin className="h-3 w-3" />
                  Locations
                </span>
                <span className="text-right font-medium text-zinc-100">
                  {profile.preferredLocations.length
                    ? profile.preferredLocations.join(", ")
                    : "Flexible"}
                </span>
              </div>
            </div>

            <div className="space-y-2 border-t border-zinc-800 pt-3 text-xs">
              {profile.resumeDriveUrl ? (
                <a
                  href={profile.resumeDriveUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-emerald-300 hover:border-emerald-500/40"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <FileText className="h-3.5 w-3.5" />
                    Google Drive Resume
                  </span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              ) : (
                <p className="text-[11px] text-zinc-500">
                  No Google Drive resume link attached yet.
                </p>
              )}

              <div className="flex flex-wrap gap-2 pt-1">
                {profile.portfolioUrl ? (
                  <a
                    href={profile.portfolioUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded border border-zinc-700 px-2 py-1 text-[11px] text-zinc-200 hover:border-emerald-500/40"
                  >
                    Portfolio <ExternalLink className="h-3 w-3" />
                  </a>
                ) : null}
                {profile.githubUrl ? (
                  <a
                    href={profile.githubUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded border border-zinc-700 px-2 py-1 text-[11px] text-zinc-200 hover:border-emerald-500/40"
                  >
                    GitHub <ExternalLink className="h-3 w-3" />
                  </a>
                ) : null}
                {profile.linkedinUrl ? (
                  <a
                    href={profile.linkedinUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded border border-zinc-700 px-2 py-1 text-[11px] text-zinc-200 hover:border-emerald-500/40"
                  >
                    LinkedIn <ExternalLink className="h-3 w-3" />
                  </a>
                ) : null}
                {profile.leetcodeUrl ? (
                  <a
                    href={profile.leetcodeUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded border border-zinc-700 px-2 py-1 text-[11px] text-zinc-200 hover:border-emerald-500/40"
                  >
                    LeetCode <ExternalLink className="h-3 w-3" />
                  </a>
                ) : null}
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-3">
            <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
              <KeyRound className="h-3.5 w-3.5 text-emerald-400" />
              Gemini AI & Schedule
            </h3>

            {profile.requiresUserApiKey ? (
              <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-950/20 p-3 text-xs text-amber-200">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                <span>
                  Gemini API key required. Edit Profile to add your key.
                </span>
              </div>
            ) : (
              <div className="flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-950/20 p-3 text-xs text-emerald-200">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>
                  Active Gemini key ready{" "}
                  {profile.geminiApiKeyMasked
                    ? `(${profile.geminiApiKeyMasked})`
                    : "(shared DB key)"}
                  .
                </span>
              </div>
            )}

            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-zinc-400">Current CTC</span>
                <span className="text-zinc-100">{profile.currentSalary || "Not set"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Notice Period</span>
                <span className="text-zinc-100">{profile.noticePeriod || "Not set"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Golden Q&amp;A Rules</span>
                <span className="text-emerald-300">
                  {profile.screeningAnswers.length} active ({profile.aiFallbackEnabled ? "AI fallback on" : "Zero-AI only"})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Outreach Tone</span>
                <span className="capitalize text-zinc-100">{profile.emailTone}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Daily Cap</span>
                <span className="text-zinc-100">{profile.dailyLimit} emails/day</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Schedule Hour</span>
                <span className="text-zinc-100">
                  {String(profile.scheduleHour).padStart(2, "0")}:00 ({profile.timezone})
                </span>
              </div>
            </div>

            {profile.telegramChannels.length > 0 ? (
              <div className="border-t border-zinc-800 pt-3 space-y-1.5">
                <p className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-400">
                  <Send className="h-3 w-3 text-sky-400" />
                  Telegram Channels
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {profile.telegramChannels.map((channel) => (
                    <span
                      key={channel}
                      className="rounded border border-zinc-800 bg-zinc-950 px-2 py-0.5 text-[11px] text-zinc-300"
                    >
                      {channel}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            <button
              type="button"
              onClick={onEdit}
              className="mt-1 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs font-medium text-zinc-200 hover:border-emerald-500/40 hover:text-emerald-300"
            >
              <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
              Edit & Autofill with Resume
            </button>

            <Link
              href="/auto-mail"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600/90 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500"
            >
              <Send className="h-3.5 w-3.5" />
              Setup 8 AM / 9 AM Auto-Mail
            </Link>
          </section>
        </div>
      </div>

      <ProfileCommunityQuestions onProfileSynced={onProfileSynced} />
    </div>
  );
}

