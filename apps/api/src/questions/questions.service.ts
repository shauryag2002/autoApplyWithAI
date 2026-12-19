import { Inject, Injectable } from "@nestjs/common";
import type { GlobalQuestion } from "@prisma/client";
import {
  answerScreeningQuestion,
  type GlobalQuestionDto,
  type LearnQuestionInput,
  type ResolvedQuestionMatch,
  type ResolveQuestionsBatchInput,
  type ResolveQuestionsBatchResponse,
  type ScreeningCategory,
  type SuggestedQuestionAnswer,
  type SuggestQuestionAnswersInput,
  type UserProfileDto,
} from "@repo/shared";
import { AiProviderOrchestratorService } from "../ai/providers/ai-provider-orchestrator.service";
import { PrismaService } from "../prisma/prisma.service";
import { ProfileService } from "../profile/profile.service";

const STOP_WORDS = new Set([
  "the",
  "a",
  "an",
  "and",
  "or",
  "in",
  "on",
  "at",
  "to",
  "for",
  "of",
  "with",
  "is",
  "are",
  "do",
  "you",
  "your",
  "have",
  "please",
  "enter",
  "select",
  "provide",
]);

const NOISE_LABEL_REGEX =
  /^(submit|cancel|close|next|previous|back|save|apply(\s+now)?|continue|reset|search|login|sign\s*in|sign\s*up|upload(\s+resume|\s+cv)?|attach|first\s*name|last\s*name|full\s*name|name|e-?mail|phone|mobile|password|confirm\s*password)$/i;

function normalizeQuestionKey(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[*?!.,:;()[\]"']/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractKeywords(raw: string): string[] {
  return Array.from(
    new Set(
      normalizeQuestionKey(raw)
        .split(" ")
        .filter((w) => w.length > 2 && !STOP_WORDS.has(w))
    )
  ).slice(0, 10);
}

function tokenOverlapScore(a: string, b: string): number {
  const tokensA = new Set(extractKeywords(a));
  const tokensB = new Set(extractKeywords(b));
  if (tokensA.size === 0 || tokensB.size === 0) return 0;

  let common = 0;
  for (const t of tokensA) {
    if (tokensB.has(t)) common += 1;
  }
  const union = new Set([...tokensA, ...tokensB]).size;
  return common / union;
}

function isNoisyControlLabel(raw: string): boolean {
  const trimmed = raw.replace(/\*/g, "").trim();
  if (trimmed.length < 5 || trimmed.length > 280) {
    return true;
  }
  if (NOISE_LABEL_REGEX.test(trimmed)) {
    return true;
  }
  return false;
}

function toDto(
  record: GlobalQuestion,
  userProfile?: UserProfileDto
): GlobalQuestionDto {
  let alreadyAnswered = false;
  let userAnswer: string | null = null;

  if (userProfile) {
    const candidates = [record.question, ...record.aliases];
    for (const candidate of candidates) {
      const det = answerScreeningQuestion(candidate, userProfile);
      if (det.matched && det.answer) {
        alreadyAnswered = true;
        userAnswer = det.answer;
        break;
      }
    }
  }

  return {
    id: record.id,
    normalizedKey: record.normalizedKey,
    question: record.question,
    aliases: record.aliases,
    category: record.category,
    keywords: record.keywords,
    mappedRuleId: record.mappedRuleId,
    encounterCount: record.encounterCount,
    firstSeenUrl: record.firstSeenUrl,
    alreadyAnswered,
    userAnswer,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

@Injectable()
export class QuestionsService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
    @Inject(ProfileService)
    private readonly profileService: ProfileService,
    @Inject(AiProviderOrchestratorService)
    private readonly orchestrator: AiProviderOrchestratorService
  ) { }

  private findMatchingGlobalQuestion(
    label: string,
    globals: GlobalQuestion[]
  ): GlobalQuestion | null {
    const norm = normalizeQuestionKey(label);
    if (!norm) return null;

    const exact = globals.find(
      (g) =>
        g.normalizedKey === norm ||
        g.aliases.some((alias) => normalizeQuestionKey(alias) === norm)
    );
    if (exact) return exact;

    let best: GlobalQuestion | null = null;
    let bestScore = 0;

    for (const g of globals) {
      const candidates = [g.question, ...g.aliases];
      for (const candidate of candidates) {
        const score = tokenOverlapScore(label, candidate);
        if (score > bestScore) {
          bestScore = score;
          best = g;
        }
      }
    }

    return bestScore >= 0.58 ? best : null;
  }

  private async upsertEncounteredQuestion(params: {
    label: string;
    url?: string;
    category?: string;
    mappedRuleId?: string;
    existingMatch?: GlobalQuestion | null;
  }): Promise<GlobalQuestion | null> {
    const cleanLabel = params.label.replace(/\s+/g, " ").trim();
    const norm = normalizeQuestionKey(cleanLabel);
    if (!norm) return null;

    if (params.existingMatch) {
      const hasAlias =
        params.existingMatch.normalizedKey === norm ||
        params.existingMatch.aliases.some(
          (a) => normalizeQuestionKey(a) === norm
        );

      return this.prisma.globalQuestion.update({
        where: { id: params.existingMatch.id },
        data: {
          encounterCount: { increment: 1 },
          ...(!hasAlias
            ? {
              aliases: Array.from(
                new Set([...params.existingMatch.aliases, cleanLabel])
              ).slice(0, 30),
            }
            : {}),
          ...(params.mappedRuleId && !params.existingMatch.mappedRuleId
            ? { mappedRuleId: params.mappedRuleId }
            : {}),
        },
      });
    }

    const existingExact = await this.prisma.globalQuestion.findUnique({
      where: { normalizedKey: norm },
    });

    if (existingExact) {
      return this.prisma.globalQuestion.update({
        where: { id: existingExact.id },
        data: {
          encounterCount: { increment: 1 },
          ...(params.mappedRuleId && !existingExact.mappedRuleId
            ? { mappedRuleId: params.mappedRuleId }
            : {}),
        },
      });
    }

    return this.prisma.globalQuestion.create({
      data: {
        normalizedKey: norm,
        question: cleanLabel,
        aliases: [],
        category: params.category || "custom",
        keywords: extractKeywords(cleanLabel),
        mappedRuleId: params.mappedRuleId ?? null,
        encounterCount: 1,
        firstSeenUrl: params.url ?? null,
      },
    });
  }

  public async resolveBatch(
    userId: string,
    input: ResolveQuestionsBatchInput
  ): Promise<ResolveQuestionsBatchResponse> {
    const [profile, globals] = await Promise.all([
      this.profileService.getProfile(userId),
      this.prisma.globalQuestion.findMany({
        orderBy: { encounterCount: "desc" },
        take: 500,
      }),
    ]);

    const matches: ResolvedQuestionMatch[] = [];
    let recordedNewCount = 0;

    for (const q of input.questions) {
      const cleanLabel = q.label.replace(/\s+/g, " ").trim();
      const det = answerScreeningQuestion(cleanLabel, profile, q.options);

      if (det.matched && det.answer) {
        matches.push({
          targetId: q.targetId,
          label: cleanLabel,
          matched: true,
          answer: det.answer,
          source: det.source,
        });
        continue;
      }

      const globalMatch = this.findMatchingGlobalQuestion(cleanLabel, globals);
      if (globalMatch) {
        const candidates = [globalMatch.question, ...globalMatch.aliases];
        let resolvedAnswer: string | null = null;
        let resolvedSource = "global_variant";

        for (const candidate of candidates) {
          const variantDet = answerScreeningQuestion(
            candidate,
            profile,
            q.options
          );
          if (variantDet.matched && variantDet.answer) {
            resolvedAnswer = variantDet.answer;
            resolvedSource = `global_variant:${variantDet.source}`;
            break;
          }
        }

        const updated = await this.upsertEncounteredQuestion({
          label: cleanLabel,
          url: input.url,
          existingMatch: globalMatch,
        }).catch(() => globalMatch);

        matches.push({
          targetId: q.targetId,
          label: cleanLabel,
          matched: Boolean(resolvedAnswer),
          answer: resolvedAnswer,
          source: resolvedAnswer ? resolvedSource : "global_unanswered",
          ...(updated?.id ? { globalQuestionId: updated.id } : {}),
        });
        continue;
      }

      if (!isNoisyControlLabel(cleanLabel)) {
        const created = await this.upsertEncounteredQuestion({
          label: cleanLabel,
          url: input.url,
        }).catch(() => null);
        if (created) {
          recordedNewCount += 1;
          globals.push(created);
        }
        matches.push({
          targetId: q.targetId,
          label: cleanLabel,
          matched: false,
          answer: null,
          source: "recorded_new",
          ...(created?.id ? { globalQuestionId: created.id } : {}),
        });
      } else {
        matches.push({
          targetId: q.targetId,
          label: cleanLabel,
          matched: false,
          answer: null,
          source: "ignored_control",
        });
      }
    }

    return { matches, recordedNewCount };
  }

  public async listCommunityQuestions(userId: string): Promise<{
    unanswered: GlobalQuestionDto[];
    all: GlobalQuestionDto[];
  }> {
    const [profile, records] = await Promise.all([
      this.profileService.getProfile(userId),
      this.prisma.globalQuestion.findMany({
        orderBy: [{ encounterCount: "desc" }, { updatedAt: "desc" }],
        take: 150,
      }),
    ]);

    const dtos = records.map((r) => toDto(r, profile));
    return {
      unanswered: dtos.filter((item) => !item.alreadyAnswered),
      all: dtos,
    };
  }

  public async learnQuestion(
    userId: string,
    input: LearnQuestionInput
  ): Promise<{ saved: true; globalQuestionId: string | null }> {
    const cleanQ = input.question.replace(/\s+/g, " ").trim();
    const globals = await this.prisma.globalQuestion.findMany({
      orderBy: { encounterCount: "desc" },
      take: 400,
    });

    const existing = this.findMatchingGlobalQuestion(cleanQ, globals);
    const savedGlobal = await this.upsertEncounteredQuestion({
      label: input.variantLabel?.trim() || cleanQ,
      url: input.url,
      category: input.category,
      mappedRuleId: input.mappedRuleId,
      existingMatch: existing,
    }).catch(() => null);

    if (input.saveToUserProfile && input.answer?.trim()) {
      const profile = await this.profileService.getProfile(userId);
      const normQ = normalizeQuestionKey(cleanQ);
      const currentAnswers = [...profile.screeningAnswers];
      const existingIdx = currentAnswers.findIndex(
        (item) => normalizeQuestionKey(item.question) === normQ
      );

      const nextKeywords = extractKeywords(
        `${cleanQ} ${input.variantLabel ?? ""}`
      );

      if (existingIdx >= 0) {
        currentAnswers[existingIdx] = {
          ...currentAnswers[existingIdx]!,
          answer: input.answer.trim(),
          keywords: Array.from(
            new Set([
              ...currentAnswers[existingIdx]!.keywords,
              ...nextKeywords,
            ])
          ).slice(0, 20),
        };
      } else {
        currentAnswers.unshift({
          id: `learned-${Date.now()}`,
          question: cleanQ,
          answer: input.answer.trim(),
          category: input.category ?? "custom",
          keywords: nextKeywords,
        });
      }

      await this.profileService.updateProfile(userId, {
        screeningAnswers: currentAnswers.slice(0, 100),
      });
    }

    return {
      saved: true,
      globalQuestionId: savedGlobal?.id ?? null,
    };
  }

  public async suggestAnswersWithAi(
    userId: string,
    input: SuggestQuestionAnswersInput
  ): Promise<{ suggestions: SuggestedQuestionAnswer[] }> {
    const profile = await this.profileService.getProfile(userId);

    const profileSummary = [
      `Name: ${profile.fullName ?? ""}`,
      `Headline: ${profile.headline ?? ""}`,
      `Target Roles: ${profile.targetRoles.join(", ")}`,
      `Years Experience: ${profile.yearsOfExperience ?? ""}`,
      `Skills: ${profile.skills.join(", ")}`,
      `Current Location: ${profile.currentLocation ?? ""}`,
      `Preferred Locations: ${profile.preferredLocations.join(", ")}`,
      `Willing to Relocate: ${profile.willingToRelocate ? "Yes" : "No"}`,
      `Work Authorization: ${profile.workAuthorization ?? "Authorized"}`,
      `Notice Period: ${profile.noticePeriod ?? ""}`,
      `Current Salary: ${profile.currentSalary ?? ""}`,
      `Expected Salary: ${profile.expectedSalary ?? ""}`,
      `Education: ${profile.educationSummary ?? ""}`,
      `Experience Summary: ${profile.experienceSummary ?? ""}`,
      `Highlights: ${profile.highlights.join(" | ")}`,
      profile.resumeText ? `Resume:\n${profile.resumeText.slice(0, 2500)}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const prompt = `Draft concise, honest, ready-to-paste job application answers for a candidate based STRICTLY on their profile below.

CANDIDATE PROFILE:
${profileSummary}

QUESTIONS TO ANSWER:
${input.questions.map((q) => `- id="${q.id}": ${q.question}`).join("\n")}

RULES:
1. Keep numeric answers short (e.g. "2" or "6 LPA" or "Immediate").
2. Keep yes/no questions simple ("Yes" or "No").
3. Keep open-ended engineering questions concise (1-3 crisp sentences, plain text, no markdown).
4. Pick category from: "eligibility", "location", "compensation", "availability", "experience", "screening", "diversity", "custom".
5. Include 2-6 short search keywords per question.

Return ONLY valid JSON:
{
  "suggestions": [
    {
      "id": "...",
      "suggestedAnswer": "...",
      "category": "custom",
      "keywords": ["kw1", "kw2"]
    }
  ]
}`;

    const raw = await this.orchestrator.executeRawJson(
      userId,
      prompt,
      "You draft concise candidate screening answers in valid JSON."
    );

    const rawList = Array.isArray(raw.suggestions)
      ? (raw.suggestions as Array<{
        id?: unknown;
        suggestedAnswer?: unknown;
        category?: unknown;
        keywords?: unknown;
      }>)
      : [];

    const qMap = new Map(input.questions.map((q) => [q.id, q.question]));
    const allowedCategories = new Set<ScreeningCategory>([
      "eligibility",
      "location",
      "compensation",
      "availability",
      "experience",
      "screening",
      "diversity",
      "custom",
    ]);

    const suggestions: SuggestedQuestionAnswer[] = [];
    for (const item of rawList) {
      const id = typeof item.id === "string" ? item.id : "";
      const qText = qMap.get(id);
      const ans =
        typeof item.suggestedAnswer === "string"
          ? item.suggestedAnswer.trim()
          : "";
      if (!qText || !ans) continue;

      const catRaw =
        typeof item.category === "string"
          ? (item.category as ScreeningCategory)
          : "custom";
      const category = allowedCategories.has(catRaw) ? catRaw : "custom";
      const keywords = Array.isArray(item.keywords)
        ? item.keywords
          .filter((k): k is string => typeof k === "string" && k.trim().length > 1)
          .map((k) => k.trim().toLowerCase())
          .slice(0, 8)
        : extractKeywords(qText);

      suggestions.push({
        id,
        question: qText,
        suggestedAnswer: ans,
        category,
        keywords,
      });
    }

    return { suggestions };
  }
}

