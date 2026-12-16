import { LogIn, LogOut } from "lucide-react";
import type { AuthSession } from "../../core/types";
import { Button } from "../ui/button";

interface AuthBarProps {
  session: AuthSession | null;
  loading: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function AuthBar({
  session,
  loading,
  onSignIn,
  onSignOut,
}: AuthBarProps) {
  if (!session) {
    return (
      <div className="mb-3 flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-900/70 px-3 py-2">
        <span className="text-[11px] text-zinc-400">
          Sync saved jobs & HR emails
        </span>
        <Button
          type="button"
          size="sm"
          onClick={onSignIn}
          disabled={loading}
          className="h-7 bg-zinc-100 px-2.5 text-[11px] font-semibold text-zinc-900 hover:bg-white">
          <LogIn className="h-3 w-3" />
          {loading ? "Connecting..." : "Google Sign In"}
        </Button>
      </div>
    );
  }

  return (
    <div className="mb-3 flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-900/70 px-3 py-2">
      <div className="flex min-w-0 items-center gap-2">
        {session.user.avatarUrl ? (
          <img
            src={session.user.avatarUrl}
            alt={session.user.name ?? session.user.email}
            className="h-6 w-6 rounded-full border border-zinc-700"
          />
        ) : (
          <div className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500/20 text-[11px] font-bold text-emerald-300">
            {session.user.email.slice(0, 1).toUpperCase()}
          </div>
        )}
        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-zinc-200">
            {session.user.name ?? session.user.email}
          </p>
          <p className="truncate text-[10px] text-zinc-500">
            {session.user.email}
          </p>
        </div>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={onSignOut}
        className="h-7 px-2 text-[11px] text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100">
        <LogOut className="h-3 w-3" />
        Sign out
      </Button>
    </div>
  );
}

