import { z } from "zod";
const environmentSchema = z.object({
    DATABASE_URL: z.url().startsWith("postgresql://"),
    INTERNAL_API_KEY: z.string().min(32).optional(),
    NEON_AUTH_COOKIE_SECRET: z.string().min(32).optional(),
    API_HOST: z.string().default("127.0.0.1"),
    API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
});
export function readConfig(environment = process.env) {
    const parsed = environmentSchema.parse(environment);
    const internalApiKey = parsed.INTERNAL_API_KEY ?? parsed.NEON_AUTH_COOKIE_SECRET;
    if (!internalApiKey) {
        throw new Error("INTERNAL_API_KEY must be configured with at least 32 characters.");
    }
    return {
        databaseUrl: parsed.DATABASE_URL,
        internalApiKey,
        host: parsed.API_HOST,
        port: parsed.API_PORT,
        logLevel: parsed.LOG_LEVEL,
    };
}
//# sourceMappingURL=config.js.map