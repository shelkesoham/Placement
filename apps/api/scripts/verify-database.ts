import { config as loadEnvironment } from "dotenv";
import { neon } from "@neondatabase/serverless";

loadEnvironment({ path: ".env.local", quiet: true });
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required.");

const sql = neon(process.env.DATABASE_URL);
const tables = await sql.query("select table_name from information_schema.tables where table_schema = 'public' and table_name in ('profiles', 'roles', 'skills', 'role_skills', 'questions', 'question_options', 'assessment_sessions', 'assessment_session_questions', 'assessment_answers', 'coding_problems', 'coding_problem_starters', 'coding_test_cases', 'coding_submissions', 'coding_submission_cases', 'written_questions', 'written_responses', 'question_generations') order by table_name");
const roleSummary = await sql.query("select count(*)::int as role_count from roles where is_active = true");
const questionSummary = await sql.query("select count(*)::int as question_count from questions where is_active = true");
const optionSummary = await sql.query("select count(*)::int as option_count from question_options");
const codingSummary = await sql.query("select (select count(*)::int from coding_problems where is_active = true) as problem_count, (select count(*)::int from coding_problem_starters) as starter_count, (select count(*)::int from coding_test_cases) as test_count, (select count(*)::int from coding_test_cases where is_sample = false) as hidden_test_count");
const writtenSummary = await sql.query("select count(*)::int as question_count from written_questions where is_active = true");

console.log(JSON.stringify({
  tables: tables.map((row) => row.table_name),
  activeRoleCount: roleSummary[0]?.role_count ?? 0,
  activeQuestionCount: questionSummary[0]?.question_count ?? 0,
  optionCount: optionSummary[0]?.option_count ?? 0,
  activeCodingProblemCount: codingSummary[0]?.problem_count ?? 0,
  codingStarterCount: codingSummary[0]?.starter_count ?? 0,
  codingTestCount: codingSummary[0]?.test_count ?? 0,
  hiddenCodingTestCount: codingSummary[0]?.hidden_test_count ?? 0,
  activeWrittenQuestionCount: writtenSummary[0]?.question_count ?? 0,
}, null, 2));
