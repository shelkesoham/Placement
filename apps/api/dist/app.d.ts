import Fastify from "fastify";
import type { ApiConfig } from "./config.js";
import { type AssessmentDataStore } from "./repositories/assessment-repository.js";
import { type LearnerDataStore } from "./repositories/learner-repository.js";
import { type CodingDataStore } from "./repositories/coding-repository.js";
import { type WrittenDataStore } from "./repositories/written-repository.js";
import { type QuestionGenerationDataStore } from "./repositories/question-generation-repository.js";
export type BuildAppOptions = {
    config: Pick<ApiConfig, "internalApiKey" | "logLevel">;
    repository: LearnerDataStore;
    assessments: AssessmentDataStore;
    coding: CodingDataStore;
    written: WrittenDataStore;
    generation: QuestionGenerationDataStore;
    logger?: boolean;
};
export declare function buildApp(options: BuildAppOptions): Promise<Fastify.FastifyInstance<import("node:http").Server<typeof import("node:http").IncomingMessage, typeof import("node:http").ServerResponse>, import("node:http").IncomingMessage, import("node:http").ServerResponse<import("node:http").IncomingMessage>, Fastify.FastifyBaseLogger, Fastify.FastifyTypeProviderDefault>>;
