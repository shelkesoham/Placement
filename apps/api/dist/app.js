import { timingSafeEqual } from "node:crypto";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import Fastify from "fastify";
import { ZodError, z } from "zod";
import { onboardingSchema } from "./domain/onboarding.js";
import { AssessmentLockedError, AssessmentNotFoundError, ProfileRequiredError, QuestionBankUnavailableError, } from "./repositories/assessment-repository.js";
import { RoleNotFoundError } from "./repositories/learner-repository.js";
import { codingLanguages, CodingProblemNotFoundError, CodingSubmissionNotFoundError, } from "./repositories/coding-repository.js";
import { Judge0UnavailableError } from "./services/judge0-client.js";
import { WrittenQuestionNotFoundError, WrittenResponseNotFoundError, } from "./repositories/written-repository.js";
import { GeneratedQuestionNotFoundError, GenerationProfileRequiredError, GenerationLimitExceededError, GenerationSkillNotAllowedError, } from "./repositories/question-generation-repository.js";
import { ProctoringContextNotFoundError, ProctoringSessionNotFoundError, VoiceBankUnavailableError, VoiceQuestionNotFoundError, VoiceSessionNotFoundError } from "./repositories/voice-proctoring-repository.js";
const userIdSchema = z.string().trim().min(1).max(255);
const sessionParamsSchema = z.object({ sessionId: z.uuid() });
const answerParamsSchema = sessionParamsSchema.extend({ questionId: z.uuid() });
const answerBodySchema = z.object({ optionId: z.uuid() });
const problemParamsSchema = z.object({ slug: z.string().trim().min(1).max(100) });
const submissionParamsSchema = z.object({ submissionId: z.uuid() });
const codingSubmissionSchema = z.object({
    problemId: z.uuid(),
    language: z.enum(codingLanguages),
    sourceCode: z.string().min(1).max(100_000),
});
const writtenQuestionParamsSchema = z.object({ slug: z.string().trim().min(1).max(100) });
const writtenResponseParamsSchema = z.object({ responseId: z.uuid() });
const writtenEvaluationSchema = z.object({
    questionId: z.uuid(),
    answer: z.string().trim().min(30, "Write at least 30 characters so the answer can be evaluated.").max(5000),
});
const generationSchema = z.object({
    skillId: z.uuid(),
    type: z.enum(["single_choice", "written"]),
    difficulty: z.enum(["easy", "medium", "hard"]),
    focus: z.string().trim().max(300).optional(),
});
const generatedQuestionParamsSchema = z.object({ questionId: z.uuid() });
const generatedAnswerSchema = z.object({ optionId: z.uuid() });
const voiceSessionParamsSchema = z.object({ sessionId: z.uuid() });
const voiceStartSchema = z.object({ level: z.enum(["beginner", "intermediate", "advanced"]) });
const voiceAnswerSchema = z.object({ questionId: z.uuid(), transcript: z.string().trim().min(30).max(5000), durationSeconds: z.number().int().min(1).max(3600), wordCount: z.number().int().min(1).max(5000), fillerCount: z.number().int().min(0).max(5000) });
const proctoringStartSchema = z.object({ contextType: z.enum(["assessment", "voice"]), contextId: z.uuid(), cameraEnabled: z.boolean() });
const proctoringParamsSchema = z.object({ sessionId: z.uuid() });
const proctoringEventSchema = z.object({ eventType: z.enum(["tab_hidden", "window_blur", "fullscreen_exit", "copy", "paste", "camera_stopped", "microphone_stopped"]), details: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional() });
function secretsMatch(provided, expected) {
    if (!provided)
        return false;
    const providedBuffer = Buffer.from(provided);
    const expectedBuffer = Buffer.from(expected);
    return providedBuffer.length === expectedBuffer.length && timingSafeEqual(providedBuffer, expectedBuffer);
}
function getUserId(request) {
    return userIdSchema.parse(request.headers["x-user-id"]);
}
export async function buildApp(options) {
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
            if (!learner)
                return reply.code(404).send({ error: "Profile not found" });
            return { learner };
        });
        protectedApi.get("/progress", async (request) => {
            return { progress: await options.assessments.getProgress(getUserId(request)) };
        });
        protectedApi.get("/skill-profile", async (request, reply) => {
            const profile = await options.skillProfiles.getProfile(getUserId(request));
            if (!profile)
                return reply.code(404).send({ error: "Profile not found" });
            return { profile };
        });
        protectedApi.get("/assessments/current", async (request) => {
            return { session: await options.assessments.getCurrent(getUserId(request)) };
        });
        protectedApi.post("/assessments", async (request, reply) => {
            const session = await options.assessments.start(getUserId(request));
            return reply.code(201).send({ session });
        });
        protectedApi.get("/assessments/:sessionId", async (request) => {
            const { sessionId } = sessionParamsSchema.parse(request.params);
            return { session: await options.assessments.getById(getUserId(request), sessionId) };
        });
        protectedApi.get("/assessments/:sessionId/result", async (request) => {
            const { sessionId } = sessionParamsSchema.parse(request.params);
            return { result: await options.assessments.getResult(getUserId(request), sessionId) };
        });
        protectedApi.put("/assessments/:sessionId/answers/:questionId", async (request) => {
            const { sessionId, questionId } = answerParamsSchema.parse(request.params);
            const { optionId } = answerBodySchema.parse(request.body);
            await options.assessments.saveAnswer(getUserId(request), sessionId, questionId, optionId);
            return { saved: true };
        });
        protectedApi.post("/assessments/:sessionId/submit", async (request) => {
            const { sessionId } = sessionParamsSchema.parse(request.params);
            return { result: await options.assessments.submit(getUserId(request), sessionId) };
        });
        protectedApi.get("/coding/problems", async (request) => ({
            problems: await options.coding.listProblems(getUserId(request)),
        }));
        protectedApi.get("/coding/problems/:slug", async (request) => {
            const { slug } = problemParamsSchema.parse(request.params);
            return { problem: await options.coding.getProblem(getUserId(request), slug) };
        });
        protectedApi.post("/coding/submissions", { config: { rateLimit: { max: 20, timeWindow: "1 minute" } } }, async (request, reply) => {
            const input = codingSubmissionSchema.parse(request.body);
            const submission = await options.coding.createSubmission(getUserId(request), input);
            return reply.code(201).send({ submission });
        });
        protectedApi.get("/coding/submissions/:submissionId", async (request) => {
            const { submissionId } = submissionParamsSchema.parse(request.params);
            return { submission: await options.coding.getSubmission(getUserId(request), submissionId) };
        });
        protectedApi.get("/written/questions", async (request) => ({ questions: await options.written.listQuestions(getUserId(request)) }));
        protectedApi.get("/written/questions/:slug", async (request) => {
            const { slug } = writtenQuestionParamsSchema.parse(request.params);
            return { question: await options.written.getQuestion(getUserId(request), slug) };
        });
        protectedApi.get("/written/progress", async (request) => ({ progress: await options.written.getProgress(getUserId(request)) }));
        protectedApi.post("/written/evaluations", { config: { rateLimit: { max: 10, timeWindow: "1 minute" } } }, async (request, reply) => {
            const input = writtenEvaluationSchema.parse(request.body);
            return reply.code(201).send({ response: await options.written.evaluate(getUserId(request), input) });
        });
        protectedApi.post("/written/responses/:responseId/retry", { config: { rateLimit: { max: 10, timeWindow: "1 minute" } } }, async (request) => {
            const { responseId } = writtenResponseParamsSchema.parse(request.params);
            return { response: await options.written.retry(getUserId(request), responseId) };
        });
        protectedApi.get("/ai-questions/options", async (request) => ({ options: await options.generation.getOptions(getUserId(request)) }));
        protectedApi.get("/ai-questions/history", async (request) => ({ generations: await options.generation.getHistory(getUserId(request)) }));
        protectedApi.post("/ai-questions/generate", { config: { rateLimit: { max: 5, timeWindow: "1 minute" } } }, async (request, reply) => {
            const input = generationSchema.parse(request.body);
            return reply.code(201).send({ generation: await options.generation.generate(getUserId(request), input) });
        });
        protectedApi.post("/ai-questions/:questionId/answer", async (request) => {
            const { questionId } = generatedQuestionParamsSchema.parse(request.params);
            const { optionId } = generatedAnswerSchema.parse(request.body);
            return { result: await options.generation.answerMcq(getUserId(request), questionId, optionId) };
        });
        protectedApi.get("/voice/current", async (request) => ({ session: await options.voice.getCurrent(getUserId(request)) }));
        protectedApi.post("/voice/sessions", async (request, reply) => reply.code(201).send({ session: await options.voice.start(getUserId(request), voiceStartSchema.parse(request.body).level) }));
        protectedApi.get("/voice/sessions/:sessionId", async (request) => { const { sessionId } = voiceSessionParamsSchema.parse(request.params); return { session: await options.voice.get(getUserId(request), sessionId) }; });
        protectedApi.post("/voice/sessions/:sessionId/answers", { config: { rateLimit: { max: 10, timeWindow: "1 minute" } } }, async (request) => { const { sessionId } = voiceSessionParamsSchema.parse(request.params); const input = voiceAnswerSchema.parse(request.body); const evaluation = await options.written.evaluate(getUserId(request), { questionId: input.questionId, answer: input.transcript }); return { session: await options.voice.saveAnswer(getUserId(request), { sessionId, ...input, writtenResponseId: evaluation.id }) }; });
        protectedApi.post("/voice/sessions/:sessionId/complete", async (request) => { const { sessionId } = voiceSessionParamsSchema.parse(request.params); return { session: await options.voice.complete(getUserId(request), sessionId) }; });
        protectedApi.post("/proctoring/sessions", async (request, reply) => reply.code(201).send({ session: await options.proctoring.start(getUserId(request), proctoringStartSchema.parse(request.body)) }));
        protectedApi.post("/proctoring/sessions/:sessionId/events", { config: { rateLimit: { max: 60, timeWindow: "1 minute" } } }, async (request) => { const { sessionId } = proctoringParamsSchema.parse(request.params); await options.proctoring.log(getUserId(request), sessionId, proctoringEventSchema.parse(request.body)); return { saved: true }; });
        protectedApi.post("/proctoring/sessions/:sessionId/end", async (request) => { const { sessionId } = proctoringParamsSchema.parse(request.params); await options.proctoring.end(getUserId(request), sessionId); return { ended: true }; });
    }, { prefix: "/v1" });
    app.setErrorHandler((error, request, reply) => {
        if (error instanceof ZodError) {
            return reply.code(400).send({ error: "Validation failed", issues: error.flatten().fieldErrors });
        }
        if (error instanceof RoleNotFoundError) {
            return reply.code(404).send({ error: error.message });
        }
        if (error instanceof AssessmentNotFoundError) {
            return reply.code(404).send({ error: error.message });
        }
        if (error instanceof AssessmentLockedError || error instanceof ProfileRequiredError) {
            return reply.code(409).send({ error: error.message });
        }
        if (error instanceof QuestionBankUnavailableError) {
            return reply.code(503).send({ error: error.message });
        }
        if (error instanceof CodingProblemNotFoundError || error instanceof CodingSubmissionNotFoundError) {
            return reply.code(404).send({ error: error.message });
        }
        if (error instanceof Judge0UnavailableError) {
            return reply.code(503).send({ error: error.message });
        }
        if (error instanceof WrittenQuestionNotFoundError || error instanceof WrittenResponseNotFoundError) {
            return reply.code(404).send({ error: error.message });
        }
        if (error instanceof GeneratedQuestionNotFoundError)
            return reply.code(404).send({ error: error.message });
        if (error instanceof GenerationSkillNotAllowedError)
            return reply.code(400).send({ error: error.message });
        if (error instanceof GenerationProfileRequiredError)
            return reply.code(409).send({ error: error.message });
        if (error instanceof GenerationLimitExceededError)
            return reply.code(429).send({ error: error.message });
        if (error instanceof VoiceSessionNotFoundError || error instanceof VoiceQuestionNotFoundError || error instanceof ProctoringSessionNotFoundError || error instanceof ProctoringContextNotFoundError)
            return reply.code(404).send({ error: error.message });
        if (error instanceof VoiceBankUnavailableError)
            return reply.code(409).send({ error: error.message });
        request.log.error({ err: error }, "Request failed");
        return reply.code(500).send({ error: "Internal server error", requestId: request.id });
    });
    return app;
}
//# sourceMappingURL=app.js.map