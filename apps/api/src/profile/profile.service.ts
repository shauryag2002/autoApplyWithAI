import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  answerScreeningQuestion,
  DEFAULT_SCREENING_ANSWERS,
  type AnswerQuestionRequest,
  type AnswerQuestionResponse,
  type EmailTone,
  type GeminiKeyStatus,
  type ResumePdfResponse,
  type ScreeningAnswerItem,
  type ScreeningCategory,
  type SkillExperienceItem,
  type UpdateProfileInput,
  type UserProfileDto,
  type WorkMode,
} from "@repo/shared";
import { decryptSecret, encryptSecret, maskApiKey } from "../common/crypto";
import { PrismaService } from "../prisma/prisma.service";
import { GeminiService } from "./gemini.service";

@Injectable()
export class ProfileService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
    @Inject(GeminiService)
    private readonly geminiService: GeminiService
  ) { }

  public async getProfile(userId: string): Promise<UserProfileDto> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException("User not found");
    }

    let profile = await this.prisma.userProfile.findUnique({
      where: { userId },
    });

    if (!profile) {
      profile = await this.prisma.userProfile.create({
        data: {
          userId,
          fullName: user.name ?? null,
          screeningAnswers: DEFAULT_SCREENING_ANSWERS,
        },
      });
    }

    return this.mapProfileToDto(user.email, profile);
  }

  public async getResumePdf(userId: string): Promise<ResumePdfResponse> {
    const profile = await this.prisma.userProfile.findUnique({
      where: { userId },
      select: {
        resumePdfBase64: true,
        resumeDriveUrl: true,
        resumeFileName: true,
      },
    });

    if (!profile) {
      return {
        available: false,
        base64: null,
        fileName: null,
        mimeType: "application/pdf",
        reason: "No candidate profile found.",
      };
    }

    const rawName = profile.resumeFileName?.trim() || "resume.pdf";
    const fileName = rawName.toLowerCase().endsWith(".pdf")
      ? rawName
      : `${rawName}.pdf`;

    if (profile.resumePdfBase64) {
      return {
        available: true,
        base64: profile.resumePdfBase64,
        fileName,
        mimeType: "application/pdf",
      };
    }

    if (!profile.resumeDriveUrl) {
      return {
        available: false,
        base64: null,
        fileName: null,
        mimeType: "application/pdf",
        reason: "No resume PDF or Google Drive link saved in backend Profile.",
      };
    }

    try {
      const base64 = await this.geminiService.downloadDrivePdfBase64(
        profile.resumeDriveUrl
      );
      if (base64.length <= 7_500_000) {
        await this.prisma.userProfile
          .updateMany({
            where: { userId },
            data: { resumePdfBase64: base64 },
          })
          .catch(() => {});
      }
      return {
        available: true,
        base64,
        fileName,
        mimeType: "application/pdf",
      };
    } catch (error: unknown) {
      return {
        available: false,
        base64: null,
        fileName: null,
        mimeType: "application/pdf",
        reason:
          error instanceof Error
            ? error.message
            : "Could not load resume PDF from Google Drive link.",
      };
    }
  }

  public async updateProfile(
    userId: string,
    input: UpdateProfileInput
  ): Promise<UserProfileDto> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException("User not found");
    }

    const existing = await this.prisma.userProfile.findUnique({
      where: { userId },
    });

    const data: Record<string, unknown> = {};
    if (input.fullName !== undefined) data.fullName = emptyToNull(input.fullName);
    if (input.phone !== undefined) data.phone = emptyToNull(input.phone);
    if (input.headline !== undefined) data.headline = emptyToNull(input.headline);
    if (input.targetRoles !== undefined) data.targetRoles = cleanList(input.targetRoles);
    if (input.yearsOfExperience !== undefined) data.yearsOfExperience = input.yearsOfExperience;
    if (input.skills !== undefined) data.skills = cleanList(input.skills);
    if (input.highlights !== undefined) data.highlights = cleanList(input.highlights);
    if (input.expectedSalary !== undefined) data.expectedSalary = emptyToNull(input.expectedSalary);
    if (input.currentSalary !== undefined) data.currentSalary = emptyToNull(input.currentSalary);
    if (input.noticePeriod !== undefined) data.noticePeriod = emptyToNull(input.noticePeriod);
    if (input.currentLocation !== undefined) data.currentLocation = emptyToNull(input.currentLocation);
    if (input.preferredLocations !== undefined) data.preferredLocations = cleanList(input.preferredLocations);
    if (input.willingToRelocate !== undefined) data.willingToRelocate = input.willingToRelocate;
    if (input.workMode !== undefined) {
      data.workMode = input.workMode;
      data.remoteOnly = input.workMode === "remote";
    } else if (input.remoteOnly !== undefined) {
      data.remoteOnly = input.remoteOnly;
      data.workMode = input.remoteOnly ? "remote" : "any";
    }
    if (input.workAuthorization !== undefined) data.workAuthorization = emptyToNull(input.workAuthorization);
    if (input.educationSummary !== undefined) data.educationSummary = emptyToNull(input.educationSummary);
    if (input.resumeDriveUrl !== undefined) data.resumeDriveUrl = emptyToNull(input.resumeDriveUrl);
    if (input.resumeFileName !== undefined) data.resumeFileName = emptyToNull(input.resumeFileName);
    if (input.resumeText !== undefined) data.resumeText = emptyToNull(input.resumeText);
    if (input.portfolioUrl !== undefined) data.portfolioUrl = emptyToNull(input.portfolioUrl);
    if (input.githubUrl !== undefined) data.githubUrl = emptyToNull(input.githubUrl);
    if (input.linkedinUrl !== undefined) data.linkedinUrl = emptyToNull(input.linkedinUrl);
    if (input.leetcodeUrl !== undefined) data.leetcodeUrl = emptyToNull(input.leetcodeUrl);
    if (input.availabilityNote !== undefined) data.availabilityNote = emptyToNull(input.availabilityNote);
    if (input.experienceSummary !== undefined) data.experienceSummary = emptyToNull(input.experienceSummary);
    if (input.skillExperiences !== undefined) data.skillExperiences = input.skillExperiences;
    if (input.screeningAnswers !== undefined) data.screeningAnswers = input.screeningAnswers;
    if (input.aiFallbackEnabled !== undefined) data.aiFallbackEnabled = input.aiFallbackEnabled;
    if (input.skipKeywords !== undefined) data.skipKeywords = cleanList(input.skipKeywords);
    if (input.skipCompanies !== undefined) data.skipCompanies = cleanList(input.skipCompanies);
    if (input.telegramChannels !== undefined) data.telegramChannels = cleanList(input.telegramChannels);
    if (input.emailTone !== undefined) data.emailTone = input.emailTone;
    if (input.dailyLimit !== undefined) data.dailyLimit = input.dailyLimit;
    if (input.scheduleHour !== undefined) data.scheduleHour = input.scheduleHour;
    if (input.timezone !== undefined) data.timezone = input.timezone;
    if (input.additionalInfo !== undefined) data.additionalInfo = emptyToNull(input.additionalInfo);
    if (input.customSystemPrompt !== undefined) data.customSystemPrompt = emptyToNull(input.customSystemPrompt);

    if (input.clearGeminiApiKey) {
      data.geminiApiKeyEncrypted = null;
      data.geminiKeyStatus = "NONE";
      data.geminiKeyExhaustedAt = null;
      await this.geminiService.removeContributedGlobalKeys(userId);
    } else if (input.geminiApiKey) {
      const trimmedKey = input.geminiApiKey.trim();
      data.geminiApiKeyEncrypted = encryptSecret(trimmedKey);
      data.geminiKeyStatus = "ACTIVE";
      data.geminiKeyExhaustedAt = null;
      await this.geminiService.registerGlobalKey(trimmedKey, userId);
    }

    const saved = existing
      ? await this.prisma.userProfile.update({
        where: { userId },
        data,
      })
      : await this.prisma.userProfile.create({
        data: {
          userId,
          fullName: user.name ?? null,
          ...data,
        },
      });

    if (input.fullName && input.fullName.trim() !== user.name) {
      await this.prisma.user.update({
        where: { id: userId },
        data: { name: input.fullName.trim() },
      });
    }

    return this.mapProfileToDto(user.email, saved);
  }

  public async answerQuestion(
    userId: string,
    input: AnswerQuestionRequest
  ): Promise<AnswerQuestionResponse> {
    const profile = await this.getProfile(userId);
    const deterministic = answerScreeningQuestion(
      input.question,
      profile,
      input.options
    );

    if (deterministic.matched && deterministic.answer) {
      return {
        matched: true,
        answer: deterministic.answer,
        source: deterministic.source,
        matchedRule: deterministic.matchedRule,
      };
    }

    if (!profile.aiFallbackEnabled) {
      return { matched: false, answer: null, source: "none" };
    }

    const summary = [
      `Name: ${profile.fullName ?? "Candidate"}`,
      `Headline: ${profile.headline ?? "Developer"} (${profile.yearsOfExperience ?? 0} yrs)`,
      `Current CTC: ${profile.currentSalary ?? "N/A"} | Expected CTC: ${profile.expectedSalary ?? "N/A"} | Notice: ${profile.noticePeriod ?? "N/A"}`,
      `Location: ${profile.currentLocation ?? "N/A"} | Relocate: ${profile.willingToRelocate ? "Yes" : "No"}`,
      `Education: ${profile.educationSummary ?? "N/A"}`,
      `Skills: ${profile.skills.join(", ")}`,
      profile.highlights.length ? `Highlights:\n- ${profile.highlights.join("\n- ")}` : "",
      profile.resumeText ? `Resume:\n${profile.resumeText.slice(0, 6000)}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const aiAnswer = await this.geminiService.answerScreeningQuestionWithAi(
      userId,
      {
        question: input.question,
        profileSummary: summary,
        options: input.options,
        jobTitle: input.jobTitle,
        company: input.company,
      }
    );

    if (aiAnswer) {
      return {
        matched: true,
        answer: aiAnswer,
        source: "ai",
        matchedRule: "gemini-fallback",
      };
    }

    return { matched: false, answer: null, source: "none" };
  }

  private async mapProfileToDto(
    email: string,
    profile: {
      id: string;
      userId: string;
      fullName: string | null;
      phone: string | null;
      headline: string | null;
      targetRoles: string[];
      yearsOfExperience: number | null;
      skills: string[];
      highlights: string[];
      expectedSalary: string | null;
      currentSalary: string | null;
      noticePeriod: string | null;
      currentLocation: string | null;
      preferredLocations: string[];
      willingToRelocate: boolean | null;
      remoteOnly: boolean;
      workMode: string;
      workAuthorization: string | null;
      educationSummary: string | null;
      resumeDriveUrl: string | null;
      resumeFileName: string | null;
      resumeText: string | null;
      portfolioUrl: string | null;
      githubUrl: string | null;
      linkedinUrl: string | null;
      leetcodeUrl: string | null;
      availabilityNote: string | null;
      experienceSummary: string | null;
      skillExperiences: Array<{ skill: string; years: number }>;
      screeningAnswers: Array<{
        id: string;
        question: string;
        answer: string;
        category: string;
        keywords: string[];
      }>;
      aiFallbackEnabled: boolean | null;
      skipKeywords: string[];
      skipCompanies: string[];
      telegramChannels: string[];
      emailTone: string;
      dailyLimit: number;
      scheduleHour: number;
      timezone: string;
      additionalInfo: string | null;
      customSystemPrompt: string | null;
      geminiApiKeyEncrypted: string | null;
      geminiKeyStatus: string;
      createdAt: Date;
      updatedAt: Date;
    }
  ): Promise<UserProfileDto> {
    let maskedKey: string | null = null;
    if (profile.geminiApiKeyEncrypted) {
      try {
        maskedKey = maskApiKey(decryptSecret(profile.geminiApiKeyEncrypted));
      } catch {
        maskedKey = "••••••••";
      }
    }

    const availability = await this.geminiService.checkKeyAvailability(
      profile.userId
    );

    const tone = (["professional", "concise", "enthusiastic"].includes(
      profile.emailTone
    )
      ? profile.emailTone
      : "professional") as EmailTone;

    const workMode = (["onsite", "remote", "hybrid", "any"].includes(
      profile.workMode
    )
      ? profile.workMode
      : profile.remoteOnly
        ? "remote"
        : "any") as WorkMode;

    return {
      id: profile.id,
      userId: profile.userId,
      fullName: profile.fullName,
      email,
      phone: profile.phone,
      headline: profile.headline,
      targetRoles: profile.targetRoles,
      yearsOfExperience: profile.yearsOfExperience,
      skills: profile.skills,
      highlights: profile.highlights,
      expectedSalary: profile.expectedSalary,
      currentSalary: profile.currentSalary,
      noticePeriod: profile.noticePeriod,
      currentLocation: profile.currentLocation,
      preferredLocations: profile.preferredLocations,
      willingToRelocate: profile.willingToRelocate ?? true,
      remoteOnly: profile.remoteOnly,
      workMode,
      workAuthorization: profile.workAuthorization,
      educationSummary: profile.educationSummary,
      resumeDriveUrl: profile.resumeDriveUrl,
      resumeFileName: profile.resumeFileName,
      resumeText: profile.resumeText,
      portfolioUrl: profile.portfolioUrl,
      githubUrl: profile.githubUrl,
      linkedinUrl: profile.linkedinUrl,
      leetcodeUrl: profile.leetcodeUrl,
      availabilityNote: profile.availabilityNote,
      experienceSummary: profile.experienceSummary,
      skillExperiences: (profile.skillExperiences ?? []) as SkillExperienceItem[],
      screeningAnswers:
        profile.screeningAnswers && profile.screeningAnswers.length > 0
          ? profile.screeningAnswers.map((item) => ({
              id: item.id,
              question: item.question,
              answer: item.answer,
              category: (item.category || "custom") as ScreeningCategory,
              keywords: item.keywords ?? [],
            }))
          : (DEFAULT_SCREENING_ANSWERS as ScreeningAnswerItem[]),
      aiFallbackEnabled: profile.aiFallbackEnabled ?? false,
      skipKeywords: profile.skipKeywords ?? [],
      skipCompanies: profile.skipCompanies ?? [],
      telegramChannels: profile.telegramChannels,
      emailTone: tone,
      dailyLimit: profile.dailyLimit,
      scheduleHour: profile.scheduleHour,
      timezone: profile.timezone,
      additionalInfo: profile.additionalInfo,
      customSystemPrompt: profile.customSystemPrompt,
      hasGeminiApiKey: Boolean(profile.geminiApiKeyEncrypted),
      geminiApiKeyMasked: maskedKey,
      geminiKeyStatus: profile.geminiKeyStatus as GeminiKeyStatus,
      geminiKeyAvailableInDb: availability.hasAnyDbOrEnvKey,
      requiresUserApiKey: !availability.hasAnyDbOrEnvKey,
      createdAt: profile.createdAt.toISOString(),
      updatedAt: profile.updatedAt.toISOString(),
    };
  }
}

function emptyToNull(value: string | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function cleanList(items: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const trimmed = item.trim();
    if (trimmed && !seen.has(trimmed)) {
      seen.add(trimmed);
      out.push(trimmed);
    }
  }
  return out;
}

