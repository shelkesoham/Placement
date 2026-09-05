import { z } from "zod";

const environmentSchema = z.object({
  DATABASE_URL: z.url().startsWith("postgresql://"),
  INTERNAL_API_KEY: z.string().min(32),
  API_HOST: z.string().default("127.0.0.1"),
  API_PORT: z.coerce.number().int().min(1).max(65535).optional(),
  PORT: z.coerce.number().int().min(1).max(65535).optional(),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  JUDGE0_API_URL: z.url().default("https://ce.judge0.com"),
  JUDGE0_API_KEY: z.string().min(1).optional(),
  JUDGE0_API_HOST: z.string().min(1).optional(),
  AI_EVALUATION_BASE_URL: z.url().optional(),
  AI_EVALUATION_API_KEY: z.string().min(1).optional(),
  AI_EVALUATION_MODEL: z.string().min(1).default("gpt-5-mini"),
  NEON_AI_GATEWAY_BASE_URL: z.url().optional(),
  NEON_AI_GATEWAY_TOKEN: z.string().min(1).optional(),
});

export type ApiConfig = {
  databaseUrl: string;
  internalApiKey: string;
  host: string;
  port: number;
  logLevel: z.infer<typeof environmentSchema>["LOG_LEVEL"];
  judge0ApiUrl: string;
  judge0ApiKey?: string;
  judge0ApiHost?: string;
  aiEvaluationBaseUrl?: string;
  aiEvaluationApiKey?: string;
  aiEvaluationModel: string;
  neonAiGatewayBaseUrl?: string;
  neonAiGatewayToken?: string;
};

export function readConfig(environment: NodeJS.ProcessEnv = process.env): ApiConfig {
  const parsed = environmentSchema.parse(environment);
  return {
    databaseUrl: parsed.DATABASE_URL,
    internalApiKey: parsed.INTERNAL_API_KEY,
    host: parsed.API_HOST,
    port: parsed.API_PORT ?? parsed.PORT ?? 4000,
    logLevel: parsed.LOG_LEVEL,
    judge0ApiUrl: parsed.JUDGE0_API_URL,
    judge0ApiKey: parsed.JUDGE0_API_KEY,
    judge0ApiHost: parsed.JUDGE0_API_HOST,
    aiEvaluationBaseUrl: parsed.AI_EVALUATION_BASE_URL,
    aiEvaluationApiKey: parsed.AI_EVALUATION_API_KEY,
    aiEvaluationModel: parsed.AI_EVALUATION_MODEL,
    neonAiGatewayBaseUrl: parsed.NEON_AI_GATEWAY_BASE_URL,
    neonAiGatewayToken: parsed.NEON_AI_GATEWAY_TOKEN,
  };
}
