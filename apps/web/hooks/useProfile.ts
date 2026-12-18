"use client";

import type {
  AutofillResumeRequest,
  AutofillResumeResponse,
  UpdateProfileInput,
  UserProfileDto,
} from "@repo/shared";
import { useCallback, useEffect, useState } from "react";
import {
  ApiRequestError,
  autofillProfileFromResume,
  fetchProfile,
  updateProfile,
} from "../lib/api";

export function useProfile(token: string | null) {
  const [profile, setProfile] = useState<UserProfileDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [autofilling, setAutofilling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requiresUserApiKey, setRequiresUserApiKey] = useState(false);

  const reload = useCallback(async () => {
    if (!token) {
      setProfile(null);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const data = await fetchProfile(token);
      setProfile(data);
      setRequiresUserApiKey(data.requiresUserApiKey);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load profile");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const saveProfile = useCallback(
    async (input: UpdateProfileInput): Promise<UserProfileDto | null> => {
      if (!token) return null;
      setSaving(true);
      setError(null);
      try {
        const updated = await updateProfile(token, input);
        setProfile(updated);
        setRequiresUserApiKey(updated.requiresUserApiKey);
        return updated;
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to save profile"
        );
        return null;
      } finally {
        setSaving(false);
      }
    },
    [token]
  );

  const runResumeAutofill = useCallback(
    async (
      input: AutofillResumeRequest
    ): Promise<AutofillResumeResponse | null> => {
      if (!token) return null;
      setAutofilling(true);
      setError(null);
      try {
        const result = await autofillProfileFromResume(token, input);
        setRequiresUserApiKey(result.requiresUserApiKey);
        return result;
      } catch (err) {
        if (err instanceof ApiRequestError && err.requiresUserApiKey) {
          setRequiresUserApiKey(true);
          setProfile((prev) =>
            prev
              ? {
                ...prev,
                geminiKeyStatus:
                  err.code === "GEMINI_QUOTA_EXCEEDED"
                    ? "EXHAUSTED"
                    : err.code === "GEMINI_KEY_INVALID"
                      ? "INVALID"
                      : prev.geminiKeyStatus,
                requiresUserApiKey: true,
              }
              : prev
          );
        }
        setError(
          err instanceof Error
            ? err.message
            : "Failed to parse resume with AI"
        );
        return null;
      } finally {
        setAutofilling(false);
      }
    },
    [token]
  );

  return {
    profile,
    loading,
    saving,
    autofilling,
    error,
    setError,
    requiresUserApiKey,
    reload,
    saveProfile,
    runResumeAutofill,
  };
}

