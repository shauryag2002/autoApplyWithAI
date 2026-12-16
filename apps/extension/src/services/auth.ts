import type { AuthSession } from "../core/types";
import { authenticateWithGoogleToken, saveJobToApi } from "./api";
import {
  clearAuthSession,
  getLocalSavedJobs,
  markLocalJobSynced,
  setAuthSession,
} from "./storage";

function launchWebAuthFlow(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    chrome.identity.launchWebAuthFlow(
      { url, interactive: true },
      (redirectUrl) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }
        if (!redirectUrl) {
          reject(new Error("Google sign-in was cancelled"));
          return;
        }
        resolve(redirectUrl);
      }
    );
  });
}

function extractAccessToken(redirectUrl: string): string {
  const hash = new URL(redirectUrl).hash.replace(/^#/, "");
  const params = new URLSearchParams(hash);
  const accessToken = params.get("access_token");
  if (!accessToken) {
    throw new Error("Google OAuth did not return an access_token");
  }
  return accessToken;
}

export async function signInWithGoogle(): Promise<AuthSession> {
  const clientId = process.env.PLASMO_PUBLIC_GOOGLE_CLIENT_ID;
  if (!clientId || clientId.startsWith("your-google-")) {
    throw new Error(
      "Set PLASMO_PUBLIC_GOOGLE_CLIENT_ID in apps/extension/.env before signing in"
    );
  }

  const redirectUri = chrome.identity.getRedirectURL();
  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("response_type", "token");
  authUrl.searchParams.set("scope", "openid email profile");
  authUrl.searchParams.set("prompt", "select_account");

  const redirectResponse = await launchWebAuthFlow(authUrl.toString());
  const googleAccessToken = extractAccessToken(redirectResponse);
  const authResponse = await authenticateWithGoogleToken(googleAccessToken);

  const session: AuthSession = {
    accessToken: authResponse.accessToken,
    user: authResponse.user,
  };

  await setAuthSession(session);
  await syncUnsyncedLocalJobs(session.accessToken);
  return session;
}

export async function signOutGoogle(): Promise<void> {
  await clearAuthSession();
}

export async function syncUnsyncedLocalJobs(token: string): Promise<void> {
  const localJobs = await getLocalSavedJobs();
  for (const job of localJobs) {
    if (job.synced || job.externalUrl.includes("#instahyre=")) {
      continue;
    }
    try {
      await saveJobToApi(token, {
        source: job.source,
        title: job.title,
        company: job.company,
        location: job.location,
        jobUrl: job.jobUrl,
        externalUrl: job.externalUrl,
        description: job.description,
        hrEmails: job.hrEmails,
        notes: job.notes,
      });
      await markLocalJobSynced(job.externalUrl);
    } catch {
      // Keep locally queued if backend is offline; retry on next sign-in/save.
    }
  }
}

