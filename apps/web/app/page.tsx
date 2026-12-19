"use client";

import { DashboardView } from "../components/dashboard/DashboardView";
import { LandingView } from "../components/home/LandingView";
import { useAuth } from "../hooks/useAuth";

export default function HomePage() {
  const { token, loading, signInWithGoogle } = useAuth();

  if (loading && !token) {
    return (
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
        <div className="h-12 w-72 animate-pulse rounded-lg bg-zinc-900/70" />
        <div className="h-64 animate-pulse rounded-xl border border-zinc-800/70 bg-zinc-900/40" />
      </div>
    );
  }

  if (token) {
    return <DashboardView />;
  }

  return (
    <LandingView
      onSignIn={() => void signInWithGoogle()}
      authLoading={loading}
    />
  );
}
