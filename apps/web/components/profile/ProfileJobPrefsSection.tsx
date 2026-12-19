"use client";

import type { WorkMode } from "@repo/shared";
import { Target } from "lucide-react";
import { TagListInput } from "../ui/TagListInput";
import type { ProfileFormState } from "./profileFormTypes";

interface ProfileJobPrefsSectionProps {
  form: ProfileFormState;
  errors?: Record<string, string>;
  onChange: <K extends keyof ProfileFormState>(
    key: K,
    value: ProfileFormState[K]
  ) => void;
}

export function ProfileJobPrefsSection({
  form,
  errors = {},
  onChange,
}: ProfileJobPrefsSectionProps) {
  return (
    <section
      id="tour-preferences"
      className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-5"
    >
      <div className="flex items-center gap-2 border-b border-zinc-800 pb-3">
        <Target className="h-4 w-4 text-emerald-400" />
        <h2 className="text-sm font-semibold text-zinc-100">
          Job Search Preferences & Sources
        </h2>
      </div>

      <TagListInput
        label="Target Job Roles"
        values={form.targetRoles}
        onChange={(next) => onChange("targetRoles", next)}
        required
        error={errors.targetRoles}
        placeholder="e.g. Frontend Developer, Full Stack Developer"
        suggestions={[
          "Frontend Developer",
          "Full Stack Developer",
          "React / Next.js Engineer",
          "Software Engineer",
        ]}
      />

      <TagListInput
        label="Core Technical Skills"
        values={form.skills}
        onChange={(next) => onChange("skills", next)}
        required
        error={errors.skills}
        placeholder="e.g. TypeScript, Next.js, NestJS, MongoDB"
        suggestions={["TypeScript", "React", "Next.js", "Node.js", "NestJS", "MongoDB"]}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-zinc-300">
            Expected Salary / CTC <span className="text-red-400">*</span>
          </label>
          <input
            type="text"
            value={form.expectedSalary}
            onChange={(e) => onChange("expectedSalary", e.target.value)}
            placeholder="e.g. 6-15 LPA or $90k"
            className={`w-full rounded-lg border bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none ${
              errors.expectedSalary
                ? "border-red-500 focus:border-red-400"
                : "border-zinc-800 focus:border-emerald-500"
            }`}
          />
          {errors.expectedSalary ? (
            <p className="text-[11px] font-medium text-red-400">
              {errors.expectedSalary}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-zinc-300">
            Work Mode Preference
          </label>
          <select
            value={form.workMode}
            onChange={(e) => {
              const mode = e.target.value as WorkMode;
              onChange("workMode", mode);
              onChange("remoteOnly", mode === "remote");
            }}
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
          >
            <option value="any">Any (Onsite / Hybrid / Remote)</option>
            <option value="onsite">Onsite only</option>
            <option value="hybrid">Hybrid</option>
            <option value="remote">Remote only</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-zinc-300">
            Current Salary / CTC
          </label>
          <input
            type="text"
            value={form.currentSalary}
            onChange={(e) => onChange("currentSalary", e.target.value)}
            placeholder="e.g. 4.11 LPA"
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-zinc-300">
            Notice Period
          </label>
          <input
            type="text"
            value={form.noticePeriod}
            onChange={(e) => onChange("noticePeriod", e.target.value)}
            placeholder="e.g. Immediate or 15 days"
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-zinc-300">
            Current City / Location
          </label>
          <input
            type="text"
            value={form.currentLocation}
            onChange={(e) => onChange("currentLocation", e.target.value)}
            placeholder="e.g. New Delhi, India"
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="space-y-1.5 sm:col-span-2">
          <label className="block text-xs font-medium text-zinc-300">
            Education &amp; Degree Summary
          </label>
          <input
            type="text"
            value={form.educationSummary}
            onChange={(e) => onChange("educationSummary", e.target.value)}
            placeholder="e.g. B.Tech CSE, GGSIPU (2024), CGPA 8.2/10"
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div className="flex items-end pb-1">
          <label className="inline-flex w-full cursor-pointer items-center gap-2.5 rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2 text-xs text-zinc-200">
            <input
              type="checkbox"
              checked={form.willingToRelocate}
              onChange={(e) => onChange("willingToRelocate", e.target.checked)}
              className="h-4 w-4 rounded border-zinc-700 bg-zinc-900 text-emerald-500 focus:ring-emerald-500"
            />
            <span>Willing to relocate</span>
          </label>
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-zinc-300">
          Work Authorization
        </label>
        <input
          type="text"
          value={form.workAuthorization}
          onChange={(e) => onChange("workAuthorization", e.target.value)}
          placeholder="e.g. Authorized to work without sponsorship"
          className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-zinc-300">
            Experience Summary (for email opener)
          </label>
          <input
            type="text"
            value={form.experienceSummary}
            onChange={(e) => onChange("experienceSummary", e.target.value)}
            placeholder="e.g. 2 yrs as Software Engineer at Acme Corp"
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-zinc-300">
            Availability / Relocation Note
          </label>
          <input
            type="text"
            value={form.availabilityNote}
            onChange={(e) => onChange("availabilityNote", e.target.value)}
            placeholder="e.g. Immediate joiner, open to relocating anywhere in India"
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>
      </div>

      <TagListInput
        label="Preferred Locations"
        values={form.preferredLocations}
        onChange={(next) => onChange("preferredLocations", next)}
        placeholder="e.g. Bangalore, Delhi NCR, Remote"
        suggestions={["Remote", "Bangalore", "Delhi NCR", "Mumbai", "Pune"]}
      />

      <TagListInput
        label="Telegram Job Channels"
        values={form.telegramChannels}
        onChange={(next) => onChange("telegramChannels", next)}
        placeholder="https://t.me/merntech"
        helperText="Active Telegram job posting channels to prioritize when sourcing fresh roles."
        suggestions={["https://t.me/merntech", "https://t.me/internfreak"]}
      />

      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-zinc-300">
          Key Resume / Project Highlights (one per line){" "}
          <span className="text-red-400">*</span>
        </label>
        <textarea
          rows={3}
          value={form.highlightsText}
          onChange={(e) => onChange("highlightsText", e.target.value)}
          placeholder="Built full-stack SaaS serving 700+ concurrent users&#10;40+ merged open-source PRs across TypeScript repositories"
          className={`w-full rounded-lg border bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none ${
            errors.highlights
              ? "border-red-500 focus:border-red-400"
              : "border-zinc-800 focus:border-emerald-500"
          }`}
        />
        {errors.highlights ? (
          <p className="text-[11px] font-medium text-red-400">
            {errors.highlights}
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-zinc-300">
          Additional Instructions / Personal Pitch Notes
        </label>
        <textarea
          rows={3}
          value={form.additionalInfo}
          onChange={(e) => onChange("additionalInfo", e.target.value)}
          placeholder="Anything else the AI should mention or filter for (notice period, availability, Visa status, preferred startup stage, etc.)"
          className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
        />
      </div>
    </section>
  );
}

