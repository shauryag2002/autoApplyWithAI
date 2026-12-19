import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { SavedJob } from "@prisma/client";
import type {
  CreateSavedJobInput,
  SavedJobDto,
  SavedJobQueryInput,
  UpdateSavedJobInput,
} from "@repo/shared";
import { PrismaService } from "../prisma/prisma.service";

export interface SavedJobsSummaryResponse {
  items: SavedJobDto[];
  counts: {
    total: number;
    pending: number;
    applied: number;
    needsReview: number;
    failed: number;
    archived: number;
    uniqueHrEmails: number;
  };
  hrEmails: string[];
  pageInfo: {
    page: number;
    limit: number;
    totalFiltered: number;
    hasMore: boolean;
    nextPage: number | null;
  };
}

function mergeEmails(existing: string[], incoming: string[]): string[] {
  const unique = new Set(
    [...existing, ...incoming]
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean)
  );
  return Array.from(unique);
}

function toDto(record: SavedJob): SavedJobDto {
  return {
    id: record.id,
    userId: record.userId,
    source: record.source,
    title: record.title,
    company: record.company,
    location: record.location,
    jobUrl: record.jobUrl,
    externalUrl: record.externalUrl,
    description: record.description,
    hrEmails: record.hrEmails,
    status: record.status,
    notes: record.notes,
    savedAt: record.savedAt.toISOString(),
    appliedAt: record.appliedAt ? record.appliedAt.toISOString() : null,
    updatedAt: record.updatedAt.toISOString(),
  };
}

@Injectable()
export class SavedJobsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService
  ) {}

  public async saveJob(
    userId: string,
    input: CreateSavedJobInput
  ): Promise<SavedJobDto> {
    const existing = await this.prisma.savedJob.findUnique({
      where: {
        userId_externalUrl: {
          userId,
          externalUrl: input.externalUrl,
        },
      },
    });

    if (existing) {
      const updated = await this.prisma.savedJob.update({
        where: { id: existing.id },
        data: {
          title: input.title,
          company: input.company,
          location: input.location ?? existing.location,
          jobUrl: input.jobUrl ?? existing.jobUrl,
          description: input.description ?? existing.description,
          hrEmails: mergeEmails(existing.hrEmails, input.hrEmails),
          notes: input.notes ?? existing.notes,
        },
      });
      return toDto(updated);
    }

    const created = await this.prisma.savedJob.create({
      data: {
        userId,
        source: input.source,
        title: input.title,
        company: input.company,
        location: input.location ?? null,
        jobUrl: input.jobUrl ?? null,
        externalUrl: input.externalUrl,
        description: input.description ?? null,
        hrEmails: mergeEmails([], input.hrEmails),
        notes: input.notes ?? null,
      },
    });

    return toDto(created);
  }

  public async listJobs(
    userId: string,
    query: SavedJobQueryInput
  ): Promise<SavedJobsSummaryResponse> {
    const allForUser = await this.prisma.savedJob.findMany({
      where: { userId },
      orderBy: { savedAt: "desc" },
    });

    const search = query.search?.toLowerCase();
    const filtered = allForUser.filter((job) => {
      if (query.status && job.status !== query.status) {
        return false;
      }
      if (query.source && job.source !== query.source) {
        return false;
      }
      if (search) {
        const haystack = [
          job.title,
          job.company,
          job.location ?? "",
          ...job.hrEmails,
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(search);
      }
      return true;
    });

    const uniqueHrEmails = new Set<string>();
    let pending = 0;
    let applied = 0;
    let needsReview = 0;
    let failed = 0;
    let archived = 0;

    for (const job of allForUser) {
      if (job.status === "PENDING") pending += 1;
      else if (job.status === "APPLIED") applied += 1;
      else if (job.status === "NEEDS_REVIEW") needsReview += 1;
      else if (job.status === "FAILED") failed += 1;
      else if (job.status === "ARCHIVED") archived += 1;

      for (const email of job.hrEmails) {
        uniqueHrEmails.add(email.toLowerCase());
      }
    }

    const hrEmails = Array.from(uniqueHrEmails).sort();
    const page = query.page ?? 1;
    const limit = query.limit ?? 12;
    const startIndex = (page - 1) * limit;
    const paginatedItems = filtered.slice(startIndex, startIndex + limit);
    const hasMore = startIndex + paginatedItems.length < filtered.length;

    return {
      items: paginatedItems.map(toDto),
      counts: {
        total: allForUser.length,
        pending,
        applied,
        needsReview,
        failed,
        archived,
        uniqueHrEmails: hrEmails.length,
      },
      hrEmails,
      pageInfo: {
        page,
        limit,
        totalFiltered: filtered.length,
        hasMore,
        nextPage: hasMore ? page + 1 : null,
      },
    };
  }

  public async updateJob(
    userId: string,
    id: string,
    input: UpdateSavedJobInput
  ): Promise<SavedJobDto> {
    const existing = await this.prisma.savedJob.findFirst({
      where: { id, userId },
    });

    if (!existing) {
      throw new NotFoundException("Saved job not found");
    }

    const nextStatus = input.status ?? existing.status;
    let appliedAt = existing.appliedAt;
    if (input.status === "APPLIED" && !existing.appliedAt) {
      appliedAt = new Date();
    } else if (input.status === "PENDING") {
      appliedAt = null;
    }

    const updated = await this.prisma.savedJob.update({
      where: { id: existing.id },
      data: {
        status: nextStatus,
        appliedAt,
        hrEmails: input.hrEmails
          ? mergeEmails([], input.hrEmails)
          : existing.hrEmails,
        notes: input.notes !== undefined ? input.notes : existing.notes,
      },
    });

    return toDto(updated);
  }

  public async deleteJob(userId: string, id: string): Promise<{ deleted: true }> {
    const existing = await this.prisma.savedJob.findFirst({
      where: { id, userId },
    });

    if (!existing) {
      throw new NotFoundException("Saved job not found");
    }

    await this.prisma.savedJob.delete({
      where: { id: existing.id },
    });

    return { deleted: true };
  }
}

