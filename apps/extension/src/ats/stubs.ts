import type { DomSnapshot } from "@repo/shared";
import type { AtsFastPathStrategy } from "./strategyRegistry";

export const GreenhouseStrategy: AtsFastPathStrategy = {
  id: "greenhouse",
  name: "Greenhouse ATS",
  matches: (url) =>
    /greenhouse\.io/i.test(url) || /grnhse_app/i.test(url),
};

export const LeverStrategy: AtsFastPathStrategy = {
  id: "lever",
  name: "Lever ATS",
  matches: (url) => /jobs\.lever\.co/i.test(url),
};

export const AshbyStrategy: AtsFastPathStrategy = {
  id: "ashby",
  name: "Ashby ATS",
  matches: (url) => /jobs\.ashbyhq\.com/i.test(url),
};

export const WorkdayStrategy: AtsFastPathStrategy = {
  id: "workday",
  name: "Workday ATS",
  matches: (url) => /myworkdayjobs\.com/i.test(url),
};

export const GenericAIAgentStrategy: AtsFastPathStrategy = {
  id: "generic-ai",
  name: "Generic AI Agent",
  matches: () => true,
};

export class AtsStrategyRegistry {
  private readonly strategies: AtsFastPathStrategy[] = [
    GreenhouseStrategy,
    LeverStrategy,
    AshbyStrategy,
    WorkdayStrategy,
    GenericAIAgentStrategy,
  ];

  public resolve(url: string, snapshot: DomSnapshot): AtsFastPathStrategy {
    for (const strategy of this.strategies) {
      if (strategy.matches(url, snapshot)) {
        return strategy;
      }
    }
    return GenericAIAgentStrategy;
  }
}

