import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  type EmailTone,
  type GeminiKeyStatus,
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
        },
      });
    }

    return this.mapProfileToDto(user.email, profile);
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
    if (input.preferredLocations !== undefined) data.preferredLocations = cleanList(input.preferredLocations);
    if (input.workMode !== undefined) {
      data.workMode = input.workMode;
      data.remoteOnly = input.workMode === "remote";
    } else if (input.remoteOnly !== undefined) {
      data.remoteOnly = input.remoteOnly;
      data.workMode = input.remoteOnly ? "remote" : "any";
    }
    if (input.resumeDriveUrl !== undefined) data.resumeDriveUrl = emptyToNull(input.resumeDriveUrl);
    if (input.resumeFileName !== undefined) data.resumeFileName = emptyToNull(input.resumeFileName);
    if (input.portfolioUrl !== undefined) data.portfolioUrl = emptyToNull(input.portfolioUrl);
    if (input.githubUrl !== undefined) data.githubUrl = emptyToNull(input.githubUrl);
    if (input.linkedinUrl !== undefined) data.linkedinUrl = emptyToNull(input.linkedinUrl);
    if (input.leetcodeUrl !== undefined) data.leetcodeUrl = emptyToNull(input.leetcodeUrl);
    if (input.availabilityNote !== undefined) data.availabilityNote = emptyToNull(input.availabilityNote);
    if (input.experienceSummary !== undefined) data.experienceSummary = emptyToNull(input.experienceSummary);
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
      preferredLocations: string[];
      remoteOnly: boolean;
      workMode: string;
      resumeDriveUrl: string | null;
      resumeFileName: string | null;
      portfolioUrl: string | null;
      githubUrl: string | null;
      linkedinUrl: string | null;
      leetcodeUrl: string | null;
      availabilityNote: string | null;
      experienceSummary: string | null;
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
      preferredLocations: profile.preferredLocations,
      remoteOnly: profile.remoteOnly,
      workMode,
      resumeDriveUrl: profile.resumeDriveUrl,
      resumeFileName: profile.resumeFileName,
      portfolioUrl: profile.portfolioUrl,
      githubUrl: profile.githubUrl,
      linkedinUrl: profile.linkedinUrl,
      leetcodeUrl: profile.leetcodeUrl,
      availabilityNote: profile.availabilityNote,
      experienceSummary: profile.experienceSummary,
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

