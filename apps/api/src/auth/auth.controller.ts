import { Body, Controller, Get, Inject, Post, UseGuards } from "@nestjs/common";
import { GoogleAuthSchema, type GoogleAuthInput } from "@repo/shared";
import { ZodValidationPipe } from "../common/pipes/zod-validation.pipe";
import { AuthService } from "./auth.service";
import {
  CurrentUser,
  type AuthenticatedUser,
} from "./current-user.decorator";
import { JwtAuthGuard } from "./jwt-auth.guard";

@Controller("auth")
export class AuthController {
  constructor(
    @Inject(AuthService) private readonly authService: AuthService
  ) {}

  @Post("google")
  public signInWithGoogle(
    @Body(new ZodValidationPipe(GoogleAuthSchema)) body: GoogleAuthInput
  ) {
    return this.authService.signInWithGoogle(body);
  }

  @Get("me")
  @UseGuards(JwtAuthGuard)
  public getMe(@CurrentUser() user: AuthenticatedUser) {
    return this.authService.getProfile(user.userId);
  }
}

