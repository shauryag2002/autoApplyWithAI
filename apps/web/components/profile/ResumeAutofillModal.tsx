"use client";

import type {
  AutofillResumeRequest,
  AutofillResumeResponse,
  AutofillResumeResult,
} from "@repo/shared";
import { AlertTriangle, FileUp, KeyRound, Link2, Sparkles, X } from "lucide-react";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";

interface ResumeAutofillModalProps {
  open: boolean;
  onClose: () => void;
  initialDriveUrl: string;
  requiresUserApiKey: boolean;
  autofilling: boolean;
  externalError: string | null;
  onAutofill: (
    request: AutofillResumeRequest
  ) => Promise<AutofillResumeResponse | null>;
  onApplyParsed: (
    parsed: AutofillResumeResult,
    driveUrlUsed?: string,
    inlineKeyUsed?: string,
    fileNameUsed?: string
  ) => void;
}

export function ResumeAutofillModal({
  open,
  onClose,
  initialDriveUrl,
  requiresUserApiKey,
  autofilling,
  externalError,
  onAutofill,
  onApplyParsed,
}: ResumeAutofillModalProps) {
  const [mode, setMode] = useState<"upload" | "drive">("upload");
  const [driveUrl, setDriveUrl] = useState(initialDriveUrl);
  const [pdfBase64, setPdfBase64] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [geminiApiKey, setGeminiApiKey] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setDriveUrl(initialDriveUrl);
      setLocalError(null);
    }
  }, [open, initialDriveUrl]);

  if (!open) return null;

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setLocalError(null);
    if (!file) {
      setPdfBase64(null);
      setFileName(null);
      return;
    }

    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setLocalError("Please select a PDF resume file.");
      return;
    }
    if (file.size > 5.5 * 1024 * 1024) {
      setLocalError("PDF file must be smaller than 5.5 MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setPdfBase64(reader.result);
        setFileName(file.name);
      }
    };
    reader.onerror = () => {
      setLocalError("Could not read selected file.");
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    if (mode === "upload" && !pdfBase64) {
      setLocalError("Please choose a PDF file first.");
      return;
    }
    if (mode === "drive" && !driveUrl.trim()) {
      setLocalError("Please paste a public Google Drive resume URL.");
      return;
    }
    if (requiresUserApiKey && !geminiApiKey.trim()) {
      setLocalError(
        "A Gemini API key is required right now because no active key with quota is available in the database."
      );
      return;
    }

    const payload: AutofillResumeRequest = {
      ...(mode === "upload"
        ? { pdfBase64: pdfBase64 ?? undefined, fileName: fileName ?? undefined }
        : { resumeDriveUrl: driveUrl.trim() }),
      ...(geminiApiKey.trim() ? { geminiApiKey: geminiApiKey.trim() } : {}),
    };

    const result = await onAutofill(payload);
    if (result) {
      onApplyParsed(
        result.parsed,
        mode === "drive" ? driveUrl.trim() : undefined,
        geminiApiKey.trim() || undefined,
        mode === "upload" ? fileName ?? undefined : undefined
      );
      onClose();
    }
  };

  const shownError = localError || externalError;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-zinc-900 p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-zinc-800 pb-3.5">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-semibold text-zinc-100">
                Autofill Profile with Resume (AI)
              </h3>
              <p className="text-[11px] text-zinc-400">
                Gemini extracts roles, skills, highlights, experience, and links
                into your profile form.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-2 rounded-lg border border-zinc-800 bg-zinc-950 p-1">
            <button
              type="button"
              onClick={() => setMode("upload")}
              className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition ${mode === "upload"
                  ? "bg-emerald-600 text-white"
                  : "text-zinc-400 hover:text-zinc-200"
                }`}
            >
              <FileUp className="h-3.5 w-3.5" />
              Upload PDF
            </button>
            <button
              type="button"
              onClick={() => setMode("drive")}
              className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition ${mode === "drive"
                  ? "bg-emerald-600 text-white"
                  : "text-zinc-400 hover:text-zinc-200"
                }`}
            >
              <Link2 className="h-3.5 w-3.5" />
              Google Drive Link
            </button>
          </div>

          {mode === "upload" ? (
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-zinc-700 bg-zinc-950/70 px-4 py-6 text-center transition hover:border-emerald-500/60">
              <FileUp className="h-6 w-6 text-emerald-400" />
              <span className="mt-2 text-xs font-medium text-zinc-200">
                {fileName ? fileName : "Click to select your PDF resume"}
              </span>
              <span className="mt-1 text-[11px] text-zinc-500">
                PDF up to 5.5 MB
              </span>
              <input
                type="file"
                accept="application/pdf,.pdf"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          ) : (
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-300">
                Public Google Drive Resume URL
              </label>
              <input
                type="url"
                value={driveUrl}
                onChange={(e) => setDriveUrl(e.target.value)}
                placeholder="https://drive.google.com/file/d/<FILE_ID>/view?usp=sharing"
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
              />
              <p className="text-[11px] text-zinc-500">
                Make sure sharing is &ldquo;Anyone with the link&rdquo;, or use
                &ldquo;Upload PDF&rdquo; instead.
              </p>
            </div>
          )}

          <div
            className={`rounded-lg border p-3 space-y-2 ${requiresUserApiKey
                ? "border-amber-500/40 bg-amber-950/20"
                : "border-zinc-800 bg-zinc-950/60"
              }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-200">
                <KeyRound className="h-3.5 w-3.5 text-emerald-400" />
                Gemini API Key
              </span>
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${requiresUserApiKey
                    ? "bg-amber-500/20 text-amber-300"
                    : "bg-emerald-500/15 text-emerald-300"
                  }`}
              >
                {requiresUserApiKey ? "Required" : "Optional (DB key active)"}
              </span>
            </div>

            {requiresUserApiKey ? (
              <p className="flex items-start gap-1.5 text-[11px] text-amber-200/90">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                <span>
                  Shared/saved key limit reached or missing. Enter your Gemini
                  API key below to parse this resume (it will also be saved to
                  your profile).
                </span>
              </p>
            ) : null}

            <input
              type="password"
              autoComplete="off"
              value={geminiApiKey}
              onChange={(e) => setGeminiApiKey(e.target.value)}
              placeholder={
                requiresUserApiKey
                  ? "Required: Paste your Gemini API key (AIza...)"
                  : "Optional override Gemini API key (AIza...)"
              }
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          {shownError ? (
            <div className="rounded-lg border border-red-500/30 bg-red-950/40 px-3 py-2 text-xs text-red-300">
              {shownError}
            </div>
          ) : null}

          <div className="flex items-center justify-end gap-2 border-t border-zinc-800 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-zinc-700 px-3.5 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={autofilling}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {autofilling ? "Parsing Resume..." : "Extract & Autofill"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

