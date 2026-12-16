"use client";

import type { SavedJobDto, SavedJobStatus } from "@repo/shared";
import { useCallback, useEffect, useState } from "react";
import {
  deleteSavedJob,
  fetchSavedJobs,
  updateSavedJob,
  type SavedJobsResponse,
} from "../lib/api";

export type StatusFilter = "ALL" | SavedJobStatus;

const PAGE_SIZE = 12;

const EMPTY_COUNTS = {
  total: 0,
  pending: 0,
  applied: 0,
  archived: 0,
  uniqueHrEmails: 0,
};

function mergeUniqueJobs(
  existing: SavedJobDto[],
  incoming: SavedJobDto[]
): SavedJobDto[] {
  const seen = new Set(existing.map((job) => job.id));
  const merged = [...existing];
  for (const job of incoming) {
    if (!seen.has(job.id)) {
      seen.add(job.id);
      merged.push(job);
    }
  }
  return merged;
}

export function useSavedJobs(token: string | null) {
  const [items, setItems] = useState<SavedJobDto[]>([]);
  const [counts, setCounts] = useState(EMPTY_COUNTS);
  const [hrEmails, setHrEmails] = useState<string[]>([]);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("PENDING");
  const [search, setSearch] = useState<string>("");
  const [page, setPage] = useState<number>(1);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [totalFiltered, setTotalFiltered] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(false);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadJobs = useCallback(
    async (targetPage = 1, append = false) => {
      if (!token) {
        setItems([]);
        setCounts(EMPTY_COUNTS);
        setHrEmails([]);
        setHasMore(false);
        setTotalFiltered(0);
        return;
      }

      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const data: SavedJobsResponse = await fetchSavedJobs(token, {
          ...(statusFilter !== "ALL" ? { status: statusFilter } : {}),
          ...(search.trim() ? { search: search.trim() } : {}),
          page: targetPage,
          limit: PAGE_SIZE,
        });

        setItems((prev) =>
          append ? mergeUniqueJobs(prev, data.items) : data.items
        );
        setCounts(data.counts);
        setHrEmails(data.hrEmails);
        setPage(data.pageInfo.page);
        setHasMore(data.pageInfo.hasMore);
        setTotalFiltered(data.pageInfo.totalFiltered);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to load saved jobs"
        );
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [token, statusFilter, search]
  );

  useEffect(() => {
    void loadJobs(1, false);
  }, [loadJobs]);

  const loadMore = useCallback(async () => {
    if (!hasMore || loading || loadingMore) {
      return;
    }
    await loadJobs(page + 1, true);
  }, [hasMore, loading, loadingMore, page, loadJobs]);

  const reload = useCallback(async () => {
    await loadJobs(1, false);
  }, [loadJobs]);

  const changeStatus = useCallback(
    async (id: string, status: SavedJobStatus) => {
      if (!token) return;
      await updateSavedJob(token, id, { status });
      await loadJobs(1, false);
    },
    [token, loadJobs]
  );

  const addHrEmail = useCallback(
    async (job: SavedJobDto, email: string) => {
      if (!token) return;
      const trimmed = email.trim().toLowerCase();
      if (!trimmed) return;
      const nextEmails = Array.from(new Set([...job.hrEmails, trimmed]));
      await updateSavedJob(token, job.id, { hrEmails: nextEmails });
      await loadJobs(1, false);
    },
    [token, loadJobs]
  );

  const removeJob = useCallback(
    async (id: string) => {
      if (!token) return;
      await deleteSavedJob(token, id);
      await loadJobs(1, false);
    },
    [token, loadJobs]
  );

  return {
    items,
    counts,
    hrEmails,
    statusFilter,
    setStatusFilter,
    search,
    setSearch,
    hasMore,
    totalFiltered,
    loading,
    loadingMore,
    error,
    reload,
    loadMore,
    changeStatus,
    addHrEmail,
    removeJob,
  };
}
