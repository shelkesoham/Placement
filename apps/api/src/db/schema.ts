import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  integer,
  jsonb,
  index,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const experienceLevel = pgEnum("experience_level", ["beginner", "intermediate", "advanced"]);
export const questionDifficulty = pgEnum("question_difficulty", ["easy", "medium", "hard"]);
export const questionType = pgEnum("question_type", ["single_choice"]);
export const questionSource = pgEnum("question_source", ["curated", "ai_generated"]);
export const assessmentStatus = pgEnum("assessment_status", [
  "in_progress",
  "completed",
  "abandoned",
]);
export const writtenResponseStatus = pgEnum("written_response_status", [
  "pending",
  "evaluated",
  "failed",
]);
export const questionReviewStatus = pgEnum("question_review_status", ["approved", "pending_review", "rejected"]);
export const questionGenerationStatus = pgEnum("question_generation_status", ["pending", "completed", "failed"]);
export const generatedQuestionType = pgEnum("generated_question_type", ["single_choice", "written"]);

export const roles = pgTable("roles", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: varchar("slug", { length: 80 }).notNull(),
  name: varchar("name", { length: 120 }).notNull(),
  description: text("description").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [uniqueIndex("roles_slug_unique").on(table.slug)]);

export const skills = pgTable("skills", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: varchar("slug", { length: 80 }).notNull(),
  name: varchar("name", { length: 120 }).notNull(),
  description: text("description").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [uniqueIndex("skills_slug_unique").on(table.slug)]);

export const roleSkills = pgTable("role_skills", {
  roleId: uuid("role_id").notNull().references(() => roles.id, { onDelete: "cascade" }),
  skillId: uuid("skill_id").notNull().references(() => skills.id, { onDelete: "cascade" }),
  weight: integer("weight").notNull(),
}, (table) => [
  primaryKey({ columns: [table.roleId, table.skillId] }),
  check("role_skill_weight_range", sql`${table.weight} between 1 and 100`),
]);

export const profiles = pgTable("profiles", {
  authUserId: text("auth_user_id").primaryKey(),
  displayName: varchar("display_name", { length: 120 }).notNull(),
  experienceLevel: experienceLevel("experience_level").notNull(),
  targetRoleId: uuid("target_role_id").notNull().references(() => roles.id, { onDelete: "restrict" }),
  primaryLanguage: varchar("primary_language", { length: 40 }).notNull(),
  weeklyGoalMinutes: integer("weekly_goal_minutes").notNull(),
  onboardingCompletedAt: timestamp("onboarding_completed_at", { withTimezone: true }).notNull().defaultNow(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  check("profiles_weekly_goal_range", sql`${table.weeklyGoalMinutes} between 30 and 2100`),
]);

export const questions = pgTable("questions", {
  id: uuid("id").primaryKey().defaultRandom(),
  skillId: uuid("skill_id").notNull().references(() => skills.id, { onDelete: "restrict" }),
  prompt: text("prompt").notNull(),
  type: questionType("type").notNull().default("single_choice"),
  difficulty: questionDifficulty("difficulty").notNull(),
  source: questionSource("source").notNull().default("curated"),
  reviewStatus: questionReviewStatus("review_status").notNull().default("approved"),
  ownerAuthUserId: text("owner_auth_user_id"),
  generatedByModel: varchar("generated_by_model", { length: 120 }),
  promptVersion: varchar("prompt_version", { length: 30 }),
  explanation: text("explanation").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("questions_skill_active_idx").on(table.skillId, table.isActive)]);

export const questionOptions = pgTable("question_options", {
  id: uuid("id").primaryKey().defaultRandom(),
  questionId: uuid("question_id").notNull().references(() => questions.id, { onDelete: "cascade" }),
  text: text("text").notNull(),
  position: integer("position").notNull(),
  isCorrect: boolean("is_correct").notNull().default(false),
}, (table) => [
  uniqueIndex("question_options_question_position_unique").on(table.questionId, table.position),
  check("question_options_position_positive", sql`${table.position} > 0`),
]);

export const roleQuestions = pgTable("role_questions", {
  roleId: uuid("role_id").notNull().references(() => roles.id, { onDelete: "cascade" }),
  questionId: uuid("question_id").notNull().references(() => questions.id, { onDelete: "cascade" }),
}, (table) => [primaryKey({ columns: [table.roleId, table.questionId] })]);

export const assessmentSessions = pgTable("assessment_sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  authUserId: text("auth_user_id").notNull(),
  roleId: uuid("role_id").notNull().references(() => roles.id, { onDelete: "restrict" }),
  status: assessmentStatus("status").notNull().default("in_progress"),
  questionCount: integer("question_count").notNull(),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  submittedAt: timestamp("submitted_at", { withTimezone: true }),
}, (table) => [
  index("assessment_sessions_user_status_idx").on(table.authUserId, table.status),
  uniqueIndex("assessment_sessions_one_active_per_user_unique")
    .on(table.authUserId)
    .where(sql`${table.status} = 'in_progress'`),
  check("assessment_sessions_question_count_positive", sql`${table.questionCount} > 0`),
]);

export const assessmentSessionQuestions = pgTable("assessment_session_questions", {
  sessionId: uuid("session_id").notNull().references(() => assessmentSessions.id, { onDelete: "cascade" }),
  questionId: uuid("question_id").notNull().references(() => questions.id, { onDelete: "restrict" }),
  position: integer("position").notNull(),
}, (table) => [
  primaryKey({ columns: [table.sessionId, table.questionId] }),
  uniqueIndex("assessment_session_question_position_unique").on(table.sessionId, table.position),
  check("assessment_session_question_position_positive", sql`${table.position} > 0`),
]);

export const assessmentAnswers = pgTable("assessment_answers", {
  sessionId: uuid("session_id").notNull().references(() => assessmentSessions.id, { onDelete: "cascade" }),
  questionId: uuid("question_id").notNull().references(() => questions.id, { onDelete: "restrict" }),
  selectedOptionId: uuid("selected_option_id").notNull().references(() => questionOptions.id, { onDelete: "restrict" }),
  answeredAt: timestamp("answered_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [primaryKey({ columns: [table.sessionId, table.questionId] })]);

export const assessmentResults = pgTable("assessment_results", {
  sessionId: uuid("session_id").primaryKey().references(() => assessmentSessions.id, { onDelete: "cascade" }),
  authUserId: text("auth_user_id").notNull(),
  correctAnswers: integer("correct_answers").notNull(),
  answeredQuestions: integer("answered_questions").notNull(),
  totalQuestions: integer("total_questions").notNull(),
  percentage: integer("percentage").notNull(),
  generatedAt: timestamp("generated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("assessment_results_user_generated_idx").on(table.authUserId, table.generatedAt),
  check("assessment_results_correct_range", sql`${table.correctAnswers} between 0 and ${table.totalQuestions}`),
  check("assessment_results_answered_range", sql`${table.answeredQuestions} between 0 and ${table.totalQuestions}`),
  check("assessment_results_percentage_range", sql`${table.percentage} between 0 and 100`),
  check("assessment_results_total_positive", sql`${table.totalQuestions} > 0`),
]);

export const assessmentSkillScores = pgTable("assessment_skill_scores", {
  sessionId: uuid("session_id").notNull().references(() => assessmentSessions.id, { onDelete: "cascade" }),
  skillId: uuid("skill_id").notNull().references(() => skills.id, { onDelete: "restrict" }),
  correctAnswers: integer("correct_answers").notNull(),
  totalQuestions: integer("total_questions").notNull(),
  percentage: integer("percentage").notNull(),
  roleWeight: integer("role_weight").notNull(),
}, (table) => [
  primaryKey({ columns: [table.sessionId, table.skillId] }),
  check("assessment_skill_scores_correct_range", sql`${table.correctAnswers} between 0 and ${table.totalQuestions}`),
  check("assessment_skill_scores_percentage_range", sql`${table.percentage} between 0 and 100`),
  check("assessment_skill_scores_total_positive", sql`${table.totalQuestions} > 0`),
  check("assessment_skill_scores_weight_range", sql`${table.roleWeight} between 1 and 100`),
]);

export const assessmentRecommendations = pgTable("assessment_recommendations", {
  sessionId: uuid("session_id").notNull().references(() => assessmentSessions.id, { onDelete: "cascade" }),
  skillId: uuid("skill_id").notNull().references(() => skills.id, { onDelete: "restrict" }),
  priority: integer("priority").notNull(),
  level: varchar("level", { length: 20 }).notNull(),
  title: varchar("title", { length: 180 }).notNull(),
  description: text("description").notNull(),
}, (table) => [
  primaryKey({ columns: [table.sessionId, table.skillId] }),
  uniqueIndex("assessment_recommendations_session_priority_unique").on(table.sessionId, table.priority),
  check("assessment_recommendations_priority_positive", sql`${table.priority} > 0`),
  check("assessment_recommendations_level_valid", sql`${table.level} in ('focus', 'practice', 'maintain')`),
]);

export const codingProblems = pgTable("coding_problems", {
  id: uuid("id").primaryKey().defaultRandom(),
  skillId: uuid("skill_id").notNull().references(() => skills.id, { onDelete: "restrict" }),
  slug: varchar("slug", { length: 100 }).notNull(),
  title: varchar("title", { length: 180 }).notNull(),
  summary: text("summary").notNull(),
  statement: text("statement").notNull(),
  inputFormat: text("input_format").notNull(),
  outputFormat: text("output_format").notNull(),
  constraints: text("constraints").notNull(),
  difficulty: questionDifficulty("difficulty").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("coding_problems_slug_unique").on(table.slug),
  index("coding_problems_active_difficulty_idx").on(table.isActive, table.difficulty),
]);

export const codingProblemStarters = pgTable("coding_problem_starters", {
  problemId: uuid("problem_id").notNull().references(() => codingProblems.id, { onDelete: "cascade" }),
  language: varchar("language", { length: 20 }).notNull(),
  sourceCode: text("source_code").notNull(),
}, (table) => [
  primaryKey({ columns: [table.problemId, table.language] }),
  check("coding_problem_starters_language_valid", sql`${table.language} in ('python', 'javascript', 'java', 'cpp')`),
]);

export const roleCodingProblems = pgTable("role_coding_problems", {
  roleId: uuid("role_id").notNull().references(() => roles.id, { onDelete: "cascade" }),
  problemId: uuid("problem_id").notNull().references(() => codingProblems.id, { onDelete: "cascade" }),
}, (table) => [primaryKey({ columns: [table.roleId, table.problemId] })]);

export const codingTestCases = pgTable("coding_test_cases", {
  id: uuid("id").primaryKey().defaultRandom(),
  problemId: uuid("problem_id").notNull().references(() => codingProblems.id, { onDelete: "cascade" }),
  input: text("input").notNull(),
  expectedOutput: text("expected_output").notNull(),
  isSample: boolean("is_sample").notNull().default(false),
  position: integer("position").notNull(),
}, (table) => [
  uniqueIndex("coding_test_cases_problem_position_unique").on(table.problemId, table.position),
  check("coding_test_cases_position_positive", sql`${table.position} > 0`),
]);

export const codingSubmissions = pgTable("coding_submissions", {
  id: uuid("id").primaryKey().defaultRandom(),
  authUserId: text("auth_user_id").notNull(),
  problemId: uuid("problem_id").notNull().references(() => codingProblems.id, { onDelete: "restrict" }),
  language: varchar("language", { length: 20 }).notNull(),
  sourceCode: text("source_code").notNull(),
  status: varchar("status", { length: 40 }).notNull().default("queued"),
  passedTests: integer("passed_tests").notNull().default(0),
  totalTests: integer("total_tests").notNull(),
  time: varchar("time", { length: 30 }),
  memory: integer("memory"),
  errorOutput: text("error_output"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
}, (table) => [
  index("coding_submissions_user_created_idx").on(table.authUserId, table.createdAt),
  check("coding_submissions_language_valid", sql`${table.language} in ('python', 'javascript', 'java', 'cpp')`),
  check("coding_submissions_test_counts_valid", sql`${table.passedTests} between 0 and ${table.totalTests} and ${table.totalTests} > 0`),
]);

export const codingSubmissionCases = pgTable("coding_submission_cases", {
  submissionId: uuid("submission_id").notNull().references(() => codingSubmissions.id, { onDelete: "cascade" }),
  testCaseId: uuid("test_case_id").notNull().references(() => codingTestCases.id, { onDelete: "restrict" }),
  judgeToken: varchar("judge_token", { length: 100 }).notNull(),
  statusId: integer("status_id"),
  status: varchar("status", { length: 80 }).notNull().default("In Queue"),
  time: varchar("time", { length: 30 }),
  memory: integer("memory"),
  stdout: text("stdout"),
  stderr: text("stderr"),
  compileOutput: text("compile_output"),
  message: text("message"),
  completedAt: timestamp("completed_at", { withTimezone: true }),
}, (table) => [
  primaryKey({ columns: [table.submissionId, table.testCaseId] }),
  uniqueIndex("coding_submission_cases_token_unique").on(table.judgeToken),
]);

export const writtenQuestions = pgTable("written_questions", {
  id: uuid("id").primaryKey().defaultRandom(),
  skillId: uuid("skill_id").notNull().references(() => skills.id, { onDelete: "restrict" }),
  slug: varchar("slug", { length: 100 }).notNull(),
  title: varchar("title", { length: 180 }).notNull(),
  prompt: text("prompt").notNull(),
  guidance: text("guidance").notNull(),
  referenceAnswer: text("reference_answer").notNull(),
  rubric: text("rubric").notNull(),
  difficulty: questionDifficulty("difficulty").notNull(),
  source: questionSource("source").notNull().default("curated"),
  reviewStatus: questionReviewStatus("review_status").notNull().default("approved"),
  ownerAuthUserId: text("owner_auth_user_id"),
  generatedByModel: varchar("generated_by_model", { length: 120 }),
  promptVersion: varchar("prompt_version", { length: 30 }),
  estimatedMinutes: integer("estimated_minutes").notNull().default(8),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("written_questions_slug_unique").on(table.slug),
  index("written_questions_active_difficulty_idx").on(table.isActive, table.difficulty),
  check("written_questions_estimated_minutes_positive", sql`${table.estimatedMinutes} between 1 and 60`),
]);

export const questionGenerations = pgTable("question_generations", {
  id: uuid("id").primaryKey().defaultRandom(),
  authUserId: text("auth_user_id").notNull(),
  skillId: uuid("skill_id").notNull().references(() => skills.id, { onDelete: "restrict" }),
  type: generatedQuestionType("type").notNull(),
  difficulty: questionDifficulty("difficulty").notNull(),
  focus: varchar("focus", { length: 300 }),
  status: questionGenerationStatus("status").notNull().default("pending"),
  generatedQuestionId: uuid("generated_question_id"),
  model: varchar("model", { length: 120 }),
  promptVersion: varchar("prompt_version", { length: 30 }).notNull().default("v1"),
  failureReason: text("failure_reason"),
  selectedOptionId: uuid("selected_option_id"),
  isCorrect: boolean("is_correct"),
  answeredAt: timestamp("answered_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
}, (table) => [
  index("question_generations_user_created_idx").on(table.authUserId, table.createdAt),
  index("question_generations_skill_status_idx").on(table.skillId, table.status),
]);

export const roleWrittenQuestions = pgTable("role_written_questions", {
  roleId: uuid("role_id").notNull().references(() => roles.id, { onDelete: "cascade" }),
  questionId: uuid("question_id").notNull().references(() => writtenQuestions.id, { onDelete: "cascade" }),
}, (table) => [primaryKey({ columns: [table.roleId, table.questionId] })]);

export const writtenResponses = pgTable("written_responses", {
  id: uuid("id").primaryKey().defaultRandom(),
  authUserId: text("auth_user_id").notNull(),
  questionId: uuid("question_id").notNull().references(() => writtenQuestions.id, { onDelete: "restrict" }),
  answer: text("answer").notNull(),
  status: writtenResponseStatus("status").notNull().default("pending"),
  overallScore: integer("overall_score"),
  accuracyScore: integer("accuracy_score"),
  completenessScore: integer("completeness_score"),
  clarityScore: integer("clarity_score"),
  strengths: jsonb("strengths").$type<string[]>(),
  missingConcepts: jsonb("missing_concepts").$type<string[]>(),
  feedback: text("feedback"),
  improvedAnswer: text("improved_answer"),
  recommendations: jsonb("recommendations").$type<string[]>(),
  model: varchar("model", { length: 120 }),
  promptVersion: varchar("prompt_version", { length: 30 }).notNull().default("v1"),
  failureReason: text("failure_reason"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  evaluatedAt: timestamp("evaluated_at", { withTimezone: true }),
}, (table) => [
  index("written_responses_user_created_idx").on(table.authUserId, table.createdAt),
  index("written_responses_question_user_idx").on(table.questionId, table.authUserId),
  check("written_responses_answer_length", sql`char_length(${table.answer}) between 30 and 5000`),
  check("written_responses_overall_score_range", sql`${table.overallScore} is null or ${table.overallScore} between 0 and 100`),
  check("written_responses_accuracy_score_range", sql`${table.accuracyScore} is null or ${table.accuracyScore} between 0 and 100`),
  check("written_responses_completeness_score_range", sql`${table.completenessScore} is null or ${table.completenessScore} between 0 and 100`),
  check("written_responses_clarity_score_range", sql`${table.clarityScore} is null or ${table.clarityScore} between 0 and 100`),
]);

export const voiceInterviewSessions = pgTable("voice_interview_sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  authUserId: text("auth_user_id").notNull(),
  roleId: uuid("role_id").notNull().references(() => roles.id, { onDelete: "restrict" }),
  difficulty: questionDifficulty("difficulty").notNull().default("easy"),
  status: varchar("status", { length: 20 }).notNull().default("in_progress"),
  questionCount: integer("question_count").notNull().default(5),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
}, (table) => [
  index("voice_sessions_user_started_idx").on(table.authUserId, table.startedAt),
  check("voice_sessions_status_valid", sql`${table.status} in ('in_progress', 'completed', 'abandoned')`),
]);

export const voiceInterviewQuestions = pgTable("voice_interview_questions", {
  sessionId: uuid("session_id").notNull().references(() => voiceInterviewSessions.id, { onDelete: "cascade" }),
  questionId: uuid("question_id").notNull().references(() => writtenQuestions.id, { onDelete: "restrict" }),
  position: integer("position").notNull(),
}, (table) => [
  primaryKey({ columns: [table.sessionId, table.questionId] }),
  uniqueIndex("voice_questions_session_position_unique").on(table.sessionId, table.position),
]);

export const voiceInterviewAnswers = pgTable("voice_interview_answers", {
  sessionId: uuid("session_id").notNull().references(() => voiceInterviewSessions.id, { onDelete: "cascade" }),
  questionId: uuid("question_id").notNull().references(() => writtenQuestions.id, { onDelete: "restrict" }),
  writtenResponseId: uuid("written_response_id").references(() => writtenResponses.id, { onDelete: "set null" }),
  transcript: text("transcript").notNull(),
  durationSeconds: integer("duration_seconds").notNull(),
  wordCount: integer("word_count").notNull(),
  fillerCount: integer("filler_count").notNull(),
  submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [primaryKey({ columns: [table.sessionId, table.questionId] })]);

export const proctoringSessions = pgTable("proctoring_sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  authUserId: text("auth_user_id").notNull(),
  contextType: varchar("context_type", { length: 20 }).notNull(),
  contextId: uuid("context_id").notNull(),
  status: varchar("status", { length: 20 }).notNull().default("active"),
  cameraEnabled: boolean("camera_enabled").notNull().default(false),
  consentedAt: timestamp("consented_at", { withTimezone: true }).notNull().defaultNow(),
  endedAt: timestamp("ended_at", { withTimezone: true }),
}, (table) => [
  index("proctoring_sessions_user_context_idx").on(table.authUserId, table.contextId),
  check("proctoring_context_type_valid", sql`${table.contextType} in ('assessment', 'voice')`),
  check("proctoring_status_valid", sql`${table.status} in ('active', 'completed')`),
]);

export const proctoringEvents = pgTable("proctoring_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  sessionId: uuid("session_id").notNull().references(() => proctoringSessions.id, { onDelete: "cascade" }),
  eventType: varchar("event_type", { length: 40 }).notNull(),
  details: jsonb("details").$type<Record<string, string | number | boolean>>(),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("proctoring_events_session_time_idx").on(table.sessionId, table.occurredAt)]);

export type Profile = typeof profiles.$inferSelect;
export type Role = typeof roles.$inferSelect;
export type Question = typeof questions.$inferSelect;
export type AssessmentSession = typeof assessmentSessions.$inferSelect;
export type AssessmentResult = typeof assessmentResults.$inferSelect;
export type CodingProblem = typeof codingProblems.$inferSelect;
export type CodingSubmission = typeof codingSubmissions.$inferSelect;
export type WrittenQuestion = typeof writtenQuestions.$inferSelect;
export type WrittenResponse = typeof writtenResponses.$inferSelect;
export type QuestionGeneration = typeof questionGenerations.$inferSelect;
export type VoiceInterviewSession = typeof voiceInterviewSessions.$inferSelect;
