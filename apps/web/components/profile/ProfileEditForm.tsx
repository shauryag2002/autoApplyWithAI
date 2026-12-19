"use client";

import {
  getProfileReadiness,
  type AutofillResumeRequest,
  type AutofillResumeResponse,
  type AutofillResumeResult,
  type UpdateProfileInput,
  type UserProfileDto,
} from "@repo/shared";
import { AlertCircle, Save, Sparkles, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { ProfileAiSettingsSection } from "./ProfileAiSettingsSection";
import { ProfileBasicSection } from "./ProfileBasicSection";
import {
  profileToFormState,
  type ProfileFormState,
} from "./profileFormTypes";
import { ProfileJobPrefsSection } from "./ProfileJobPrefsSection";
import { ProfileScreeningSection } from "./ProfileScreeningSection";
import { ResumeAutofillModal } from "./ResumeAutofillModal";

interface ProfileEditFormProps {
  profile: UserProfileDto;
  saving: boolean;
  autofilling: boolean;
  requiresUserApiKey: boolean;
  autofillError: string | null;
  onClearError: () => void;
  onSave: (input: UpdateProfileInput) => Promise<UserProfileDto | null>;
  onAutofill: (
    req: AutofillResumeRequest
  ) => Promise<AutofillResumeResponse | null>;
  onCancel: () => void;
}

export function ProfileEditForm({
  profile,
  saving,
  autofilling,
  requiresUserApiKey,
  autofillError,
  onClearError,
  onSave,
  onAutofill,
  onCancel,
}: ProfileEditFormProps) {
  const [form, setForm] = useState<ProfileFormState>(() =>
    profileToFormState(profile)
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [autofillNotice, setAutofillNotice] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [validationBanner, setValidationBanner] = useState<string | null>(null);

  const handleFieldChange = <K extends keyof ProfileFormState>(
    key: K,
    value: ProfileFormState[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    const errorKey =
      key === "highlightsText" || key === "experienceSummary" || key === "additionalInfo"
        ? "highlights"
        : String(key);
    setFieldErrors((prev) => {
      if (!prev[errorKey]) return prev;
      const next = { ...prev };
      delete next[errorKey];
      return next;
    });
    setValidationBanner(null);
  };

  const handleApplyParsed = (
    parsed: AutofillResumeResult,
    driveUrlUsed?: string,
    inlineKeyUsed?: string,
    fileNameUsed?: string
  ) => {
    setForm((prev) => ({
      ...prev,
      fullName: parsed.fullName || prev.fullName,
      phone: parsed.phone || prev.phone,
      headline: parsed.headline || prev.headline,
      targetRoles: parsed.targetRoles.length
        ? parsed.targetRoles
        : prev.targetRoles,
      yearsOfExperience:
        parsed.yearsOfExperience !== null &&
          parsed.yearsOfExperience !== undefined
          ? String(parsed.yearsOfExperience)
          : prev.yearsOfExperience,
      experienceSummary: parsed.experienceSummary || prev.experienceSummary,
      availabilityNote: parsed.availabilityNote || prev.availabilityNote,
      skills: parsed.skills.length ? parsed.skills : prev.skills,
      highlightsText: parsed.highlights.length
        ? parsed.highlights.join("\n")
        : prev.highlightsText,
      expectedSalary: parsed.expectedSalary || prev.expectedSalary,
      currentSalary: parsed.currentSalary || prev.currentSalary,
      noticePeriod: parsed.noticePeriod || prev.noticePeriod,
      currentLocation: parsed.currentLocation || prev.currentLocation,
      preferredLocations: parsed.preferredLocations.length
        ? parsed.preferredLocations
        : prev.preferredLocations,
      educationSummary: parsed.educationSummary || prev.educationSummary,
      portfolioUrl: parsed.portfolioUrl || prev.portfolioUrl,
      githubUrl: parsed.githubUrl || prev.githubUrl,
      linkedinUrl: parsed.linkedinUrl || prev.linkedinUrl,
      leetcodeUrl: parsed.leetcodeUrl || prev.leetcodeUrl,
      additionalInfo: parsed.additionalInfo || prev.additionalInfo,
      resumeText: parsed.resumeText || prev.resumeText,
      skillExperiences:
        parsed.skillExperiences && parsed.skillExperiences.length > 0
          ? parsed.skillExperiences
          : prev.skillExperiences,
      resumeDriveUrl: driveUrlUsed || prev.resumeDriveUrl,
      resumeFileName: fileNameUsed || prev.resumeFileName,
      geminiApiKey: inlineKeyUsed || prev.geminiApiKey,
      clearGeminiApiKey: false,
    }));
    setAutofillNotice(
      "Resume fields extracted! Review the pre-filled values below and click Save Changes."
    );
    setFieldErrors({});
    setValidationBanner(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const highlightsList = form.highlightsText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

    const readiness = getProfileReadiness({
      fullName: form.fullName,
      targetRoles: form.targetRoles,
      skills: form.skills,
      expectedSalary: form.expectedSalary,
      resumeDriveUrl: form.resumeDriveUrl,
      highlights: highlightsList,
      experienceSummary: form.experienceSummary,
      additionalInfo: form.additionalInfo,
    });

    if (!readiness.ready) {
      const nextErrors: Record<string, string> = {};
      for (const item of readiness.missing) {
        nextErrors[item.field] = `Please fill in ${item.label}.`;
      }
      setFieldErrors(nextErrors);
      setValidationBanner(
        `Please fill in the required fields before saving: ${readiness.missing
          .map((item) => item.label)
          .join(", ")}.`
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    setFieldErrors({});
    setValidationBanner(null);

    const expNum = form.yearsOfExperience.trim()
      ? Number(form.yearsOfExperience)
      : null;

    const payload: UpdateProfileInput = {
      fullName: form.fullName || null,
      phone: form.phone || null,
      headline: form.headline || null,
      targetRoles: form.targetRoles,
      yearsOfExperience: Number.isFinite(expNum) ? expNum : null,
      skills: form.skills,
      highlights: highlightsList,
      expectedSalary: form.expectedSalary || null,
      currentSalary: form.currentSalary || null,
      noticePeriod: form.noticePeriod || null,
      currentLocation: form.currentLocation || null,
      preferredLocations: form.preferredLocations,
      willingToRelocate: form.willingToRelocate,
      remoteOnly: form.workMode === "remote" || form.remoteOnly,
      workMode: form.workMode,
      workAuthorization: form.workAuthorization || null,
      educationSummary: form.educationSummary || null,
      resumeDriveUrl: form.resumeDriveUrl,
      resumeFileName: form.resumeFileName || null,
      resumeText: form.resumeText || null,
      portfolioUrl: form.portfolioUrl,
      githubUrl: form.githubUrl,
      linkedinUrl: form.linkedinUrl,
      leetcodeUrl: form.leetcodeUrl,
      availabilityNote: form.availabilityNote || null,
      experienceSummary: form.experienceSummary || null,
      skillExperiences: form.skillExperiences,
      screeningAnswers: form.screeningAnswers,
      aiFallbackEnabled: form.aiFallbackEnabled,
      skipKeywords: form.skipKeywords,
      skipCompanies: form.skipCompanies,
      telegramChannels: form.telegramChannels,
      emailTone: form.emailTone,
      dailyLimit: form.dailyLimit,
      scheduleHour: form.scheduleHour,
      timezone: form.timezone,
      additionalInfo: form.additionalInfo || null,
      customSystemPrompt: form.customSystemPrompt || null,
      ...(form.geminiApiKey.trim()
        ? { geminiApiKey: form.geminiApiKey.trim() }
        : {}),
      ...(form.clearGeminiApiKey ? { clearGeminiApiKey: true } : {}),
    };

    const updated = await onSave(payload);
    if (updated) {
      onCancel();
    }
  };

  return (
    <>
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-950/20 px-4 py-3">
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-emerald-300">
              Editing Profile
            </p>
            <p className="text-[11px] text-zinc-400">
              Save time by parsing your resume PDF or Drive link with AI.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              id="tour-autofill-btn"
              type="button"
              onClick={() => {
                onClearError();
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/25"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Autofill with Resume (with AI)
            </button>

            <button
              type="button"
              onClick={onCancel}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
            >
              <X className="h-3.5 w-3.5" />
              Cancel
            </button>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </div>

        {autofillNotice ? (
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/30 px-4 py-2.5 text-xs text-emerald-300">
            {autofillNotice}
          </div>
        ) : null}

        {validationBanner ? (
          <div className="flex items-start gap-2 rounded-lg border border-red-500/40 bg-red-950/40 px-4 py-3 text-xs text-red-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <span>{validationBanner}</span>
          </div>
        ) : null}

        <ProfileBasicSection
          form={form}
          email={profile.email}
          errors={fieldErrors}
          onChange={handleFieldChange}
        />

        <ProfileJobPrefsSection
          form={form}
          errors={fieldErrors}
          onChange={handleFieldChange}
        />

        <ProfileScreeningSection
          form={form}
          email={profile.email}
          onChange={handleFieldChange}
        />

        <ProfileAiSettingsSection
          form={form}
          profile={profile}
          requiresUserApiKey={requiresUserApiKey}
          onChange={handleFieldChange}
        />

        {validationBanner ? (
          <div className="flex items-start gap-2 rounded-lg border border-red-500/40 bg-red-950/40 px-4 py-3 text-xs text-red-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <span>{validationBanner}</span>
          </div>
        ) : null}

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-zinc-700 px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? "Saving..." : "Save Profile"}
          </button>
        </div>
      </form>

      <ResumeAutofillModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        initialDriveUrl={form.resumeDriveUrl}
        requiresUserApiKey={requiresUserApiKey}
        autofilling={autofilling}
        externalError={autofillError}
        onAutofill={onAutofill}
        onApplyParsed={handleApplyParsed}
      />
    </>
  );
}

