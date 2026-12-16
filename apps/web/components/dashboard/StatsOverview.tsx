import { Bookmark, CheckCircle2, Clock, Mail } from "lucide-react";
import { StatCard } from "../ui/StatCard";

interface StatsOverviewProps {
  counts: {
    total: number;
    pending: number;
    applied: number;
    archived: number;
    uniqueHrEmails: number;
  };
}

export function StatsOverview({ counts }: StatsOverviewProps) {
  return (
    <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <StatCard
        label="Pending Apply"
        value={counts.pending}
        icon={<Clock className="h-4 w-4 text-amber-400" />}
        accentClass="text-amber-300"
      />
      <StatCard
        label="Applied"
        value={counts.applied}
        icon={<CheckCircle2 className="h-4 w-4 text-emerald-400" />}
        accentClass="text-emerald-400"
      />
      <StatCard
        label="HR Emails"
        value={counts.uniqueHrEmails}
        icon={<Mail className="h-4 w-4 text-blue-400" />}
        accentClass="text-blue-400"
      />
      <StatCard
        label="Total Saved"
        value={counts.total}
        icon={<Bookmark className="h-4 w-4 text-zinc-400" />}
      />
    </section>
  );
}

