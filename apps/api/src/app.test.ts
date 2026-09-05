import { describe, expect, it, vi } from "vitest";
import { buildApp } from "./app.js";
import type {
  AssessmentDataStore,
  AssessmentResultView,
  AssessmentSessionView,
} from "./repositories/assessment-repository.js";
import type { LearnerDataStore } from "./repositories/learner-repository.js";
import type { CodingDataStore } from "./repositories/coding-repository.js";
import type { WrittenDataStore } from "./repositories/written-repository.js";
import type { QuestionGenerationDataStore } from "./repositories/question-generation-repository.js";
import type { SkillProfileDataStore } from "./repositories/skill-profile-repository.js";
import type { ProctoringDataStore, VoiceDataStore } from "./repositories/voice-proctoring-repository.js";

const internalApiKey = "test-internal-api-key-that-is-long-enough";

function createRepository(): LearnerDataStore {
  return {
    checkHealth: vi.fn().mockResolvedValue(undefined),
    getOnboarding: vi.fn().mockResolvedValue({ roles: [], profile: null }),
    saveProfile: vi.fn().mockResolvedValue({ authUserId: "user-1" }),
    getDashboard: vi.fn().mockResolvedValue(null),
  };
}

function createSession(): AssessmentSessionView {
  return {
    id: "00000000-0000-4000-8000-000000000301",
    status: "in_progress",
    roleName: "Software Development Engineer",
    startedAt: new Date(),
    expiresAt: new Date(Date.now() + 60_000),
    submittedAt: null,
    questionCount: 1,
    answeredCount: 0,
    questions: [],
  };
}

function createResult(): AssessmentResultView {
  return {
    sessionId: "00000000-0000-4000-8000-000000000301",
    roleName: "Software Development Engineer",
    correctAnswers: 1,
    answeredQuestions: 1,
    totalQuestions: 1,
    percentage: 100,
    generatedAt: new Date(),
    skillScores: [],
    recommendations: [],
  };
}

function createAssessments(): AssessmentDataStore {
  return {
    getCurrent: vi.fn().mockResolvedValue(null),
    start: vi.fn().mockResolvedValue(createSession()),
    getById: vi.fn().mockResolvedValue(createSession()),
    getResult: vi.fn().mockResolvedValue(createResult()),
    getProgress: vi.fn().mockResolvedValue({
      summary: {
        completedAssessments: 1,
        averagePercentage: 100,
        bestPercentage: 100,
        latestPercentage: 100,
        changeFromPrevious: null,
      },
      latestSkillScores: [],
      nextRecommendation: null,
      history: [],
    }),
    saveAnswer: vi.fn().mockResolvedValue(undefined),
    submit: vi.fn().mockResolvedValue(createResult()),
  };
}

function createCoding(): CodingDataStore {
  return {
    listProblems: vi.fn().mockResolvedValue([]),
    getProblem: vi.fn(),
    createSubmission: vi.fn(),
    getSubmission: vi.fn(),
  };
}

function createWritten(): WrittenDataStore {
  return {
    listQuestions: vi.fn().mockResolvedValue([]),
    getQuestion: vi.fn(),
    evaluate: vi.fn(),
    retry: vi.fn(),
    getProgress: vi.fn().mockResolvedValue({ completedResponses: 0, averageScore: 0, bestScore: 0, history: [] }),
  };
}

function createGeneration(): QuestionGenerationDataStore {
  return {
    getOptions: vi.fn().mockResolvedValue({ targetRole: "SDE", experienceLevel: "beginner", skills: [] }),
    generate: vi.fn(),
    getHistory: vi.fn().mockResolvedValue([]),
    answerMcq: vi.fn(),
  };
}

function createSkillProfiles(): SkillProfileDataStore {
  return {
    getProfile: vi.fn().mockResolvedValue({
      roleName: "Software Development Engineer",
      summary: {
        overallScore: 78,
        readiness: "Interview ready",
        measuredSkills: 3,
        totalSkills: 3,
        strongestSkill: "Programming",
        prioritySkill: "SQL",
      },
      skills: [],
    }),
  };
}

function createVoice(): VoiceDataStore { return {getCurrent:vi.fn().mockResolvedValue(null),start:vi.fn(),get:vi.fn(),saveAnswer:vi.fn(),complete:vi.fn()}; }
function createProctoring(): ProctoringDataStore { return {start:vi.fn(),log:vi.fn(),end:vi.fn()}; }

function createVoiceSession() {
  return {
    id: "00000000-0000-4000-8000-000000001101",
    roleName: "Software Development Engineer",
    level: "intermediate" as const,
    status: "in_progress",
    startedAt: new Date(),
    completedAt: null,
    questionCount: 5,
    answeredCount: 0,
    questions: [{
      id: "00000000-0000-4000-8000-000000001102",
      title: "Explain an engineering decision",
      prompt: "Describe a technical tradeoff you made and why.",
      guidance: "State the context, options, and outcome.",
      position: 1,
      answer: null,
    }],
  };
}

describe("PlacementIQ API", () => {
  it("reports database health", async () => {
    const app = await buildApp({ config: { internalApiKey, logLevel: "silent" }, repository: createRepository(), assessments: createAssessments(), coding: createCoding(), written: createWritten(), generation: createGeneration(), skillProfiles: createSkillProfiles(), voice:createVoice(), proctoring:createProctoring(), logger: false });
    const response = await app.inject({ method: "GET", url: "/health" });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ status: "ok", service: "placementiq-api" });
    await app.close();
  });

  it("rejects protected endpoints without the internal key", async () => {
    const app = await buildApp({ config: { internalApiKey, logLevel: "silent" }, repository: createRepository(), assessments: createAssessments(), coding: createCoding(), written: createWritten(), generation: createGeneration(), skillProfiles: createSkillProfiles(), voice:createVoice(), proctoring:createProctoring(), logger: false });
    const response = await app.inject({ method: "GET", url: "/v1/onboarding", headers: { "x-user-id": "user-1" } });
    expect(response.statusCode).toBe(401);
    await app.close();
  });

  it("accepts authenticated server-to-server requests", async () => {
    const repository = createRepository();
    const app = await buildApp({ config: { internalApiKey, logLevel: "silent" }, repository, assessments: createAssessments(), coding: createCoding(), written: createWritten(), generation: createGeneration(), skillProfiles: createSkillProfiles(), voice:createVoice(), proctoring:createProctoring(), logger: false });
    const response = await app.inject({
      method: "GET",
      url: "/v1/onboarding",
      headers: { "x-internal-api-key": internalApiKey, "x-user-id": "user-1" },
    });
    expect(response.statusCode).toBe(200);
    expect(repository.getOnboarding).toHaveBeenCalledWith("user-1");
    await app.close();
  });

  it("starts an assessment for an authenticated user", async () => {
    const assessments = createAssessments();
    const app = await buildApp({
      config: { internalApiKey, logLevel: "silent" },
      repository: createRepository(),
      assessments,
      coding: createCoding(),
      written: createWritten(),
      generation: createGeneration(),
      skillProfiles: createSkillProfiles(),
      voice: createVoice(), proctoring: createProctoring(),
      logger: false,
    });
    const response = await app.inject({
      method: "POST",
      url: "/v1/assessments",
      headers: { "x-internal-api-key": internalApiKey, "x-user-id": "user-1" },
    });
    expect(response.statusCode).toBe(201);
    expect(assessments.start).toHaveBeenCalledWith("user-1");
    await app.close();
  });

  it("returns only the authenticated user's assessment result", async () => {
    const assessments = createAssessments();
    const app = await buildApp({
      config: { internalApiKey, logLevel: "silent" },
      repository: createRepository(),
      assessments,
      coding: createCoding(),
      written: createWritten(),
      generation: createGeneration(),
      skillProfiles: createSkillProfiles(),
      voice: createVoice(), proctoring: createProctoring(),
      logger: false,
    });
    const response = await app.inject({
      method: "GET",
      url: "/v1/assessments/00000000-0000-4000-8000-000000000301/result",
      headers: { "x-internal-api-key": internalApiKey, "x-user-id": "user-1" },
    });
    expect(response.statusCode).toBe(200);
    expect(response.json().result).toMatchObject({ percentage: 100, correctAnswers: 1 });
    expect(assessments.getResult).toHaveBeenCalledWith(
      "user-1",
      "00000000-0000-4000-8000-000000000301",
    );
    await app.close();
  });

  it("returns progress for the authenticated user", async () => {
    const assessments = createAssessments();
    const app = await buildApp({
      config: { internalApiKey, logLevel: "silent" },
      repository: createRepository(),
      assessments,
      coding: createCoding(),
      written: createWritten(),
      generation: createGeneration(),
      skillProfiles: createSkillProfiles(),
      voice: createVoice(), proctoring: createProctoring(),
      logger: false,
    });
    const response = await app.inject({
      method: "GET",
      url: "/v1/progress",
      headers: { "x-internal-api-key": internalApiKey, "x-user-id": "user-1" },
    });
    expect(response.statusCode).toBe(200);
    expect(response.json().progress.summary).toMatchObject({ completedAssessments: 1 });
    expect(assessments.getProgress).toHaveBeenCalledWith("user-1");
    await app.close();
  });

  it("lists coding problems without exposing test cases", async () => {
    const coding = createCoding();
    vi.mocked(coding.listProblems).mockResolvedValue([{
      id: "00000000-0000-4000-8000-000000000501", slug: "sum-two-integers",
      title: "Sum of two integers", summary: "Add two values.", difficulty: "easy",
      skillName: "Programming fundamentals", latestStatus: null,
    }]);
    const app = await buildApp({config:{internalApiKey,logLevel:"silent"},repository:createRepository(),assessments:createAssessments(),coding,written:createWritten(),generation:createGeneration(),skillProfiles:createSkillProfiles(),voice:createVoice(),proctoring:createProctoring(),logger:false});
    const response = await app.inject({method:"GET",url:"/v1/coding/problems",headers:{"x-internal-api-key":internalApiKey,"x-user-id":"user-1"}});
    expect(response.statusCode).toBe(200);
    expect(response.json().problems[0]).toMatchObject({slug:"sum-two-integers"});
    expect(response.body).not.toContain("expectedOutput");
    await app.close();
  });

  it("submits code for the authenticated user", async () => {
    const coding=createCoding();
    vi.mocked(coding.createSubmission).mockResolvedValue({id:"00000000-0000-4000-8000-000000000701",problemId:"00000000-0000-4000-8000-000000000501",language:"python",status:"queued",passedTests:0,totalTests:4,time:null,memory:null,errorOutput:null,createdAt:new Date(),completedAt:null});
    const app=await buildApp({config:{internalApiKey,logLevel:"silent"},repository:createRepository(),assessments:createAssessments(),coding,written:createWritten(),generation:createGeneration(),skillProfiles:createSkillProfiles(),voice:createVoice(),proctoring:createProctoring(),logger:false});
    const response=await app.inject({method:"POST",url:"/v1/coding/submissions",headers:{"x-internal-api-key":internalApiKey,"x-user-id":"user-1"},payload:{problemId:"00000000-0000-4000-8000-000000000501",language:"python",sourceCode:"print(sum(map(int, input().split())))"}});
    expect(response.statusCode).toBe(201);
    expect(coding.createSubmission).toHaveBeenCalledWith("user-1",expect.objectContaining({language:"python"}));
    await app.close();
  });

  it("submits a written answer for AI evaluation", async () => {
    const written=createWritten();
    vi.mocked(written.evaluate).mockResolvedValue({id:"00000000-0000-4000-8000-000000000901",questionId:"00000000-0000-4000-8000-000000000801",status:"evaluated",answer:"A stack follows last in, first out ordering.",overallScore:82,accuracyScore:85,completenessScore:75,clarityScore:90,strengths:[],missingConcepts:[],feedback:"Good answer",improvedAnswer:"A stronger answer",recommendations:[],failureReason:null,createdAt:new Date(),evaluatedAt:new Date()});
    const app=await buildApp({config:{internalApiKey,logLevel:"silent"},repository:createRepository(),assessments:createAssessments(),coding:createCoding(),written,generation:createGeneration(),skillProfiles:createSkillProfiles(),voice:createVoice(),proctoring:createProctoring(),logger:false});
    const response=await app.inject({method:"POST",url:"/v1/written/evaluations",headers:{"x-internal-api-key":internalApiKey,"x-user-id":"user-1"},payload:{questionId:"00000000-0000-4000-8000-000000000801",answer:"A stack follows last in, first out ordering."}});
    expect(response.statusCode).toBe(201);
    expect(response.json().response).toMatchObject({status:"evaluated",overallScore:82});
    expect(written.evaluate).toHaveBeenCalledWith("user-1",expect.objectContaining({questionId:"00000000-0000-4000-8000-000000000801"}));
    await app.close();
  });

  it("creates a personalized AI question request", async () => {
    const generation=createGeneration();
    vi.mocked(generation.generate).mockResolvedValue({id:"00000000-0000-4000-8000-000000001001",type:"single_choice",difficulty:"medium",focus:null,status:"completed",skillName:"SQL and databases",failureReason:null,answerCorrect:null,createdAt:new Date(),completedAt:new Date(),question:{type:"single_choice",id:"00000000-0000-4000-8000-000000001002",prompt:"Which index supports this query?",options:[]}});
    const app=await buildApp({config:{internalApiKey,logLevel:"silent"},repository:createRepository(),assessments:createAssessments(),coding:createCoding(),written:createWritten(),generation,skillProfiles:createSkillProfiles(),voice:createVoice(),proctoring:createProctoring(),logger:false});
    const response=await app.inject({method:"POST",url:"/v1/ai-questions/generate",headers:{"x-internal-api-key":internalApiKey,"x-user-id":"user-1"},payload:{skillId:"00000000-0000-4000-8000-000000000103",type:"single_choice",difficulty:"medium"}});
    expect(response.statusCode).toBe(201);
    expect(response.json().generation).toMatchObject({status:"completed",type:"single_choice"});
    expect(generation.generate).toHaveBeenCalledWith("user-1",expect.objectContaining({difficulty:"medium"}));
    await app.close();
  });

  it("returns the authenticated learner's combined skill profile", async () => {
    const skillProfiles = createSkillProfiles();
    const app = await buildApp({ config: { internalApiKey, logLevel: "silent" }, repository: createRepository(), assessments: createAssessments(), coding: createCoding(), written: createWritten(), generation: createGeneration(), skillProfiles, voice:createVoice(), proctoring:createProctoring(), logger: false });
    const response = await app.inject({ method: "GET", url: "/v1/skill-profile", headers: { "x-internal-api-key": internalApiKey, "x-user-id": "user-1" } });
    expect(response.statusCode).toBe(200);
    expect(response.json().profile.summary).toMatchObject({ overallScore: 78, prioritySkill: "SQL" });
    expect(skillProfiles.getProfile).toHaveBeenCalledWith("user-1");
    await app.close();
  });

  it("starts a role-scoped voice interview for the authenticated learner", async () => {
    const voice = createVoice();
    vi.mocked(voice.start).mockResolvedValue(createVoiceSession());
    const app = await buildApp({ config: { internalApiKey, logLevel: "silent" }, repository: createRepository(), assessments: createAssessments(), coding: createCoding(), written: createWritten(), generation: createGeneration(), skillProfiles: createSkillProfiles(), voice, proctoring: createProctoring(), logger: false });
    const response = await app.inject({ method: "POST", url: "/v1/voice/sessions", headers: { "x-internal-api-key": internalApiKey, "x-user-id": "user-1" }, payload: { level: "intermediate" } });
    expect(response.statusCode).toBe(201);
    expect(response.json().session).toMatchObject({ questionCount: 5, status: "in_progress" });
    expect(voice.start).toHaveBeenCalledWith("user-1", "intermediate");
    await app.close();
  });

  it("records proctoring events only through the authenticated user's session", async () => {
    const proctoring = createProctoring();
    const sessionId = "00000000-0000-4000-8000-000000001201";
    const app = await buildApp({ config: { internalApiKey, logLevel: "silent" }, repository: createRepository(), assessments: createAssessments(), coding: createCoding(), written: createWritten(), generation: createGeneration(), skillProfiles: createSkillProfiles(), voice: createVoice(), proctoring, logger: false });
    const response = await app.inject({ method: "POST", url: `/v1/proctoring/sessions/${sessionId}/events`, headers: { "x-internal-api-key": internalApiKey, "x-user-id": "user-1" }, payload: { eventType: "tab_hidden" } });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ saved: true });
    expect(proctoring.log).toHaveBeenCalledWith("user-1", sessionId, { eventType: "tab_hidden" });
    await app.close();
  });
});
