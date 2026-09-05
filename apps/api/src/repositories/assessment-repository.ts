import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import type { Database } from "../db/index.js";
import {
  assessmentAnswers,
  assessmentRecommendations,
  assessmentResults,
  assessmentSessionQuestions,
  assessmentSessions,
  assessmentSkillScores,
  profiles,
  questionOptions,
  questions,
  roles,
  roleQuestions,
  roleSkills,
  skills,
} from "../db/schema.js";
import { selectQuestionIds } from "../domain/assessment-selection.js";
import {
  calculateAssessmentScore,
  type RecommendationLevel,
} from "../domain/assessment-scoring.js";
import { buildProgressSummary, type ProgressSummary } from "../domain/progress.js";

const SESSION_QUESTION_COUNT = 9;
const SESSION_DURATION_MS = 90 * 60 * 1000;

export class AssessmentNotFoundError extends Error {
  constructor() {
    super("Assessment session not found.");
    this.name = "AssessmentNotFoundError";
  }
}

export class AssessmentLockedError extends Error {
  constructor(message = "This assessment can no longer be changed.") {
    super(message);
    this.name = "AssessmentLockedError";
  }
}

export class ProfileRequiredError extends Error {
  constructor() {
    super("Complete onboarding before starting an assessment.");
    this.name = "ProfileRequiredError";
  }
}

export class QuestionBankUnavailableError extends Error {
  constructor() {
    super("There are not enough active questions for this role.");
    this.name = "QuestionBankUnavailableError";
  }
}

export type AssessmentOptionView = { id: string; text: string; position: number };
export type AssessmentQuestionView = {
  id: string;
  prompt: string;
  difficulty: "easy" | "medium" | "hard";
  skillName: string;
  position: number;
  selectedOptionId: string | null;
  options: AssessmentOptionView[];
};

export type AssessmentSessionView = {
  id: string;
  status: "in_progress" | "completed" | "abandoned";
  roleName: string;
  startedAt: Date;
  expiresAt: Date;
  submittedAt: Date | null;
  questionCount: number;
  answeredCount: number;
  questions: AssessmentQuestionView[];
};

export type AssessmentSkillScoreView = {
  skillId: string;
  skillName: string;
  correctAnswers: number;
  totalQuestions: number;
  percentage: number;
  roleWeight: number;
};

export type AssessmentRecommendationView = {
  skillId: string;
  skillName: string;
  priority: number;
  level: RecommendationLevel;
  title: string;
  description: string;
};

export type AssessmentResultView = {
  sessionId: string;
  roleName: string;
  correctAnswers: number;
  answeredQuestions: number;
  totalQuestions: number;
  percentage: number;
  generatedAt: Date;
  skillScores: AssessmentSkillScoreView[];
  recommendations: AssessmentRecommendationView[];
};

export type AssessmentHistoryItem = {
  sessionId: string;
  roleName: string;
  correctAnswers: number;
  totalQuestions: number;
  percentage: number;
  generatedAt: Date;
};

export type AssessmentProgressView = {
  summary: ProgressSummary;
  latestSkillScores: AssessmentSkillScoreView[];
  nextRecommendation: AssessmentRecommendationView | null;
  history: AssessmentHistoryItem[];
};

export interface AssessmentDataStore {
  getCurrent(authUserId: string): Promise<AssessmentSessionView | null>;
  start(authUserId: string): Promise<AssessmentSessionView>;
  getById(authUserId: string, sessionId: string): Promise<AssessmentSessionView>;
  getResult(authUserId: string, sessionId: string): Promise<AssessmentResultView>;
  getProgress(authUserId: string): Promise<AssessmentProgressView>;
  saveAnswer(authUserId: string, sessionId: string, questionId: string, optionId: string): Promise<void>;
  submit(authUserId: string, sessionId: string): Promise<AssessmentResultView>;
}

export class AssessmentRepository implements AssessmentDataStore {
  constructor(private readonly db: Database) {}

  private async expireIfNeeded(session: { id: string; status: string; expiresAt: Date }) {
    if (session.status === "in_progress" && session.expiresAt.getTime() <= Date.now()) {
      await this.db.update(assessmentSessions).set({ status: "abandoned" })
        .where(eq(assessmentSessions.id, session.id));
      return true;
    }
    return false;
  }

  async getCurrent(authUserId: string): Promise<AssessmentSessionView | null> {
    const activeSessions = await this.db.select({
      id: assessmentSessions.id,
      status: assessmentSessions.status,
      expiresAt: assessmentSessions.expiresAt,
    }).from(assessmentSessions)
      .where(and(
        eq(assessmentSessions.authUserId, authUserId),
        eq(assessmentSessions.status, "in_progress"),
      ))
      .orderBy(desc(assessmentSessions.startedAt));

    for (const session of activeSessions) {
      if (!(await this.expireIfNeeded(session))) return this.getById(authUserId, session.id);
    }
    return null;
  }

  async start(authUserId: string): Promise<AssessmentSessionView> {
    const current = await this.getCurrent(authUserId);
    if (current) return current;

    const [profile] = await this.db.select({ roleId: profiles.targetRoleId })
      .from(profiles).where(eq(profiles.authUserId, authUserId)).limit(1);
    if (!profile) throw new ProfileRequiredError();

    const candidates = await this.db.select({
      id: questions.id,
      skillId: questions.skillId,
      weight: roleSkills.weight,
    }).from(questions)
      .innerJoin(roleSkills, eq(roleSkills.skillId, questions.skillId))
      .innerJoin(roleQuestions, and(
        eq(roleQuestions.questionId, questions.id),
        eq(roleQuestions.roleId, profile.roleId),
      ))
      .where(and(
        eq(roleSkills.roleId, profile.roleId),
        eq(questions.isActive, true),
      ));

    const questionIds = selectQuestionIds(candidates, SESSION_QUESTION_COUNT);
    if (questionIds.length < SESSION_QUESTION_COUNT) throw new QuestionBankUnavailableError();

    const sessionId = randomUUID();
    const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);
    try {
      await this.db.batch([
        this.db.insert(assessmentSessions).values({
          id: sessionId,
          authUserId,
          roleId: profile.roleId,
          questionCount: questionIds.length,
          expiresAt,
        }),
        this.db.insert(assessmentSessionQuestions).values(
          questionIds.map((questionId, index) => ({ sessionId, questionId, position: index + 1 })),
        ),
      ]);
    } catch (error) {
      const databaseError = error as { code?: string };
      if (databaseError.code === "23505") {
        const concurrentSession = await this.getCurrent(authUserId);
        if (concurrentSession) return concurrentSession;
      }
      throw error;
    }

    return this.getById(authUserId, sessionId);
  }

  async getById(authUserId: string, sessionId: string): Promise<AssessmentSessionView> {
    const [session] = await this.db.select({
      id: assessmentSessions.id,
      status: assessmentSessions.status,
      roleName: roles.name,
      startedAt: assessmentSessions.startedAt,
      expiresAt: assessmentSessions.expiresAt,
      submittedAt: assessmentSessions.submittedAt,
      questionCount: assessmentSessions.questionCount,
    }).from(assessmentSessions)
      .innerJoin(roles, eq(assessmentSessions.roleId, roles.id))
      .where(and(
        eq(assessmentSessions.id, sessionId),
        eq(assessmentSessions.authUserId, authUserId),
      )).limit(1);
    if (!session) throw new AssessmentNotFoundError();

    if (await this.expireIfNeeded(session)) session.status = "abandoned";

    const rows = await this.db.select({
      questionId: questions.id,
      prompt: questions.prompt,
      difficulty: questions.difficulty,
      skillName: skills.name,
      position: assessmentSessionQuestions.position,
      optionId: questionOptions.id,
      optionText: questionOptions.text,
      optionPosition: questionOptions.position,
      selectedOptionId: assessmentAnswers.selectedOptionId,
    }).from(assessmentSessionQuestions)
      .innerJoin(questions, eq(assessmentSessionQuestions.questionId, questions.id))
      .innerJoin(skills, eq(questions.skillId, skills.id))
      .innerJoin(questionOptions, eq(questionOptions.questionId, questions.id))
      .leftJoin(assessmentAnswers, and(
        eq(assessmentAnswers.sessionId, assessmentSessionQuestions.sessionId),
        eq(assessmentAnswers.questionId, assessmentSessionQuestions.questionId),
      ))
      .where(eq(assessmentSessionQuestions.sessionId, sessionId))
      .orderBy(assessmentSessionQuestions.position, questionOptions.position);

    const grouped = new Map<string, AssessmentQuestionView>();
    for (const row of rows) {
      const question = grouped.get(row.questionId) ?? {
        id: row.questionId,
        prompt: row.prompt,
        difficulty: row.difficulty,
        skillName: row.skillName,
        position: row.position,
        selectedOptionId: row.selectedOptionId,
        options: [],
      };
      question.options.push({ id: row.optionId, text: row.optionText, position: row.optionPosition });
      grouped.set(row.questionId, question);
    }
    const sessionQuestions = [...grouped.values()];

    return {
      ...session,
      answeredCount: sessionQuestions.filter((question) => question.selectedOptionId).length,
      questions: sessionQuestions,
    };
  }

  async saveAnswer(
    authUserId: string,
    sessionId: string,
    questionId: string,
    optionId: string,
  ): Promise<void> {
    const [validSelection] = await this.db.select({
      id: assessmentSessions.id,
      status: assessmentSessions.status,
      expiresAt: assessmentSessions.expiresAt,
    }).from(assessmentSessionQuestions)
      .innerJoin(assessmentSessions, eq(assessmentSessionQuestions.sessionId, assessmentSessions.id))
      .innerJoin(questionOptions, and(
        eq(questionOptions.id, optionId),
        eq(questionOptions.questionId, assessmentSessionQuestions.questionId),
      ))
      .where(and(
        eq(assessmentSessionQuestions.sessionId, sessionId),
        eq(assessmentSessionQuestions.questionId, questionId),
        eq(assessmentSessions.authUserId, authUserId),
      )).limit(1);

    if (!validSelection) throw new AssessmentNotFoundError();
    if (await this.expireIfNeeded(validSelection)) throw new AssessmentLockedError("This assessment has expired.");
    if (validSelection.status !== "in_progress") throw new AssessmentLockedError();

    await this.db.insert(assessmentAnswers).values({ sessionId, questionId, selectedOptionId: optionId })
      .onConflictDoUpdate({
        target: [assessmentAnswers.sessionId, assessmentAnswers.questionId],
        set: { selectedOptionId: optionId, answeredAt: new Date() },
      });
  }

  private async scoreAndPersist(authUserId: string, sessionId: string): Promise<void> {
    const rows = await this.db.select({
      skillId: skills.id,
      skillName: skills.name,
      roleWeight: roleSkills.weight,
      selectedOptionId: assessmentAnswers.selectedOptionId,
      selectedIsCorrect: questionOptions.isCorrect,
    }).from(assessmentSessionQuestions)
      .innerJoin(assessmentSessions, eq(assessmentSessionQuestions.sessionId, assessmentSessions.id))
      .innerJoin(questions, eq(assessmentSessionQuestions.questionId, questions.id))
      .innerJoin(skills, eq(questions.skillId, skills.id))
      .innerJoin(roleSkills, and(
        eq(roleSkills.roleId, assessmentSessions.roleId),
        eq(roleSkills.skillId, questions.skillId),
      ))
      .leftJoin(assessmentAnswers, and(
        eq(assessmentAnswers.sessionId, assessmentSessionQuestions.sessionId),
        eq(assessmentAnswers.questionId, assessmentSessionQuestions.questionId),
      ))
      .leftJoin(questionOptions, eq(questionOptions.id, assessmentAnswers.selectedOptionId))
      .where(and(
        eq(assessmentSessionQuestions.sessionId, sessionId),
        eq(assessmentSessions.authUserId, authUserId),
      ));

    if (rows.length === 0) throw new AssessmentNotFoundError();
    const score = calculateAssessmentScore(rows.map((row) => ({
      skillId: row.skillId,
      skillName: row.skillName,
      roleWeight: row.roleWeight,
      answered: row.selectedOptionId !== null,
      correct: row.selectedIsCorrect === true,
    })));

    await this.db.insert(assessmentSkillScores).values(score.skillScores.map((skillScore) => ({
      sessionId,
      skillId: skillScore.skillId,
      correctAnswers: skillScore.correctAnswers,
      totalQuestions: skillScore.totalQuestions,
      percentage: skillScore.percentage,
      roleWeight: skillScore.roleWeight,
    }))).onConflictDoNothing();

    for (const recommendation of score.recommendations) {
      await this.db.insert(assessmentRecommendations).values({
        sessionId,
        skillId: recommendation.skillId,
        priority: recommendation.priority,
        level: recommendation.level,
        title: recommendation.title,
        description: recommendation.description,
      }).onConflictDoUpdate({
        target: [assessmentRecommendations.sessionId, assessmentRecommendations.skillId],
        set: {
          priority: recommendation.priority,
          level: recommendation.level,
          title: recommendation.title,
          description: recommendation.description,
        },
      });
    }

    await this.db.insert(assessmentResults).values({
      sessionId,
      authUserId,
      correctAnswers: score.correctAnswers,
      answeredQuestions: score.answeredQuestions,
      totalQuestions: score.totalQuestions,
      percentage: score.percentage,
    }).onConflictDoUpdate({
      target: assessmentResults.sessionId,
      set: {
        correctAnswers: score.correctAnswers,
        answeredQuestions: score.answeredQuestions,
        totalQuestions: score.totalQuestions,
        percentage: score.percentage,
        generatedAt: new Date(),
      },
    });
  }

  async getResult(authUserId: string, sessionId: string): Promise<AssessmentResultView> {
    let [result] = await this.db.select({
      sessionId: assessmentResults.sessionId,
      roleName: roles.name,
      correctAnswers: assessmentResults.correctAnswers,
      answeredQuestions: assessmentResults.answeredQuestions,
      totalQuestions: assessmentResults.totalQuestions,
      percentage: assessmentResults.percentage,
      generatedAt: assessmentResults.generatedAt,
    }).from(assessmentResults)
      .innerJoin(assessmentSessions, eq(assessmentResults.sessionId, assessmentSessions.id))
      .innerJoin(roles, eq(assessmentSessions.roleId, roles.id))
      .where(and(
        eq(assessmentResults.sessionId, sessionId),
        eq(assessmentResults.authUserId, authUserId),
      )).limit(1);

    if (!result) {
      const [session] = await this.db.select({ status: assessmentSessions.status })
        .from(assessmentSessions)
        .where(and(
          eq(assessmentSessions.id, sessionId),
          eq(assessmentSessions.authUserId, authUserId),
        )).limit(1);
      if (!session) throw new AssessmentNotFoundError();
      if (session.status !== "completed") throw new AssessmentLockedError("Submit the assessment before viewing results.");
      await this.scoreAndPersist(authUserId, sessionId);
      [result] = await this.db.select({
        sessionId: assessmentResults.sessionId,
        roleName: roles.name,
        correctAnswers: assessmentResults.correctAnswers,
        answeredQuestions: assessmentResults.answeredQuestions,
        totalQuestions: assessmentResults.totalQuestions,
        percentage: assessmentResults.percentage,
        generatedAt: assessmentResults.generatedAt,
      }).from(assessmentResults)
        .innerJoin(assessmentSessions, eq(assessmentResults.sessionId, assessmentSessions.id))
        .innerJoin(roles, eq(assessmentSessions.roleId, roles.id))
        .where(and(
          eq(assessmentResults.sessionId, sessionId),
          eq(assessmentResults.authUserId, authUserId),
        )).limit(1);
    }
    if (!result) throw new AssessmentNotFoundError();

    const [skillScores, recommendations] = await Promise.all([
      this.db.select({
        skillId: assessmentSkillScores.skillId,
        skillName: skills.name,
        correctAnswers: assessmentSkillScores.correctAnswers,
        totalQuestions: assessmentSkillScores.totalQuestions,
        percentage: assessmentSkillScores.percentage,
        roleWeight: assessmentSkillScores.roleWeight,
      }).from(assessmentSkillScores)
        .innerJoin(skills, eq(assessmentSkillScores.skillId, skills.id))
        .where(eq(assessmentSkillScores.sessionId, sessionId))
        .orderBy(asc(assessmentSkillScores.percentage), desc(assessmentSkillScores.roleWeight)),
      this.db.select({
        skillId: assessmentRecommendations.skillId,
        skillName: skills.name,
        priority: assessmentRecommendations.priority,
        level: assessmentRecommendations.level,
        title: assessmentRecommendations.title,
        description: assessmentRecommendations.description,
      }).from(assessmentRecommendations)
        .innerJoin(skills, eq(assessmentRecommendations.skillId, skills.id))
        .where(eq(assessmentRecommendations.sessionId, sessionId))
        .orderBy(asc(assessmentRecommendations.priority)),
    ]);

    return {
      ...result,
      skillScores,
      recommendations: recommendations.map((recommendation) => ({
        ...recommendation,
        level: recommendation.level as RecommendationLevel,
      })),
    };
  }

  async getProgress(authUserId: string): Promise<AssessmentProgressView> {
    const [aggregateRows, history] = await Promise.all([
      this.db.select({
        completedAssessments: sql<number>`count(*)::int`,
        averagePercentage: sql<number>`coalesce(round(avg(${assessmentResults.percentage})), 0)::int`,
        bestPercentage: sql<number>`coalesce(max(${assessmentResults.percentage}), 0)::int`,
      }).from(assessmentResults)
        .where(eq(assessmentResults.authUserId, authUserId)),
      this.db.select({
        sessionId: assessmentResults.sessionId,
        roleName: roles.name,
        correctAnswers: assessmentResults.correctAnswers,
        totalQuestions: assessmentResults.totalQuestions,
        percentage: assessmentResults.percentage,
        generatedAt: assessmentResults.generatedAt,
      }).from(assessmentResults)
        .innerJoin(assessmentSessions, eq(assessmentResults.sessionId, assessmentSessions.id))
        .innerJoin(roles, eq(assessmentSessions.roleId, roles.id))
        .where(eq(assessmentResults.authUserId, authUserId))
        .orderBy(desc(assessmentResults.generatedAt))
        .limit(50),
    ]);

    const aggregate = aggregateRows[0] ?? {
      completedAssessments: 0,
      averagePercentage: 0,
      bestPercentage: 0,
    };
    const summary = buildProgressSummary(
      Number(aggregate.completedAssessments),
      Number(aggregate.averagePercentage),
      Number(aggregate.bestPercentage),
      history.slice(0, 2).map((attempt) => attempt.percentage),
    );

    if (history.length === 0) {
      return { summary, latestSkillScores: [], nextRecommendation: null, history: [] };
    }

    const latestResult = await this.getResult(authUserId, history[0]!.sessionId);
    return {
      summary,
      latestSkillScores: latestResult.skillScores,
      nextRecommendation: latestResult.recommendations[0] ?? null,
      history,
    };
  }

  async submit(authUserId: string, sessionId: string): Promise<AssessmentResultView> {
    const [session] = await this.db.select({
      id: assessmentSessions.id,
      status: assessmentSessions.status,
      expiresAt: assessmentSessions.expiresAt,
    }).from(assessmentSessions).where(and(
      eq(assessmentSessions.id, sessionId),
      eq(assessmentSessions.authUserId, authUserId),
    )).limit(1);
    if (!session) throw new AssessmentNotFoundError();
    if (await this.expireIfNeeded(session)) throw new AssessmentLockedError("This assessment has expired.");
    if (session.status === "abandoned") throw new AssessmentLockedError();
    if (session.status === "completed") return this.getResult(authUserId, sessionId);

    await this.db.update(assessmentSessions).set({ status: "completed", submittedAt: new Date() })
      .where(and(
        eq(assessmentSessions.id, sessionId),
        eq(assessmentSessions.authUserId, authUserId),
        eq(assessmentSessions.status, "in_progress"),
      ));
    await this.scoreAndPersist(authUserId, sessionId);
    return this.getResult(authUserId, sessionId);
  }
}
