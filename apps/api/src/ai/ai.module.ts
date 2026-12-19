import { Module } from "@nestjs/common";
import { ProfileModule } from "../profile/profile.module";
import { AiController } from "./ai.controller";
import { AiService } from "./ai.service";
import { AiProviderOrchestratorService } from "./providers/ai-provider-orchestrator.service";

@Module({
  imports: [ProfileModule],
  controllers: [AiController],
  providers: [AiService, AiProviderOrchestratorService],
  exports: [AiProviderOrchestratorService],
})
export class AiModule { }
