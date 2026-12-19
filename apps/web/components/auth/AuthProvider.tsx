"use client";

import type { AuthUser } from "@repo/shared";
import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { exchangeGoogleAccessToken, fetchCurrentUser } from "../../lib/api";

const TOKEN_STORAGE_KEY = "autoapply_jwt";
const USER_STORAGE_KEY = "autoapply_user";
const AUTH_CHANGED_EVENT = "autoapply-auth-changed";

function notifyAuthChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(AUTH_CHANGED_EVENT));
  }
}

interface GoogleTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (response: {
              access_token?: string;
              error?: string;
              error_description?: string;
            }) => void;
            error_callback?: (error: {
              type?: string;
              message?: string;
            }) => void;
          }) => GoogleTokenClient;
        };
      };
    };
  }
}

function loadGoogleIdentityScript(): Promise<void> {
  if (window.google?.accounts?.oauth2) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existing) {
      if (window.google?.accounts?.oauth2) {
        resolve();
        return;
      }
      const timeout = window.setTimeout(() => {
        if (window.google?.accounts?.oauth2) {
          resolve();
        } else {
          reject(new Error("Google Sign-In script timed out loading"));
        }
      }, 6000);
      existing.addEventListener(
        "load",
        () => {
          window.clearTimeout(timeout);
          resolve();
        },
        { once: true }
      );
      existing.addEventListener(
        "error",
        () => {
          window.clearTimeout(timeout);
          reject(new Error("Failed to load Google Sign-In script"));
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () =>
      reject(new Error("Failed to load Google Sign-In script"));
    document.head.appendChild(script);
  });
}

export interface AuthContextValue {
  token: string | null;
  user: AuthUser | null;
  loading: boolean;
  error: string | null;
  clearError: () => void;
  signInWithGoogle: () => Promise<void>;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const isSigningInRef = useRef(false);

  useEffect(() => {
    const storedToken = window.localStorage.getItem(TOKEN_STORAGE_KEY);
    const storedUserRaw = window.localStorage.getItem(USER_STORAGE_KEY);

    if (!storedToken) {
      setLoading(false);
      return;
    }

    setToken(storedToken);
    if (storedUserRaw) {
      try {
        setUser(JSON.parse(storedUserRaw) as AuthUser);
      } catch {
        // Ignore corrupt local cache
      }
    }

    fetchCurrentUser(storedToken)
      .then((profile) => {
        // Only apply if token hasn't changed while request was in-flight
        if (window.localStorage.getItem(TOKEN_STORAGE_KEY) !== storedToken) {
          return;
        }
        setUser(profile);
        window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(profile));
      })
      .catch(() => {
        if (
          isSigningInRef.current ||
          window.localStorage.getItem(TOKEN_STORAGE_KEY) !== storedToken
        ) {
          return;
        }
        window.localStorage.removeItem(TOKEN_STORAGE_KEY);
        window.localStorage.removeItem(USER_STORAGE_KEY);
        setToken(null);
        setUser(null);
        notifyAuthChanged();
      })
      .finally(() => {
        if (!isSigningInRef.current) {
          setLoading(false);
        }
      });
  }, []);

  useEffect(() => {
    const syncFromStorage = () => {
      const nextToken = window.localStorage.getItem(TOKEN_STORAGE_KEY);
      const nextUserRaw = window.localStorage.getItem(USER_STORAGE_KEY);
      setToken(nextToken);
      if (nextToken && nextUserRaw) {
        try {
          setUser(JSON.parse(nextUserRaw) as AuthUser);
        } catch {
          setUser(null);
        }
      } else {
        setUser(null);
      }
    };

    window.addEventListener(AUTH_CHANGED_EVENT, syncFromStorage);
    window.addEventListener("storage", syncFromStorage);
    return () => {
      window.removeEventListener(AUTH_CHANGED_EVENT, syncFromStorage);
      window.removeEventListener("storage", syncFromStorage);
    };
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const signInWithGoogle = useCallback(async () => {
    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    if (!clientId || clientId.startsWith("your-google-")) {
      setError(
        "Set NEXT_PUBLIC_GOOGLE_CLIENT_ID in apps/web/.env to enable Google Sign-In."
      );
      return;
    }

    isSigningInRef.current = true;
    setError(null);
    setLoading(true);

    try {
      await loadGoogleIdentityScript();
      const oauth2 = window.google?.accounts?.oauth2;
      if (!oauth2) {
        throw new Error("Google OAuth client failed to initialize");
      }

      const googleAccessToken = await new Promise<string>((resolve, reject) => {
        const client = oauth2.initTokenClient({
          client_id: clientId,
          scope: "openid email profile",
          callback: (resp) => {
            if (resp.error || !resp.access_token) {
              reject(
                new Error(
                  resp.error_description || resp.error || "Google sign-in cancelled"
                )
              );
              return;
            }
            resolve(resp.access_token);
          },
          error_callback: (err) => {
            reject(
              new Error(
                err.message ||
                  (err.type === "popup_closed"
                    ? "Google sign-in popup was closed."
                    : err.type === "popup_failed_to_open"
                      ? "Google sign-in popup was blocked by the browser."
                      : "Google sign-in failed to open.")
              )
            );
          },
        });
        client.requestAccessToken({ prompt: "select_account" });
      });

      const session = await exchangeGoogleAccessToken(googleAccessToken);
      window.localStorage.setItem(TOKEN_STORAGE_KEY, session.accessToken);
      window.localStorage.setItem(
        USER_STORAGE_KEY,
        JSON.stringify(session.user)
      );
      setToken(session.accessToken);
      setUser(session.user);
      setError(null);
      notifyAuthChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google sign-in failed");
    } finally {
      isSigningInRef.current = false;
      setLoading(false);
    }
  }, []);

  const signOut = useCallback(() => {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    window.localStorage.removeItem(USER_STORAGE_KEY);
    setToken(null);
    setUser(null);
    setError(null);
    notifyAuthChanged();
    router.push("/");
  }, [router]);

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        loading,
        error,
        clearError,
        signInWithGoogle,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuthContext(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}

