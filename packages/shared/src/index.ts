import { z } from "zod";
import {
  ScreeningAnswerItemSchema,
  SkillExperienceItemSchema,
} from "./screening";

export * from "./screening";

export const JobSourceSchema = z.enum(["instahyre", "naukri", "wellfound", "uplers"]);
export type JobSource = z.infer<typeof JobSourceSchema>;

export const SavedJobStatusSchema = z.enum(["PENDING", "APPLIED", "ARCHIVED"]);
export type SavedJobStatus = z.infer<typeof SavedJobStatusSchema>;

export const EmailSchema = z.string().trim().email().toLowerCase();

export const CreateSavedJobSchema = z.object({
  source: JobSourceSchema.default("instahyre"),
  title: z.string().trim().min(1).max(300),
  company: z.string().trim().min(1).max(200),
  location: z.string().trim().max(200).optional(),
  jobUrl: z.string().trim().url().optional(),
  externalUrl: z.string().trim().url(),
  description: z.string().trim().max(15000).optional(),
  hrEmails: z.array(EmailSchema).max(50).default([]),
  notes: z.string().trim().max(2000).optional(),
});
export type CreateSavedJobInput = z.infer<typeof CreateSavedJobSchema>;

export const UpdateSavedJobSchema = z.object({
  status: SavedJobStatusSchema.optional(),
  hrEmails: z.array(EmailSchema).max(50).optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});
export type UpdateSavedJobInput = z.infer<typeof UpdateSavedJobSchema>;

export const SavedJobQuerySchema = z.object({
  status: SavedJobStatusSchema.optional(),
  source: JobSourceSchema.optional(),
  search: z.string().trim().max(200).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(12),
});
export type SavedJobQueryInput = z.infer<typeof SavedJobQuerySchema>;

export const GoogleAuthSchema = z
  .object({
    idToken: z.string().trim().min(1).optional(),
    accessToken: z.string().trim().min(1).optional(),
  })
  .refine((data) => Boolean(data.idToken || data.accessToken), {
    message: "Either idToken or accessToken must be provided",
  });
export type GoogleAuthInput = z.infer<typeof GoogleAuthSchema>;

export const AuthUserSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  name: z.string().nullable().optional(),
  avatarUrl: z.string().nullable().optional(),
});
export type AuthUser = z.infer<typeof AuthUserSchema>;

export const AuthResponseSchema = z.object({
  accessToken: z.string(),
  user: AuthUserSchema,
});
export type AuthResponse = z.infer<typeof AuthResponseSchema>;

export const SavedJobSchema = z.object({
  id: z.string(),
  userId: z.string(),
  source: z.string(),
  title: z.string(),
  company: z.string(),
  location: z.string().nullable().optional(),
  jobUrl: z.string().nullable().optional(),
  externalUrl: z.string(),
  description: z.string().nullable().optional(),
  hrEmails: z.array(z.string()),
  status: SavedJobStatusSchema,
  notes: z.string().nullable().optional(),
  savedAt: z.string(),
  appliedAt: z.string().nullable().optional(),
  updatedAt: z.string(),
});
export type SavedJobDto = z.infer<typeof SavedJobSchema>;

export const EmailToneSchema = z.enum(["professional", "concise", "enthusiastic"]);
export type EmailTone = z.infer<typeof EmailToneSchema>;

export const WorkModeSchema = z.enum(["onsite", "remote", "hybrid", "any"]);
export type WorkMode = z.infer<typeof WorkModeSchema>;

export const GeminiKeyStatusSchema = z.enum(["NONE", "ACTIVE", "EXHAUSTED", "INVALID"]);
export type GeminiKeyStatus = z.infer<typeof GeminiKeyStatusSchema>;

const OptionalUrlSchema = z
  .string()
  .trim()
  .url("Must be a valid URL")
  .or(z.literal(""))
  .nullable()
  .optional();

export const UserProfileSchema = z.object({
  id: z.string(),
  userId: z.string(),
  fullName: z.string().nullable().optional(),
  email: z.string(),
  phone: z.string().nullable().optional(),
  headline: z.string().nullable().optional(),
  targetRoles: z.array(z.string()),
  yearsOfExperience: z.number().nullable().optional(),
  skills: z.array(z.string()),
  highlights: z.array(z.string()),
  expectedSalary: z.string().nullable().optional(),
  currentSalary: z.string().nullable().optional(),
  noticePeriod: z.string().nullable().optional(),
  currentLocation: z.string().nullable().optional(),
  preferredLocations: z.array(z.string()),
  willingToRelocate: z.boolean().default(true),
  remoteOnly: z.boolean(),
  workMode: WorkModeSchema.default("any"),
  workAuthorization: z.string().nullable().optional(),
  educationSummary: z.string().nullable().optional(),
  resumeDriveUrl: z.string().nullable().optional(),
  resumeFileName: z.string().nullable().optional(),
  resumeText: z.string().nullable().optional(),
  portfolioUrl: z.string().nullable().optional(),
  githubUrl: z.string().nullable().optional(),
  linkedinUrl: z.string().nullable().optional(),
  leetcodeUrl: z.string().nullable().optional(),
  availabilityNote: z.string().nullable().optional(),
  experienceSummary: z.string().nullable().optional(),
  skillExperiences: z.array(SkillExperienceItemSchema).default([]),
  screeningAnswers: z.array(ScreeningAnswerItemSchema).default([]),
  aiFallbackEnabled: z.boolean().default(false),
  skipKeywords: z.array(z.string()).default([]),
  skipCompanies: z.array(z.string()).default([]),
  telegramChannels: z.array(z.string()),
  emailTone: EmailToneSchema,
  dailyLimit: z.number().int().min(1).max(100),
  scheduleHour: z.number().int().min(0).max(23),
  timezone: z.string(),
  additionalInfo: z.string().nullable().optional(),
  customSystemPrompt: z.string().nullable().optional(),
  hasGeminiApiKey: z.boolean(),
  geminiApiKeyMasked: z.string().nullable().optional(),
  geminiKeyStatus: GeminiKeyStatusSchema,
  geminiKeyAvailableInDb: z.boolean(),
  requiresUserApiKey: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type UserProfileDto = z.infer<typeof UserProfileSchema>;

export const UpdateProfileSchema = z.object({
  fullName: z.string().trim().max(120).nullable().optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  headline: z.string().trim().max(200).nullable().optional(),
  targetRoles: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
  yearsOfExperience: z.number().min(0).max(60).nullable().optional(),
  skills: z.array(z.string().trim().min(1).max(60)).max(50).optional(),
  highlights: z.array(z.string().trim().min(1).max(400)).max(15).optional(),
  expectedSalary: z.string().trim().max(80).nullable().optional(),
  currentSalary: z.string().trim().max(80).nullable().optional(),
  noticePeriod: z.string().trim().max(80).nullable().optional(),
  currentLocation: z.string().trim().max(120).nullable().optional(),
  preferredLocations: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
  willingToRelocate: z.boolean().optional(),
  remoteOnly: z.boolean().optional(),
  workMode: WorkModeSchema.optional(),
  workAuthorization: z.string().trim().max(160).nullable().optional(),
  educationSummary: z.string().trim().max(300).nullable().optional(),
  resumeDriveUrl: OptionalUrlSchema,
  resumeFileName: z.string().trim().max(160).nullable().optional(),
  resumeText: z.string().trim().max(15000).nullable().optional(),
  portfolioUrl: OptionalUrlSchema,
  githubUrl: OptionalUrlSchema,
  linkedinUrl: OptionalUrlSchema,
  leetcodeUrl: OptionalUrlSchema,
  availabilityNote: z.string().trim().max(300).nullable().optional(),
  experienceSummary: z.string().trim().max(500).nullable().optional(),
  skillExperiences: z.array(SkillExperienceItemSchema).max(50).optional(),
  screeningAnswers: z.array(ScreeningAnswerItemSchema).max(100).optional(),
  aiFallbackEnabled: z.boolean().optional(),
  skipKeywords: z.array(z.string().trim().min(1).max(80)).max(50).optional(),
  skipCompanies: z.array(z.string().trim().min(1).max(120)).max(50).optional(),
  telegramChannels: z.array(z.string().trim().min(1).max(120)).max(30).optional(),
  emailTone: EmailToneSchema.optional(),
  dailyLimit: z.number().int().min(1).max(100).optional(),
  scheduleHour: z.number().int().min(0).max(23).optional(),
  timezone: z.string().trim().min(1).max(80).optional(),
  additionalInfo: z.string().trim().max(4000).nullable().optional(),
  customSystemPrompt: z.string().trim().max(6000).nullable().optional(),
  geminiApiKey: z.string().trim().min(10).max(250).optional(),
  clearGeminiApiKey: z.boolean().optional(),
});
export type UpdateProfileInput = z.infer<typeof UpdateProfileSchema>;

export const AutofillResumeRequestSchema = z
  .object({
    pdfBase64: z.string().min(20).optional(),
    fileName: z.string().trim().max(200).optional(),
    resumeDriveUrl: z.string().trim().url("Enter a valid Google Drive URL").optional(),
    geminiApiKey: z.string().trim().min(10).max(250).optional(),
  })
  .refine((data) => Boolean(data.pdfBase64 || data.resumeDriveUrl), {
    message: "Provide a PDF file or a Google Drive resume link.",
  });
export type AutofillResumeRequest = z.infer<typeof AutofillResumeRequestSchema>;

export const AutofillResumeResultSchema = z.object({
  fullName: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  headline: z.string().nullable().optional(),
  targetRoles: z.array(z.string()).default([]),
  yearsOfExperience: z.number().min(0).max(60).nullable().optional(),
  skills: z.array(z.string()).default([]),
  highlights: z.array(z.string()).default([]),
  expectedSalary: z.string().nullable().optional(),
  currentSalary: z.string().nullable().optional(),
  noticePeriod: z.string().nullable().optional(),
  currentLocation: z.string().nullable().optional(),
  preferredLocations: z.array(z.string()).default([]),
  educationSummary: z.string().nullable().optional(),
  portfolioUrl: z.string().nullable().optional(),
  githubUrl: z.string().nullable().optional(),
  linkedinUrl: z.string().nullable().optional(),
  leetcodeUrl: z.string().nullable().optional(),
  experienceSummary: z.string().nullable().optional(),
  availabilityNote: z.string().nullable().optional(),
  additionalInfo: z.string().nullable().optional(),
  resumeText: z.string().nullable().optional(),
  skillExperiences: z.array(SkillExperienceItemSchema).default([]),
});
export type AutofillResumeResult = z.infer<typeof AutofillResumeResultSchema>;

export const AnswerQuestionRequestSchema = z.object({
  question: z.string().trim().min(1).max(1000),
  options: z.array(z.string().trim().min(1).max(200)).max(30).optional(),
  jobTitle: z.string().trim().max(200).optional(),
  company: z.string().trim().max(200).optional(),
});
export type AnswerQuestionRequest = z.infer<typeof AnswerQuestionRequestSchema>;

export interface AnswerQuestionResponse {
  matched: boolean;
  answer: string | null;
  source: "skill" | "profile" | "golden_qa" | "option" | "ai" | "none";
  matchedRule?: string;
}

export interface AutofillResumeResponse {
  parsed: AutofillResumeResult;
  usedUserKey: boolean;
  geminiKeyAvailableInDb: boolean;
  requiresUserApiKey: boolean;
}

export function buildOutreachSystemPrompt(input: {
  fullName?: string | null;
  headline?: string | null;
  targetRoles?: string[];
  yearsOfExperience?: number | null;
  skills?: string[];
  highlights?: string[];
  expectedSalary?: string | null;
  preferredLocations?: string[];
  remoteOnly?: boolean;
  workMode?: WorkMode;
  resumeDriveUrl?: string | null;
  portfolioUrl?: string | null;
  githubUrl?: string | null;
  linkedinUrl?: string | null;
  leetcodeUrl?: string | null;
  telegramChannels?: string[];
  emailTone?: EmailTone;
  dailyLimit?: number;
  additionalInfo?: string | null;
}): string {
  const roles = input.targetRoles?.length ? input.targetRoles.join(", ") : "Software Engineer";
  const skills = input.skills?.length ? input.skills.join(", ") : "Not specified";
  const mode = input.workMode ?? (input.remoteOnly ? "remote" : "any");
  const locations =
    mode === "remote"
      ? "Remote only"
      : input.preferredLocations?.length
        ? `${input.preferredLocations.join(", ")} (${mode})`
        : mode === "any"
          ? "Flexible"
          : `${mode} — Flexible locations`;
  const channels = input.telegramChannels?.length
    ? input.telegramChannels.join(", ")
    : "https://t.me/merntech";

  return [
    `You are an AI job-sourcing and cold-outreach assistant for ${input.fullName || "the candidate"}.`,
    `Candidate Headline: ${input.headline || "Software Developer"} (${input.yearsOfExperience ?? 0} yrs experience).`,
    `Target Roles: ${roles}`,
    `Expected Salary: ${input.expectedSalary || "Negotiable / Market standard"}`,
    `Location Preference: ${locations}`,
    `Core Skills: ${skills}`,
    input.highlights?.length
      ? `Key Highlights:\n- ${input.highlights.join("\n- ")}`
      : undefined,
    `Search Sources: Web job boards and active Telegram job channels (${channels}).`,
    `Only select up to ${input.dailyLimit ?? 15} high-fit opportunities with verified recruiter/HR email addresses.`,
    `Tone: ${input.emailTone ?? "professional"}. Reference the candidate's resume (${input.resumeDriveUrl || "attached"}) and relevant links (Portfolio: ${input.portfolioUrl || "N/A"}, GitHub: ${input.githubUrl || "N/A"}, LinkedIn: ${input.linkedinUrl || "N/A"}, LeetCode: ${input.leetcodeUrl || "N/A"}).`,
    input.additionalInfo ? `Additional Candidate Notes: ${input.additionalInfo}` : undefined,
  ]
    .filter(Boolean)
    .join("\n");
}

export interface GoogleDriveResource {
  id: string;
  kind: "file" | "folder";
}

export function extractGoogleDriveResource(
  url?: string | null
): GoogleDriveResource | null {
  if (!url) return null;
  const trimmed = url.trim();
  const folderMatch = /drive\.google\.com\/drive\/(?:u\/\d+\/)?folders\/([a-zA-Z0-9_-]+)/.exec(
    trimmed
  );
  if (folderMatch?.[1]) {
    return { id: folderMatch[1], kind: "folder" };
  }
  const fileMatch = /\/file\/d\/([a-zA-Z0-9_-]+)/.exec(trimmed);
  if (fileMatch?.[1]) {
    return { id: fileMatch[1], kind: "file" };
  }
  const openMatch = /[?&]id=([a-zA-Z0-9_-]+)/.exec(trimmed);
  if (openMatch?.[1]) {
    return {
      id: openMatch[1],
      kind: trimmed.includes("/folders/") ? "folder" : "file",
    };
  }
  return null;
}

export function extractGoogleDriveFileId(url?: string | null): string | null {
  return extractGoogleDriveResource(url)?.id ?? null;
}

export interface ProfileReadinessItem {
  field: string;
  label: string;
}

export function getProfileReadiness(profile: {
  fullName?: string | null;
  targetRoles: string[];
  skills: string[];
  expectedSalary?: string | null;
  resumeDriveUrl?: string | null;
  highlights: string[];
  experienceSummary?: string | null;
  additionalInfo?: string | null;
}): {
  ready: boolean;
  missing: ProfileReadinessItem[];
} {
  const missing: ProfileReadinessItem[] = [];

  if (!profile.fullName?.trim()) {
    missing.push({ field: "fullName", label: "Full Name" });
  }
  if (!profile.targetRoles.length) {
    missing.push({ field: "targetRoles", label: "Target Job Roles" });
  }
  if (!profile.skills.length) {
    missing.push({ field: "skills", label: "Core Technical Skills" });
  }
  if (!profile.expectedSalary?.trim()) {
    missing.push({ field: "expectedSalary", label: "Expected Salary / CTC" });
  }
  if (!profile.resumeDriveUrl?.trim()) {
    missing.push({ field: "resumeDriveUrl", label: "Google Drive Resume Link" });
  } else if (!extractGoogleDriveResource(profile.resumeDriveUrl)) {
    missing.push({
      field: "resumeDriveUrl",
      label:
        "Valid Google Drive link (drive.google.com/file/d/<ID> or /drive/folders/<ID>)",
    });
  }
  if (
    profile.highlights.length === 0 &&
    !profile.experienceSummary?.trim() &&
    !profile.additionalInfo?.trim()
  ) {
    missing.push({
      field: "highlights",
      label: "Experience Summary, Key Project Highlights, or Additional Notes",
    });
  }

  return {
    ready: missing.length === 0,
    missing,
  };
}

export interface GeminiScheduledPromptOptions {
  openingCountLabel?: string;
  scheduleHour?: number;
  lookbackDays?: number;
  workMode?: WorkMode;
  platforms?: string[];
}

export const DEFAULT_JOB_PLATFORMS = [
  "Naukri",
  "Cutshort",
  "Instahyre",
  "Wellfound",
  "LinkedIn",
  "Hacker News / HNHiring",
  "Company Career Pages",
] as const;

export function buildGeminiScheduledPrompt(
  profile: UserProfileDto,
  options: GeminiScheduledPromptOptions = {}
): string {
  const openingCount = options.openingCountLabel?.trim() || String(profile.dailyLimit || 10);
  const workMode = options.workMode ?? profile.workMode ?? (profile.remoteOnly ? "remote" : "any");
  const workModeText = workMode === "any" ? "" : `${workMode} `;
  const locationsText =
    profile.preferredLocations.length > 0
      ? profile.preferredLocations.join(", ")
      : workMode === "remote"
        ? "Remote"
        : "India";
  const rolesText =
    profile.targetRoles.length > 0 ? profile.targetRoles.join(", ") : "Software Engineer";
  const skillsText =
    profile.skills.length > 0 ? profile.skills.join(", ") : "specified tech stack";
  const salaryText = profile.expectedSalary?.trim() || "competitive market compensation";
  const expText =
    profile.yearsOfExperience !== null && profile.yearsOfExperience !== undefined
      ? `${profile.yearsOfExperience} years experience`
      : "relevant experience";
  const lookbackDays = options.lookbackDays ?? 14;
  const scheduleHour = options.scheduleHour ?? profile.scheduleHour ?? 8;
  const scheduleHourFormatted = `${String(scheduleHour).padStart(2, "0")}:00`;
  const resumeName = profile.resumeFileName?.trim() || "resume.pdf";
  const driveResource = extractGoogleDriveResource(profile.resumeDriveUrl);
  const driveInfo = driveResource
    ? driveResource.kind === "folder"
      ? `\`${resumeName}\` from Google Drive folder ID \`${driveResource.id}\``
      : `\`${resumeName}\` (Google Drive file ID \`${driveResource.id}\`)`
    : `\`${resumeName}\` (${profile.resumeDriveUrl || "from Google Drive"})`;

  const platformsList = [
    ...(options.platforms?.length ? options.platforms : [...DEFAULT_JOB_PLATFORMS]),
    ...(profile.telegramChannels.length
      ? [`Telegram channels (${profile.telegramChannels.join(", ")})`]
      : []),
  ].join(", ");

  const contactParts = [
    profile.portfolioUrl ? `Portfolio ${profile.portfolioUrl}` : null,
    profile.githubUrl ? `GitHub ${profile.githubUrl}` : null,
    profile.linkedinUrl ? `LinkedIn ${profile.linkedinUrl}` : null,
    profile.leetcodeUrl ? `LeetCode ${profile.leetcodeUrl}` : null,
    profile.phone ? `Phone: ${profile.phone}` : null,
    profile.email ? `Email: ${profile.email}` : null,
  ].filter(Boolean);

  const highlightLines = profile.highlights.map((h) => `      - ${h}`);

  const lines: string[] = [
    `Schedule this task to run daily at ${scheduleHourFormatted} (${profile.timezone}).`,
    "",
    `Objective: Find ${openingCount} fresh, active ${workModeText}job openings in ${locationsText} (${salaryText}, ${expText}) specifically for ${rolesText} roles (skills: ${skillsText}) that have verified, active recruiter or HR email addresses, and create tailored Gmail application drafts with my resume PDF attached.`,
    "",
    "Functional Steps:",
    `1. Search my recent Gmail sent messages, drafts, and bounce notifications from the past ${lookbackDays} days to compile a list of companies and email addresses I have already contacted, ensuring no duplicate applications or previously bounced addresses are drafted.`,
    `2. Locate and download my resume file ${driveInfo} from my Google Drive to the local workspace so it can be attached directly to each Gmail draft.`,
    `3. Search the web and job platforms (${platformsList}) for active ${workModeText}job openings in ${locationsText} matching my ${rolesText} profile (${expText}; ${salaryText}) that explicitly state a recruiting or HR email address (\`hr@\`, \`careers@\`, \`jobs@\`, \`talent@\`, \`recruitment@\`, or a named recruiter's email).`,
    "4. Strictly verify each recipient email address before creating a draft:",
    "   - Browse the source job listing or official company careers page to confirm the email address appears verbatim as an active hiring contact.",
    "   - Verify that the email domain exactly matches the company's live primary website domain (reject mismatched or legacy domains such as `.net` when the company website is `.com`, and avoid unverified generic `info@` or `sales@` addresses unless explicitly instructed in the job post).",
    "   - Search the web for the exact email address to confirm it is publicly associated with the company's active recruitment, ensuring it will not bounce as 'email address not found'.",
    `5. For each verified ${workModeText}${rolesText} job opening, create a new ${profile.emailTone}, plain-text Gmail draft addressed to the verified email with \`${resumeName}\` attached:`,
    "   - Keep the email body concise, direct, and strictly plain text (no Markdown formatting such as `**` or `#`), with direct, clean URLs only. Never include Google redirect wrappers such as `https://www.google.com/url?q=...` or any tracking/redirect parameters—always write the raw destination URL directly and never copy wrapped redirect URLs from prior Gmail messages.",
    `   - Tailor the opening to the specific role, company, city/location, and ${skillsText} stack${profile.experienceSummary?.trim() ? `, highlighting ${profile.experienceSummary.trim()}` : profile.yearsOfExperience !== null && profile.yearsOfExperience !== undefined ? `, highlighting my ${profile.yearsOfExperience} years of experience` : ""}${profile.availabilityNote?.trim() ? `, and note: ${profile.availabilityNote.trim()}` : ""}.`,
  ];

  if (highlightLines.length > 0) {
    lines.push("   - Include my relevant shipped projects and achievements:");
    lines.push(...highlightLines);
  }

  if (profile.additionalInfo?.trim()) {
    lines.push(`   - Additional candidate context: ${profile.additionalInfo.trim()}`);
  }

  if (contactParts.length > 0) {
    lines.push(`   - Contact & Profiles: ${contactParts.join(" | ")}`);
  }

  lines.push("   - Do not mention AutoApply AI.");
  lines.push("");
  lines.push(
    `Final Deliverable: Present a summary table in chat with the clickable Gmail draft links (confirming \`${resumeName}\` is attached), company names, role titles, location, verified recipient email addresses, and source job URLs.`
  );

  return lines.join("\n");
}

export function buildGmailAppsScript(sendHour = 9): string {
  const safeHour = Math.min(23, Math.max(0, Math.floor(sendHour)));
  return `function sendAllDrafts() {
  var drafts = GmailApp.getDrafts();

  if (drafts.length === 0) {
    Logger.log("No drafts found.");
    return;
  }

  for (var i = 0; i < drafts.length; i++) {
    drafts[i].send();
    Utilities.sleep(1000); // 1-second pause between sends to avoid rate limits
  }

  Logger.log(drafts.length + " drafts sent successfully.");
}

function setupDailyDraftTrigger() {
  // Avoid duplicate triggers if you run setupDailyDraftTrigger more than once
  var triggers = ScriptApp.getProjectTriggers();
  triggers.forEach(function (t) {
    if (t.getHandlerFunction() === "sendAllDrafts") {
      ScriptApp.deleteTrigger(t);
    }
  });

  // Sends queued Gmail drafts every day at ${String(safeHour).padStart(2, "0")}:00 (your Apps Script project timezone)
  ScriptApp.newTrigger("sendAllDrafts")
    .timeBased()
    .everyDays(1)
    .atHour(${safeHour})
    .create();

  Logger.log("Daily trigger scheduled for hour ${safeHour}:00.");
}`;
}


