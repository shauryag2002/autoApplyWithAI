"use client";

import {
  AI_PROVIDER_CATALOG,
  type AiProviderConfigDto,
  type AiProviderId,
  type UpsertAiProviderInput,
} from "@repo/shared";
import { Cpu, GitBranch, Lock, RefreshCw, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../../hooks/useAuth";
import {
  fetchAiProviders,
  reorderAiProviders,
  testAiProvider,
  upsertAiProvider,
} from "../../lib/api";
import { EmptyState } from "../ui/EmptyState";
import { ProviderCard } from "./ProviderCard";

export function ModelsView() {
  const {
    token,
    loading: authLoading,
    error: authError,
    signInWithGoogle,
  } = useAuth();

  const [providers, setProviders] = useState<AiProviderConfigDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [savingProvider, setSavingProvider] = useState<AiProviderId | null>(null);
  const [testingProvider, setTestingProvider] = useState<AiProviderId | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadProviders = useCallback(async () => {
    if (!token) {
      setProviders([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const list = await fetchAiProviders(token);
      setProviders(list);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Failed to load AI providers"
      );
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadProviders();
  }, [loadProviders]);

  const handleSave = async (input: UpsertAiProviderInput) => {
    if (!token) return;
    setSavingProvider(input.provider);
    setError(null);
    try {
      const next = await upsertAiProvider(token, input);
      setProviders(next);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to update provider");
      throw err;
    } finally {
      setSavingProvider(null);
    }
  };

  const handleTest = async (
    provider: AiProviderId,
    model: string,
    apiKey?: string
  ): Promise<{ ok: boolean; message: string }> => {
    if (!token) {
      return { ok: false, message: "Sign in required" };
    }
    setTestingProvider(provider);
    try {
      if (provider === "ollama") {
        const stored = providers.find((p) => p.provider === "ollama");
        const base =
          apiKey?.trim() ||
          (stored?.apiKeyMasked?.startsWith("http")
            ? stored.apiKeyMasked
            : "http://localhost:11434/v1");
        const endpoint = `${base.replace(/\/+$/, "")}/chat/completions`;
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model,
            messages: [{ role: "user", content: 'Return {"ok":true}' }],
            format: "json",
          }),
        });
        if (!res.ok) {
          throw new Error(
            `Ollama HTTP ${res.status} — make sure "ollama serve" and "ollama pull ${model}" are running.`
          );
        }
        return {
          ok: true,
          message: `Local Ollama (${model}) connected directly from browser!`,
        };
      }

      const res = await testAiProvider(token, { provider, model, apiKey });
      return { ok: res.ok, message: res.message };
    } catch (err: unknown) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : "Provider test failed",
      };
    } finally {
      setTestingProvider(null);
    }
  };

  const handleMove = async (index: number, direction: "up" | "down") => {
    if (!token) return;
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= providers.length) return;

    const reordered = [...providers];
    const [moved] = reordered.splice(index, 1);
    if (!moved) return;
    reordered.splice(targetIndex, 0, moved);
    setProviders(reordered);

    setSavingProvider(moved.provider);
    try {
      const next = await reorderAiProviders(token, {
        order: reordered.map((p) => p.provider),
      });
      setProviders(next);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to reorder providers");
      await loadProviders();
    } finally {
      setSavingProvider(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <Cpu className="h-5 w-5 text-emerald-400" />
            <h1 className="text-xl font-bold tracking-tight text-zinc-50">
              AI Models &amp; Multi-Provider Fallback
            </h1>
          </div>
          <p className="mt-1 text-xs text-zinc-400">
            Configure one provider or chain multiple free APIs (Local Ollama,
            Groq, Cerebras, OpenRouter, Google Gemini). Requests run in priority
            order and automatically fail over on rate limits or demand spikes.
          </p>
        </div>

        {token ? (
          <button
            type="button"
            onClick={() => void loadProviders()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
            />
            Refresh
          </button>
        ) : null}
      </header>

      {authError || error ? (
        <div className="mt-4 rounded-lg border border-red-500/30 bg-red-950/40 px-4 py-2.5 text-xs text-red-300">
          {authError || error}
        </div>
      ) : null}

      {!token ? (
        <div className="mt-8">
          <EmptyState
            icon={<Lock className="h-5 w-5" />}
            title="Sign in with Google to configure AI Models"
            description="Your Groq and Gemini API keys are encrypted with AES-256-GCM before being stored in MongoDB."
            action={
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                disabled={authLoading}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                {authLoading ? "Signing in..." : "Sign in with Google"}
              </button>
            }
          />
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-zinc-100">
                <GitBranch className="h-4 w-4 text-emerald-400" />
                Automatic Provider Failover
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-400">
                Enable <strong>Local Ollama</strong> at #1 for unlimited offline
                fills, or chain free keys across <strong>Groq</strong>,{" "}
                <strong>Cerebras</strong>, <strong>OpenRouter</strong>, and{" "}
                <strong>Gemini</strong>.
              </p>
            </div>

            <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-zinc-100">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                Encrypted At Rest (AES-256-GCM)
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-400">
                Keys are encrypted in MongoDB, masked in every response, and you
                can configure a single provider or both at any time.
              </p>
            </div>
          </div>

          {loading && providers.length === 0 ? (
            <div className="space-y-4">
              <div className="h-48 animate-pulse rounded-xl border border-zinc-800 bg-zinc-900/40" />
              <div className="h-48 animate-pulse rounded-xl border border-zinc-800 bg-zinc-900/40" />
            </div>
          ) : (
            <div className="space-y-4">
              {providers.map((config, idx) => {
                const meta = AI_PROVIDER_CATALOG.find(
                  (item) => item.id === config.provider
                );
                if (!meta) return null;
                return (
                  <ProviderCard
                    key={config.provider}
                    meta={meta}
                    config={config}
                    index={idx}
                    totalCount={providers.length}
                    saving={savingProvider === config.provider}
                    testing={testingProvider === config.provider}
                    onSave={handleSave}
                    onTest={(model, apiKey) =>
                      handleTest(config.provider, model, apiKey)
                    }
                    onMove={(dir) => handleMove(idx, dir)}
                  />
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

