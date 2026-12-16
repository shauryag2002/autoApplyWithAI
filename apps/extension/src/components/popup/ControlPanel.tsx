import { Play, Square } from "lucide-react";
import { Button } from "../ui/button";
import { Card } from "../ui/card";

interface ControlPanelProps {
  delayMs: number;
  isRunning: boolean;
  onDelayChange: (value: number) => void;
  onStart: () => void;
  onStop: () => void;
}

export function ControlPanel({
  delayMs,
  isRunning,
  onDelayChange,
  onStart,
  onStop,
}: ControlPanelProps) {
  return (
    <div className="space-y-2.5">
      <Card className="border-zinc-800 bg-zinc-900/70 p-2.5 text-zinc-100 shadow-none">
        <label className="flex items-center justify-between text-xs text-zinc-300">
          <span>Delay between actions (ms)</span>
          <input
            type="number"
            min={500}
            step={250}
            value={delayMs}
            disabled={isRunning}
            onChange={(e) => onDelayChange(Number(e.target.value) || 2500)}
            className="w-24 rounded-md border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none disabled:opacity-50"
          />
        </label>
      </Card>

      <div className="flex gap-2">
        <Button
          type="button"
          onClick={onStart}
          disabled={isRunning}
          className="flex-1 bg-emerald-600 text-xs font-semibold text-white hover:bg-emerald-500 disabled:bg-emerald-800/50 disabled:text-emerald-200/70">
          <Play className="h-3.5 w-3.5" />
          {isRunning ? "Running..." : "Start Auto Apply"}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={onStop}
          disabled={!isRunning}
          className="border-zinc-700 bg-zinc-900 text-xs font-semibold text-red-400 hover:bg-red-950/50 hover:text-red-300 disabled:text-zinc-600">
          <Square className="h-3 w-3" />
          Stop
        </Button>
      </div>
    </div>
  );
}

