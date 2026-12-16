import { Bookmark, ExternalLink, Mail } from "lucide-react";
import { Button } from "../ui/button";
import { Card } from "../ui/card";

interface SavedJobsBannerProps {
  pendingCount: number;
  hrEmailCount: number;
  onOpenDashboard: () => void;
}

export function SavedJobsBanner({
  pendingCount,
  hrEmailCount,
  onOpenDashboard,
}: SavedJobsBannerProps) {
  return (
    <Card className="border-zinc-800 bg-zinc-900/70 p-2.5 text-zinc-100 shadow-none">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3 text-[11px] text-zinc-300">
          <span className="inline-flex items-center gap-1">
            <Bookmark className="h-3.5 w-3.5 text-blue-400" />
            <strong className="font-semibold text-zinc-100">
              {pendingCount}
            </strong>{" "}
            saved
          </span>
          <span className="inline-flex items-center gap-1">
            <Mail className="h-3.5 w-3.5 text-emerald-400" />
            <strong className="font-semibold text-zinc-100">
              {hrEmailCount}
            </strong>{" "}
            HR emails
          </span>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onOpenDashboard}
          className="h-7 border-zinc-700 bg-zinc-950 px-2.5 text-[11px] font-semibold text-zinc-200 hover:bg-zinc-800">
          Dashboard
          <ExternalLink className="h-3 w-3" />
        </Button>
      </div>
      {pendingCount > 0 ? (
        <p className="mt-1.5 text-[10px] text-blue-300/90">
          External company-site jobs are saved—take a look at the Dashboard to
          apply later.
        </p>
      ) : null}
    </Card>
  );
}
