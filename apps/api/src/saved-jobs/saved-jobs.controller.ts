import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import {
  CreateSavedJobSchema,
  SavedJobQuerySchema,
  UpdateSavedJobSchema,
  type CreateSavedJobInput,
  type SavedJobQueryInput,
  type UpdateSavedJobInput,
} from "@repo/shared";
import {
  CurrentUser,
  type AuthenticatedUser,
} from "../auth/current-user.decorator";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { ZodValidationPipe } from "../common/pipes/zod-validation.pipe";
import { SavedJobsService } from "./saved-jobs.service";

@Controller("saved-jobs")
@UseGuards(JwtAuthGuard)
export class SavedJobsController {
  constructor(
    @Inject(SavedJobsService)
    private readonly savedJobsService: SavedJobsService
  ) {}

  @Post()
  public create(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(CreateSavedJobSchema)) body: CreateSavedJobInput
  ) {
    return this.savedJobsService.saveJob(user.userId, body);
  }

  @Get()
  public list(
    @CurrentUser() user: AuthenticatedUser,
    @Query(new ZodValidationPipe(SavedJobQuerySchema)) query: SavedJobQueryInput
  ) {
    return this.savedJobsService.listJobs(user.userId, query);
  }

  @Patch(":id")
  public update(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(UpdateSavedJobSchema)) body: UpdateSavedJobInput
  ) {
    return this.savedJobsService.updateJob(user.userId, id, body);
  }

  @Delete(":id")
  public remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string
  ) {
    return this.savedJobsService.deleteJob(user.userId, id);
  }
}

