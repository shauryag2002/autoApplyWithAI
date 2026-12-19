import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
} from "@nestjs/common";
import {
  AI_PROVIDER_CATALOG,
  parseAutoApplyBatchPlan,
  type AiProviderConfigDto,
  type AiProviderId,
  type AutoApplyBatchPlan,
  type GeminiKeyStatus,
  type ReorderAiProvidersInput,
  type TestAiProviderInput,
  type UpsertAiProviderInput,
} from "@repo/shared";
import { decryptSecret, encryptSecret, maskApiKey } from "../../common/crypto";
import { getEnv } from "../../common/env";
import { PrismaService } from "../../prisma/prisma.service";
import { GeminiService } from "../../profile/gemini.service";
import { GeminiProviderAdapter } from "./gemini.provider";
import { GroqProviderAdapter } from "./groq.provider";
import { OpenAiCompatibleProviderAdapter } from "./openai-compatible.provider";
import {
  ProviderInvalidKeyError,
  ProviderQuotaError,
  type AiProviderAdapter,
} from "./provider.types";

interface ProviderCandidate {
  provider: AiProviderId;
  model: string;
  apiKey: string;
  source: "user" | "legacy-user" | "pool" | "env";
  poolKeyId?: string;
}

const DEFAULT_PRIORITIES: Record<AiProviderId, number> = {
  groq: 1,
  cerebras: 2,
  openrouter: 3,
  gemini: 4,
  ollama: 5,
};

@Injectable()
export class AiProviderOrchestratorService {
  private readonly logger = new Logger(AiProviderOrchestratorService.name);
  private readonly adapters: Record<AiProviderId, AiProviderAdapter> = {
    groq: new GroqProviderAdapter(),
    cerebras: new OpenAiCompatibleProviderAdapter({
      id: "cerebras",
      endpointUrl: "https://api.cerebras.ai/v1/chat/completions",
      defaultModel: "gpt-oss-120b",
    }),
    openrouter: new OpenAiCompatibleProviderAdapter({
      id: "openrouter",
      endpointUrl: "https://openrouter.ai/api/v1/chat/completions",
      defaultModel: "openrouter/free",
      extraHeaders: { "X-Title": "AutoApply AI" },
    }),
    gemini: new GeminiProviderAdapter(),
    ollama: new OpenAiCompatibleProviderAdapter({
      id: "ollama",
      endpointUrl: "http://localhost:11434/v1/chat/completions",
      defaultModel: "qwen2.5:3b",
      requiresAuthHeader: false,
    }),
  };

  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
    @Inject(GeminiService)
    private readonly geminiService: GeminiService
  ) { }

  private getSystemEnvKey(provider: AiProviderId): string {
    const env = getEnv();
    switch (provider) {
      case "groq":
        return env.GROQ_API_KEY.trim();
      case "cerebras":
        return env.CEREBRAS_API_KEY.trim();
      case "openrouter":
        return env.OPENROUTER_API_KEY.trim();
      case "gemini":
        return env.SYSTEM_GEMINI_API_KEY.trim();
      case "ollama":
        return "";
    }
  }

  private getDefaultPriority(provider: AiProviderId): number {
    return DEFAULT_PRIORITIES[provider] ?? 10;
  }

  public async listProviders(userId: string): Promise<AiProviderConfigDto[]> {
    const profile = await this.prisma.userProfile.findUnique({
      where: { userId },
      select: {
        aiProviders: true,
        geminiApiKeyEncrypted: true,
        geminiKeyStatus: true,
        updatedAt: true,
      },
    });

    const storedMap = new Map(
      (profile?.aiProviders ?? []).map((item) => [item.provider, item])
    );

    const hasGlobalGeminiPool = Boolean(
      await this.prisma.geminiKeyPool.findFirst({
        where: { status: "ACTIVE" },
        select: { id: true },
      })
    );

    const results: AiProviderConfigDto[] = AI_PROVIDER_CATALOG.map((meta) => {
      const stored = storedMap.get(meta.id);
      let encryptedKey = stored?.apiKeyEncrypted ?? null;
      let status = (stored?.status as GeminiKeyStatus | undefined) ?? "NONE";

      if (
        meta.id === "gemini" &&
        !encryptedKey &&
        profile?.geminiApiKeyEncrypted
      ) {
        encryptedKey = profile.geminiApiKeyEncrypted;
        status = profile.geminiKeyStatus as GeminiKeyStatus;
      }

      let masked: string | null = null;
      if (encryptedKey) {
        try {
          const decrypted = decryptSecret(encryptedKey);
          masked =
            meta.id === "ollama" ? decrypted : maskApiKey(decrypted);
        } catch {
          masked = "••••••••";
        }
      }

      const hasSystemFallbackKey =
        Boolean(this.getSystemEnvKey(meta.id)) ||
        (meta.id === "gemini" && hasGlobalGeminiPool);

      const defaultEnabled = meta.id !== "ollama";
      const resolvedStatus: GeminiKeyStatus =
        meta.id === "ollama"
          ? (stored?.enabled ? "ACTIVE" : "NONE")
          : encryptedKey
            ? status
            : "NONE";

      return {
        provider: meta.id,
        enabled: stored?.enabled ?? defaultEnabled,
        priority: stored?.priority ?? this.getDefaultPriority(meta.id),
        model: stored?.model || meta.defaultModel,
        hasApiKey: Boolean(encryptedKey),
        hasSystemFallbackKey,
        apiKeyMasked: masked,
        status: resolvedStatus,
        lastError: stored?.lastError ?? null,
        updatedAt: stored?.updatedAt ? stored.updatedAt.toISOString() : null,
      };
    });

    return results.sort((a, b) => a.priority - b.priority);
  }

  public async upsertProvider(
    userId: string,
    input: UpsertAiProviderInput
  ): Promise<AiProviderConfigDto[]> {
    const profile = await this.prisma.userProfile.findUnique({
      where: { userId },
      select: { id: true, aiProviders: true, geminiApiKeyEncrypted: true },
    });

    if (!profile) {
      await this.prisma.userProfile.create({ data: { userId } });
    }

    const existingList = [...(profile?.aiProviders ?? [])];
    const meta = AI_PROVIDER_CATALOG.find((p) => p.id === input.provider)!;
    const index = existingList.findIndex(
      (item) => item.provider === input.provider
    );
    const current = index >= 0 ? existingList[index] : undefined;

    let nextEncrypted = current?.apiKeyEncrypted ?? null;
    let nextStatus: GeminiKeyStatus =
      (current?.status as GeminiKeyStatus | undefined) ?? "NONE";
    let nextLastError = current?.lastError ?? null;

    if (input.clearApiKey) {
      nextEncrypted = null;
      nextStatus = "NONE";
      nextLastError = null;
    } else if (input.apiKey?.trim()) {
      nextEncrypted = encryptSecret(input.apiKey.trim());
      nextStatus = "ACTIVE";
      nextLastError = null;
    } else if (
      input.provider === "gemini" &&
      !nextEncrypted &&
      profile?.geminiApiKeyEncrypted
    ) {
      nextEncrypted = profile.geminiApiKeyEncrypted;
      nextStatus = "ACTIVE";
    } else if (input.provider === "ollama" && (input.enabled ?? current?.enabled)) {
      nextStatus = "ACTIVE";
    }

    const nextEntry = {
      provider: input.provider,
      enabled:
        input.enabled ??
        current?.enabled ??
        (input.provider !== "ollama" || Boolean(input.apiKey?.trim())),
      priority:
        input.priority ??
        current?.priority ??
        this.getDefaultPriority(input.provider),
      model: input.model?.trim() || current?.model || meta.defaultModel,
      apiKeyEncrypted: nextEncrypted,
      status: nextStatus,
      lastError: nextLastError,
      updatedAt: new Date(),
    };

    if (index >= 0) {
      existingList[index] = nextEntry;
    } else {
      existingList.push(nextEntry);
    }

    const extraData: Record<string, unknown> = {
      aiProviders: existingList,
    };

    if (input.provider === "gemini") {
      if (input.clearApiKey) {
        extraData.geminiApiKeyEncrypted = null;
        extraData.geminiKeyStatus = "NONE";
        await this.geminiService.removeContributedGlobalKeys(userId);
      } else if (input.apiKey?.trim()) {
        extraData.geminiApiKeyEncrypted = nextEncrypted;
        extraData.geminiKeyStatus = "ACTIVE";
        extraData.geminiKeyExhaustedAt = null;
        await this.geminiService.registerGlobalKey(input.apiKey.trim(), userId);
      }
    }

    await this.prisma.userProfile.update({
      where: { userId },
      data: extraData,
    });

    return this.listProviders(userId);
  }

  public async reorderProviders(
    userId: string,
    input: ReorderAiProvidersInput
  ): Promise<AiProviderConfigDto[]> {
    const profile = await this.prisma.userProfile.findUnique({
      where: { userId },
      select: { aiProviders: true },
    });

    const existingMap = new Map(
      (profile?.aiProviders ?? []).map((item) => [item.provider, item])
    );

    const nextList = AI_PROVIDER_CATALOG.map((meta) => {
      const existing = existingMap.get(meta.id);
      const explicitIndex = input.order.indexOf(meta.id);
      const priority =
        explicitIndex >= 0
          ? explicitIndex + 1
          : input.order.length + this.getDefaultPriority(meta.id);

      return {
        provider: meta.id,
        enabled: existing?.enabled ?? meta.id !== "ollama",
        priority,
        model: existing?.model || meta.defaultModel,
        apiKeyEncrypted: existing?.apiKeyEncrypted ?? null,
        status: (existing?.status as GeminiKeyStatus | undefined) ?? "NONE",
        lastError: existing?.lastError ?? null,
        updatedAt: new Date(),
      };
    });

    await this.prisma.userProfile.update({
      where: { userId },
      data: { aiProviders: nextList },
    });

    return this.listProviders(userId);
  }

  public async testProvider(
    userId: string,
    input: TestAiProviderInput
  ): Promise<{ ok: boolean; model: string; message: string }> {
    const adapter = this.adapters[input.provider];
    const meta = AI_PROVIDER_CATALOG.find((p) => p.id === input.provider)!;

    let apiKey = input.apiKey?.trim() ?? "";
    let model = input.model?.trim() || meta.defaultModel;

    if (!apiKey) {
      const profile = await this.prisma.userProfile.findUnique({
        where: { userId },
        select: { aiProviders: true, geminiApiKeyEncrypted: true },
      });
      const stored = profile?.aiProviders.find((p) => p.provider === input.provider);
      if (stored?.model && !input.model) {
        model = stored.model;
      }
      if (stored?.apiKeyEncrypted) {
        apiKey = decryptSecret(stored.apiKeyEncrypted);
      } else if (input.provider === "gemini" && profile?.geminiApiKeyEncrypted) {
        apiKey = decryptSecret(profile.geminiApiKeyEncrypted);
      } else {
        apiKey = this.getSystemEnvKey(input.provider);
      }
    }

    if (!apiKey && meta.requiresApiKey) {
      throw new BadRequestException(
        `No API key found for ${meta.name}. Paste a key first.`
      );
    }

    try {
      await adapter.completeJson({
        apiKey,
        model,
        prompt: 'Respond with exact JSON: {"ok":true}',
      });
      return {
        ok: true,
        model,
        message: `${meta.name} (${model}) connected successfully.`,
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new BadRequestException(`${meta.name} test failed: ${msg}`);
    }
  }

  private async buildCloudExecutionQueue(
    userId: string
  ): Promise<ProviderCandidate[]> {
    const profile = await this.prisma.userProfile.findUnique({
      where: { userId },
      select: {
        aiProviders: true,
        geminiApiKeyEncrypted: true,
        geminiKeyStatus: true,
      },
    });

    const configured = await this.listProviders(userId);
    const storedMap = new Map(
      (profile?.aiProviders ?? []).map((p) => [p.provider, p])
    );

    const queue: ProviderCandidate[] = [];
    const seenKeys = new Set<string>();

    const pushCandidate = (candidate: ProviderCandidate) => {
      const dedupeKey = `${candidate.provider}:${candidate.apiKey}`;
      if (!candidate.apiKey || seenKeys.has(dedupeKey)) return;
      seenKeys.add(dedupeKey);
      queue.push(candidate);
    };

    for (const item of configured) {
      if (!item.enabled || item.provider === "ollama") continue;
      const stored = storedMap.get(item.provider);

      if (stored?.apiKeyEncrypted && stored.status !== "INVALID") {
        try {
          pushCandidate({
            provider: item.provider,
            model: item.model,
            apiKey: decryptSecret(stored.apiKeyEncrypted),
            source: "user",
          });
        } catch {
          // Ignore decrypt errors
        }
      } else if (
        item.provider === "gemini" &&
        profile?.geminiApiKeyEncrypted &&
        profile.geminiKeyStatus !== "INVALID"
      ) {
        try {
          pushCandidate({
            provider: "gemini",
            model: item.model,
            apiKey: decryptSecret(profile.geminiApiKeyEncrypted),
            source: "legacy-user",
          });
        } catch {
          // Ignore decrypt errors
        }
      }
    }

    for (const item of configured) {
      if (!item.enabled || item.provider === "ollama") continue;
      const envKey = this.getSystemEnvKey(item.provider);
      if (envKey) {
        pushCandidate({
          provider: item.provider,
          model: item.model,
          apiKey: envKey,
          source: "env",
        });
      }
    }

    const geminiConfig = configured.find((p) => p.provider === "gemini");
    if (!geminiConfig || geminiConfig.enabled) {
      const poolKeys = await this.prisma.geminiKeyPool.findMany({
        where: { status: "ACTIVE" },
        orderBy: { lastUsedAt: "asc" },
        take: 4,
      });
      for (const poolKey of poolKeys) {
        try {
          pushCandidate({
            provider: "gemini",
            model: geminiConfig?.model ?? "gemini-2.5-flash",
            apiKey: decryptSecret(poolKey.keyEncrypted),
            source: "pool",
            poolKeyId: poolKey.id,
          });
        } catch {
          // Ignore decrypt errors
        }
      }
    }

    return queue;
  }

  private async markProviderOutcome(
    userId: string,
    candidate: ProviderCandidate,
    status: GeminiKeyStatus,
    lastError: string | null
  ): Promise<void> {
    if (candidate.poolKeyId) {
      await this.prisma.geminiKeyPool
        .update({
          where: { id: candidate.poolKeyId },
          data: {
            status,
            ...(status === "ACTIVE"
              ? { lastUsedAt: new Date() }
              : { exhaustedAt: new Date() }),
          },
        })
        .catch(() => { });
      return;
    }

    if (candidate.source !== "user" && candidate.source !== "legacy-user") {
      return;
    }

    const profile = await this.prisma.userProfile.findUnique({
      where: { userId },
      select: { aiProviders: true },
    });
    if (!profile) return;

    const existingList = [...profile.aiProviders];
    const idx = existingList.findIndex(
      (item) => item.provider === candidate.provider
    );
    if (idx >= 0) {
      existingList[idx] = {
        ...existingList[idx]!,
        status,
        lastError,
        updatedAt: new Date(),
      };
      await this.prisma.userProfile
        .update({
          where: { userId },
          data: { aiProviders: existingList },
        })
        .catch(() => { });
    }
  }

  public async executeRawJson(
    userId: string,
    prompt: string,
    systemInstruction = "Return ONLY a valid JSON object matching the instructions."
  ): Promise<Record<string, unknown>> {
    const queue = await this.buildCloudExecutionQueue(userId);
    if (queue.length === 0) {
      throw new HttpException(
        {
          message:
            "No AI provider API keys configured. Open /models to add Groq, Cerebras, OpenRouter, or Gemini (or enable Local Ollama in the extension).",
          code: "AI_PROVIDER_KEY_REQUIRED",
        },
        HttpStatus.TOO_MANY_REQUESTS
      );
    }

    const errors: string[] = [];

    for (const candidate of queue) {
      const adapter = this.adapters[candidate.provider];
      try {
        const rawJson = await adapter.completeJson({
          apiKey: candidate.apiKey,
          model: candidate.model,
          prompt,
          systemInstruction,
        });

        await this.markProviderOutcome(userId, candidate, "ACTIVE", null);
        return rawJson;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        errors.push(`${candidate.provider} (${candidate.model}): ${msg}`);
        this.logger.warn(
          `Provider ${candidate.provider} (${candidate.source}) failed, trying next: ${msg}`
        );

        if (err instanceof ProviderInvalidKeyError) {
          await this.markProviderOutcome(userId, candidate, "INVALID", msg);
        } else if (err instanceof ProviderQuotaError) {
          await this.markProviderOutcome(userId, candidate, "EXHAUSTED", msg);
        }
      }
    }

    throw new HttpException(
      {
        message: `All configured AI providers failed: ${errors.join(" | ")}`,
        code: "ALL_AI_PROVIDERS_FAILED",
      },
      HttpStatus.BAD_GATEWAY
    );
  }

  public async executeAutoApplyPlan(
    userId: string,
    prompt: string
  ): Promise<AutoApplyBatchPlan> {
    const rawJson = await this.executeRawJson(
      userId,
      prompt,
      "You are a precise browser form-filling agent. Always return a single valid JSON object with an 'actions' array matching the requested schema."
    );
    return parseAutoApplyBatchPlan(rawJson);
  }
}
