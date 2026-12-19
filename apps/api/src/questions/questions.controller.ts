import { Body, Controller, Get, Inject, Post, UseGuards } from "@nestjs/common";
import {
  LearnQuestionSchema,
  ResolveQuestionsBatchSchema,
  SuggestQuestionAnswersSchema,
  type LearnQuestionInput,
  type ResolveQuestionsBatchInput,
  type SuggestQuestionAnswersInput,
} from "@repo/shared";
import {
  CurrentUser,
  type AuthenticatedUser,
} from "../auth/current-user.decorator";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { ZodValidationPipe } from "../common/pipes/zod-validation.pipe";
import { QuestionsService } from "./questions.service";

@Controller("questions")
@UseGuards(JwtAuthGuard)
export class QuestionsController {
  constructor(
    @Inject(QuestionsService)
    private readonly questionsService: QuestionsService
  ) { }

  @Get("community")
  public listCommunity(@CurrentUser() user: AuthenticatedUser) {
    return this.questionsService.listCommunityQuestions(user.userId);
  }

  @Post("resolve-batch")
  public resolveBatch(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(ResolveQuestionsBatchSchema))
    body: ResolveQuestionsBatchInput
  ) {
    return this.questionsService.resolveBatch(user.userId, body);
  }

  @Post("learn")
  public learn(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(LearnQuestionSchema))
    body: LearnQuestionInput
  ) {
    return this.questionsService.learnQuestion(user.userId, body);
  }

  @Post("suggest-ai")
  public suggestWithAi(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(SuggestQuestionAnswersSchema))
    body: SuggestQuestionAnswersInput
  ) {
    return this.questionsService.suggestAnswersWithAi(user.userId, body);
  }
}

