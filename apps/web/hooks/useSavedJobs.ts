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

const EMPTY_COUNTS = {
  total: 0,
  pending: 0,
  applied: 0,
  archived: 0,
  uniqueHrEmails: 0,
};

export function useSavedJobs(token: string | null) {
  const [items, setItems] = useState<SavedJobDto[]>([]);
  const [counts, setCounts] = useState(EMPTY_COUNTS);
  const [hrEmails, setHrEmails] = useState<string[]>([]);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("PENDING");
  const [search, setSearch] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadJobs = useCallback(async () => {
    if (!token) {
      setItems([]);
      setCounts(EMPTY_COUNTS);
      setHrEmails([]);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const data: SavedJobsResponse = await fetchSavedJobs(token, {
        ...(statusFilter !== "ALL" ? { status: statusFilter } : {}),
        ...(search.trim() ? { search: search.trim() } : {}),
      });
      setItems(data.items);
      setCounts(data.counts);
      setHrEmails(data.hrEmails);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load saved jobs"
      );
    } finally {
      setLoading(false);
    }
  }, [token, statusFilter, search]);

  useEffect(() => {
    void loadJobs();
  }, [loadJobs]);

  const changeStatus = useCallback(
    async (id: string, status: SavedJobStatus) => {
      if (!token) return;
      await updateSavedJob(token, id, { status });
      await loadJobs();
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
      await loadJobs();
    },
    [token, loadJobs]
  );

  const removeJob = useCallback(
    async (id: string) => {
      if (!token) return;
      await deleteSavedJob(token, id);
      await loadJobs();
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
    loading,
    error,
    reload: loadJobs,
    changeStatus,
    addHrEmail,
    removeJob,
  };
}

