import type { ReactNode } from "react";
import { cn } from "../../lib/cn";

interface StatCardProps {
  label: string;
  value: number;
  icon: ReactNode;
  accentClass?: string;
}

export function StatCard({
  label,
  value,
  icon,
  accentClass = "text-zinc-100",
}: StatCardProps) {
  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4">
      <div className="flex items-center justify-between text-xs text-zinc-400">
        <span>{label}</span>
        {icon}
      </div>
      <div className={cn("mt-2 text-2xl font-bold tabular-nums", accentClass)}>
        {value}
      </div>
    </div>
  );
}

