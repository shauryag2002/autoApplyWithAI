"use client";

import type {
  GlobalQuestionDto,
  ScreeningAnswerItem,
  ScreeningCategory,
} from "@repo/shared";
import {
  CheckCircle2,
  Globe,
  Loader2,
  RefreshCw,
  Save,
  Sparkles,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../../hooks/useAuth";
import {
  fetchCommunityQuestions,
  learnCommunityQuestion,
  suggestQuestionAnswersWithAi,
} from "../../lib/api";

interface ProfileCommunityQuestionsProps {
  onSavedAnswer?: (item: ScreeningAnswerItem) => void;
  onProfileSynced?: () => void;
}

export function ProfileCommunityQuestions({
  onSavedAnswer,
  onProfileSynced,
}: ProfileCommunityQuestionsProps) {
  const { token } = useAuth();
  const [unanswered, setUnanswered] = useState<GlobalQuestionDto[]>([]);
  const [allQuestions, setAllQuestions] = useState<GlobalQuestionDto[]>([]);
  const [showAll, setShowAll] = useState(false);
  const [loading, setLoading] = useState(false);
  const [drafts, setDrafts] = useState<
    Record<string, { answer: string; category: ScreeningCategory; keywords: string[] }>
  >({});
  const [suggestingIds, setSuggestingIds] = useState<Set<string>>(new Set());
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savingAll, setSavingAll] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadQuestions = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchCommunityQuestions(token);
      setUnanswered(data.unanswered);
      setAllQuestions(data.all);
      setDrafts((prev) => {
        const next = { ...prev };
        for (const q of data.all) {
          if (!next[q.id]?.answer?.trim()) {
            next[q.id] = {
              answer: q.userAnswer ?? "",
              category: (q.category as ScreeningCategory) || "custom",
              keywords: q.keywords,
            };
          }
        }
        return next;
      });
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not load community question bank"
      );
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadQuestions();
  }, [loadQuestions]);

  const handleSuggestWithAi = async (items: GlobalQuestionDto[]) => {
    if (!token || items.length === 0) return;
    const batch = items.slice(0, 20);
    setSuggestingIds(new Set(batch.map((q) => q.id)));
    setError(null);
    setNotice(null);

    try {
      const res = await suggestQuestionAnswersWithAi(token, {
        questions: batch.map((q) => ({ id: q.id, question: q.question })),
      });
      setDrafts((prev) => {
        const next = { ...prev };
        for (const sug of res.suggestions) {
          next[sug.id] = {
            answer: sug.suggestedAnswer,
            category: sug.category,
            keywords: sug.keywords,
          };
        }
        return next;
      });
      setNotice(
        `Drafted ${res.suggestions.length} answer(s) with AI. Review or edit them below, then click Save.`
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "AI suggestion failed — add a Groq or Gemini key in /models."
      );
    } finally {
      setSuggestingIds(new Set());
    }
  };

  const markSavedLocally = (
    q: GlobalQuestionDto,
    answerText: string,
    category: ScreeningCategory,
    keywords: string[]
  ) => {
    setUnanswered((prev) => prev.filter((item) => item.id !== q.id));
    setAllQuestions((prev) =>
      prev.map((item) =>
        item.id === q.id
          ? { ...item, alreadyAnswered: true, userAnswer: answerText }
          : item
      )
    );
    onSavedAnswer?.({
      id: `learned-${q.id}`,
      question: q.question,
      answer: answerText,
      category,
      keywords: keywords.length ? keywords : q.keywords,
    });
  };

  const handleSaveOne = async (q: GlobalQuestionDto) => {
    if (!token) return;
    const draft = drafts[q.id];
    const answerText = draft?.answer?.trim();
    if (!answerText) return;

    setSavingId(q.id);
    setError(null);
    setNotice(null);
    try {
      const category = draft?.category ?? "custom";
      await learnCommunityQuestion(token, {
        question: q.question,
        answer: answerText,
        category,
        saveToUserProfile: true,
      });

      markSavedLocally(q, answerText, category, draft?.keywords ?? []);
      setNotice(
        `Saved answer for "${q.question}" without clearing your other AI drafts.`
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save answer");
    } finally {
      setSavingId(null);
    }
  };

  const displayed = showAll ? allQuestions : unanswered;

  const readyToSaveItems = (showAll ? allQuestions : unanswered).filter((q) =>
    Boolean(drafts[q.id]?.answer?.trim())
  );

  const handleSaveAll = async () => {
    if (!token || readyToSaveItems.length === 0) return;

    setSavingAll(true);
    setError(null);
    setNotice(null);
    let savedCount = 0;

    try {
      for (const q of readyToSaveItems) {
        const draft = drafts[q.id];
        const answerText = draft?.answer?.trim();
        if (!answerText) continue;

        const category = draft?.category ?? "custom";
        await learnCommunityQuestion(token, {
          question: q.question,
          answer: answerText,
          category,
          saveToUserProfile: true,
        });
        markSavedLocally(q, answerText, category, draft?.keywords ?? []);
        savedCount += 1;
      }

      if (savedCount > 0) {
        setNotice(
          `Saved ${savedCount} answer(s) to your Profile — your auto-apply bot can now fill them without AI.`
        );
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? `Saved ${savedCount} before error: ${err.message}`
          : "Failed while saving answers"
      );
    } finally {
      setSavingAll(false);
    }
  };

  void onProfileSynced;

  return (
    <section className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-800 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-emerald-400" />
            <h2 className="text-sm font-semibold text-zinc-100">
              Community Question Bank (Shared Across Users)
            </h2>
            <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
              {unanswered.length} Unanswered
            </span>
          </div>
          <p className="mt-1 text-[11px] text-zinc-400">
            New questions encountered on career sites are shared here automatically.
            Use <strong>Fill with AI</strong> while setting up your profile, edit if
            needed, and save once so the auto-apply bot runs <strong>100% AI-free</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAll((prev) => !prev)}
            className="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-[11px] font-medium text-zinc-300 hover:bg-zinc-900"
          >
            {showAll
              ? `Show Unanswered (${unanswered.length})`
              : `Show All (${allQuestions.length})`}
          </button>

          <button
            type="button"
            onClick={() => void loadQuestions()}
            disabled={loading}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-[11px] font-medium text-zinc-300 hover:bg-zinc-900 disabled:opacity-50"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>

          {unanswered.length > 0 ? (
            <button
              type="button"
              disabled={suggestingIds.size > 0 || savingAll}
              onClick={() => void handleSuggestWithAi(unanswered)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-500/25 disabled:opacity-50"
            >
              {suggestingIds.size > 0 ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              Fill All with AI ({Math.min(unanswered.length, 20)})
            </button>
          ) : null}

          {readyToSaveItems.length > 0 ? (
            <button
              type="button"
              disabled={savingAll || savingId !== null}
              onClick={() => void handleSaveAll()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
            >
              {savingAll ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              {savingAll
                ? "Saving All..."
                : `Save All (${readyToSaveItems.length})`}
            </button>
          ) : null}
        </div>
      </div>

      {notice ? (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-950/30 px-3 py-2 text-xs text-emerald-300">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          <span>{notice}</span>
        </div>
      ) : null}

      {error ? (
        <div className="rounded-lg border border-red-500/30 bg-red-950/40 px-3 py-2 text-xs text-red-300">
          {error}
        </div>
      ) : null}

      {loading && displayed.length === 0 ? (
        <div className="h-24 animate-pulse rounded-lg border border-zinc-800 bg-zinc-950/50" />
      ) : displayed.length === 0 ? (
        <div className="rounded-lg border border-zinc-800/80 bg-zinc-950/50 px-4 py-5 text-center text-xs text-zinc-400">
          All community questions are already answered in your profile! New
          questions encountered by the extension will appear here automatically.
        </div>
      ) : (
        <div className="max-h-96 space-y-2.5 overflow-y-auto pr-1">
          {displayed.map((q) => {
            const draftVal = drafts[q.id]?.answer ?? "";
            const isSuggesting = suggestingIds.has(q.id);
            const isSaving = savingId === q.id;

            return (
              <div
                key={q.id}
                className="space-y-2 rounded-lg border border-zinc-800 bg-zinc-950/80 p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
                      Seen {q.encounterCount}x
                    </span>
                    <span className="rounded bg-zinc-900 px-1.5 py-0.5 text-[10px] uppercase text-zinc-400">
                      {q.category}
                    </span>
                    {q.alreadyAnswered ? (
                      <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300">
                        Answered
                      </span>
                    ) : null}
                  </div>

                  <button
                    type="button"
                    disabled={isSuggesting}
                    onClick={() => void handleSuggestWithAi([q])}
                    className="inline-flex items-center gap-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-[10px] font-medium text-emerald-300 hover:border-emerald-500/40 disabled:opacity-50"
                  >
                    {isSuggesting ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Sparkles className="h-3 w-3" />
                    )}
                    Fill with AI
                  </button>
                </div>

                <p className="text-xs font-medium text-zinc-100">{q.question}</p>

                {q.aliases.length > 0 ? (
                  <p className="text-[10px] text-zinc-500">
                    Variants: {q.aliases.slice(0, 3).join(" • ")}
                  </p>
                ) : null}

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={draftVal}
                    onChange={(e) =>
                      setDrafts((prev) => ({
                        ...prev,
                        [q.id]: {
                          answer: e.target.value,
                          category:
                            prev[q.id]?.category ??
                            ((q.category as ScreeningCategory) || "custom"),
                          keywords: prev[q.id]?.keywords ?? q.keywords,
                        },
                      }))
                    }
                    placeholder="Type your answer or click Fill with AI..."
                    className="min-w-[200px] flex-1 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-emerald-300 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
                  />

                  <button
                    type="button"
                    disabled={isSaving || savingAll || !draftVal.trim()}
                    onClick={() => void handleSaveOne(q)}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
                  >
                    {isSaving ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Save className="h-3.5 w-3.5" />
                    )}
                    Save
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

