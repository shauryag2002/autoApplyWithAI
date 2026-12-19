"use client";

import type {
  AiProviderConfigDto,
  AiProviderMetadata,
  UpsertAiProviderInput,
} from "@repo/shared";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ExternalLink,
  FlaskConical,
  KeyRound,
  Loader2,
  Save,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";

interface ProviderCardProps {
  meta: AiProviderMetadata;
  config: AiProviderConfigDto;
  index: number;
  totalCount: number;
  saving: boolean;
  testing: boolean;
  onSave: (input: UpsertAiProviderInput) => Promise<void>;
  onTest: (model: string, apiKey?: string) => Promise<{ ok: boolean; message: string }>;
  onMove: (direction: "up" | "down") => Promise<void>;
}

const STATUS_BADGE: Record<AiProviderConfigDto["status"], string> = {
  ACTIVE: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  EXHAUSTED: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  INVALID: "border-red-500/30 bg-red-500/10 text-red-300",
  NONE: "border-zinc-700 bg-zinc-800/80 text-zinc-400",
};

export function ProviderCard({
  meta,
  config,
  index,
  totalCount,
  saving,
  testing,
  onSave,
  onTest,
  onMove,
}: ProviderCardProps) {
  const [model, setModel] = useState(config.model || meta.defaultModel);
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [enabled, setEnabled] = useState(config.enabled);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    setModel(config.model || meta.defaultModel);
    setEnabled(config.enabled);
  }, [config.model, config.enabled, meta.defaultModel]);

  const handleSave = async () => {
    setFeedback(null);
    await onSave({
      provider: meta.id,
      enabled,
      model,
      ...(apiKeyInput.trim() ? { apiKey: apiKeyInput.trim() } : {}),
    });
    setApiKeyInput("");
    setFeedback({
      ok: true,
      message: `${meta.name} settings saved securely.`,
    });
  };

  const handleClearKey = async () => {
    setFeedback(null);
    await onSave({
      provider: meta.id,
      clearApiKey: true,
    });
    setApiKeyInput("");
    setFeedback({
      ok: true,
      message: `Removed personal ${meta.name} key.`,
    });
  };

  const handleToggleEnabled = async () => {
    const nextEnabled = !enabled;
    setEnabled(nextEnabled);
    setFeedback(null);
    await onSave({
      provider: meta.id,
      enabled: nextEnabled,
      model,
    });
  };

  const handleTest = async () => {
    setFeedback(null);
    const result = await onTest(model, apiKeyInput.trim() || undefined);
    setFeedback(result);
  };

  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-zinc-800 px-2 py-0.5 font-mono text-[11px] font-semibold text-zinc-200">
              #{index + 1} {index === 0 ? "Primary" : "Fallback"}
            </span>
            <h2 className="text-base font-semibold text-zinc-100">
              {meta.name}
            </h2>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase ${STATUS_BADGE[config.status]}`}
            >
              {config.status}
            </span>
            {config.hasSystemFallbackKey && !config.hasApiKey ? (
              <span className="rounded-full border border-sky-500/30 bg-sky-500/10 px-2.5 py-0.5 text-[10px] font-medium text-sky-300">
                Shared fallback active
              </span>
            ) : null}
          </div>
          <p className="text-xs leading-relaxed text-zinc-400">
            {meta.description}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={index === 0 || saving}
              onClick={() => void onMove("up")}
              title="Higher priority"
              className="rounded-lg border border-zinc-800 bg-zinc-950 p-1.5 text-zinc-400 transition hover:text-zinc-100 disabled:opacity-40"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={index === totalCount - 1 || saving}
              onClick={() => void onMove("down")}
              title="Lower priority"
              className="rounded-lg border border-zinc-800 bg-zinc-950 p-1.5 text-zinc-400 transition hover:text-zinc-100 disabled:opacity-40"
            >
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            onClick={() => void handleToggleEnabled()}
            disabled={saving}
            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition ${enabled
                ? "border-emerald-500/60 bg-emerald-600"
                : "border-zinc-700 bg-zinc-800"
              }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition ${enabled ? "translate-x-4" : "translate-x-0.5"
                }`}
            />
          </button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-zinc-300">
            Model
          </label>
          <select
            value={model}
            onChange={(e) => setModel(e.target.value)}
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
          >
            {meta.models.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label className="text-xs font-medium text-zinc-300">
              {meta.requiresApiKey ? "API Key" : "Local Base URL (Optional)"}{" "}
              {config.apiKeyMasked ? (
                <span className="font-mono text-[11px] text-emerald-400">
                  ({config.apiKeyMasked})
                </span>
              ) : null}
            </label>
            <a
              href={meta.docsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400 hover:text-emerald-300"
            >
              {meta.requiresApiKey ? "Get free key" : "Install Ollama"}{" "}
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
          <div className="relative">
            <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
            <input
              type={meta.requiresApiKey ? "password" : "text"}
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder={
                meta.requiresApiKey
                  ? config.hasApiKey
                    ? "Enter new key to replace existing"
                    : `Paste ${meta.name} key (${meta.keyPrefixHint})`
                  : meta.keyPrefixHint
              }
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 py-2 pl-9 pr-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {config.lastError ? (
        <p className="mt-3 rounded-lg border border-amber-500/30 bg-amber-950/30 px-3 py-2 text-[11px] text-amber-300">
          Last provider error: {config.lastError}
        </p>
      ) : null}

      {feedback ? (
        <div
          className={`mt-3 flex items-center gap-2 rounded-lg border px-3 py-2 text-[11px] ${feedback.ok
              ? "border-emerald-500/30 bg-emerald-950/30 text-emerald-300"
              : "border-red-500/30 bg-red-950/30 text-red-300"
            }`}
        >
          {feedback.ok ? (
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          ) : null}
          <span>{feedback.message}</span>
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-zinc-800/80 pt-3">
        {config.hasApiKey ? (
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleClearKey()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs font-medium text-zinc-400 transition hover:border-red-500/40 hover:text-red-300 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Remove Key
          </button>
        ) : null}

        <button
          type="button"
          disabled={
            testing ||
            (meta.requiresApiKey &&
              !config.hasApiKey &&
              !config.hasSystemFallbackKey &&
              !apiKeyInput.trim())
          }
          onClick={() => void handleTest()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800 disabled:opacity-50"
        >
          {testing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" />
          ) : (
            <FlaskConical className="h-3.5 w-3.5 text-emerald-400" />
          )}
          Test Connection
        </button>

        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSave()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
        >
          {saving ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Save className="h-3.5 w-3.5" />
          )}
          Save Provider
        </button>
      </div>
    </div>
  );
}

