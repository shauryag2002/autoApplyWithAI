"use client";

import {
  Briefcase,
  Cpu,
  Home,
  LogIn,
  LogOut,
  MailCheck,
  Menu,
  ShieldCheck,
  Sparkles,
  UserCircle2,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "../../hooks/useAuth";

const NAV_ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/dashboard", label: "Saved Jobs", icon: Briefcase },
  { href: "/profile", label: "Profile", icon: UserCircle2 },
  { href: "/models", label: "Models", icon: Cpu },
  { href: "/auto-mail", label: "Auto-Mail", icon: MailCheck },
  { href: "/privacy", label: "Privacy", icon: ShieldCheck },
] as const;

export function TopNav() {
  const { token, user, loading, error, clearError, signInWithGoogle, signOut } =
    useAuth();
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const visibleItems = NAV_ITEMS.filter(
    (item) => !(token && item.href === "/")
  );

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    if (href === "/dashboard" && token) {
      return pathname === "/" || pathname.startsWith("/dashboard");
    }
    return pathname.startsWith(href);
  };

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!drawerOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDrawerOpen(false);
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [drawerOpen]);

  return (
    <>
      <nav className="sticky top-0 z-40 border-b border-zinc-800/90 bg-zinc-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link
            href="/"
            className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold tracking-tight text-zinc-100"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
              <Sparkles className="h-4 w-4" />
            </span>
            <span>AutoApply AI</span>
          </Link>

          {/* Desktop Navigation + Single Auth Control */}
          <div className="hidden items-center gap-2 md:flex">
            <div className="flex items-center gap-1">
              {visibleItems.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                      active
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

            <div className="ml-2 h-5 w-px bg-zinc-800" />

            {token ? (
              <div className="flex items-center gap-2">
                {user ? (
                  <div className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900/80 px-2.5 py-1">
                    {user.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={user.avatarUrl}
                        alt={user.name ?? user.email}
                        className="h-4 w-4 rounded-full"
                      />
                    ) : null}
                    <span className="max-w-[130px] truncate text-xs font-medium text-zinc-200">
                      {user.name ?? user.email}
                    </span>
                  </div>
                ) : null}

                <button
                  type="button"
                  onClick={signOut}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-zinc-700 hover:text-zinc-100"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-white disabled:opacity-50"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>{loading ? "Loading..." : "Sign In"}</span>
              </button>
            )}
          </div>

          {/* Mobile Menu Trigger */}
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={drawerOpen}
            className="inline-flex items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 p-2 text-zinc-200 transition hover:bg-zinc-800 md:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>
        </div>
        {error ? (
          <div className="border-t border-red-500/30 bg-red-950/60 px-4 py-2 text-xs text-red-200">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
              <span>Sign-in error: {error}</span>
              <button
                type="button"
                onClick={clearError}
                className="rounded px-2 py-0.5 text-[11px] font-medium text-red-300 hover:bg-red-900/50"
              >
                Dismiss
              </button>
            </div>
          </div>
        ) : null}
      </nav>

      {/* Mobile Side Drawer */}
      <AnimatePresence>
        {drawerOpen ? (
          <div className="fixed inset-0 z-50 md:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setDrawerOpen(false)}
              className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            />

            <motion.aside
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="fixed inset-y-0 right-0 flex w-72 max-w-[85vw] flex-col border-l border-zinc-800 bg-zinc-950 shadow-2xl"
              aria-label="Mobile navigation"
            >
              <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3.5">
                <span className="inline-flex items-center gap-2 text-sm font-semibold text-zinc-100">
                  <span className="flex h-6 w-6 items-center justify-center rounded-md bg-emerald-500/15 text-emerald-400">
                    <Sparkles className="h-3.5 w-3.5" />
                  </span>
                  AutoApply AI
                </span>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close navigation menu"
                  className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {token && user ? (
                <div className="border-b border-zinc-800/80 bg-zinc-900/40 px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    {user.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={user.avatarUrl}
                        alt={user.name ?? user.email}
                        className="h-8 w-8 rounded-full border border-zinc-700"
                      />
                    ) : (
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-800 text-xs font-semibold text-emerald-400">
                        {(user.name ?? user.email).charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-zinc-100">
                        {user.name ?? "Signed in"}
                      </p>
                      <p className="truncate text-[11px] text-zinc-400">
                        {user.email}
                      </p>
                    </div>
                  </div>
                </div>
              ) : null}

              <div className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item.href);

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setDrawerOpen(false)}
                      className={`flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-xs font-medium transition ${
                        active
                          ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30"
                          : "text-zinc-300 hover:bg-zinc-900 hover:text-zinc-100"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>

              <div className="border-t border-zinc-800 p-4">
                {token ? (
                  <button
                    type="button"
                    onClick={() => {
                      signOut();
                      setDrawerOpen(false);
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900 px-4 py-2.5 text-xs font-semibold text-zinc-200 transition hover:border-zinc-700 hover:bg-zinc-800"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Sign Out</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      void signInWithGoogle();
                    }}
                    disabled={loading}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-zinc-100 px-4 py-2.5 text-xs font-semibold text-zinc-950 transition hover:bg-white disabled:opacity-50"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    <span>{loading ? "Signing in..." : "Sign in with Google"}</span>
                  </button>
                )}
              </div>
            </motion.aside>
          </div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
