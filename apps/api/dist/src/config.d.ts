import { z } from "zod";
declare const environmentSchema: z.ZodObject<{
    DATABASE_URL: z.ZodURL;
    INTERNAL_API_KEY: z.ZodOptional<z.ZodString>;
    NEON_AUTH_COOKIE_SECRET: z.ZodOptional<z.ZodString>;
    API_HOST: z.ZodDefault<z.ZodString>;
    API_PORT: z.ZodDefault<z.ZodCoercedNumber<unknown>>;
    LOG_LEVEL: z.ZodDefault<z.ZodEnum<{
        error: "error";
        fatal: "fatal";
        warn: "warn";
        info: "info";
        debug: "debug";
        trace: "trace";
        silent: "silent";
    }>>;
}, z.core.$strip>;
export type ApiConfig = {
    databaseUrl: string;
    internalApiKey: string;
    host: string;
    port: number;
    logLevel: z.infer<typeof environmentSchema>["LOG_LEVEL"];
};
export declare function readConfig(environment?: NodeJS.ProcessEnv): ApiConfig;
export {};
