import { config as loadEnvironment } from "dotenv";
import { defineConfig } from "drizzle-kit";
loadEnvironment({ path: [".env.local", "../web/.env.local"], quiet: true });
const databaseUrl = process.env.DATABASE_MIGRATION_URL ?? process.env.DATABASE_URL;
if (!databaseUrl)
    throw new Error("DATABASE_MIGRATION_URL or DATABASE_URL is required.");
export default defineConfig({
    schema: "./src/db/schema.ts",
    out: "./drizzle",
    dialect: "postgresql",
    dbCredentials: { url: databaseUrl },
    strict: true,
    verbose: true,
});
//# sourceMappingURL=drizzle.config.js.map