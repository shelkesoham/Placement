import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema.js";
export function createDatabase(connectionString) {
    return drizzle(neon(connectionString), { schema });
}
//# sourceMappingURL=index.js.map