import { config as loadEnvironment } from "dotenv";
import { neon } from "@neondatabase/serverless";
loadEnvironment({ path: [".env.local", "../web/.env.local"], quiet: true });
if (!process.env.DATABASE_URL)
    throw new Error("DATABASE_URL is required.");
const sql = neon(process.env.DATABASE_URL);
const tables = await sql.query("select table_name from information_schema.tables where table_schema = 'public' and table_name in ('profiles', 'roles', 'skills', 'role_skills') order by table_name");
const roleSummary = await sql.query("select count(*)::int as role_count from roles where is_active = true");
console.log(JSON.stringify({
    tables: tables.map((row) => row.table_name),
    activeRoleCount: roleSummary[0]?.role_count ?? 0,
}, null, 2));
//# sourceMappingURL=verify-database.js.map