import type {
  EmailTone,
  ScreeningAnswerItem,
  SkillExperienceItem,
  UserProfileDto,
  WorkMode,
} from "@repo/shared";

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
  currentSalary: string;
  noticePeriod: string;
  currentLocation: string;
  preferredLocations: string[];
  willingToRelocate: boolean;
  remoteOnly: boolean;
  workMode: WorkMode;
  workAuthorization: string;
  educationSummary: string;
  resumeDriveUrl: string;
  resumeFileName: string;
  resumeText: string;
  portfolioUrl: string;
  githubUrl: string;
  linkedinUrl: string;
  leetcodeUrl: string;
  skillExperiences: SkillExperienceItem[];
  screeningAnswers: ScreeningAnswerItem[];
  aiFallbackEnabled: boolean;
  skipKeywords: string[];
  skipCompanies: string[];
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
    currentSalary: profile.currentSalary ?? "",
    noticePeriod: profile.noticePeriod ?? "",
    currentLocation: profile.currentLocation ?? "",
    preferredLocations: profile.preferredLocations,
    willingToRelocate: profile.willingToRelocate ?? true,
    remoteOnly: profile.remoteOnly,
    workMode: profile.workMode ?? (profile.remoteOnly ? "remote" : "any"),
    workAuthorization: profile.workAuthorization ?? "",
    educationSummary: profile.educationSummary ?? "",
    resumeDriveUrl: profile.resumeDriveUrl ?? "",
    resumeFileName: profile.resumeFileName ?? "",
    resumeText: profile.resumeText ?? "",
    portfolioUrl: profile.portfolioUrl ?? "",
    githubUrl: profile.githubUrl ?? "",
    linkedinUrl: profile.linkedinUrl ?? "",
    leetcodeUrl: profile.leetcodeUrl ?? "",
    skillExperiences: profile.skillExperiences ?? [],
    screeningAnswers: profile.screeningAnswers ?? [],
    aiFallbackEnabled: profile.aiFallbackEnabled ?? false,
    skipKeywords: profile.skipKeywords ?? [],
    skipCompanies: profile.skipCompanies ?? [],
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
