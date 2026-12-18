import type { EmailTone, UserProfileDto, WorkMode } from "@repo/shared";

export interface ProfileFormState {
  fullName: string;
  phone: string;
  headline: string;
  targetRoles: string[];
  yearsOfExperience: string;
  experienceSummary: string;
  availabilityNote: string;
  skills: string[];
  highlightsText: string;
  expectedSalary: string;
  preferredLocations: string[];
  remoteOnly: boolean;
  workMode: WorkMode;
  resumeDriveUrl: string;
  resumeFileName: string;
  portfolioUrl: string;
  githubUrl: string;
  linkedinUrl: string;
  leetcodeUrl: string;
  telegramChannels: string[];
  emailTone: EmailTone;
  dailyLimit: number;
  scheduleHour: number;
  timezone: string;
  additionalInfo: string;
  customSystemPrompt: string;
  geminiApiKey: string;
  clearGeminiApiKey: boolean;
}

export function profileToFormState(profile: UserProfileDto): ProfileFormState {
  return {
    fullName: profile.fullName ?? "",
    phone: profile.phone ?? "",
    headline: profile.headline ?? "",
    targetRoles: profile.targetRoles,
    yearsOfExperience:
      profile.yearsOfExperience !== null &&
        profile.yearsOfExperience !== undefined
        ? String(profile.yearsOfExperience)
        : "",
    experienceSummary: profile.experienceSummary ?? "",
    availabilityNote: profile.availabilityNote ?? "",
    skills: profile.skills,
    highlightsText: profile.highlights.join("\n"),
    expectedSalary: profile.expectedSalary ?? "",
    preferredLocations: profile.preferredLocations,
    remoteOnly: profile.remoteOnly,
    workMode: profile.workMode ?? (profile.remoteOnly ? "remote" : "any"),
    resumeDriveUrl: profile.resumeDriveUrl ?? "",
    resumeFileName: profile.resumeFileName ?? "",
    portfolioUrl: profile.portfolioUrl ?? "",
    githubUrl: profile.githubUrl ?? "",
    linkedinUrl: profile.linkedinUrl ?? "",
    leetcodeUrl: profile.leetcodeUrl ?? "",
    telegramChannels: profile.telegramChannels,
    emailTone: profile.emailTone,
    dailyLimit: profile.dailyLimit,
    scheduleHour: profile.scheduleHour,
    timezone: profile.timezone,
    additionalInfo: profile.additionalInfo ?? "",
    customSystemPrompt: profile.customSystemPrompt ?? "",
    geminiApiKey: "",
    clearGeminiApiKey: false,
  };
}

