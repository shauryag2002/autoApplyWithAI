import { Inject, Injectable } from "@nestjs/common";
import {
  buildAutoApplyPrompt,
  type AutoApplyBatchPlan,
  type AutoApplyStepAction,
  type AutoApplyStepRequest,
} from "@repo/shared";
import { ProfileService } from "../profile/profile.service";
import { AiProviderOrchestratorService } from "./providers/ai-provider-orchestrator.service";

@Injectable()
export class AiService {
  constructor(
    @Inject(ProfileService)
    private readonly profileService: ProfileService,
    @Inject(AiProviderOrchestratorService)
    private readonly orchestrator: AiProviderOrchestratorService
  ) {}

  public async decideAutoApplyPlan(
    userId: string,
    input: AutoApplyStepRequest
  ): Promise<AutoApplyBatchPlan> {
    if (input.snapshot.hasCaptchaFrame) {
      return {
        actions: [
          {
            action: "pause",
            reason: "captcha",
            detail: "CAPTCHA challenge detected on the page.",
          },
        ],
      };
    }

    if (input.snapshot.hasLoginWall) {
      return {
        actions: [
          {
            action: "pause",
            reason: "login_wall",
            detail: "Mandatory sign-in or account creation wall detected.",
          },
        ],
      };
    }

    const profile = await this.profileService.getProfile(userId);
    const prompt = buildAutoApplyPrompt(profile, input);
    return this.orchestrator.executeAutoApplyPlan(userId, prompt);
  }

  public async decideAutoApplyStep(
    userId: string,
    input: AutoApplyStepRequest
  ): Promise<AutoApplyStepAction> {
    const plan = await this.decideAutoApplyPlan(userId, input);
    return plan.actions[0]!;
  }
}
