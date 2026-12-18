"use client";

import { Plus, X } from "lucide-react";
import { useState } from "react";

interface TagListInputProps {
  label: string;
  values: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  helperText?: string;
  suggestions?: string[];
  required?: boolean;
  error?: string;
}

export function TagListInput({
  label,
  values,
  onChange,
  placeholder = "Type and press Enter...",
  helperText,
  suggestions = [],
  required = false,
  error,
}: TagListInputProps) {
  const [draft, setDraft] = useState("");

  const addValue = (raw: string) => {
    const pieces = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (pieces.length === 0) return;

    const next = [...values];
    for (const piece of pieces) {
      if (!next.includes(piece)) {
        next.push(piece);
      }
    }
    onChange(next);
    setDraft("");
  };

  const removeValue = (target: string) => {
    onChange(values.filter((v) => v !== target));
  };

  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-medium text-zinc-300">
        {label}
        {required ? <span className="ml-1 text-red-400">*</span> : null}
      </label>

      <div className="flex gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addValue(draft);
            }
          }}
          placeholder={placeholder}
          className={`w-full rounded-lg border bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none ${
            error
              ? "border-red-500 focus:border-red-400"
              : "border-zinc-800 focus:border-emerald-500"
          }`}
        />
        <button
          type="button"
          onClick={() => addValue(draft)}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs font-medium text-zinc-200 transition hover:bg-zinc-700"
        >
          <Plus className="h-3.5 w-3.5" />
          Add
        </button>
      </div>

      {error ? (
        <p className="text-[11px] font-medium text-red-400">{error}</p>
      ) : helperText ? (
        <p className="text-[11px] text-zinc-500">{helperText}</p>
      ) : null}

      {values.length > 0 ? (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {values.map((item) => (
            <span
              key={item}
              className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-800/80 px-2 py-1 text-[11px] text-zinc-200"
            >
              <span>{item}</span>
              <button
                type="button"
                onClick={() => removeValue(item)}
                className="text-zinc-400 hover:text-red-400"
                aria-label={`Remove ${item}`}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      ) : null}

      {suggestions.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-[11px] text-zinc-500">Quick add:</span>
          {suggestions
            .filter((s) => !values.includes(s))
            .map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => addValue(suggestion)}
                className="rounded border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-[11px] text-zinc-400 hover:border-emerald-500/40 hover:text-emerald-300"
              >
                + {suggestion}
              </button>
            ))}
        </div>
      ) : null}
    </div>
  );
}

