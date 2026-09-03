import { type NeonHttpDatabase } from "drizzle-orm/neon-http";
import * as schema from "./schema.js";
export type Database = NeonHttpDatabase<typeof schema>;
export declare function createDatabase(connectionString: string): Database;
