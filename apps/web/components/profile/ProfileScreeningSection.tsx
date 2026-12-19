"use client";

import {
  answerScreeningQuestion,
  DEFAULT_SCREENING_ANSWERS,
  type ScreeningAnswerItem,
  type ScreeningCategory,
  type SkillExperienceItem,
} from "@repo/shared";
import {
  Bot,
  MessageSquareText,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useMemo, useState } from "react";
import { TagListInput } from "../ui/TagListInput";
import { ProfileCommunityQuestions } from "./ProfileCommunityQuestions";
import type { ProfileFormState } from "./profileFormTypes";

interface ProfileScreeningSectionProps {
  form: ProfileFormState;
  email: string;
  onChange: <K extends keyof ProfileFormState>(
    key: K,
    value: ProfileFormState[K]
  ) => void;
}

export function ProfileScreeningSection({
  form,
  email,
  onChange,
}: ProfileScreeningSectionProps) {
  const [testQuestion, setTestQuestion] = useState(
    "How many years of experience do you have in React Native?"
  );
  const [newSkill, setNewSkill] = useState("");
  const [newSkillYears, setNewSkillYears] = useState(
    form.yearsOfExperience || "2"
  );
  const [qaSearch, setQaSearch] = useState("");
  const [newQuestion, setNewQuestion] = useState("");
  const [newAnswer, setNewAnswer] = useState("");
  const [newCategory, setNewCategory] = useState<ScreeningCategory>("custom");

  const testResult = useMemo(
    () =>
      answerScreeningQuestion(testQuestion, {
        fullName: form.fullName,
        email,
        phone: form.phone,
        headline: form.headline,
        yearsOfExperience: form.yearsOfExperience
          ? Number(form.yearsOfExperience)
          : null,
        currentSalary: form.currentSalary,
        expectedSalary: form.expectedSalary,
        noticePeriod: form.noticePeriod,
        currentLocation: form.currentLocation,
        preferredLocations: form.preferredLocations,
        willingToRelocate: form.willingToRelocate,
        workMode: form.workMode,
        workAuthorization: form.workAuthorization,
        educationSummary: form.educationSummary,
        portfolioUrl: form.portfolioUrl,
        githubUrl: form.githubUrl,
        linkedinUrl: form.linkedinUrl,
        skills: form.skills,
        skillExperiences: form.skillExperiences,
        screeningAnswers: form.screeningAnswers,
      }),
    [form, email, testQuestion]
  );

  const addSkillExp = () => {
    const trimmed = newSkill.trim();
    if (!trimmed) return;
    const yrs = Math.max(0, Number(newSkillYears) || 0);
    const filtered = form.skillExperiences.filter(
      (s) => s.skill.toLowerCase() !== trimmed.toLowerCase()
    );
    onChange("skillExperiences", [...filtered, { skill: trimmed, years: yrs }]);
    setNewSkill("");
  };

  const syncFromProfileSkills = () => {
    const defaultYears = Math.max(0, Number(form.yearsOfExperience) || 1);
    const existingLower = new Set(
      form.skillExperiences.map((item) => item.skill.toLowerCase())
    );
    const additions: SkillExperienceItem[] = form.skills
      .filter((skill) => !existingLower.has(skill.toLowerCase()))
      .map((skill) => ({ skill, years: defaultYears }));
    if (additions.length > 0) {
      onChange("skillExperiences", [...form.skillExperiences, ...additions]);
    }
  };

  const addGoldenQa = () => {
    const q = newQuestion.trim();
    const a = newAnswer.trim();
    if (!q || !a) return;

    const words = q
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 3)
      .slice(0, 6);

    const item: ScreeningAnswerItem = {
      id: `custom-${Date.now()}`,
      question: q,
      answer: a,
      category: newCategory,
      keywords: words,
    };

    onChange("screeningAnswers", [item, ...form.screeningAnswers]);
    setNewQuestion("");
    setNewAnswer("");
  };

  const filteredQa = form.screeningAnswers.filter((item) => {
    const q = qaSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      item.question.toLowerCase().includes(q) ||
      item.answer.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q)
    );
  });

  return (
    <section className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-3">
        <div className="flex items-center gap-2">
          <MessageSquareText className="h-4 w-4 text-emerald-400" />
          <h2 className="text-sm font-semibold text-zinc-100">
            Screening Brain, Skill Years &amp; Golden Q&amp;A (Zero-AI First)
          </h2>
        </div>
        <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-medium text-emerald-300">
          Answers Chatbot &amp; Forms Without AI
        </span>
      </div>

      {/* Live Zero-AI Question Tester */}
      <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <label className="text-xs font-semibold text-zinc-200">
            Test Zero-AI Question Matcher
          </label>
          <span className="text-[10px] font-mono text-zinc-500">
            source: {testResult.source} ({Math.round(testResult.confidence * 100)}%)
          </span>
        </div>

        <input
          type="text"
          value={testQuestion}
          onChange={(e) => setTestQuestion(e.target.value)}
          placeholder="Type any recruiter question to preview exact auto-answer..."
          className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
        />

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-zinc-800/80 bg-zinc-900/60 px-3 py-2 text-xs">
          <span className="text-zinc-400">Auto-Answer Preview:</span>
          {testResult.matched && testResult.answer ? (
            <span className="font-semibold text-emerald-300">
              {testResult.answer}
            </span>
          ) : (
            <span className="text-amber-300">
              No deterministic match —{" "}
              {form.aiFallbackEnabled
                ? "AI fallback will answer if enabled"
                : "add to Golden Q&A below"}
            </span>
          )}
        </div>
      </div>

      {/* Skill Experience Matrix */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold text-zinc-200">
              Years of Experience by Skill
            </h3>
            <p className="text-[11px] text-zinc-500">
              Used for questions like &ldquo;How many years of experience do you
              have in React Native?&rdquo; (listed skills default to your total
              experience if omitted).
            </p>
          </div>
          <button
            type="button"
            onClick={syncFromProfileSkills}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-[11px] font-medium text-zinc-200 hover:bg-zinc-800"
          >
            <RefreshCw className="h-3 w-3 text-emerald-400" />
            Sync from Skills
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            value={newSkill}
            onChange={(e) => setNewSkill(e.target.value)}
            placeholder="Skill (e.g. React Native)"
            className="min-w-[160px] flex-1 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
          />
          <input
            type="number"
            min="0"
            max="50"
            step="0.5"
            value={newSkillYears}
            onChange={(e) => setNewSkillYears(e.target.value)}
            placeholder="Years"
            className="w-24 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={addSkillExp}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs font-medium text-zinc-100 hover:bg-zinc-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </button>
        </div>

        {form.skillExperiences.length > 0 ? (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {form.skillExperiences.map((item) => (
              <div
                key={item.skill}
                className="flex items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs"
              >
                <span className="truncate font-medium text-zinc-200">
                  {item.skill}
                </span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min="0"
                    max="50"
                    step="0.5"
                    value={item.years}
                    onChange={(e) => {
                      const nextYears = Math.max(0, Number(e.target.value) || 0);
                      onChange(
                        "skillExperiences",
                        form.skillExperiences.map((entry) =>
                          entry.skill === item.skill
                            ? { ...entry, years: nextYears }
                            : entry
                        )
                      );
                    }}
                    className="w-14 rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 text-center text-xs text-emerald-300"
                  />
                  <span className="text-[10px] text-zinc-500">yrs</span>
                  <button
                    type="button"
                    onClick={() =>
                      onChange(
                        "skillExperiences",
                        form.skillExperiences.filter(
                          (entry) => entry.skill !== item.skill
                        )
                      )
                    }
                    className="text-zinc-500 hover:text-red-400"
                    aria-label={`Remove ${item.skill}`}
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      {/* Golden Q&A Bank */}
      <div className="space-y-3 border-t border-zinc-800 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold text-zinc-200">
              Golden Q&amp;A Screening Answers ({form.screeningAnswers.length})
            </h3>
            <p className="text-[11px] text-zinc-500">
              Fixed answers for relocation, work authorization, background
              check, and custom questions.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onChange("screeningAnswers", DEFAULT_SCREENING_ANSWERS)
            }
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-[11px] font-medium text-zinc-300 hover:bg-zinc-800"
          >
            <RotateCcw className="h-3 w-3" />
            Restore Defaults
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2 rounded-lg border border-zinc-800 bg-zinc-950/60 p-3 sm:grid-cols-12">
          <input
            type="text"
            value={newQuestion}
            onChange={(e) => setNewQuestion(e.target.value)}
            placeholder="Add question (e.g. Notice period negotiable?)"
            className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none sm:col-span-6"
          />
          <input
            type="text"
            value={newAnswer}
            onChange={(e) => setNewAnswer(e.target.value)}
            placeholder="Answer (e.g. Immediate / Yes)"
            className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none sm:col-span-3"
          />
          <select
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value as ScreeningCategory)}
            className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-2 text-xs text-zinc-200 focus:border-emerald-500 focus:outline-none sm:col-span-2"
          >
            <option value="custom">Custom</option>
            <option value="eligibility">Eligibility</option>
            <option value="location">Location</option>
            <option value="availability">Availability</option>
            <option value="compensation">Compensation</option>
            <option value="screening">Screening</option>
          </select>
          <button
            type="button"
            onClick={addGoldenQa}
            className="inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500 sm:col-span-1"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-zinc-500" />
          <input
            type="text"
            value={qaSearch}
            onChange={(e) => setQaSearch(e.target.value)}
            placeholder="Search screening questions..."
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 py-2 pl-8 pr-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
          {filteredQa.map((item) => (
            <div
              key={item.id}
              className="flex flex-col gap-2 rounded-lg border border-zinc-800 bg-zinc-950 p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 flex-1">
                <span className="inline-block rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-zinc-400">
                  {item.category}
                </span>
                <p className="mt-1 text-xs font-medium text-zinc-200">
                  {item.question}
                </p>
              </div>

              <div className="flex items-center gap-2 sm:w-56">
                <input
                  type="text"
                  value={item.answer}
                  onChange={(e) =>
                    onChange(
                      "screeningAnswers",
                      form.screeningAnswers.map((entry) =>
                        entry.id === item.id
                          ? { ...entry, answer: e.target.value }
                          : entry
                      )
                    )
                  }
                  className="w-full rounded border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-emerald-300 focus:border-emerald-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    onChange(
                      "screeningAnswers",
                      form.screeningAnswers.filter(
                        (entry) => entry.id !== item.id
                      )
                    )
                  }
                  className="shrink-0 rounded p-1 text-zinc-500 hover:bg-zinc-900 hover:text-red-400"
                  aria-label="Delete Q&A"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Community Question Bank (crowdsourced across all users) */}
      <ProfileCommunityQuestions
        onSavedAnswer={(savedItem) => {
          const exists = form.screeningAnswers.some(
            (entry) =>
              entry.question.trim().toLowerCase() ===
              savedItem.question.trim().toLowerCase()
          );
          if (exists) {
            onChange(
              "screeningAnswers",
              form.screeningAnswers.map((entry) =>
                entry.question.trim().toLowerCase() ===
                savedItem.question.trim().toLowerCase()
                  ? { ...entry, answer: savedItem.answer }
                  : entry
              )
            );
          } else {
            onChange("screeningAnswers", [savedItem, ...form.screeningAnswers]);
          }
        }}
      />

      {/* Plain-Text Resume + Job Filters + AI Fallback */}
      <div className="space-y-4 border-t border-zinc-800 pt-4">
        <div className="space-y-1.5">
          <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-300">
            <Bot className="h-3.5 w-3.5 text-emerald-400" />
            Full Candidate Resume Text (used only if AI fallback runs)
          </label>
          <textarea
            rows={4}
            value={form.resumeText}
            onChange={(e) => onChange("resumeText", e.target.value)}
            placeholder="Auto-filled when you upload a PDF resume, or paste plain text resume here..."
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TagListInput
            label="Skip Jobs Containing Words"
            values={form.skipKeywords}
            onChange={(next) => onChange("skipKeywords", next)}
            placeholder="e.g. unpaid, staff engineer, c2c"
            suggestions={["unpaid", "staff engineer", "principal", "c2c"]}
          />
          <TagListInput
            label="Never Apply to Companies"
            values={form.skipCompanies}
            onChange={(next) => onChange("skipCompanies", next)}
            placeholder="e.g. Company Name"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-950/70 px-4 py-3">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <div>
              <p className="text-xs font-semibold text-zinc-200">
                Optional Gemini AI Fallback for Unknown Custom Questions
              </p>
              <p className="text-[11px] text-zinc-400">
                Keep disabled for 100% Zero-AI automation. Enable if you want
                Gemini (global DB key) to answer unexpected open-ended questions.
              </p>
            </div>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-zinc-200">
            <input
              type="checkbox"
              checked={form.aiFallbackEnabled}
              onChange={(e) => onChange("aiFallbackEnabled", e.target.checked)}
              className="h-4 w-4 rounded border-zinc-700 bg-zinc-900 text-emerald-500 focus:ring-emerald-500"
            />
            <span className="inline-flex items-center gap-1">
              <Sparkles className="h-3 w-3 text-emerald-400" />
              Enable AI Fallback
            </span>
          </label>
        </div>
      </div>
    </section>
  );
}

