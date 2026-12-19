import { z } from "zod";
import {
  ScreeningAnswerItemSchema,
  ScreeningCategorySchema,
  SkillExperienceItemSchema,
  type ScreeningCategory,
} from "./screening";

export * from "./screening";

export const JobSourceSchema = z.enum([
  "instahyre",
  "naukri",
  "wellfound",
  "uplers",
  "external",
]);
export type JobSource = z.infer<typeof JobSourceSchema>;

export const SavedJobStatusSchema = z.enum([
  "PENDING",
  "APPLIED",
  "NEEDS_REVIEW",
  "FAILED",
  "ARCHIVED",
]);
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

export const DomSnapshotElementSchema = z.object({
  id: z.string().trim().min(1).max(32),
  tag: z.string().trim().min(1).max(40),
  role: z.string().trim().max(40).optional(),
  type: z.string().trim().max(40).optional(),
  label: z.string().trim().max(240).optional(),
  placeholder: z.string().trim().max(160).optional(),
  value: z.string().max(400).optional(),
  checked: z.boolean().optional(),
  disabled: z.boolean().optional(),
  required: z.boolean().optional(),
  options: z.array(z.string().max(120)).max(80).optional(),
  href: z.string().max(500).optional(),
  context: z.string().max(160).optional(),
});
export type DomSnapshotElement = z.infer<typeof DomSnapshotElementSchema>;

export const DomSnapshotSchema = z.object({
  url: z.string().trim().min(1).max(2000),
  pageTitle: z.string().max(500),
  pageSummary: z.string().max(4000).optional(),
  elements: z.array(DomSnapshotElementSchema).max(250),
  extractedEmails: z.array(EmailSchema).max(50).optional(),
  hasCaptchaFrame: z.boolean().optional(),
  hasLoginWall: z.boolean().optional(),
});
export type DomSnapshot = z.infer<typeof DomSnapshotSchema>;

export const AutoApplyHistoryItemSchema = z.object({
  step: z.number().int().min(1),
  action: z.string().max(40),
  targetId: z.string().max(32).optional(),
  value: z.string().max(300).optional(),
  result: z.string().max(300),
});
export type AutoApplyHistoryItem = z.infer<typeof AutoApplyHistoryItemSchema>;

export const AutoApplyStepRequestSchema = z.object({
  url: z.string().trim().min(1).max(2000),
  pageTitle: z.string().max(500),
  snapshot: DomSnapshotSchema,
  actionHistory: z.array(AutoApplyHistoryItemSchema).max(30).default([]),
  autoSubmit: z.boolean().default(true),
  hasStoredResume: z.boolean().default(false),
  jobContext: z
    .object({
      title: z.string().max(300).optional(),
      company: z.string().max(200).optional(),
      location: z.string().max(200).optional(),
    })
    .optional(),
});
export type AutoApplyStepRequest = z.infer<typeof AutoApplyStepRequestSchema>;

export const AutoApplyPauseReasonSchema = z.enum([
  "captcha",
  "login_wall",
  "manual_review",
]);
export type AutoApplyPauseReason = z.infer<typeof AutoApplyPauseReasonSchema>;

export const AutoApplyStepActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("click"),
    targetId: z.string().trim().min(1).max(32),
    note: z.string().max(240).optional(),
  }),
  z.object({
    action: z.literal("type"),
    targetId: z.string().trim().min(1).max(32),
    value: z.string().max(4000),
    note: z.string().max(240).optional(),
  }),
  z.object({
    action: z.literal("select"),
    targetId: z.string().trim().min(1).max(32),
    value: z.string().max(300),
    note: z.string().max(240).optional(),
  }),
  z.object({
    action: z.literal("upload_resume"),
    targetId: z.string().trim().min(1).max(32),
    note: z.string().max(240).optional(),
  }),
  z.object({
    action: z.literal("ready_to_submit"),
    targetId: z.string().trim().min(1).max(32),
    note: z.string().max(240).optional(),
  }),
  z.object({
    action: z.literal("done"),
    status: z.enum(["submitted", "already_applied"]),
    reason: z.string().max(300),
  }),
  z.object({
    action: z.literal("pause"),
    reason: AutoApplyPauseReasonSchema,
    detail: z.string().max(300).optional(),
  }),
]);
export type AutoApplyStepAction = z.infer<typeof AutoApplyStepActionSchema>;

export const AutoApplyBatchPlanSchema = z.object({
  actions: z.array(AutoApplyStepActionSchema).min(1).max(25),
});
export type AutoApplyBatchPlan = z.infer<typeof AutoApplyBatchPlanSchema>;

export function parseAutoApplyBatchPlan(
  rawParsed: Record<string, unknown>
): AutoApplyBatchPlan {
  const batchCheck = AutoApplyBatchPlanSchema.safeParse(rawParsed);
  if (batchCheck.success) {
    return batchCheck.data;
  }
  const singleCheck = AutoApplyStepActionSchema.safeParse(rawParsed);
  if (singleCheck.success) {
    return { actions: [singleCheck.data] };
  }
  throw new Error(
    `Model JSON did not match expected auto-apply action schema: ${batchCheck.error.message}`
  );
}

function formatSnapshotElementLine(el: DomSnapshotElement): string {
  const kind = el.role
    ? `${el.tag}[role="${el.role}"]`
    : el.type
      ? `${el.tag}[${el.type}]`
      : el.tag;
  const parts: string[] = [`[${el.id}]`, kind];

  if (el.label) parts.push(`label=${JSON.stringify(el.label)}`);
  if (el.placeholder) parts.push(`placeholder=${JSON.stringify(el.placeholder)}`);
  if (el.value) parts.push(`value=${JSON.stringify(el.value)}`);
  if (typeof el.checked === "boolean") parts.push(`checked=${el.checked}`);
  if (el.required) parts.push("required=true");
  if (el.disabled) parts.push("disabled=true");
  if (el.options?.length) {
    parts.push(`options=${JSON.stringify(el.options.slice(0, 25))}`);
  }
  if (el.href) parts.push(`href=${JSON.stringify(el.href)}`);
  if (el.context) parts.push(`ctx=${JSON.stringify(el.context)}`);

  return parts.join(" ");
}

function serializeCandidateForPrompt(profile: UserProfileDto): string {
  const customQa = profile.screeningAnswers
    .slice(0, 30)
    .map((q) => `  - Q: ${q.question} => ${q.answer}`)
    .join("\n");
  const skillExp = profile.skillExperiences
    .slice(0, 25)
    .map((s) => `${s.skill}: ${s.years}y`)
    .join(", ");

  return [
    `Full Name: ${profile.fullName ?? ""}`,
    `Email: ${profile.email}`,
    `Phone: ${profile.phone ?? ""}`,
    `Headline: ${profile.headline ?? ""}`,
    `Target Roles: ${profile.targetRoles.join(", ")}`,
    `Total Years of Experience: ${profile.yearsOfExperience ?? ""}`,
    `Skills: ${profile.skills.join(", ")}`,
    skillExp ? `Per-Skill Experience: ${skillExp}` : "",
    `Current Location: ${profile.currentLocation ?? ""}`,
    `Preferred Locations: ${profile.preferredLocations.join(", ")}`,
    `Willing to Relocate: ${profile.willingToRelocate ? "Yes" : "No"}`,
    `Work Mode: ${profile.workMode}`,
    `Work Authorization: ${profile.workAuthorization ?? ""}`,
    `Notice Period: ${profile.noticePeriod ?? ""}`,
    `Current Salary / CTC: ${profile.currentSalary ?? ""}`,
    `Expected Salary / CTC: ${profile.expectedSalary ?? ""}`,
    `Education: ${profile.educationSummary ?? ""}`,
    `LinkedIn URL: ${profile.linkedinUrl ?? ""}`,
    `GitHub URL: ${profile.githubUrl ?? ""}`,
    `Portfolio URL: ${profile.portfolioUrl ?? ""}`,
    `LeetCode URL: ${profile.leetcodeUrl ?? ""}`,
    `Google Drive Resume URL: ${profile.resumeDriveUrl ?? ""}`,
    `Experience Summary: ${profile.experienceSummary ?? ""}`,
    `Availability / Cover Note: ${profile.availabilityNote ?? profile.additionalInfo ?? ""}`,
    customQa ? `Saved Golden Q&A:\n${customQa}` : "",
    profile.resumeText
      ? `Resume Excerpt:\n${profile.resumeText.slice(0, 2500)}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export function buildAutoApplyPrompt(
  profile: UserProfileDto,
  input: AutoApplyStepRequest
): string {
  const snapshotText = input.snapshot.elements
    .map(formatSnapshotElementLine)
    .join("\n");
  const historyText = input.actionHistory.length
    ? input.actionHistory
        .slice(-12)
        .map(
          (item) =>
            `Step ${item.step}: ${item.action}${item.targetId ? `(${item.targetId})` : ""}${item.value ? ` = ${JSON.stringify(item.value)}` : ""} -> ${item.result}`
        )
        .join("\n")
    : "None yet";

  const jobContextLine = input.jobContext
    ? `Target Job Context: ${input.jobContext.title ?? "Software role"} at ${input.jobContext.company ?? "Company"}${input.jobContext.location ? ` (${input.jobContext.location})` : ""}`
    : "Target Job Context: Match best open role for the candidate's targetRoles and skills.";

  return `You are an autonomous browser job-application agent controlling one browser tab.
Inspect the pruned interactive DOM snapshot and return a BATCH of sequential actions for EVERY visible fillable field on the current page in ONE JSON response (up to 15 actions per batch).

STRICT SAFETY & CONTROL RULES:
1. Only interact with IDs present in the snapshot (e.g. "e1", "e2"). Never invent targetIds.
2. CAPTCHA / BOT WALL: If you see reCAPTCHA challenge, hCaptcha, Cloudflare Turnstile, or "Verify you are human", return {"actions":[{"action":"pause","reason":"captcha","detail":"..."}]}. Never retry a CAPTCHA.
3. LOGIN / SIGN-IN WALL: If the page requires signing in or creating a password/account before applying, return {"actions":[{"action":"pause","reason":"login_wall","detail":"..."}]}.
4. CAREERS LISTING PAGE: If the URL lands on a company careers listing with multiple job openings, return a single click action for the role matching Target Job Context or Target Roles & Skills.
5. BATCH FORM FILLING: Fill ALL visible empty inputs/textareas/selects/checkboxes on the current page in a single "actions" array in top-to-bottom order. Put any navigation button ("Apply Now", "Next", "Continue") or final Submit button ("ready_to_submit") as the LAST action in the array.
6. RESUME FILE UPLOAD: If there is an empty input[type="file"] or resume upload field and hasStoredResume=${input.hasStoredResume}, include {"action":"upload_resume","targetId":"..."}. If hasStoredResume=false and resume upload is mandatory, pause with "manual_review".
7. CONFIRMATION / ALREADY APPLIED: ONLY return {"actions":[{"action":"done","status":"submitted"|"already_applied","reason":"..."}]} if the page explicitly shows submission confirmation ("Thank you for applying", "Application received", "Application submitted", "Already applied"). Never return "done" while empty form fields remain.
8. FINAL SUBMIT BUTTON: When all visible required fields will be filled by this batch and the final button submits the application, end the batch with {"action":"ready_to_submit","targetId":"...","note":"..."} (never "click" on final submit).
9. NEVER loop blindly: Check Action History. Skip fields that already have a populated value matching the candidate unless changing an invalid field.
10. MISSING REQUIRED INFO: Never fabricate SSNs, visa numbers, or legal certifications missing from Candidate Profile. Pause with "manual_review" instead.

CANDIDATE PROFILE:
${serializeCandidateForPrompt(profile)}

${jobContextLine}

CURRENT PAGE:
URL: ${input.url}
Title: ${input.pageTitle}
hasStoredResume: ${input.hasStoredResume}
autoSubmit: ${input.autoSubmit}
${input.snapshot.pageSummary ? `Page Text Summary:\n${input.snapshot.pageSummary}\n` : ""}
ACTION HISTORY:
${historyText}

INTERACTIVE ELEMENTS SNAPSHOT:
${snapshotText || "(No interactive elements found)"}

Return ONLY valid JSON matching:
{
  "actions": [
    {"action":"type","targetId":"e2","value":"...","note":"..."},
    {"action":"select","targetId":"e3","value":"...","note":"..."},
    {"action":"upload_resume","targetId":"e4","note":"..."},
    {"action":"click","targetId":"e5","note":"..."},
    {"action":"ready_to_submit","targetId":"e6","note":"..."}
  ]
}`;
}

export const AiProviderIdSchema = z.enum([
  "groq",
  "cerebras",
  "openrouter",
  "gemini",
  "ollama",
]);
export type AiProviderId = z.infer<typeof AiProviderIdSchema>;

export interface AiProviderModelOption {
  id: string;
  label: string;
}

export interface AiProviderMetadata {
  id: AiProviderId;
  name: string;
  description: string;
  keyPrefixHint: string;
  docsUrl: string;
  defaultModel: string;
  requiresApiKey: boolean;
  isLocalBrowserDirect?: boolean;
  models: AiProviderModelOption[];
}

export const AI_PROVIDER_CATALOG: AiProviderMetadata[] = [
  {
    id: "ollama",
    name: "Local Ollama (100% Free)",
    description:
      "Runs directly on your laptop at localhost:11434 from the Chrome extension — unlimited RPM/RPD, zero cost, zero cloud limits.",
    keyPrefixHint: "http://localhost:11434/v1",
    docsUrl: "https://ollama.com/download",
    defaultModel: "qwen2.5:3b",
    requiresApiKey: false,
    isLocalBrowserDirect: true,
    models: [
      { id: "qwen2.5:3b", label: "Qwen 2.5 3B (Recommended Fast)" },
      { id: "llama3.2:3b", label: "Llama 3.2 3B" },
      { id: "qwen3:4b", label: "Qwen 3 4B" },
      { id: "mistral:7b", label: "Mistral 7B" },
    ],
  },
  {
    id: "groq",
    name: "Groq Cloud",
    description:
      "Ultra-fast LPU inference with free-tier JSON outputs — great cloud primary for live form filling.",
    keyPrefixHint: "gsk_...",
    docsUrl: "https://console.groq.com/keys",
    defaultModel: "openai/gpt-oss-120b",
    requiresApiKey: true,
    models: [
      { id: "openai/gpt-oss-120b", label: "GPT-OSS 120B (Recommended)" },
      { id: "openai/gpt-oss-20b", label: "GPT-OSS 20B (Fastest)" },
      { id: "llama-3.3-70b-versatile", label: "Llama 3.3 70B Versatile" },
      { id: "qwen/qwen3-32b", label: "Qwen 3 32B" },
    ],
  },
  {
    id: "cerebras",
    name: "Cerebras Cloud",
    description:
      "Generous ~1M free tokens/day & 30 RPM wafer-scale inference — ideal for large 50+ job queues.",
    keyPrefixHint: "csk-...",
    docsUrl: "https://cloud.cerebras.ai/",
    defaultModel: "gpt-oss-120b",
    requiresApiKey: true,
    models: [
      { id: "gpt-oss-120b", label: "GPT-OSS 120B (Recommended)" },
      { id: "llama-3.3-70b", label: "Llama 3.3 70B" },
      { id: "qwen-3-32b", label: "Qwen 3 32B" },
    ],
  },
  {
    id: "openrouter",
    name: "OpenRouter Free Router",
    description:
      "Single free key that automatically routes across subsidized :free open models when others hit rate caps.",
    keyPrefixHint: "sk-or-v1-...",
    docsUrl: "https://openrouter.ai/keys",
    defaultModel: "openrouter/free",
    requiresApiKey: true,
    models: [
      { id: "openrouter/free", label: "OpenRouter Free Auto-Router (Recommended)" },
      { id: "meta-llama/llama-3.3-70b-instruct:free", label: "Llama 3.3 70B :free" },
      { id: "qwen/qwen3-coder:free", label: "Qwen 3 Coder :free" },
    ],
  },
  {
    id: "gemini",
    name: "Google Gemini",
    description:
      "Google AI Studio free-tier models. Also powers native PDF resume parsing; automatically rotates models on demand spikes.",
    keyPrefixHint: "AIza...",
    docsUrl: "https://aistudio.google.com/apikey",
    defaultModel: "gemini-2.5-flash",
    requiresApiKey: true,
    models: [
      { id: "gemini-2.5-flash", label: "Gemini 2.5 Flash (Recommended)" },
      { id: "gemini-2.5-flash-lite", label: "Gemini 2.5 Flash-Lite" },
      { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite" },
    ],
  },
];

export const AiProviderConfigDtoSchema = z.object({
  provider: AiProviderIdSchema,
  enabled: z.boolean(),
  priority: z.number().int().min(1),
  model: z.string(),
  hasApiKey: z.boolean(),
  hasSystemFallbackKey: z.boolean().default(false),
  apiKeyMasked: z.string().nullable().optional(),
  status: GeminiKeyStatusSchema,
  lastError: z.string().nullable().optional(),
  updatedAt: z.string().nullable().optional(),
});
export type AiProviderConfigDto = z.infer<typeof AiProviderConfigDtoSchema>;

export const UpsertAiProviderSchema = z.object({
  provider: AiProviderIdSchema,
  enabled: z.boolean().optional(),
  priority: z.number().int().min(1).max(20).optional(),
  model: z.string().trim().min(1).max(120).optional(),
  apiKey: z.string().trim().min(4).max(260).optional(),
  clearApiKey: z.boolean().optional(),
});
export type UpsertAiProviderInput = z.infer<typeof UpsertAiProviderSchema>;

export const ReorderAiProvidersSchema = z.object({
  order: z.array(AiProviderIdSchema).min(1).max(20),
});
export type ReorderAiProvidersInput = z.infer<typeof ReorderAiProvidersSchema>;

export const TestAiProviderSchema = z.object({
  provider: AiProviderIdSchema,
  model: z.string().trim().min(1).max(120).optional(),
  apiKey: z.string().trim().min(4).max(260).optional(),
});
export type TestAiProviderInput = z.infer<typeof TestAiProviderSchema>;

export interface ResumePdfResponse {
  available: boolean;
  base64: string | null;
  fileName: string | null;
  mimeType: string;
  reason?: string;
}

export const GlobalQuestionDtoSchema = z.object({
  id: z.string(),
  normalizedKey: z.string(),
  question: z.string(),
  aliases: z.array(z.string()),
  category: z.string(),
  keywords: z.array(z.string()),
  mappedRuleId: z.string().nullable().optional(),
  encounterCount: z.number().int(),
  firstSeenUrl: z.string().nullable().optional(),
  alreadyAnswered: z.boolean().optional(),
  userAnswer: z.string().nullable().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type GlobalQuestionDto = z.infer<typeof GlobalQuestionDtoSchema>;

export const ResolveQuestionItemSchema = z.object({
  targetId: z.string().trim().min(1).max(32),
  label: z.string().trim().min(1).max(400),
  options: z.array(z.string().max(120)).max(80).optional(),
});

export const ResolveQuestionsBatchSchema = z.object({
  url: z.string().trim().max(2000).optional(),
  questions: z.array(ResolveQuestionItemSchema).max(60),
});
export type ResolveQuestionsBatchInput = z.infer<typeof ResolveQuestionsBatchSchema>;

export interface ResolvedQuestionMatch {
  targetId: string;
  label: string;
  matched: boolean;
  answer: string | null;
  source: string;
  globalQuestionId?: string;
}

export interface ResolveQuestionsBatchResponse {
  matches: ResolvedQuestionMatch[];
  recordedNewCount: number;
}

export const LearnQuestionSchema = z.object({
  question: z.string().trim().min(3).max(400),
  answer: z.string().trim().min(1).max(1000).optional(),
  variantLabel: z.string().trim().min(3).max(400).optional(),
  category: ScreeningCategorySchema.default("custom"),
  mappedRuleId: z.string().trim().max(120).optional(),
  url: z.string().trim().max(2000).optional(),
  saveToUserProfile: z.boolean().default(true),
});
export type LearnQuestionInput = z.infer<typeof LearnQuestionSchema>;

export const SuggestQuestionAnswersSchema = z.object({
  questions: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(80),
        question: z.string().trim().min(2).max(400),
      })
    )
    .min(1)
    .max(30),
});
export type SuggestQuestionAnswersInput = z.infer<
  typeof SuggestQuestionAnswersSchema
>;

export interface SuggestedQuestionAnswer {
  id: string;
  question: string;
  suggestedAnswer: string;
  category: ScreeningCategory;
  keywords: string[];
}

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


