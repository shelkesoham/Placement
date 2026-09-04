CREATE TYPE "public"."written_response_status" AS ENUM('pending', 'evaluated', 'failed');--> statement-breakpoint
CREATE TABLE "written_questions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"skill_id" uuid NOT NULL,
	"slug" varchar(100) NOT NULL,
	"title" varchar(180) NOT NULL,
	"prompt" text NOT NULL,
	"guidance" text NOT NULL,
	"reference_answer" text NOT NULL,
	"rubric" text NOT NULL,
	"difficulty" "question_difficulty" NOT NULL,
	"estimated_minutes" integer DEFAULT 8 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "written_questions_estimated_minutes_positive" CHECK ("written_questions"."estimated_minutes" between 1 and 60)
);
--> statement-breakpoint
CREATE TABLE "written_responses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"auth_user_id" text NOT NULL,
	"question_id" uuid NOT NULL,
	"answer" text NOT NULL,
	"status" "written_response_status" DEFAULT 'pending' NOT NULL,
	"overall_score" integer,
	"accuracy_score" integer,
	"completeness_score" integer,
	"clarity_score" integer,
	"strengths" jsonb,
	"missing_concepts" jsonb,
	"feedback" text,
	"improved_answer" text,
	"recommendations" jsonb,
	"model" varchar(120),
	"prompt_version" varchar(30) DEFAULT 'v1' NOT NULL,
	"failure_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"evaluated_at" timestamp with time zone,
	CONSTRAINT "written_responses_answer_length" CHECK (char_length("written_responses"."answer") between 30 and 5000),
	CONSTRAINT "written_responses_overall_score_range" CHECK ("written_responses"."overall_score" is null or "written_responses"."overall_score" between 0 and 100),
	CONSTRAINT "written_responses_accuracy_score_range" CHECK ("written_responses"."accuracy_score" is null or "written_responses"."accuracy_score" between 0 and 100),
	CONSTRAINT "written_responses_completeness_score_range" CHECK ("written_responses"."completeness_score" is null or "written_responses"."completeness_score" between 0 and 100),
	CONSTRAINT "written_responses_clarity_score_range" CHECK ("written_responses"."clarity_score" is null or "written_responses"."clarity_score" between 0 and 100)
);
--> statement-breakpoint
ALTER TABLE "written_questions" ADD CONSTRAINT "written_questions_skill_id_skills_id_fk" FOREIGN KEY ("skill_id") REFERENCES "public"."skills"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "written_responses" ADD CONSTRAINT "written_responses_question_id_written_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."written_questions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "written_questions_slug_unique" ON "written_questions" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "written_questions_active_difficulty_idx" ON "written_questions" USING btree ("is_active","difficulty");--> statement-breakpoint
CREATE INDEX "written_responses_user_created_idx" ON "written_responses" USING btree ("auth_user_id","created_at");--> statement-breakpoint
CREATE INDEX "written_responses_question_user_idx" ON "written_responses" USING btree ("question_id","auth_user_id");
--> statement-breakpoint
INSERT INTO "written_questions" ("id","skill_id","slug","title","prompt","guidance","reference_answer","rubric","difficulty","estimated_minutes") VALUES
('00000000-0000-4000-8000-000000000801','00000000-0000-4000-8000-000000000102','stack-vs-queue','Stack versus queue',
$$Explain the difference between a stack and a queue. Give one practical software example for each and discuss the time complexity of their main operations.$$,
$$Structure your answer around ordering, operations, examples, and complexity.$$,
$$A stack follows last-in, first-out ordering and exposes push and pop, normally in O(1). A call stack or undo history is a practical example. A queue follows first-in, first-out ordering and exposes enqueue and dequeue, normally in O(1) with a linked list or circular buffer. A task scheduler or breadth-first search frontier is a practical example. Array implementations must avoid an O(n) front removal or use a moving head index.$$,
$$Accuracy: correctly identifies LIFO and FIFO and their operations. Completeness: includes a suitable example for both and realistic complexity qualifications. Clarity: uses precise comparisons and a coherent explanation.$$,
'easy',6),
('00000000-0000-4000-8000-000000000802','00000000-0000-4000-8000-000000000101','api-idempotency','Idempotency in APIs',
$$What does idempotency mean in an HTTP API? Explain why it matters and how you would safely implement an idempotent payment-creation endpoint.$$,
$$Cover repeated requests, idempotency keys, persistence, concurrency, and response behavior.$$,
$$An idempotent operation has the same intended effect when the same request is repeated. For payment creation, the client sends a unique idempotency key. The server stores that key with a request fingerprint, processing state, and final response under a unique database constraint. The key is claimed transactionally before charging so concurrent duplicates cannot create multiple payments. A repeated matching request returns the stored response; reuse with a different payload is rejected. Failures and ambiguous provider outcomes require a recoverable state and reconciliation rather than blindly retrying the charge.$$,
$$Accuracy: defines idempotency as effect rather than identical network responses. Completeness: includes key, request fingerprint, durable storage, unique constraint or locking, replayed response, conflicting payload, and ambiguous failure handling. Clarity: presents an implementable request lifecycle.$$,
'medium',10),
('00000000-0000-4000-8000-000000000803','00000000-0000-4000-8000-000000000103','database-indexes','Database indexes and trade-offs',
$$Explain how a database index improves query performance. What trade-offs does it introduce, and how would you decide which columns to index?$$,
$$Discuss lookup cost, writes, storage, selectivity, query patterns, and verification.$$,
$$An index is an auxiliary ordered or specialized data structure that lets the database locate rows without scanning the whole table. B-tree indexes commonly accelerate equality, range, join, and ordering predicates. They consume storage and add work to inserts, updates, deletes, vacuuming, and cache pressure. Index choices should follow real query filters, joins, ordering, cardinality, selectivity, and composite-column order rather than indexing every column. Partial or covering indexes can target frequent patterns. EXPLAIN ANALYZE and production query statistics should verify that the planner uses the index and that the latency benefit outweighs write and storage cost.$$,
$$Accuracy: explains index-assisted access and avoids claiming indexes always help. Completeness: covers read benefits, write and storage costs, selectivity, composite order, query workload, and EXPLAIN ANALYZE. Clarity: links design decisions to measurable workload evidence.$$,
'medium',10),
('00000000-0000-4000-8000-000000000804','00000000-0000-4000-8000-000000000102','hash-map-collisions','Hash maps and collisions',
$$Describe how a hash map works, how collisions are handled, and why its operations are usually O(1) but can degrade to O(n).$$,
$$Include hashing, buckets, collision strategies, load factor, resizing, and worst-case behavior.$$,
$$A hash map applies a hash function to a key and maps the result to a bucket. Different keys may reach the same bucket, creating a collision. Separate chaining stores multiple entries per bucket, while open addressing probes for another slot. With a well-distributed hash, controlled load factor, and periodic resizing, lookup, insertion, and deletion have expected amortized O(1) cost. Many collisions can place numerous keys in one chain or probe sequence, degrading an operation to O(n). Good implementations resize before the table becomes crowded and may use randomized hashing or tree-backed buckets to limit adversarial cases.$$,
$$Accuracy: explains the full key-to-bucket process and collision handling. Completeness: covers chaining or probing, load factor, resizing, expected or amortized complexity, and worst case. Clarity: distinguishes expected O(1) from guaranteed complexity.$$,
'medium',9);
