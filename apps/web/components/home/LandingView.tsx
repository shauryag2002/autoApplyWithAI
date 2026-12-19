"use client";

import { ExtensionAndVideoSection } from "./ExtensionAndVideoSection";
import { HeroSection } from "./HeroSection";
import { NaukriBoostSection } from "./NaukriBoostSection";
import { ScrollProgressBar } from "./ScrollReveal";
import { SystemDetailsSection } from "./SystemDetailsSection";
import { WorkflowScrollSection } from "./WorkflowScrollSection";

interface LandingViewProps {
  onSignIn?: () => void;
  authLoading?: boolean;
}

export function LandingView({ onSignIn, authLoading }: LandingViewProps) {
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-50">
      <ScrollProgressBar />
      <main>
        <HeroSection onSignIn={onSignIn} authLoading={authLoading} />
        <NaukriBoostSection />
        <WorkflowScrollSection />
        <SystemDetailsSection />
        <ExtensionAndVideoSection />
      </main>
    </div>
  );
}
