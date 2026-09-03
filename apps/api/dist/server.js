import { config as loadEnvironment } from "dotenv";
import { buildApp } from "./app.js";
import { readConfig } from "./config.js";
import { createDatabase } from "./db/index.js";
import { LearnerRepository } from "./repositories/learner-repository.js";
loadEnvironment({ path: [".env.local", "../web/.env.local"], quiet: true });
const config = readConfig();
const repository = new LearnerRepository(createDatabase(config.databaseUrl));
const app = await buildApp({ config, repository });
const shutdown = async (signal) => {
    app.log.info({ signal }, "Shutting down API");
    await app.close();
    process.exit(0);
};
process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
try {
    await app.listen({ host: config.host, port: config.port });
}
catch (error) {
    app.log.fatal({ err: error }, "API failed to start");
    process.exit(1);
}
//# sourceMappingURL=server.js.map