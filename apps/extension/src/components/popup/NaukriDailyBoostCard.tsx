import {
  Clock,
  FileUp,
  Loader2,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { useRef, useState } from "react";
import type {
  NaukriUpdaterConfig,
  NaukriUpdaterMode,
  NaukriUpdaterSnapshot,
} from "../../core/types";
import {
  clearStoredResumeFileFromIdb,
  saveResumeFileToIdb,
} from "../../services/naukriUpdaterStorage";
import { Button } from "../ui/button";
import { Card } from "../ui/card";

interface NaukriDailyBoostCardProps {
  snapshot: NaukriUpdaterSnapshot | null;
  onUpdateConfig: (patch: Partial<NaukriUpdaterConfig>) => void;
  onRunNow: () => void;
  onSnapshotUpdated: (next: NaukriUpdaterSnapshot) => void;
}

const MODE_OPTIONS: Array<{ id: NaukriUpdaterMode; label: string }> = [
  { id: "headline", label: "Headline" },
  { id: "resume", label: "PDF" },
  { id: "both", label: "Both" },
];

function formatTimeInput(hour: number, minute: number): string {
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function formatShortDateTime(iso?: string): string | null {
  if (!iso) {
    return null;
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function NaukriDailyBoostCard({
  snapshot,
  onUpdateConfig,
  onRunNow,
  onSnapshotUpdated,
}: NaukriDailyBoostCardProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  if (!snapshot) {
    return null;
  }

  const { config, status } = snapshot;
  const isRunning = Boolean(status.isRunning);
  const timeValue = formatTimeInput(config.hour, config.minute);
  const nextRunLabel = formatShortDateTime(status.nextRunAt);
  const lastRunLabel = formatShortDateTime(status.lastRunAt);

  const handleToggle = () => {
    onUpdateConfig({ enabled: !config.enabled });
  };

  const handleTimeChange = (value: string) => {
    const [hStr, mStr] = value.split(":");
    const hour = Number(hStr);
    const minute = Number(mStr);
    if (Number.isFinite(hour) && Number.isFinite(minute)) {
      onUpdateConfig({ hour, minute });
    }
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setUploadError("PDF exceeds 5 MB Naukri limit.");
      return;
    }

    setUploadError(null);
    try {
      const nextConfig = await saveResumeFileToIdb(file);
      onSnapshotUpdated({ config: nextConfig, status });
      onUpdateConfig({
        resumeFileName: nextConfig.resumeFileName,
        resumeFileSize: nextConfig.resumeFileSize,
        resumeUploadedAt: nextConfig.resumeUploadedAt,
        mode: nextConfig.mode,
      });
    } catch (err: unknown) {
      setUploadError(
        err instanceof Error ? err.message : "Could not store resume locally"
      );
    }
  };

  const handleRemoveResume = async () => {
    setUploadError(null);
    const nextConfig = await clearStoredResumeFileFromIdb();
    onSnapshotUpdated({ config: nextConfig, status });
    onUpdateConfig({
      resumeFileName: undefined,
      resumeFileSize: undefined,
      resumeUploadedAt: undefined,
      mode: "headline",
    });
  };

  return (
    <Card className="mt-2.5 border-zinc-800 bg-zinc-900/75 p-3 text-zinc-100 shadow-none">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-emerald-400" />
            <h2 className="text-xs font-semibold text-zinc-100">
              Daily Naukri Resume Boost
            </h2>
          </div>
          <p className="mt-0.5 text-[10px] text-zinc-400">
            Background profile refresh on your logged-in Chrome
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={config.enabled}
          onClick={handleToggle}
          className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition ${config.enabled
              ? "border-emerald-500/60 bg-emerald-600"
              : "border-zinc-700 bg-zinc-800"
            }`}
        >
          <span
            className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition ${config.enabled ? "translate-x-4" : "translate-x-0.5"
              }`}
          />
        </button>
      </div>

      <div className="mt-2.5 flex items-center justify-between gap-2">
        <div className="flex rounded-md border border-zinc-800 bg-zinc-950 p-0.5">
          {MODE_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              disabled={isRunning}
              onClick={() => onUpdateConfig({ mode: option.id })}
              className={`rounded px-2 py-0.5 text-[10px] font-medium transition ${config.mode === option.id
                  ? "bg-zinc-100 text-zinc-950"
                  : "text-zinc-400 hover:text-zinc-200"
                }`}
            >
              {option.label}
            </button>
          ))}
        </div>

        <input
          type="time"
          aria-label="Daily Naukri refresh time"
          value={timeValue}
          disabled={isRunning}
          onChange={(e) => handleTimeChange(e.target.value)}
          className="rounded-md border border-zinc-700 bg-zinc-950 px-2 py-0.5 text-[11px] text-zinc-200 focus:border-emerald-500 focus:outline-none"
        />
      </div>

      <div className="mt-2 flex items-center justify-between gap-2 rounded-md border border-zinc-800/90 bg-zinc-950/70 px-2.5 py-1.5">
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,application/pdf"
          className="hidden"
          onChange={(e) => void handleFileChange(e)}
        />

        {config.resumeFileName ? (
          <>
            <span className="truncate text-[10px] text-zinc-300">
              PDF: <span className="text-emerald-300">{config.resumeFileName}</span>
            </span>
            <button
              type="button"
              onClick={() => void handleRemoveResume()}
              title="Remove stored resume PDF"
              className="shrink-0 text-zinc-400 hover:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex w-full items-center justify-center gap-1.5 text-[10px] font-medium text-zinc-300 hover:text-emerald-300"
          >
            <FileUp className="h-3 w-3 text-emerald-400" />
            Optional: Save PDF in IndexedDB for re-upload
          </button>
        )}
      </div>

      {uploadError ? (
        <p className="mt-1.5 text-[10px] text-red-400">{uploadError}</p>
      ) : null}

      <div className="mt-2.5 flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1 text-[10px] leading-tight text-zinc-400">
          {config.enabled && nextRunLabel ? (
            <p className="truncate text-emerald-300/90">Next: {nextRunLabel}</p>
          ) : (
            <p className="truncate">Schedule paused (enable for 09:00 boost)</p>
          )}
          {status.lastMessage ? (
            <p
              title={status.lastMessage}
              className={`mt-0.5 truncate ${status.lastResult === "error"
                  ? "text-red-400"
                  : status.lastResult === "success"
                    ? "text-zinc-300"
                    : "text-amber-300/90"
                }`}
            >
              {lastRunLabel ? `${lastRunLabel}: ` : ""}
              {status.lastMessage}
            </p>
          ) : null}
        </div>

        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={isRunning}
          onClick={onRunNow}
          className="h-7 shrink-0 border-zinc-700 bg-zinc-950 px-2.5 text-[11px] font-medium text-zinc-100 hover:border-emerald-500/50 hover:bg-zinc-900"
        >
          {isRunning ? (
            <Loader2 className="h-3 w-3 animate-spin text-emerald-400" />
          ) : (
            <RefreshCw className="h-3 w-3 text-emerald-400" />
          )}
          {isRunning ? "Running..." : "Run Now"}
        </Button>
      </div>
    </Card>
  );
}

