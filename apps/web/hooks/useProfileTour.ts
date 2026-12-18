"use client";

import { driver } from "driver.js";
import "driver.js/dist/driver.css";
import { useCallback, useEffect, useRef } from "react";

const TOUR_SEEN_KEY = "autoapply_profile_tour_v1";

export function useProfileTour(enabled: boolean, isEditing: boolean) {
  const autoTriggeredRef = useRef(false);

  const startTour = useCallback(() => {
    const steps = [
      {
        element: "#tour-profile-header",
        popover: {
          title: "Candidate Profile & AI Outreach Setup",
          description:
            "Configure your skills, target roles, salary expectations, resume Drive link, and daily schedule here. Our AI uses this profile to find matching roles and draft or send HR outreach.",
        },
      },
      ...(isEditing
        ? [
          {
            element: "#tour-autofill-btn",
            popover: {
              title: "Autofill with Resume (with AI)",
              description:
                "Upload your PDF resume or paste your public Google Drive resume link to extract roles, skills, links, and project highlights automatically using Gemini.",
            },
          },
          {
            element: "#tour-preferences",
            popover: {
              title: "Job Preferences & Telegram Sources",
              description:
                "Set target roles, expected CTC (e.g. 10 LPA), remote/city filters, Telegram channels like merntech, and custom notes for AI outreach.",
            },
          },
          {
            element: "#tour-gemini-key",
            popover: {
              title: "Dynamic Gemini API Key",
              description:
                "If an active Gemini key is available in the database, your key is optional. Once quota is exhausted or if none is configured, adding your own encrypted key unlocks AI autofill and outreach.",
            },
          },
          {
            element: "#tour-system-prompt",
            popover: {
              title: "Live AI System Prompt Preview",
              description:
                "Review the exact system prompt built from your profile for daily job sourcing & HR cold emails, or customize it directly.",
            },
          },
        ]
        : [
          {
            element: "#tour-edit-btn",
            popover: {
              title: "Edit & AI Autofill",
              description:
                "Click Edit Profile to update your details manually or click 'Autofill with Resume (with AI)' inside edit mode.",
            },
          },
        ]),
    ];

    const instance = driver({
      showProgress: true,
      allowClose: true,
      popoverClass: "autoapply-tour-popover",
      steps,
    });

    instance.drive();
  }, [isEditing]);

  useEffect(() => {
    if (!enabled || autoTriggeredRef.current) return;
    if (typeof window === "undefined") return;

    const alreadySeen = window.localStorage.getItem(TOUR_SEEN_KEY);
    if (alreadySeen) {
      autoTriggeredRef.current = true;
      return;
    }

    const timer = window.setTimeout(() => {
      autoTriggeredRef.current = true;
      window.localStorage.setItem(TOUR_SEEN_KEY, "1");
      startTour();
    }, 500);

    return () => window.clearTimeout(timer);
  }, [enabled, startTour]);

  return { startTour };
}

