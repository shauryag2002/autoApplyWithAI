import { Module } from "@nestjs/common";
import { AiModule } from "../ai/ai.module";
import { ProfileModule } from "../profile/profile.module";
import { QuestionsController } from "./questions.controller";
import { QuestionsService } from "./questions.service";

@Module({
  imports: [ProfileModule, AiModule],
  controllers: [QuestionsController],
  providers: [QuestionsService],
})
export class QuestionsModule { }

