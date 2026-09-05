CREATE TABLE "proctoring_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" uuid NOT NULL,
	"event_type" varchar(40) NOT NULL,
	"details" jsonb,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "proctoring_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"auth_user_id" text NOT NULL,
	"context_type" varchar(20) NOT NULL,
	"context_id" uuid NOT NULL,
	"status" varchar(20) DEFAULT 'active' NOT NULL,
	"camera_enabled" boolean DEFAULT false NOT NULL,
	"consented_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone,
	CONSTRAINT "proctoring_context_type_valid" CHECK ("proctoring_sessions"."context_type" in ('assessment', 'voice')),
	CONSTRAINT "proctoring_status_valid" CHECK ("proctoring_sessions"."status" in ('active', 'completed'))
);
--> statement-breakpoint
CREATE TABLE "voice_interview_answers" (
	"session_id" uuid NOT NULL,
	"question_id" uuid NOT NULL,
	"written_response_id" uuid,
	"transcript" text NOT NULL,
	"duration_seconds" integer NOT NULL,
	"word_count" integer NOT NULL,
	"filler_count" integer NOT NULL,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "voice_interview_answers_session_id_question_id_pk" PRIMARY KEY("session_id","question_id")
);
--> statement-breakpoint
CREATE TABLE "voice_interview_questions" (
	"session_id" uuid NOT NULL,
	"question_id" uuid NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "voice_interview_questions_session_id_question_id_pk" PRIMARY KEY("session_id","question_id")
);
--> statement-breakpoint
CREATE TABLE "voice_interview_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"auth_user_id" text NOT NULL,
	"role_id" uuid NOT NULL,
	"status" varchar(20) DEFAULT 'in_progress' NOT NULL,
	"question_count" integer DEFAULT 5 NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone,
	CONSTRAINT "voice_sessions_status_valid" CHECK ("voice_interview_sessions"."status" in ('in_progress', 'completed', 'abandoned'))
);
--> statement-breakpoint
ALTER TABLE "proctoring_events" ADD CONSTRAINT "proctoring_events_session_id_proctoring_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."proctoring_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "voice_interview_answers" ADD CONSTRAINT "voice_interview_answers_session_id_voice_interview_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."voice_interview_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "voice_interview_answers" ADD CONSTRAINT "voice_interview_answers_question_id_written_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."written_questions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "voice_interview_answers" ADD CONSTRAINT "voice_interview_answers_written_response_id_written_responses_id_fk" FOREIGN KEY ("written_response_id") REFERENCES "public"."written_responses"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "voice_interview_questions" ADD CONSTRAINT "voice_interview_questions_session_id_voice_interview_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."voice_interview_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "voice_interview_questions" ADD CONSTRAINT "voice_interview_questions_question_id_written_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."written_questions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "voice_interview_sessions" ADD CONSTRAINT "voice_interview_sessions_role_id_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."roles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "proctoring_events_session_time_idx" ON "proctoring_events" USING btree ("session_id","occurred_at");--> statement-breakpoint
CREATE INDEX "proctoring_sessions_user_context_idx" ON "proctoring_sessions" USING btree ("auth_user_id","context_id");--> statement-breakpoint
CREATE UNIQUE INDEX "voice_questions_session_position_unique" ON "voice_interview_questions" USING btree ("session_id","position");--> statement-breakpoint
CREATE INDEX "voice_sessions_user_started_idx" ON "voice_interview_sessions" USING btree ("auth_user_id","started_at");