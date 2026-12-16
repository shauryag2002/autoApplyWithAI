import { Activity } from "lucide-react";
import type { AutoApplyLogEntry } from "../../core/types";
import { cn } from "../../lib/utils";
import { Card } from "../ui/card";

const LOG_LEVEL_CLASSES = {
  error: "text-red-400",
  warn: "text-amber-300",
  success: "text-emerald-400",
  info: "text-zinc-300",
} as const;

interface ActivityLogProps {
  logs: AutoApplyLogEntry[];
}

export function ActivityLog({ logs }: ActivityLogProps) {
  return (
    <Card className="border-zinc-800 bg-zinc-900/70 p-2.5 text-zinc-100 shadow-none">
      <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-zinc-400">
        <Activity className="h-3.5 w-3.5 text-zinc-400" />
        Activity Log
      </div>
      <div className="max-h-32 space-y-1 overflow-y-auto text-[11px]">
        {logs.length ? (
          logs
            .slice()
            .reverse()
            .map((entry, idx) => (
              <div
                key={`${entry.timestamp}-${idx}`}
                className={cn(
                  "leading-snug",
                  LOG_LEVEL_CLASSES[entry.level] ?? "text-zinc-300"
                )}>
                <span className="text-zinc-500">[{entry.timestamp}]</span>{" "}
                {entry.message}
              </div>
            ))
        ) : (
          <div className="text-zinc-500">No activity yet.</div>
        )}
      </div>
    </Card>
  );
}

