import {
  extractJsonObjectFromText,
  ProviderInvalidKeyError,
  ProviderQuotaError,
  ProviderTransientError,
  type AiProviderAdapter,
  type ProviderJsonRequest,
} from "./provider.types";

const GEMINI_MODEL_FALLBACK_CHAIN = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-3.5-flash-lite",
];

export class GeminiProviderAdapter implements AiProviderAdapter {
  public readonly id = "gemini" as const;
  public readonly defaultModel = "gemini-2.5-flash";

  public async completeJson(
    req: ProviderJsonRequest
  ): Promise<Record<string, unknown>> {
    const modelsToTry = Array.from(
      new Set([req.model || this.defaultModel, ...GEMINI_MODEL_FALLBACK_CHAIN])
    );

    let lastTransientError: Error | null = null;

    for (const model of modelsToTry) {
      try {
        return await this.invokeSingleModel(req.apiKey, model, req.prompt);
      } catch (err) {
        if (err instanceof ProviderInvalidKeyError) {
          throw err;
        }
        if (
          err instanceof ProviderTransientError ||
          err instanceof ProviderQuotaError
        ) {
          lastTransientError = err;
          continue;
        }
        throw err;
      }
    }

    throw (
      lastTransientError ??
      new ProviderTransientError("All Gemini fallback models failed")
    );
  }

  private async invokeSingleModel(
    apiKey: string,
    model: string,
    prompt: string
  ): Promise<Record<string, unknown>> {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const response = await fetch(endpoint, {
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

    if (response.status === 429) {
      throw new ProviderQuotaError(`Gemini ${model}: rate limit / quota exceeded`);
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
      const lower = errMsg.toLowerCase();

      if (
        response.status === 400 ||
        response.status === 401 ||
        response.status === 403
      ) {
        if (
          lower.includes("api key") ||
          statusStr === "PERMISSION_DENIED" ||
          statusStr === "UNAUTHENTICATED"
        ) {
          throw new ProviderInvalidKeyError(errMsg);
        }
      }

      if (
        statusStr === "RESOURCE_EXHAUSTED" ||
        lower.includes("quota") ||
        lower.includes("rate limit")
      ) {
        throw new ProviderQuotaError(errMsg);
      }

      if (
        lower.includes("high demand") ||
        lower.includes("overloaded") ||
        response.status >= 500
      ) {
        throw new ProviderTransientError(errMsg);
      }

      throw new ProviderTransientError(errMsg);
    }

    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      throw new ProviderTransientError(`Gemini ${model} returned an empty response`);
    }

    return extractJsonObjectFromText(rawText);
  }
}

