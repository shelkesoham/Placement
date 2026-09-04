CREATE TYPE "public"."assessment_status" AS ENUM('in_progress', 'completed', 'abandoned');--> statement-breakpoint
CREATE TYPE "public"."question_difficulty" AS ENUM('easy', 'medium', 'hard');--> statement-breakpoint
CREATE TYPE "public"."question_source" AS ENUM('curated', 'ai_generated');--> statement-breakpoint
CREATE TYPE "public"."question_type" AS ENUM('single_choice');--> statement-breakpoint
CREATE TABLE "assessment_answers" (
	"session_id" uuid NOT NULL,
	"question_id" uuid NOT NULL,
	"selected_option_id" uuid NOT NULL,
	"answered_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "assessment_answers_session_id_question_id_pk" PRIMARY KEY("session_id","question_id")
);
--> statement-breakpoint
CREATE TABLE "assessment_session_questions" (
	"session_id" uuid NOT NULL,
	"question_id" uuid NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "assessment_session_questions_session_id_question_id_pk" PRIMARY KEY("session_id","question_id"),
	CONSTRAINT "assessment_session_question_position_positive" CHECK ("assessment_session_questions"."position" > 0)
);
--> statement-breakpoint
CREATE TABLE "assessment_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"auth_user_id" text NOT NULL,
	"role_id" uuid NOT NULL,
	"status" "assessment_status" DEFAULT 'in_progress' NOT NULL,
	"question_count" integer NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"submitted_at" timestamp with time zone,
	CONSTRAINT "assessment_sessions_question_count_positive" CHECK ("assessment_sessions"."question_count" > 0)
);
--> statement-breakpoint
CREATE TABLE "question_options" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"question_id" uuid NOT NULL,
	"text" text NOT NULL,
	"position" integer NOT NULL,
	"is_correct" boolean DEFAULT false NOT NULL,
	CONSTRAINT "question_options_position_positive" CHECK ("question_options"."position" > 0)
);
--> statement-breakpoint
CREATE TABLE "questions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"skill_id" uuid NOT NULL,
	"prompt" text NOT NULL,
	"type" "question_type" DEFAULT 'single_choice' NOT NULL,
	"difficulty" "question_difficulty" NOT NULL,
	"source" "question_source" DEFAULT 'curated' NOT NULL,
	"explanation" text NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "assessment_answers" ADD CONSTRAINT "assessment_answers_session_id_assessment_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."assessment_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessment_answers" ADD CONSTRAINT "assessment_answers_question_id_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."questions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessment_answers" ADD CONSTRAINT "assessment_answers_selected_option_id_question_options_id_fk" FOREIGN KEY ("selected_option_id") REFERENCES "public"."question_options"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessment_session_questions" ADD CONSTRAINT "assessment_session_questions_session_id_assessment_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."assessment_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessment_session_questions" ADD CONSTRAINT "assessment_session_questions_question_id_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."questions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessment_sessions" ADD CONSTRAINT "assessment_sessions_role_id_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."roles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "question_options" ADD CONSTRAINT "question_options_question_id_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."questions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "questions" ADD CONSTRAINT "questions_skill_id_skills_id_fk" FOREIGN KEY ("skill_id") REFERENCES "public"."skills"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "assessment_session_question_position_unique" ON "assessment_session_questions" USING btree ("session_id","position");--> statement-breakpoint
CREATE INDEX "assessment_sessions_user_status_idx" ON "assessment_sessions" USING btree ("auth_user_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "question_options_question_position_unique" ON "question_options" USING btree ("question_id","position");--> statement-breakpoint
CREATE INDEX "questions_skill_active_idx" ON "questions" USING btree ("skill_id","is_active");
--> statement-breakpoint
INSERT INTO "questions" ("id", "skill_id", "prompt", "difficulty", "explanation") VALUES
  ('00000000-0000-4000-8000-000000000201', '00000000-0000-4000-8000-000000000101', 'What is the main purpose of a function parameter?', 'easy', 'A parameter lets a function receive input from its caller.'),
  ('00000000-0000-4000-8000-000000000202', '00000000-0000-4000-8000-000000000101', 'Which property best describes a pure function?', 'medium', 'A pure function has no side effects and returns the same output for the same inputs.'),
  ('00000000-0000-4000-8000-000000000203', '00000000-0000-4000-8000-000000000101', 'Why must a recursive function have a base case?', 'medium', 'The base case stops further recursive calls and prevents unbounded recursion.'),
  ('00000000-0000-4000-8000-000000000204', '00000000-0000-4000-8000-000000000101', 'A loop should process every element of an array exactly once. Which condition is generally correct for an index starting at 0?', 'easy', 'Valid zero-based indices run from 0 through length minus one, so the index must stay below length.'),
  ('00000000-0000-4000-8000-000000000205', '00000000-0000-4000-8000-000000000102', 'What is the average-case lookup time for a well-designed hash map?', 'easy', 'A well-distributed hash map provides constant-time average lookup.'),
  ('00000000-0000-4000-8000-000000000206', '00000000-0000-4000-8000-000000000102', 'Which prerequisite is required before standard binary search can be applied?', 'easy', 'Binary search relies on ordering to discard half of the remaining search range.'),
  ('00000000-0000-4000-8000-000000000207', '00000000-0000-4000-8000-000000000102', 'Which data structure is normally used by breadth-first search?', 'medium', 'Breadth-first search uses a queue to visit nodes level by level.'),
  ('00000000-0000-4000-8000-000000000208', '00000000-0000-4000-8000-000000000102', 'Which data structure is most suitable for checking balanced brackets in an expression?', 'medium', 'A stack pairs each closing bracket with the most recent unmatched opening bracket.'),
  ('00000000-0000-4000-8000-000000000209', '00000000-0000-4000-8000-000000000103', 'What does an INNER JOIN return?', 'easy', 'An INNER JOIN returns rows whose join condition matches on both sides.'),
  ('00000000-0000-4000-8000-000000000210', '00000000-0000-4000-8000-000000000103', 'Which clause filters grouped results after aggregate functions are calculated?', 'medium', 'HAVING filters groups after aggregation, while WHERE filters rows before grouping.'),
  ('00000000-0000-4000-8000-000000000211', '00000000-0000-4000-8000-000000000103', 'What is a common trade-off of adding a database index?', 'medium', 'Indexes speed many reads but consume storage and add work to writes.'),
  ('00000000-0000-4000-8000-000000000212', '00000000-0000-4000-8000-000000000103', 'Which transaction property means a group of operations succeeds or fails as one unit?', 'medium', 'Atomicity guarantees all-or-nothing execution of a transaction.');
--> statement-breakpoint
INSERT INTO "question_options" ("question_id", "text", "position", "is_correct") VALUES
  ('00000000-0000-4000-8000-000000000201', 'To receive a value supplied by the caller', 1, true),
  ('00000000-0000-4000-8000-000000000201', 'To permanently store data in a database', 2, false),
  ('00000000-0000-4000-8000-000000000201', 'To stop the program automatically', 3, false),
  ('00000000-0000-4000-8000-000000000201', 'To import another module', 4, false),
  ('00000000-0000-4000-8000-000000000202', 'It always modifies global state', 1, false),
  ('00000000-0000-4000-8000-000000000202', 'It returns the same output for the same inputs and has no side effects', 2, true),
  ('00000000-0000-4000-8000-000000000202', 'It can only accept one parameter', 3, false),
  ('00000000-0000-4000-8000-000000000202', 'It must use recursion', 4, false),
  ('00000000-0000-4000-8000-000000000203', 'To make every call run in parallel', 1, false),
  ('00000000-0000-4000-8000-000000000203', 'To stop recursive calls at a defined condition', 2, true),
  ('00000000-0000-4000-8000-000000000203', 'To allocate a database connection', 3, false),
  ('00000000-0000-4000-8000-000000000203', 'To sort the parameters', 4, false),
  ('00000000-0000-4000-8000-000000000204', 'index <= array.length', 1, false),
  ('00000000-0000-4000-8000-000000000204', 'index < array.length', 2, true),
  ('00000000-0000-4000-8000-000000000204', 'index > array.length', 3, false),
  ('00000000-0000-4000-8000-000000000204', 'index === array.length', 4, false),
  ('00000000-0000-4000-8000-000000000205', 'O(1)', 1, true),
  ('00000000-0000-4000-8000-000000000205', 'O(log n)', 2, false),
  ('00000000-0000-4000-8000-000000000205', 'O(n)', 3, false),
  ('00000000-0000-4000-8000-000000000205', 'O(n²)', 4, false),
  ('00000000-0000-4000-8000-000000000206', 'The collection must be sorted', 1, true),
  ('00000000-0000-4000-8000-000000000206', 'The collection must contain strings only', 2, false),
  ('00000000-0000-4000-8000-000000000206', 'The collection must use a linked list', 3, false),
  ('00000000-0000-4000-8000-000000000206', 'Every value must be unique', 4, false),
  ('00000000-0000-4000-8000-000000000207', 'Stack', 1, false),
  ('00000000-0000-4000-8000-000000000207', 'Queue', 2, true),
  ('00000000-0000-4000-8000-000000000207', 'Priority queue only', 3, false),
  ('00000000-0000-4000-8000-000000000207', 'Hash set only', 4, false),
  ('00000000-0000-4000-8000-000000000208', 'Queue', 1, false),
  ('00000000-0000-4000-8000-000000000208', 'Stack', 2, true),
  ('00000000-0000-4000-8000-000000000208', 'Heap', 3, false),
  ('00000000-0000-4000-8000-000000000208', 'Graph', 4, false),
  ('00000000-0000-4000-8000-000000000209', 'Every row from both tables, matched or not', 1, false),
  ('00000000-0000-4000-8000-000000000209', 'Only rows that satisfy the join condition in both tables', 2, true),
  ('00000000-0000-4000-8000-000000000209', 'Only rows from the left table', 3, false),
  ('00000000-0000-4000-8000-000000000209', 'Only duplicate rows', 4, false),
  ('00000000-0000-4000-8000-000000000210', 'WHERE', 1, false),
  ('00000000-0000-4000-8000-000000000210', 'ORDER BY', 2, false),
  ('00000000-0000-4000-8000-000000000210', 'HAVING', 3, true),
  ('00000000-0000-4000-8000-000000000210', 'LIMIT', 4, false),
  ('00000000-0000-4000-8000-000000000211', 'Faster reads with additional storage and write overhead', 1, true),
  ('00000000-0000-4000-8000-000000000211', 'Slower reads with no storage cost', 2, false),
  ('00000000-0000-4000-8000-000000000211', 'Automatic removal of duplicate data', 3, false),
  ('00000000-0000-4000-8000-000000000211', 'Guaranteed faster performance for every query', 4, false),
  ('00000000-0000-4000-8000-000000000212', 'Consistency', 1, false),
  ('00000000-0000-4000-8000-000000000212', 'Isolation', 2, false),
  ('00000000-0000-4000-8000-000000000212', 'Durability', 3, false),
  ('00000000-0000-4000-8000-000000000212', 'Atomicity', 4, true);
