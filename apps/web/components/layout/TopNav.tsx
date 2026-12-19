"use client";

import {
  Briefcase,
  Home,
  MailCheck,
  ShieldCheck,
  Sparkles,
  UserCircle2,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "../../hooks/useAuth";

const NAV_ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/dashboard", label: "Saved Jobs", icon: Briefcase },
  { href: "/profile", label: "Profile", icon: UserCircle2 },
  { href: "/auto-mail", label: "Auto-Mail", icon: MailCheck },
  { href: "/privacy", label: "Privacy", icon: ShieldCheck },
] as const;

export function TopNav() {
  const { token } = useAuth();
  const pathname = usePathname();

  return (
    <nav className="sticky top-0 z-40 border-b border-zinc-800/90 bg-zinc-950/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-semibold tracking-tight text-zinc-100"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
            <Sparkles className="h-4 w-4" />
          </span>
          <span>AutoApply AI</span>
        </Link>

        <div className="flex items-center gap-1.5">
          {NAV_ITEMS.filter((item) => !(token && item.href === "/")).map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : item.href === "/dashboard" && token
                  ? pathname === "/" || pathname.startsWith("/dashboard")
                  : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${active
                  ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30"
                  : "text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
                  }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}

