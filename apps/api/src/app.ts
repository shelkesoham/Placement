import { timingSafeEqual } from "node:crypto";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import Fastify, { type FastifyRequest } from "fastify";
import { ZodError, z } from "zod";
import type { ApiConfig } from "./config.js";
import { onboardingSchema } from "./domain/onboarding.js";
import { RoleNotFoundError, type LearnerDataStore } from "./repositories/learner-repository.js";

const userIdSchema = z.string().trim().min(1).max(255);

function secretsMatch(provided: string | undefined, expected: string): boolean {
  if (!provided) return false;
  const providedBuffer = Buffer.from(provided);
  const expectedBuffer = Buffer.from(expected);
  return providedBuffer.length === expectedBuffer.length && timingSafeEqual(providedBuffer, expectedBuffer);
}

function getUserId(request: FastifyRequest): string {
  return userIdSchema.parse(request.headers["x-user-id"]);
}

export type BuildAppOptions = {
  config: Pick<ApiConfig, "internalApiKey" | "logLevel">;
  repository: LearnerDataStore;
  logger?: boolean;
};

export async function buildApp(options: BuildAppOptions) {
  const app = Fastify({
    logger: options.logger === false ? false : { level: options.config.logLevel },
    requestIdHeader: "x-request-id",
  });

  await app.register(helmet, { contentSecurityPolicy: false });
  await app.register(rateLimit, { max: 120, timeWindow: "1 minute" });

  app.get("/health", { config: { rateLimit: false } }, async () => {
    await options.repository.checkHealth();
    return { status: "ok", database: "connected", service: "placementiq-api" };
  });

  await app.register(async (protectedApi) => {
    protectedApi.addHook("onRequest", async (request, reply) => {
      const key = request.headers["x-internal-api-key"];
      if (!secretsMatch(typeof key === "string" ? key : undefined, options.config.internalApiKey)) {
        return reply.code(401).send({ error: "Unauthorized" });
      }
      if (!userIdSchema.safeParse(request.headers["x-user-id"]).success) {
        return reply.code(400).send({ error: "A valid user context is required." });
      }
    });

    protectedApi.get("/onboarding", async (request) => {
      return options.repository.getOnboarding(getUserId(request));
    });

    protectedApi.put("/profile", async (request, reply) => {
      const input = onboardingSchema.parse(request.body);
      const profile = await options.repository.saveProfile(getUserId(request), input);
      return reply.code(200).send({ profile });
    });

    protectedApi.get("/dashboard", async (request, reply) => {
      const learner = await options.repository.getDashboard(getUserId(request));
      if (!learner) return reply.code(404).send({ error: "Profile not found" });
      return { learner };
    });
  }, { prefix: "/v1" });

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof ZodError) {
      return reply.code(400).send({ error: "Validation failed", issues: error.flatten().fieldErrors });
    }
    if (error instanceof RoleNotFoundError) {
      return reply.code(404).send({ error: error.message });
    }
    request.log.error({ err: error }, "Request failed");
    return reply.code(500).send({ error: "Internal server error", requestId: request.id });
  });

  return app;
}
