import { randomUUID } from "node:crypto";
import { config as loadEnvironment } from "dotenv";
import { eq } from "drizzle-orm";
import { createDatabase } from "../src/db/index.js";
import { assessmentSessions, profiles, roles } from "../src/db/schema.js";
import { AssessmentRepository } from "../src/repositories/assessment-repository.js";

loadEnvironment({ path: ".env.local", quiet: true });
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required.");

const database = createDatabase(process.env.DATABASE_URL);
const [role] = await database.select({ id: roles.id }).from(roles).where(eq(roles.isActive, true)).limit(1);
if (!role) throw new Error("No active role is available for verification.");

const testUserId = `assessment-verification-${randomUUID()}`;
await database.insert(profiles).values({
  authUserId: testUserId,
  displayName: "Assessment Verification",
  experienceLevel: "beginner",
  targetRoleId: role.id,
  primaryLanguage: "Python",
  weeklyGoalMinutes: 180,
});

try {
  const repository = new AssessmentRepository(database);
  const started = await repository.start(testUserId);
  if (started.questions.length !== 9) throw new Error("Expected a nine-question session.");
  if (JSON.stringify(started).includes("isCorrect")) throw new Error("Correct answers leaked into the session payload.");

  const firstQuestion = started.questions[0];
  const firstOption = firstQuestion?.options[0];
  if (!firstQuestion || !firstOption) throw new Error("The generated session has no answer options.");

  await repository.saveAnswer(testUserId, started.id, firstQuestion.id, firstOption.id);
  const saved = await repository.getById(testUserId, started.id);
  const result = await repository.submit(testUserId, started.id);
  const progress = await repository.getProgress(testUserId);
  if (saved.answeredCount !== 1 || result.answeredQuestions !== 1 || result.totalQuestions !== 9) {
    throw new Error("Assessment save or submit verification failed.");
  }
  if (
    progress.summary.completedAssessments !== 1
    || progress.summary.latestPercentage !== result.percentage
    || progress.history.length !== 1
    || progress.latestSkillScores.length !== result.skillScores.length
    || !progress.nextRecommendation
  ) {
    throw new Error("Progress summary or history verification failed.");
  }

  console.log(JSON.stringify({
    questionCount: started.questionCount,
    answeredCountAfterSave: saved.answeredCount,
    scorePercentage: result.percentage,
    recommendationCount: result.recommendations.length,
    progressHistoryCount: progress.history.length,
    latestScore: progress.summary.latestPercentage,
    correctAnswersExposed: false,
  }, null, 2));
} finally {
  await database.delete(assessmentSessions).where(eq(assessmentSessions.authUserId, testUserId));
  await database.delete(profiles).where(eq(profiles.authUserId, testUserId));
}
