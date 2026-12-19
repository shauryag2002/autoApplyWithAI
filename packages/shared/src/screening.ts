import { z } from "zod";

export const SkillExperienceItemSchema = z.object({
  skill: z.string().trim().min(1).max(60),
  years: z.number().min(0).max(50),
});
export type SkillExperienceItem = z.infer<typeof SkillExperienceItemSchema>;

export const ScreeningCategorySchema = z.enum([
  "eligibility",
  "location",
  "compensation",
  "availability",
  "experience",
  "screening",
  "diversity",
  "custom",
]);
export type ScreeningCategory = z.infer<typeof ScreeningCategorySchema>;

export const ScreeningAnswerItemSchema = z.object({
  id: z.string().trim().min(1).max(80),
  question: z.string().trim().min(1).max(400),
  answer: z.string().trim().min(1).max(1000),
  category: ScreeningCategorySchema.default("custom"),
  keywords: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
});
export type ScreeningAnswerItem = z.infer<typeof ScreeningAnswerItemSchema>;

export const DEFAULT_SCREENING_ANSWERS: ScreeningAnswerItem[] = [
  {
    id: "default-auth-work",
    question: "Are you legally authorized to work in your resident country?",
    answer: "Yes",
    category: "eligibility",
    keywords: ["legally authorized", "authorized to work", "work authorization", "eligible to work"],
  },
  {
    id: "default-visa",
    question: "Will you now or in the future require visa sponsorship?",
    answer: "No",
    category: "eligibility",
    keywords: ["visa", "sponsorship", "sponsor", "h1b"],
  },
  {
    id: "default-18-plus",
    question: "Are you at least 18 years of age or older?",
    answer: "Yes",
    category: "eligibility",
    keywords: ["18 years", "18+", "age or older", "legal age"],
  },
  {
    id: "default-relocate",
    question: "Are you open or willing to relocate for this role if required?",
    answer: "Yes",
    category: "location",
    keywords: ["relocate", "relocation", "willing to move"],
  },
  {
    id: "default-commute",
    question: "Can you reliably commute to the job location if needed?",
    answer: "Yes",
    category: "location",
    keywords: ["commute", "travel to office", "work from office"],
  },
  {
    id: "default-immediate-start",
    question: "Can you start immediately upon hire?",
    answer: "Yes",
    category: "availability",
    keywords: ["start immediately", "join immediately", "immediate joiner"],
  },
  {
    id: "default-overlap",
    question: "Can you commit to daily overlap with client / US working hours?",
    answer: "Yes",
    category: "availability",
    keywords: ["overlap", "us hours", "timezone", "working hours"],
  },
  {
    id: "default-shift",
    question: "What is your preferred shift timing?",
    answer: "Day / Flexible",
    category: "availability",
    keywords: ["shift timing", "preferred shift", "rotational shift", "night shift"],
  },
  {
    id: "default-flexible",
    question: "Are you open to working flexible hours if required?",
    answer: "Yes",
    category: "availability",
    keywords: ["flexible hours", "weekend", "on-call"],
  },
  {
    id: "default-background-check",
    question: "Are you comfortable undergoing a standard background verification check?",
    answer: "Yes",
    category: "screening",
    keywords: ["background check", "background verification", "bgv"],
  },
  {
    id: "default-drug-test",
    question: "Are you willing to undergo a drug screening test if required?",
    answer: "Yes",
    category: "screening",
    keywords: ["drug screening", "drug test"],
  },
  {
    id: "default-worked-before",
    question: "Have you previously worked for or been employed by this company?",
    answer: "No",
    category: "screening",
    keywords: ["previously worked", "former employee", "employed by this company"],
  },
  {
    id: "default-non-compete",
    question: "Are you bound by any non-compete or restrictive employment agreement?",
    answer: "No",
    category: "eligibility",
    keywords: ["non-compete", "restrictive agreement", "bond"],
  },
  {
    id: "default-license",
    question: "Do you possess a valid driver's license?",
    answer: "Yes",
    category: "screening",
    keywords: ["driver's license", "driving license"],
  },
];

export interface ScreeningProfileContext {
  fullName?: string | null;
  email?: string;
  phone?: string | null;
  headline?: string | null;
  yearsOfExperience?: number | null;
  currentSalary?: string | null;
  expectedSalary?: string | null;
  noticePeriod?: string | null;
  currentLocation?: string | null;
  preferredLocations?: string[];
  willingToRelocate?: boolean;
  workMode?: string;
  workAuthorization?: string | null;
  educationSummary?: string | null;
  portfolioUrl?: string | null;
  githubUrl?: string | null;
  linkedinUrl?: string | null;
  skills?: string[];
  skillExperiences?: SkillExperienceItem[];
  screeningAnswers?: ScreeningAnswerItem[];
}

export interface DeterministicAnswerResult {
  matched: boolean;
  answer: string | null;
  source: "skill" | "profile" | "golden_qa" | "option" | "none";
  matchedRule?: string;
  confidence: number;
}

const SKILL_ALIASES: Record<string, string[]> = {
  reactjs: ["react", "react.js", "react js"],
  "react native": ["react-native", "reactnative", "rn"],
  nextjs: ["next", "next.js", "next js"],
  nodejs: ["node", "node.js", "node js"],
  typescript: ["ts"],
  javascript: ["js", "ecmascript", "es6"],
  tailwind: ["tailwindcss", "tailwind css"],
  mongodb: ["mongo"],
  postgresql: ["postgres", "psql"],
  cpp: ["c++"],
  csharp: ["c#"],
};

function normalizeToken(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeSkillKey(raw: string): string {
  const cleaned = normalizeToken(raw).replace(/[.\-\s]+/g, "");
  for (const [canonical, aliases] of Object.entries(SKILL_ALIASES)) {
    const cNorm = canonical.replace(/[.\-\s]+/g, "");
    if (cleaned === cNorm) return cNorm;
    if (aliases.some((a) => a.replace(/[.\-\s]+/g, "") === cleaned)) {
      return cNorm;
    }
  }
  return cleaned;
}

function extractSkillFromQuestion(qLower: string): string | null {
  const patterns = [
    /(?:how many|total|years of|yrs of|your)\s+years?(?:\s+of)?\s+experience(?:\s+do you have)?\s+(?:in|with|using|on)\s+([a-z0-9.+#/\s-]{1,45})/i,
    /experience\s+(?:do you have\s+)?(?:in|with|using|on)\s+([a-z0-9.+#/\s-]{1,45})/i,
    /proficiency\s+(?:in|with)\s+([a-z0-9.+#/\s-]{1,45})/i,
    /worked\s+(?:with|on|in)\s+([a-z0-9.+#/\s-]{1,45})/i,
  ];

  for (const regex of patterns) {
    const match = regex.exec(qLower);
    if (match?.[1]) {
      return match[1]
        .replace(/[?!.,;:()]+$/g, "")
        .replace(/\b(framework|library|language|skills?|tools?|development|please|currently)\b/gi, "")
        .trim();
    }
  }

  return null;
}

function matchNumericOption(num: number, options: string[]): string | null {
  for (const opt of options) {
    const rangeMatch = /(\d+(?:\.\d+)?)\s*(?:-|to)\s*(\d+(?:\.\d+)?)/.exec(opt);
    if (rangeMatch?.[1] && rangeMatch[2]) {
      const min = Number(rangeMatch[1]);
      const max = Number(rangeMatch[2]);
      if (num >= min && num <= max) return opt;
    }
    const plusMatch = /(\d+(?:\.\d+)?)\s*\+/.exec(opt);
    if (plusMatch?.[1] && num >= Number(plusMatch[1])) {
      return opt;
    }
    const exactMatch = /^(\d+(?:\.\d+)?)(?:\s*(?:yrs?|years?))?$/i.exec(opt.trim());
    if (exactMatch?.[1] && Number(exactMatch[1]) === num) {
      return opt;
    }
  }
  return null;
}

function resolveOptionMatch(
  candidateAnswer: string,
  options?: string[]
): string {
  if (!options || options.length === 0) {
    return candidateAnswer;
  }

  const lower = candidateAnswer.trim().toLowerCase();
  const exact = options.find((o) => o.trim().toLowerCase() === lower);
  if (exact) return exact;

  const numValue = Number(candidateAnswer);
  if (Number.isFinite(numValue) && candidateAnswer.trim() !== "") {
    const bracketed = matchNumericOption(numValue, options);
    if (bracketed) return bracketed;
  }

  const partial = options.find((o) => {
    const ol = o.trim().toLowerCase();
    return ol.includes(lower) || lower.includes(ol);
  });
  return partial ?? candidateAnswer;
}

function tokenizeForSimilarity(text: string): Set<string> {
  const stopWords = new Set([
    "are",
    "you",
    "do",
    "have",
    "the",
    "a",
    "an",
    "in",
    "to",
    "for",
    "of",
    "or",
    "and",
    "with",
    "is",
    "your",
    "this",
    "that",
    "will",
    "can",
    "be",
    "what",
    "how",
    "many",
    "if",
    "any",
  ]);
  const tokens = normalizeToken(text).split(" ").filter(Boolean);
  return new Set(tokens.filter((t) => !stopWords.has(t) && t.length > 1));
}

export function answerScreeningQuestion(
  question: string,
  profile: ScreeningProfileContext,
  options?: string[]
): DeterministicAnswerResult {
  const trimmed = question.trim();
  if (!trimmed) {
    return { matched: false, answer: null, source: "none", confidence: 0 };
  }

  const qLower = normalizeToken(trimmed);
  const finalize = (
    answer: string,
    source: DeterministicAnswerResult["source"],
    matchedRule: string,
    confidence: number
  ): DeterministicAnswerResult => ({
    matched: true,
    answer: resolveOptionMatch(answer, options),
    source,
    matchedRule,
    confidence,
  });

  // 1. Skill-specific experience ("How many years of experience do you have in React Native?")
  const asksForYears =
    qLower.includes("year") ||
    qLower.includes("yrs") ||
    qLower.includes("experience");
  const extractedSkill = extractSkillFromQuestion(qLower);

  if (asksForYears && extractedSkill) {
    const targetNorm = normalizeSkillKey(extractedSkill);
    const customSkill = (profile.skillExperiences ?? []).find((entry) => {
      const entryNorm = normalizeSkillKey(entry.skill);
      return (
        entryNorm === targetNorm ||
        entryNorm.includes(targetNorm) ||
        targetNorm.includes(entryNorm)
      );
    });

    if (customSkill) {
      return finalize(
        String(customSkill.years),
        "skill",
        `skillExperiences:${customSkill.skill}`,
        0.98
      );
    }

    const inProfileSkills = (profile.skills ?? []).some((skill) => {
      const sNorm = normalizeSkillKey(skill);
      return sNorm === targetNorm || sNorm.includes(targetNorm) || targetNorm.includes(sNorm);
    });

    if (inProfileSkills) {
      const yrs = profile.yearsOfExperience ?? 1;
      return finalize(String(yrs), "skill", `skills:${extractedSkill}`, 0.9);
    }

    // Check if total experience fits non-specific wording like "relevant field"
    if (
      extractedSkill.includes("total") ||
      extractedSkill.includes("relevant") ||
      extractedSkill.includes("overall")
    ) {
      if (profile.yearsOfExperience !== null && profile.yearsOfExperience !== undefined) {
        return finalize(
          String(profile.yearsOfExperience),
          "profile",
          "yearsOfExperience",
          0.9
        );
      }
    }

    return finalize("0", "skill", `unlistedSkill:${extractedSkill}`, 0.72);
  }

  // 2. Total years of experience (without specific skill)
  if (
    (qLower.includes("total") || qLower.includes("overall") || qLower.includes("how many")) &&
    (qLower.includes("years of experience") || qLower.includes("total experience"))
  ) {
    if (profile.yearsOfExperience !== null && profile.yearsOfExperience !== undefined) {
      return finalize(
        String(profile.yearsOfExperience),
        "profile",
        "yearsOfExperience",
        0.95
      );
    }
  }

  // 3. Direct structured profile field matchers
  if (
    (qLower.includes("current") || qLower.includes("present")) &&
    (qLower.includes("ctc") || qLower.includes("salary") || qLower.includes("compensation") || qLower.includes("package"))
  ) {
    if (profile.currentSalary?.trim()) {
      return finalize(profile.currentSalary.trim(), "profile", "currentSalary", 0.95);
    }
  }

  if (
    qLower.includes("expected") &&
    (qLower.includes("ctc") || qLower.includes("salary") || qLower.includes("compensation") || qLower.includes("package"))
  ) {
    if (profile.expectedSalary?.trim()) {
      return finalize(profile.expectedSalary.trim(), "profile", "expectedSalary", 0.95);
    }
  }

  if (
    qLower.includes("notice period") ||
    qLower.includes("how soon can you join") ||
    qLower.includes("how soon") ||
    qLower.includes("joining time") ||
    qLower.includes("earliest start")
  ) {
    if (profile.noticePeriod?.trim()) {
      return finalize(profile.noticePeriod.trim(), "profile", "noticePeriod", 0.95);
    }
  }

  if (
    qLower.includes("immediate") &&
    (qLower.includes("join") || qLower.includes("available") || qLower.includes("start"))
  ) {
    const isImmediate = (profile.noticePeriod ?? "").toLowerCase().includes("immediate");
    return finalize(isImmediate ? "Yes" : profile.noticePeriod || "Yes", "profile", "immediateJoiner", 0.9);
  }

  if (qLower.includes("relocat")) {
    return finalize(
      profile.willingToRelocate === false ? "No" : "Yes",
      "profile",
      "willingToRelocate",
      0.95
    );
  }

  if (
    qLower.includes("current location") ||
    qLower.includes("current city") ||
    qLower.includes("presently located") ||
    qLower.includes("where are you based") ||
    qLower.includes("city do you reside")
  ) {
    const loc = profile.currentLocation?.trim() || profile.preferredLocations?.[0]?.trim();
    if (loc) {
      return finalize(loc, "profile", "currentLocation", 0.94);
    }
  }

  if (qLower.includes("linkedin")) {
    if (profile.linkedinUrl?.trim()) {
      return finalize(profile.linkedinUrl.trim(), "profile", "linkedinUrl", 0.98);
    }
  }

  if (qLower.includes("github")) {
    if (profile.githubUrl?.trim()) {
      return finalize(profile.githubUrl.trim(), "profile", "githubUrl", 0.98);
    }
  }

  if (qLower.includes("portfolio") || qLower.includes("personal website")) {
    if (profile.portfolioUrl?.trim()) {
      return finalize(profile.portfolioUrl.trim(), "profile", "portfolioUrl", 0.96);
    }
  }

  if (
    qLower.includes("phone") ||
    qLower.includes("mobile number") ||
    qLower.includes("contact number")
  ) {
    if (profile.phone?.trim()) {
      return finalize(profile.phone.trim(), "profile", "phone", 0.98);
    }
  }

  if (qLower.includes("email")) {
    if (profile.email?.trim()) {
      return finalize(profile.email.trim(), "profile", "email", 0.98);
    }
  }

  if (
    qLower.includes("education") ||
    qLower.includes("highest qualification") ||
    qLower.includes("degree") ||
    qLower.includes("cgpa") ||
    qLower.includes("graduation")
  ) {
    if (profile.educationSummary?.trim()) {
      return finalize(profile.educationSummary.trim(), "profile", "educationSummary", 0.9);
    }
  }

  if (qLower.includes("work authorization") || qLower.includes("authorized to work")) {
    if (profile.workAuthorization?.trim()) {
      return finalize(profile.workAuthorization.trim(), "profile", "workAuthorization", 0.92);
    }
  }

  // 4. Golden Q&A Bank (keyword & token overlap scoring)
  const bank =
    profile.screeningAnswers && profile.screeningAnswers.length > 0
      ? profile.screeningAnswers
      : DEFAULT_SCREENING_ANSWERS;

  const qTokens = tokenizeForSimilarity(trimmed);
  let bestEntry: ScreeningAnswerItem | null = null;
  let bestScore = 0;

  for (const item of bank) {
    let score = 0;
    const keywordMatches = item.keywords.filter((kw) =>
      qLower.includes(normalizeToken(kw))
    ).length;

    if (keywordMatches > 0) {
      score += 0.55 + Math.min(0.4, keywordMatches * 0.15);
    }

    const itemTokens = tokenizeForSimilarity(item.question);
    if (qTokens.size > 0 && itemTokens.size > 0) {
      let overlap = 0;
      for (const tok of qTokens) {
        if (itemTokens.has(tok)) overlap++;
      }
      const unionSize = new Set([...qTokens, ...itemTokens]).size;
      const jaccard = overlap / unionSize;
      score = Math.max(score, jaccard * 1.1);
    }

    if (score > bestScore) {
      bestScore = score;
      bestEntry = item;
    }
  }

  if (bestEntry && bestScore >= 0.42) {
    return finalize(
      bestEntry.answer,
      "golden_qa",
      `golden_qa:${bestEntry.id}`,
      Math.min(0.99, Number(bestScore.toFixed(2)))
    );
  }

  return { matched: false, answer: null, source: "none", confidence: 0 };
}

