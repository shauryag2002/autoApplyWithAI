import { Inject, Injectable, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import type { AuthResponse, AuthUser, GoogleAuthInput } from "@repo/shared";
import { OAuth2Client } from "google-auth-library";
import { getEnv } from "../common/env";
import { PrismaService } from "../prisma/prisma.service";

interface GoogleProfile {
  googleId: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
}

interface GoogleUserInfoPayload {
  sub?: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
}

@Injectable()
export class AuthService {
  private readonly oauthClient: OAuth2Client;

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(JwtService) private readonly jwtService: JwtService
  ) {
    this.oauthClient = new OAuth2Client(getEnv().GOOGLE_CLIENT_ID || undefined);
  }

  public async signInWithGoogle(input: GoogleAuthInput): Promise<AuthResponse> {
    const profile = input.idToken
      ? await this.verifyIdToken(input.idToken)
      : await this.verifyAccessToken(input.accessToken!);
    const existingUser = await this.prisma.user.findUnique({
      where: { googleId: profile.googleId },
    });

    const user = existingUser
      ? await this.prisma.user.update({
          where: { id: existingUser.id },
          data: {
            email: profile.email,
            name: profile.name,
            avatarUrl: profile.avatarUrl,
          },
        })
      : await this.prisma.user.create({
          data: {
            googleId: profile.googleId,
            email: profile.email,
            name: profile.name,
            avatarUrl: profile.avatarUrl,
          },
        });

    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
    });

    return {
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        avatarUrl: user.avatarUrl,
      },
    };
  }

  public async getProfile(userId: string): Promise<AuthUser> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new UnauthorizedException("User account not found");
    }

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      avatarUrl: user.avatarUrl,
    };
  }

  private async verifyIdToken(idToken: string): Promise<GoogleProfile> {
    const clientId = getEnv().GOOGLE_CLIENT_ID;
    const ticket = await this.oauthClient.verifyIdToken({
      idToken,
      audience: clientId || undefined,
    });
    const payload = ticket.getPayload();
    if (!payload?.sub || !payload.email) {
      throw new UnauthorizedException("Invalid Google ID token");
    }

    return {
      googleId: payload.sub,
      email: payload.email.toLowerCase(),
      name: payload.name ?? null,
      avatarUrl: payload.picture ?? null,
    };
  }

  private async verifyAccessToken(accessToken: string): Promise<GoogleProfile> {
    console.log("[inside verifyAccessToken] ", accessToken)
    const response = await fetch(
      "https://www.googleapis.com/oauth2/v3/userinfo",
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
    );
    console.log("[response] ", response)
    if (!response.ok) {
      throw new UnauthorizedException("Invalid Google access token");
    }
    console.log("[after if response] ", response)
    const payload = (await response.json()) as GoogleUserInfoPayload;
    if (!payload.sub || !payload.email) {
      throw new UnauthorizedException(
        "Google profile is missing required email or subject"
      );
    }
    console.log("[payload] ", payload)
    return {
      googleId: payload.sub,
      email: payload.email.toLowerCase(),
      name: payload.name ?? null,
      avatarUrl: payload.picture ?? null,
    };
  }
}

