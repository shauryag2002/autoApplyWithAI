import type { AiProviderId } from "@repo/shared";
import {
  extractJsonObjectFromText,
  ProviderInvalidKeyError,
  ProviderQuotaError,
  ProviderTransientError,
  type AiProviderAdapter,
  type ProviderJsonRequest,
} from "./provider.types";

export interface OpenAiCompatibleOptions {
  id: AiProviderId;
  endpointUrl: string;
  defaultModel: string;
  requiresAuthHeader?: boolean;
  extraHeaders?: Record<string, string>;
}

export class OpenAiCompatibleProviderAdapter implements AiProviderAdapter {
  public readonly id: AiProviderId;
  public readonly defaultModel: string;
  private readonly endpointUrl: string;
  private readonly requiresAuthHeader: boolean;
  private readonly extraHeaders: Record<string, string>;

  constructor(options: OpenAiCompatibleOptions) {
    this.id = options.id;
    this.endpointUrl = options.endpointUrl;
    this.defaultModel = options.defaultModel;
    this.requiresAuthHeader = options.requiresAuthHeader ?? true;
    this.extraHeaders = options.extraHeaders ?? {};
  }

  public async completeJson(
    req: ProviderJsonRequest
  ): Promise<Record<string, unknown>> {
    const messages: Array<{ role: "system" | "user"; content: string }> = [];
    if (req.systemInstruction) {
      messages.push({ role: "system", content: req.systemInstruction });
    }
    messages.push({ role: "user", content: req.prompt });

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...this.extraHeaders,
    };
    if (this.requiresAuthHeader && req.apiKey) {
      headers.Authorization = `Bearer ${req.apiKey}`;
    }

    const endpoint =
      this.id === "ollama" && req.apiKey?.startsWith("http")
        ? `${req.apiKey.replace(/\/+$/, "")}/chat/completions`
        : this.endpointUrl;

    const response = await fetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: req.model || this.defaultModel,
        messages,
        temperature: 0.1,
        response_format: { type: "json_object" },
      }),
    });

    const payload = (await response.json().catch(() => ({}))) as {
      error?: { message?: string; type?: string; code?: string };
      choices?: Array<{ message?: { content?: string | null } }>;
    };

    if (!response.ok) {
      const msg = payload.error?.message ?? `${this.id} HTTP ${response.status}`;
      const code = payload.error?.code ?? "";
      const lower = msg.toLowerCase();

      if (
        response.status === 401 ||
        response.status === 403 ||
        code === "invalid_api_key"
      ) {
        throw new ProviderInvalidKeyError(msg);
      }
      if (
        response.status === 429 ||
        code === "rate_limit_exceeded" ||
        lower.includes("rate limit") ||
        lower.includes("quota")
      ) {
        throw new ProviderQuotaError(msg);
      }
      throw new ProviderTransientError(msg);
    }

    const content = payload.choices?.[0]?.message?.content;
    if (!content) {
      throw new ProviderTransientError(`${this.id} returned an empty response`);
    }

    return extractJsonObjectFromText(content);
  }
}

