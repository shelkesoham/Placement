import { config as loadEnvironment } from "dotenv";
import { neon } from "@neondatabase/serverless";

loadEnvironment({ path: ".env.local", quiet: true });
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required.");

const sql = neon(process.env.DATABASE_URL);
const tables = await sql.query("select table_name from information_schema.tables where table_schema = 'public' and table_name in ('profiles', 'roles', 'skills', 'role_skills', 'role_questions', 'role_coding_problems', 'role_written_questions', 'questions', 'question_options', 'assessment_sessions', 'assessment_session_questions', 'assessment_answers', 'coding_problems', 'coding_problem_starters', 'coding_test_cases', 'coding_submissions', 'coding_submission_cases', 'written_questions', 'written_responses', 'question_generations', 'voice_interview_sessions', 'voice_interview_questions', 'voice_interview_answers', 'proctoring_sessions', 'proctoring_events') order by table_name");
const roleSummary = await sql.query("select count(*)::int as role_count from roles where is_active = true");
const questionSummary = await sql.query("select count(*)::int as question_count from questions where is_active = true");
const optionSummary = await sql.query("select count(*)::int as option_count from question_options");
const codingSummary = await sql.query("select (select count(*)::int from coding_problems where is_active = true) as problem_count, (select count(*)::int from coding_problem_starters) as starter_count, (select count(*)::int from coding_test_cases) as test_count, (select count(*)::int from coding_test_cases where is_sample = false) as hidden_test_count");
const writtenSummary = await sql.query("select count(*)::int as question_count from written_questions where is_active = true");
const roleCoverage = await sql.query(`
  select
    r.slug,
    r.name,
    (select count(*)::int from role_skills rs where rs.role_id = r.id) as skill_count,
    (select coalesce(sum(rs.weight), 0)::int from role_skills rs where rs.role_id = r.id) as configured_weight,
    (select count(*)::int from role_questions rq join questions q on q.id = rq.question_id and q.is_active = true where rq.role_id = r.id) as mcq_count,
    (select count(*)::int from role_coding_problems rcp join coding_problems cp on cp.id = rcp.problem_id and cp.is_active = true where rcp.role_id = r.id) as coding_problem_count,
    (select count(*)::int from role_written_questions rwq join written_questions wq on wq.id = rwq.question_id and wq.is_active = true where rwq.role_id = r.id) as theory_question_count
  from roles r
  where r.is_active = true
  order by r.name
`);
const voiceDifficultyCoverage = await sql.query(`
  select r.slug, d.difficulty, count(wq.id)::int as question_count
  from roles r
  cross join (values ('easy'), ('medium'), ('hard')) as d(difficulty)
  left join role_written_questions rwq on rwq.role_id = r.id
  left join written_questions wq on wq.id = rwq.question_id
    and wq.is_active = true
    and wq.difficulty::text = d.difficulty
  where r.is_active = true
  group by r.slug, d.difficulty
  order by r.slug, d.difficulty
`);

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
  roleCoverage,
  voiceDifficultyCoverage,
  assessmentReady: roleCoverage.every((role) =>
    Number(role.configured_weight) === 100
      && Number(role.mcq_count) === 50
      && Number(role.coding_problem_count) === 50
      && Number(role.theory_question_count) === 30
  ),
  voiceInterviewReady: voiceDifficultyCoverage.every((row) => Number(row.question_count) >= 5),
}, null, 2));
