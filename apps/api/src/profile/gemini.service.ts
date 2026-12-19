import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
} from "@nestjs/common";
import {
  AutofillResumeResultSchema,
  AutoApplyStepActionSchema,
  extractGoogleDriveResource,
  type AutofillResumeRequest,
  type AutofillResumeResponse,
  type AutofillResumeResult,
  type AutoApplyStepAction,
} from "@repo/shared";
import { decryptSecret, encryptSecret, hashSecret } from "../common/crypto";
import { getEnv } from "../common/env";
import { PrismaService } from "../prisma/prisma.service";

interface ResolvedGeminiKey {
  apiKey: string;
  source: "inline" | "user" | "pool" | "shared-user" | "env";
  poolKeyId?: string;
  profileId?: string;
}

const MAX_PDF_BYTES = 6 * 1024 * 1024; // 6 MB

@Injectable()
export class GeminiService {
  private readonly logger = new Logger(GeminiService.name);

  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService
  ) { }

  public async checkKeyAvailability(userId: string): Promise<{
    hasAnyDbOrEnvKey: boolean;
    hasActivePoolOrEnvKey: boolean;
  }> {
    const [anyActiveUserProfileKey, activePoolKey] = await Promise.all([
      this.prisma.userProfile.findFirst({
        where: {
          geminiKeyStatus: "ACTIVE",
          geminiApiKeyEncrypted: { not: null },
        },
        select: { id: true, userId: true },
      }),
      this.prisma.geminiKeyPool.findFirst({
        where: { status: "ACTIVE" },
        select: { id: true },
      }),
    ]);

    const hasEnvKey = Boolean(getEnv().SYSTEM_GEMINI_API_KEY.trim());
    const hasGlobalDbKey =
      Boolean(activePoolKey) || Boolean(anyActiveUserProfileKey);
    const hasActivePoolOrEnvKey = hasGlobalDbKey || hasEnvKey;

    void userId;

    return {
      hasAnyDbOrEnvKey: hasActivePoolOrEnvKey,
      hasActivePoolOrEnvKey,
    };
  }

  public async registerGlobalKey(
    rawKey: string,
    contributedByUserId?: string
  ): Promise<void> {
    const trimmed = rawKey.trim();
    if (!trimmed) return;

    const keyHash = hashSecret(trimmed);
    const keyEncrypted = encryptSecret(trimmed);
    const existing = await this.prisma.geminiKeyPool.findFirst({
      where: { keyHash },
    });

    if (existing) {
      await this.prisma.geminiKeyPool.update({
        where: { id: existing.id },
        data: {
          keyEncrypted,
          status: "ACTIVE",
          exhaustedAt: null,
          ...(contributedByUserId ? { contributedByUserId } : {}),
        },
      });
      return;
    }

    await this.prisma.geminiKeyPool.create({
      data: {
        label: contributedByUserId
          ? `user:${contributedByUserId.slice(-6)}`
          : "shared",
        keyEncrypted,
        keyHash,
        contributedByUserId: contributedByUserId ?? null,
        status: "ACTIVE",
      },
    });
  }

  public async removeContributedGlobalKeys(userId: string): Promise<void> {
    await this.prisma.geminiKeyPool.deleteMany({
      where: { contributedByUserId: userId },
    });
  }

  public async parseResumeWithGemini(
    userId: string,
    input: AutofillResumeRequest
  ): Promise<AutofillResumeResponse> {
    const pdfBase64 = await this.loadPdfBase64(input);
    if (input.pdfBase64 && pdfBase64.length <= 7_500_000) {
      await this.prisma.userProfile
        .updateMany({
          where: { userId },
          data: {
            resumePdfBase64: pdfBase64,
            ...(input.fileName?.trim()
              ? { resumeFileName: input.fileName.trim() }
              : {}),
          },
        })
        .catch(() => {});
    }
    const attemptedSources = new Set<string>();

    // Try candidate keys across inline -> user -> global pool -> shared user keys -> env fallback
    for (let attempt = 0; attempt < 8; attempt++) {
      const candidate = await this.pickNextKey(
        userId,
        attempt === 0 ? input.geminiApiKey : undefined,
        attemptedSources
      );

      if (!candidate) {
        break;
      }

      attemptedSources.add(
        candidate.poolKeyId
          ? `pool:${candidate.poolKeyId}`
          : candidate.profileId
            ? `profile:${candidate.profileId}`
            : candidate.source
      );

      try {
        const parsed = await this.invokeGeminiExtraction(
          candidate.apiKey,
          pdfBase64
        );

        if (candidate.poolKeyId) {
          await this.prisma.geminiKeyPool.update({
            where: { id: candidate.poolKeyId },
            data: { lastUsedAt: new Date() },
          });
        } else if (candidate.source === "inline") {
          await this.registerGlobalKey(candidate.apiKey, userId);
          await this.prisma.userProfile.updateMany({
            where: { userId },
            data: {
              geminiApiKeyEncrypted: encryptSecret(candidate.apiKey),
              geminiKeyStatus: "ACTIVE",
              geminiKeyExhaustedAt: null,
            },
          });
        } else if (
          candidate.source === "user" ||
          candidate.source === "shared-user"
        ) {
          await this.registerGlobalKey(candidate.apiKey);
        }

        const availability = await this.checkKeyAvailability(userId);
        return {
          parsed,
          usedUserKey:
            candidate.source === "inline" || candidate.source === "user",
          geminiKeyAvailableInDb: availability.hasAnyDbOrEnvKey,
          requiresUserApiKey: !availability.hasAnyDbOrEnvKey,
        };
      } catch (err) {
        if (err instanceof GeminiQuotaError) {
          await this.markKeyStatus(userId, candidate, "EXHAUSTED");
          if (candidate.source === "inline") {
            throw new HttpException(
              {
                message:
                  "This Gemini API key has reached its quota limit. Please enter a different Gemini API key.",
                code: "GEMINI_QUOTA_EXCEEDED",
                requiresUserApiKey: true,
              },
              HttpStatus.TOO_MANY_REQUESTS
            );
          }
          continue;
        }

        if (err instanceof GeminiInvalidKeyError) {
          await this.markKeyStatus(userId, candidate, "INVALID");
          if (candidate.source === "inline") {
            throw new BadRequestException({
              message:
                "The Gemini API key you provided is invalid. Please check it and try again.",
              code: "GEMINI_KEY_INVALID",
              requiresUserApiKey: true,
            });
          }
          continue;
        }

        throw err;
      }
    }

    const availabilityNow = await this.checkKeyAvailability(userId);

    throw new HttpException(
      {
        message:
          "No active Gemini API key with remaining quota is available in the database. Please provide your own Gemini API key to continue.",
        code: "GEMINI_KEY_REQUIRED",
        requiresUserApiKey: true,
        geminiKeyAvailableInDb: availabilityNow.hasAnyDbOrEnvKey,
      },
      HttpStatus.TOO_MANY_REQUESTS
    );
  }

  private async pickNextKey(
    userId: string,
    inlineKey: string | undefined,
    attempted: Set<string>
  ): Promise<ResolvedGeminiKey | null> {
    if (inlineKey?.trim() && !attempted.has("inline")) {
      return { apiKey: inlineKey.trim(), source: "inline" };
    }

    if (!attempted.has("user")) {
      const profile = await this.prisma.userProfile.findUnique({
        where: { userId },
        select: { id: true, geminiApiKeyEncrypted: true, geminiKeyStatus: true },
      });
      if (
        profile?.geminiApiKeyEncrypted &&
        profile.geminiKeyStatus === "ACTIVE" &&
        !attempted.has(`profile:${profile.id}`)
      ) {
        try {
          return {
            apiKey: decryptSecret(profile.geminiApiKeyEncrypted),
            source: "user",
            profileId: profile.id,
          };
        } catch (e) {
          this.logger.warn(`Failed to decrypt user Gemini key: ${String(e)}`);
        }
      }
    }

    const poolKeys = await this.prisma.geminiKeyPool.findMany({
      where: { status: "ACTIVE" },
      orderBy: { lastUsedAt: "asc" },
      take: 10,
    });

    for (const entry of poolKeys) {
      const marker = `pool:${entry.id}`;
      if (attempted.has(marker)) continue;
      try {
        return {
          apiKey: decryptSecret(entry.keyEncrypted),
          source: "pool",
          poolKeyId: entry.id,
        };
      } catch (e) {
        this.logger.warn(`Failed to decrypt pool key ${entry.id}: ${String(e)}`);
      }
    }

    const sharedProfiles = await this.prisma.userProfile.findMany({
      where: {
        geminiKeyStatus: "ACTIVE",
        geminiApiKeyEncrypted: { not: null },
        userId: { not: userId },
      },
      take: 10,
      select: { id: true, geminiApiKeyEncrypted: true },
    });

    for (const shared of sharedProfiles) {
      const marker = `profile:${shared.id}`;
      if (attempted.has(marker) || !shared.geminiApiKeyEncrypted) continue;
      try {
        return {
          apiKey: decryptSecret(shared.geminiApiKeyEncrypted),
          source: "shared-user",
          profileId: shared.id,
        };
      } catch (e) {
        this.logger.warn(`Failed to decrypt shared key ${shared.id}: ${String(e)}`);
      }
    }

    const envKey = getEnv().SYSTEM_GEMINI_API_KEY.trim();
    if (envKey && !attempted.has("env")) {
      return { apiKey: envKey, source: "env" };
    }

    return null;
  }

  private async markKeyStatus(
    userId: string,
    candidate: ResolvedGeminiKey,
    status: "EXHAUSTED" | "INVALID"
  ): Promise<void> {
    const keyHash = hashSecret(candidate.apiKey);
    const exhaustedAt = status === "EXHAUSTED" ? new Date() : undefined;

    await this.prisma.geminiKeyPool.updateMany({
      where: {
        OR: [
          ...(candidate.poolKeyId ? [{ id: candidate.poolKeyId }] : []),
          { keyHash },
        ],
      },
      data: {
        status,
        ...(exhaustedAt ? { exhaustedAt } : {}),
      },
    });

    if (candidate.profileId) {
      await this.prisma.userProfile.updateMany({
        where: { id: candidate.profileId },
        data: {
          geminiKeyStatus: status,
          ...(exhaustedAt ? { geminiKeyExhaustedAt: exhaustedAt } : {}),
        },
      });
    } else if (candidate.source === "user") {
      await this.prisma.userProfile.updateMany({
        where: { userId },
        data: {
          geminiKeyStatus: status,
          ...(exhaustedAt ? { geminiKeyExhaustedAt: exhaustedAt } : {}),
        },
      });
    }
  }

  public async downloadDrivePdfBase64(resumeDriveUrl: string): Promise<string> {
    return this.loadPdfBase64({ resumeDriveUrl });
  }

  private async loadPdfBase64(input: AutofillResumeRequest): Promise<string> {
    if (input.pdfBase64) {
      const cleaned = input.pdfBase64.replace(
        /^data:application\/pdf;base64,/i,
        ""
      );
      const buffer = Buffer.from(cleaned, "base64");
      if (buffer.length === 0 || buffer.length > MAX_PDF_BYTES) {
        throw new BadRequestException(
          "Resume PDF must be non-empty and under 6 MB."
        );
      }
      if (!buffer.subarray(0, 5).toString("utf8").startsWith("%PDF")) {
        throw new BadRequestException("Uploaded file must be a valid PDF.");
      }
      return cleaned;
    }

    if (!input.resumeDriveUrl) {
      throw new BadRequestException(
        "Provide a PDF resume file or a Google Drive link."
      );
    }

    const resource = extractGoogleDriveResource(input.resumeDriveUrl);
    if (!resource) {
      throw new BadRequestException(
        "Could not extract Google Drive file ID. Share a file URL like https://drive.google.com/file/d/<ID>/view or upload your PDF directly."
      );
    }
    if (resource.kind === "folder") {
      throw new BadRequestException(
        "You entered a Google Drive folder link. For AI resume autofill, paste the direct PDF file link (/file/d/<ID>) or use Upload PDF."
      );
    }

    const downloadUrl = `https://drive.google.com/uc?export=download&id=${encodeURIComponent(resource.id)}`;
    const res = await fetch(downloadUrl, {
      redirect: "follow",
      headers: { "User-Agent": "AutoApplyWithAI/1.0" },
    });

    if (!res.ok) {
      throw new BadRequestException(
        "Could not download resume from Google Drive. Make sure sharing is set to 'Anyone with the link', or upload the PDF file directly."
      );
    }

    const arrayBuffer = await res.arrayBuffer();
    if (arrayBuffer.byteLength === 0 || arrayBuffer.byteLength > MAX_PDF_BYTES) {
      throw new BadRequestException(
        "Downloaded Drive file is empty or exceeds the 6 MB limit."
      );
    }

    const buffer = Buffer.from(arrayBuffer);
    if (!buffer.subarray(0, 5).toString("utf8").startsWith("%PDF")) {
      throw new BadRequestException(
        "The Google Drive link did not return a public PDF (it may require sign-in). Set sharing to 'Anyone with the link' or upload the PDF directly."
      );
    }

    return buffer.toString("base64");
  }

  private async invokeGeminiExtraction(
    apiKey: string,
    pdfBase64: string
  ): Promise<AutofillResumeResult> {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`;

    const prompt = `Extract structured candidate profile details from this resume PDF.
Return ONLY valid JSON matching this exact schema (use null if unknown, [] if none):
{
  "fullName": string | null,
  "phone": string | null,
  "headline": string | null (short 3-8 word role headline e.g. "Full Stack Engineer | Next.js & TypeScript"),
  "targetRoles": string[] (2-5 job titles matching their background e.g. ["Frontend Developer", "Full Stack Developer"]),
  "yearsOfExperience": number | null (total professional years as a number e.g. 2.5),
  "skills": string[] (key technical skills, frameworks, tools, max 25),
  "highlights": string[] (2-4 concise, measurable bullet points summarizing top projects/impact for cold emails),
  "expectedSalary": string | null (only if explicitly stated in resume, else null),
  "currentSalary": string | null (only if explicitly stated in resume, else null),
  "noticePeriod": string | null (only if explicitly stated e.g. "Immediate", else null),
  "currentLocation": string | null (candidate city/country from resume header),
  "preferredLocations": string[] (city/country inferred from resume header/experience),
  "educationSummary": string | null (concise degree, college, graduation year & CGPA if listed),
  "portfolioUrl": string | null,
  "githubUrl": string | null,
  "linkedinUrl": string | null,
  "leetcodeUrl": string | null,
  "experienceSummary": string | null (concise 1-sentence summary of recent role/company/tenure e.g. "2 years as Software Engineer at Acme Corp (2024 - 2026)"),
  "availabilityNote": string | null (only if mentioned e.g. notice period or relocation preference, else null),
  "additionalInfo": string | null (brief 1-2 sentence candidate bio suitable for recruiter outreach),
  "resumeText": string | null (clean plain-text transcription of the full resume up to 12000 chars),
  "skillExperiences": Array<{ "skill": string, "years": number }> (estimated years per top skill based on work timeline)
}`;

    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                inlineData: {
                  mimeType: "application/pdf",
                  data: pdfBase64,
                },
              },
              { text: prompt },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
        },
      }),
    });

    if (response.status === 429) {
      throw new GeminiQuotaError("Gemini rate limit / quota exceeded");
    }

    const payload = (await response.json().catch(() => ({}))) as {
      error?: { code?: number; status?: string; message?: string };
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    if (!response.ok) {
      const statusStr = payload.error?.status ?? "";
      const errMsg = payload.error?.message ?? `Gemini HTTP ${response.status}`;

      if (
        statusStr === "RESOURCE_EXHAUSTED" ||
        errMsg.toLowerCase().includes("quota") ||
        errMsg.toLowerCase().includes("rate limit")
      ) {
        throw new GeminiQuotaError(errMsg);
      }

      if (
        response.status === 400 ||
        response.status === 401 ||
        response.status === 403
      ) {
        if (
          errMsg.toLowerCase().includes("api key") ||
          statusStr === "PERMISSION_DENIED" ||
          statusStr === "UNAUTHENTICATED"
        ) {
          throw new GeminiInvalidKeyError(errMsg);
        }
      }

      throw new BadRequestException(`Gemini could not parse resume: ${errMsg}`);
    }

    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      throw new BadRequestException(
        "Gemini returned an empty response while parsing the resume."
      );
    }

    const jsonText = rawText
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();

    let parsedRaw: unknown;
    try {
      parsedRaw = JSON.parse(jsonText);
    } catch {
      throw new BadRequestException(
        "Gemini returned malformed JSON. Please try again."
      );
    }

    return AutofillResumeResultSchema.parse(parsedRaw);
  }

  public async answerScreeningQuestionWithAi(
    userId: string,
    params: {
      question: string;
      profileSummary: string;
      options?: string[];
      jobTitle?: string;
      company?: string;
    }
  ): Promise<string | null> {
    const attemptedSources = new Set<string>();

    for (let attempt = 0; attempt < 6; attempt++) {
      const candidate = await this.pickNextKey(userId, undefined, attemptedSources);
      if (!candidate) return null;

      attemptedSources.add(
        candidate.poolKeyId
          ? `pool:${candidate.poolKeyId}`
          : candidate.profileId
            ? `profile:${candidate.profileId}`
            : candidate.source
      );

      try {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(candidate.apiKey)}`;
        const optionsHint = params.options?.length
          ? `Choose the single closest option verbatim from: ${JSON.stringify(params.options)}.`
          : "Keep the answer concise (1 short phrase, number, or 1-2 sentences max, plain text only).";

        const prompt = `Answer a job application recruiter question strictly using the candidate's factual data below. Never invent fake credentials.
Candidate Data:
${params.profileSummary}

Job Context: ${params.jobTitle || "Software Role"} at ${params.company || "Company"}
Question: ${params.question}
Instruction: ${optionsHint} Return JSON {"answer": "..."}.`;

        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.1,
              responseMimeType: "application/json",
            },
          }),
        });

        if (res.status === 429) {
          throw new GeminiQuotaError("Quota exceeded");
        }
        const json = (await res.json().catch(() => ({}))) as {
          error?: { status?: string; message?: string };
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        if (!res.ok) {
          const msg = json.error?.message ?? "";
          if (json.error?.status === "RESOURCE_EXHAUSTED" || msg.toLowerCase().includes("quota")) {
            throw new GeminiQuotaError(msg);
          }
          if (res.status === 400 || res.status === 401 || res.status === 403) {
            throw new GeminiInvalidKeyError(msg);
          }
          return null;
        }

        const raw = json.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!raw) return null;
        const parsed = JSON.parse(raw) as { answer?: unknown };
        return typeof parsed.answer === "string" && parsed.answer.trim()
          ? parsed.answer.trim()
          : null;
      } catch (err) {
        if (err instanceof GeminiQuotaError) {
          await this.markKeyStatus(userId, candidate, "EXHAUSTED");
          continue;
        }
        if (err instanceof GeminiInvalidKeyError) {
          await this.markKeyStatus(userId, candidate, "INVALID");
          continue;
        }
        return null;
      }
    }

    return null;
  }

  public async decideAutoApplyStep(
    userId: string,
    prompt: string
  ): Promise<AutoApplyStepAction> {
    const attemptedSources = new Set<string>();

    for (let attempt = 0; attempt < 8; attempt++) {
      const candidate = await this.pickNextKey(userId, undefined, attemptedSources);
      if (!candidate) {
        break;
      }

      attemptedSources.add(
        candidate.poolKeyId
          ? `pool:${candidate.poolKeyId}`
          : candidate.profileId
            ? `profile:${candidate.profileId}`
            : candidate.source
      );

      try {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(candidate.apiKey)}`;

        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.1,
              responseMimeType: "application/json",
              responseSchema: {
                type: "OBJECT",
                properties: {
                  action: {
                    type: "STRING",
                    enum: [
                      "click",
                      "type",
                      "select",
                      "upload_resume",
                      "ready_to_submit",
                      "done",
                      "pause",
                    ],
                  },
                  targetId: { type: "STRING" },
                  value: { type: "STRING" },
                  status: {
                    type: "STRING",
                    enum: ["submitted", "already_applied"],
                  },
                  reason: { type: "STRING" },
                  detail: { type: "STRING" },
                  note: { type: "STRING" },
                },
                required: ["action"],
              },
            },
          }),
        });

        if (response.status === 429) {
          throw new GeminiQuotaError("Gemini rate limit / quota exceeded");
        }

        const payload = (await response.json().catch(() => ({}))) as {
          error?: { status?: string; message?: string };
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string }> };
          }>;
        };

        if (!response.ok) {
          const statusStr = payload.error?.status ?? "";
          const errMsg =
            payload.error?.message ?? `Gemini HTTP ${response.status}`;

          if (
            statusStr === "RESOURCE_EXHAUSTED" ||
            errMsg.toLowerCase().includes("quota") ||
            errMsg.toLowerCase().includes("rate limit")
          ) {
            throw new GeminiQuotaError(errMsg);
          }

          if (
            response.status === 400 ||
            response.status === 401 ||
            response.status === 403
          ) {
            if (
              errMsg.toLowerCase().includes("api key") ||
              statusStr === "PERMISSION_DENIED" ||
              statusStr === "UNAUTHENTICATED"
            ) {
              throw new GeminiInvalidKeyError(errMsg);
            }
          }

          throw new BadRequestException(`Gemini step decision failed: ${errMsg}`);
        }

        if (candidate.poolKeyId) {
          await this.prisma.geminiKeyPool.update({
            where: { id: candidate.poolKeyId },
            data: { lastUsedAt: new Date() },
          });
        }

        const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!rawText) {
          throw new BadRequestException("Gemini returned an empty step response");
        }

        const jsonText = rawText
          .replace(/^```json\s*/i, "")
          .replace(/^```\s*/i, "")
          .replace(/\s*```$/i, "")
          .trim();

        const rawParsed = JSON.parse(jsonText) as Record<string, unknown>;
        return AutoApplyStepActionSchema.parse(rawParsed);
      } catch (err) {
        if (err instanceof GeminiQuotaError) {
          await this.markKeyStatus(userId, candidate, "EXHAUSTED");
          continue;
        }
        if (err instanceof GeminiInvalidKeyError) {
          await this.markKeyStatus(userId, candidate, "INVALID");
          continue;
        }
        throw err;
      }
    }

    throw new HttpException(
      {
        message:
          "No active Gemini API key with remaining quota is available. Please add one in Profile.",
        code: "GEMINI_KEY_REQUIRED",
        requiresUserApiKey: true,
      },
      HttpStatus.TOO_MANY_REQUESTS
    );
  }
}

class GeminiQuotaError extends Error { }
class GeminiInvalidKeyError extends Error { }

