import { Controller, Get, Module } from "@nestjs/common";
import { AuthModule } from "./auth/auth.module";
import { PrismaModule } from "./prisma/prisma.module";
import { SavedJobsModule } from "./saved-jobs/saved-jobs.module";
import { ProfileModule } from "./profile/profile.module";

@Controller("health")
class HealthController {
  @Get()
  public check() {
    return { ok: true, service: "autoapply-api" };
  }
}

@Module({
  imports: [PrismaModule, AuthModule, SavedJobsModule, ProfileModule],
  controllers: [HealthController],
})
export class AppModule {}

