import type { AutoApplyStrategy } from "./types";
import { InstahyreStrategy } from "../strategies/instahyre";

/**
 * Register available job-board strategies here (e.g. Wellfound, Uplers later).
 */
export function createStrategies(): AutoApplyStrategy[] {
  return [new InstahyreStrategy()];
}

export function resolveStrategyForUrl(url: string): AutoApplyStrategy | null {
  for (const strategy of createStrategies()) {
    if (strategy.isSupportedPage(url)) {
      return strategy;
    }
  }
  return null;
}

