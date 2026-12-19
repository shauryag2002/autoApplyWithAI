import { ExtensionAndVideoSection } from "../components/home/ExtensionAndVideoSection";
import { HeroSection } from "../components/home/HeroSection";
import { ScrollProgressBar } from "../components/home/ScrollReveal";
import { SystemDetailsSection } from "../components/home/SystemDetailsSection";
import { WorkflowScrollSection } from "../components/home/WorkflowScrollSection";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-50">
      <ScrollProgressBar />
      <main>
        <HeroSection />
        <WorkflowScrollSection />
        <SystemDetailsSection />
        <ExtensionAndVideoSection />
      </main>
    </div>
  );
}
