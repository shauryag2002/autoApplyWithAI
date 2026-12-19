"use client";

import { FileText, Globe, User } from "lucide-react";
import type { ProfileFormState } from "./profileFormTypes";

interface ProfileBasicSectionProps {
  form: ProfileFormState;
  email: string;
  errors?: Record<string, string>;
  onChange: <K extends keyof ProfileFormState>(
    key: K,
    value: ProfileFormState[K]
  ) => void;
}

export function ProfileBasicSection({
  form,
  email,
  errors = {},
  onChange,
}: ProfileBasicSectionProps) {
  return (
    <section className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-4">
      <div className="flex items-center gap-2 border-b border-zinc-800 pb-3">
        <User className="h-4 w-4 text-emerald-400" />
        <h2 className="text-sm font-semibold text-zinc-100">
          Candidate Details & Resume Links
        </h2>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-zinc-300">
            Full Name <span className="text-red-400">*</span>
          </label>
          <input
            type="text"
            value={form.fullName}
            onChange={(e) => onChange("fullName", e.target.value)}
            placeholder="Shaurya Gupta"
            className={`w-full rounded-lg border bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none ${
              errors.fullName
                ? "border-red-500 focus:border-red-400"
                : "border-zinc-800 focus:border-emerald-500"
            }`}
          />
          {errors.fullName ? (
            <p className="text-[11px] font-medium text-red-400">
              {errors.fullName}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-zinc-300">
            Account Email
          </label>
          <input
            type="email"
            value={email}
            disabled
            className="w-full rounded-lg border border-zinc-800/70 bg-zinc-950/50 px-3 py-2 text-xs text-zinc-400"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-zinc-300">
            Headline / Current Title
          </label>
          <input
            type="text"
            value={form.headline}
            onChange={(e) => onChange("headline", e.target.value)}
            placeholder="Full Stack Engineer | React, Next.js & Node.js"
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-zinc-300">
              Years of Exp
            </label>
            <input
              type="number"
              min="0"
              max="60"
              step="0.5"
              value={form.yearsOfExperience}
              onChange={(e) => onChange("yearsOfExperience", e.target.value)}
              placeholder="2"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-zinc-300">
              Phone
            </label>
            <input
              type="text"
              value={form.phone}
              onChange={(e) => onChange("phone", e.target.value)}
              placeholder="+91-98..."
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="space-y-1.5 sm:col-span-2">
          <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-300">
            <FileText className="h-3.5 w-3.5 text-emerald-400" />
            Google Drive Resume Link <span className="text-red-400">*</span>
          </label>
          <input
            type="url"
            value={form.resumeDriveUrl}
            onChange={(e) => onChange("resumeDriveUrl", e.target.value)}
            placeholder="https://drive.google.com/file/d/<ID>/view or /drive/folders/<ID>"
            className={`w-full rounded-lg border bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none ${
              errors.resumeDriveUrl
                ? "border-red-500 focus:border-red-400"
                : "border-zinc-800 focus:border-emerald-500"
            }`}
          />
          {errors.resumeDriveUrl ? (
            <p className="text-[11px] font-medium text-red-400">
              {errors.resumeDriveUrl}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-zinc-300">
            Resume PDF Filename
          </label>
          <input
            type="text"
            value={form.resumeFileName}
            onChange={(e) => onChange("resumeFileName", e.target.value)}
            placeholder="my_resume.pdf"
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>
      </div>
      <p className="-mt-2 text-[11px] text-zinc-500">
        Set Drive sharing to &ldquo;Anyone with the link&rdquo; so AI autofill and Gemini scheduled drafts can locate and attach the exact PDF by filename and File ID.
      </p>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1.5">
          <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-300">
            <Globe className="h-3.5 w-3.5 text-zinc-400" />
            Portfolio URL
          </label>
          <input
            type="url"
            value={form.portfolioUrl}
            onChange={(e) => onChange("portfolioUrl", e.target.value)}
            placeholder="https://yourportfolio.dev"
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-zinc-300">
            GitHub URL
          </label>
          <input
            type="url"
            value={form.githubUrl}
            onChange={(e) => onChange("githubUrl", e.target.value)}
            placeholder="https://github.com/username"
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-zinc-300">
            LinkedIn URL
          </label>
          <input
            type="url"
            value={form.linkedinUrl}
            onChange={(e) => onChange("linkedinUrl", e.target.value)}
            placeholder="https://linkedin.com/in/username"
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-zinc-300">
            LeetCode / Coding URL
          </label>
          <input
            type="url"
            value={form.leetcodeUrl}
            onChange={(e) => onChange("leetcodeUrl", e.target.value)}
            placeholder="https://leetcode.com/u/username"
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>
      </div>
    </section>
  );
}

