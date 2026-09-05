import { config as loadEnvironment } from "dotenv";
import { buildApp } from "./app.js";
import { readConfig } from "./config.js";
import { createDatabase } from "./db/index.js";
import { AssessmentRepository } from "./repositories/assessment-repository.js";
import { LearnerRepository } from "./repositories/learner-repository.js";
import { CodingRepository } from "./repositories/coding-repository.js";
import { Judge0Client } from "./services/judge0-client.js";
import { WrittenRepository } from "./repositories/written-repository.js";
import { OpenAiCompatibleWrittenEvaluator } from "./services/written-evaluator.js";
import { OpenAiCompatibleQuestionGenerator } from "./services/question-generator.js";
import { QuestionGenerationRepository } from "./repositories/question-generation-repository.js";
import { SkillProfileRepository } from "./repositories/skill-profile-repository.js";
import { ProctoringRepository, VoiceRepository } from "./repositories/voice-proctoring-repository.js";
loadEnvironment({ path: ".env.local", quiet: true });
const config = readConfig();
const database = createDatabase(config.databaseUrl);
const repository = new LearnerRepository(database);
const assessments = new AssessmentRepository(database);
const judge0 = new Judge0Client(config.judge0ApiUrl, config.judge0ApiKey, config.judge0ApiHost);
const coding = new CodingRepository(database, judge0);
const aiBaseUrl = config.aiEvaluationBaseUrl ?? (config.neonAiGatewayBaseUrl ? `${config.neonAiGatewayBaseUrl.replace(/\/$/, "")}/v1` : undefined);
const aiApiKey = config.aiEvaluationApiKey ?? config.neonAiGatewayToken;
const evaluator = new OpenAiCompatibleWrittenEvaluator(aiBaseUrl, aiApiKey, config.aiEvaluationModel);
const written = new WrittenRepository(database, evaluator);
const questionGenerator = new OpenAiCompatibleQuestionGenerator(aiBaseUrl, aiApiKey, config.aiEvaluationModel);
const generation = new QuestionGenerationRepository(database, questionGenerator);
const skillProfiles = new SkillProfileRepository(database);
const voice = new VoiceRepository(database);
const proctoring = new ProctoringRepository(database);
const app = await buildApp({ config, repository, assessments, coding, written, generation, skillProfiles, voice, proctoring });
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