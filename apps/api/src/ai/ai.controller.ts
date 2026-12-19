import {
  Body,
  Controller,
  Get,
  Inject,
  Patch,
  Post,
  Put,
  UseGuards,
} from "@nestjs/common";
import {
  AutoApplyStepRequestSchema,
  ReorderAiProvidersSchema,
  TestAiProviderSchema,
  UpsertAiProviderSchema,
  type AutoApplyStepRequest,
  type ReorderAiProvidersInput,
  type TestAiProviderInput,
  type UpsertAiProviderInput,
} from "@repo/shared";
import {
  CurrentUser,
  type AuthenticatedUser,
} from "../auth/current-user.decorator";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { ZodValidationPipe } from "../common/pipes/zod-validation.pipe";
import { AiService } from "./ai.service";
import { AiProviderOrchestratorService } from "./providers/ai-provider-orchestrator.service";

@Controller("ai")
@UseGuards(JwtAuthGuard)
export class AiController {
  constructor(
    @Inject(AiService)
    private readonly aiService: AiService,
    @Inject(AiProviderOrchestratorService)
    private readonly orchestrator: AiProviderOrchestratorService
  ) {}

  @Post("auto-apply-plan")
  public autoApplyPlan(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(AutoApplyStepRequestSchema))
    body: AutoApplyStepRequest
  ) {
    return this.aiService.decideAutoApplyPlan(user.userId, body);
  }

  @Post("auto-apply-step")
  public autoApplyStep(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(AutoApplyStepRequestSchema))
    body: AutoApplyStepRequest
  ) {
    return this.aiService.decideAutoApplyStep(user.userId, body);
  }

  @Get("providers")
  public listProviders(@CurrentUser() user: AuthenticatedUser) {
    return this.orchestrator.listProviders(user.userId);
  }

  @Put("providers")
  public upsertProvider(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(UpsertAiProviderSchema))
    body: UpsertAiProviderInput
  ) {
    return this.orchestrator.upsertProvider(user.userId, body);
  }

  @Patch("providers/reorder")
  public reorderProviders(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(ReorderAiProvidersSchema))
    body: ReorderAiProvidersInput
  ) {
    return this.orchestrator.reorderProviders(user.userId, body);
  }

  @Post("providers/test")
  public testProvider(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(TestAiProviderSchema))
    body: TestAiProviderInput
  ) {
    return this.orchestrator.testProvider(user.userId, body);
  }
}
