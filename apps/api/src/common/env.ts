import { z } from "zod";

const EnvSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(16).default("dev-only-jwt-secret-change-in-prod"),
  GOOGLE_CLIENT_ID: z.string().optional().default(""),
  CORS_ORIGINS: z
    .string()
    .optional()
    .default("http://localhost:3000,http://127.0.0.1:3000"),
  ENCRYPTION_KEY: z
    .string()
    .min(16)
    .optional()
    .default("dev-only-encryption-secret-32chars"),
  SYSTEM_GEMINI_API_KEY: z.string().optional().default(""),
  GROQ_API_KEY: z.string().optional().default(""),
  CEREBRAS_API_KEY: z.string().optional().default(""),
  OPENROUTER_API_KEY: z.string().optional().default(""),
});

export type AppEnv = z.infer<typeof EnvSchema>;

let cachedEnv: AppEnv | null = null;

export function getEnv(): AppEnv {
  if (cachedEnv) {
    return cachedEnv;
  }

  const parsed = EnvSchema.safeParse({
    PORT: process.env.PORT,
    DATABASE_URL:
      process.env.DATABASE_URL ??
      "mongodb://127.0.0.1:27017/autoapply?replicaSet=rs0",
    JWT_SECRET: process.env.JWT_SECRET,
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
    CORS_ORIGINS: process.env.CORS_ORIGINS,
    ENCRYPTION_KEY: process.env.ENCRYPTION_KEY,
    SYSTEM_GEMINI_API_KEY: process.env.SYSTEM_GEMINI_API_KEY,
    GROQ_API_KEY: process.env.GROQ_API_KEY,
    CEREBRAS_API_KEY: process.env.CEREBRAS_API_KEY,
    OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY,
  });

  if (!parsed.success) {
    throw new Error(
      `Invalid environment configuration: ${parsed.error.message}`
    );
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}

