import {
  Body,
  Controller,
  Get,
  Inject,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import {
  AnswerQuestionRequestSchema,
  AutofillResumeRequestSchema,
  UpdateProfileSchema,
  type AnswerQuestionRequest,
  type AutofillResumeRequest,
  type UpdateProfileInput,
} from "@repo/shared";
import {
  CurrentUser,
  type AuthenticatedUser,
} from "../auth/current-user.decorator";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { ZodValidationPipe } from "../common/pipes/zod-validation.pipe";
import { GeminiService } from "./gemini.service";
import { ProfileService } from "./profile.service";

@Controller("profile")
@UseGuards(JwtAuthGuard)
export class ProfileController {
  constructor(
    @Inject(ProfileService)
    private readonly profileService: ProfileService,
    @Inject(GeminiService)
    private readonly geminiService: GeminiService
  ) { }

  @Get()
  public getProfile(@CurrentUser() user: AuthenticatedUser) {
    return this.profileService.getProfile(user.userId);
  }

  @Get("resume-pdf")
  public getResumePdf(@CurrentUser() user: AuthenticatedUser) {
    return this.profileService.getResumePdf(user.userId);
  }

  @Patch()
  public updateProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(UpdateProfileSchema)) body: UpdateProfileInput
  ) {
    return this.profileService.updateProfile(user.userId, body);
  }

  @Post("autofill-resume")
  public autofillResume(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(AutofillResumeRequestSchema))
    body: AutofillResumeRequest
  ) {
    return this.geminiService.parseResumeWithGemini(user.userId, body);
  }

  @Post("answer-question")
  public answerQuestion(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(AnswerQuestionRequestSchema))
    body: AnswerQuestionRequest
  ) {
    return this.profileService.answerQuestion(user.userId, body);
  }
}

