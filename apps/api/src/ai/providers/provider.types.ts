import type { AiProviderId } from "@repo/shared";

export class ProviderQuotaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProviderQuotaError";
  }
}

export class ProviderInvalidKeyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProviderInvalidKeyError";
  }
}

export class ProviderTransientError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProviderTransientError";
  }
}

export interface ProviderJsonRequest {
  apiKey: string;
  model: string;
  prompt: string;
  systemInstruction?: string;
}

export interface AiProviderAdapter {
  readonly id: AiProviderId;
  readonly defaultModel: string;
  completeJson(req: ProviderJsonRequest): Promise<Record<string, unknown>>;
}

export function extractJsonObjectFromText(
  rawText: string
): Record<string, unknown> {
  const trimmed = rawText
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    return JSON.parse(trimmed) as Record<string, unknown>;
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start !== -1 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1)) as Record<
        string,
        unknown
      >;
    }
    throw new ProviderTransientError("Model returned malformed JSON response");
  }
}

