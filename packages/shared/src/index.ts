import { z } from "zod";

export const JobSourceSchema = z.enum(["instahyre", "wellfound", "uplers"]);
export type JobSource = z.infer<typeof JobSourceSchema>;

export const SavedJobStatusSchema = z.enum(["PENDING", "APPLIED", "ARCHIVED"]);
export type SavedJobStatus = z.infer<typeof SavedJobStatusSchema>;

export const EmailSchema = z.string().trim().email().toLowerCase();

export const CreateSavedJobSchema = z.object({
  source: JobSourceSchema.default("instahyre"),
  title: z.string().trim().min(1).max(300),
  company: z.string().trim().min(1).max(200),
  location: z.string().trim().max(200).optional(),
  jobUrl: z.string().trim().url().optional(),
  externalUrl: z.string().trim().url(),
  description: z.string().trim().max(15000).optional(),
  hrEmails: z.array(EmailSchema).max(50).default([]),
  notes: z.string().trim().max(2000).optional(),
});
export type CreateSavedJobInput = z.infer<typeof CreateSavedJobSchema>;

export const UpdateSavedJobSchema = z.object({
  status: SavedJobStatusSchema.optional(),
  hrEmails: z.array(EmailSchema).max(50).optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});
export type UpdateSavedJobInput = z.infer<typeof UpdateSavedJobSchema>;

export const SavedJobQuerySchema = z.object({
  status: SavedJobStatusSchema.optional(),
  source: JobSourceSchema.optional(),
  search: z.string().trim().max(200).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(12),
});
export type SavedJobQueryInput = z.infer<typeof SavedJobQuerySchema>;

export const GoogleAuthSchema = z
  .object({
    idToken: z.string().trim().min(1).optional(),
    accessToken: z.string().trim().min(1).optional(),
  })
  .refine((data) => Boolean(data.idToken || data.accessToken), {
    message: "Either idToken or accessToken must be provided",
  });
export type GoogleAuthInput = z.infer<typeof GoogleAuthSchema>;

export const AuthUserSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  name: z.string().nullable().optional(),
  avatarUrl: z.string().nullable().optional(),
});
export type AuthUser = z.infer<typeof AuthUserSchema>;

export const AuthResponseSchema = z.object({
  accessToken: z.string(),
  user: AuthUserSchema,
});
export type AuthResponse = z.infer<typeof AuthResponseSchema>;

export const SavedJobSchema = z.object({
  id: z.string(),
  userId: z.string(),
  source: z.string(),
  title: z.string(),
  company: z.string(),
  location: z.string().nullable().optional(),
  jobUrl: z.string().nullable().optional(),
  externalUrl: z.string(),
  description: z.string().nullable().optional(),
  hrEmails: z.array(z.string()),
  status: SavedJobStatusSchema,
  notes: z.string().nullable().optional(),
  savedAt: z.string(),
  appliedAt: z.string().nullable().optional(),
  updatedAt: z.string(),
});
export type SavedJobDto = z.infer<typeof SavedJobSchema>;

