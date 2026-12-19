import type { DomSnapshot } from "@repo/shared";

export interface AtsStrategyMatchResult {
  handled: boolean;
  reason?: string;
}

export interface AtsFastPathStrategy {
  readonly id: string;
  readonly name: string;
  matches(url: string, snapshot: DomSnapshot): boolean;
  /**
   * Optional deterministic fast-path pre-step before handing off to GenericAIAgentStrategy.
   * Return `{ handled: true }` only when the full page action is deterministically completed.
   */
  runFastPath?(
    tabId: number,
    snapshot: DomSnapshot
  ): Promise<AtsStrategyMatchResult>;
}

