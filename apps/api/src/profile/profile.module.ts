import { Module } from "@nestjs/common";
import { GeminiService } from "./gemini.service";
import { ProfileController } from "./profile.controller";
import { ProfileService } from "./profile.service";

@Module({
  controllers: [ProfileController],
  providers: [ProfileService, GeminiService],
  exports: [ProfileService, GeminiService],
})
export class ProfileModule { }

