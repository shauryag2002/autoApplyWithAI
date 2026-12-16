import CountUp from "../CountUp";
import SpotlightCard from "../SpotlightCard";

interface StatsGridProps {
  appliedCount: number;
  savedCount: number;
  skippedCount: number;
}

export function StatsGrid({
  appliedCount,
  savedCount,
  skippedCount,
}: StatsGridProps) {
  return (
    <div className="grid grid-cols-3 gap-2">
      <SpotlightCard
        theme="dark"
        spotlightColor="rgba(16, 185, 129, 0.45)"
        intensity={0.22}
        className="!rounded-xl !p-2.5">
        <div className="text-[10px] font-medium text-zinc-400">Applied</div>
        <div className="mt-1 text-xl font-bold tabular-nums text-emerald-400">
          <CountUp to={appliedCount} duration={0.45} trigger="load" />
        </div>
      </SpotlightCard>

      <SpotlightCard
        theme="dark"
        spotlightColor="rgba(59, 130, 246, 0.45)"
        intensity={0.22}
        className="!rounded-xl !p-2.5">
        <div className="text-[10px] font-medium text-zinc-400">Saved</div>
        <div className="mt-1 text-xl font-bold tabular-nums text-blue-400">
          <CountUp to={savedCount} duration={0.45} trigger="load" />
        </div>
      </SpotlightCard>

      <SpotlightCard
        theme="dark"
        spotlightColor="rgba(245, 158, 11, 0.4)"
        intensity={0.2}
        className="!rounded-xl !p-2.5">
        <div className="text-[10px] font-medium text-zinc-400">Skipped</div>
        <div className="mt-1 text-xl font-bold tabular-nums text-amber-300">
          <CountUp to={skippedCount} duration={0.45} trigger="load" />
        </div>
      </SpotlightCard>
    </div>
  );
}

