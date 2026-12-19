import { Controller, Get, Module } from "@nestjs/common";
import { AiModule } from "./ai/ai.module";
import { AuthModule } from "./auth/auth.module";
import { PrismaModule } from "./prisma/prisma.module";
import { SavedJobsModule } from "./saved-jobs/saved-jobs.module";
import { ProfileModule } from "./profile/profile.module";
import { QuestionsModule } from "./questions/questions.module";

@Controller("health")
class HealthController {
  @Get()
  public check() {
    return { ok: true, service: "autoapply-api" };
  }
}

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    SavedJobsModule,
    ProfileModule,
    AiModule,
    QuestionsModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}

