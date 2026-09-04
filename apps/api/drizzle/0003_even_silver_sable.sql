CREATE TABLE "assessment_recommendations" (
	"session_id" uuid NOT NULL,
	"skill_id" uuid NOT NULL,
	"priority" integer NOT NULL,
	"level" varchar(20) NOT NULL,
	"title" varchar(180) NOT NULL,
	"description" text NOT NULL,
	CONSTRAINT "assessment_recommendations_session_id_skill_id_pk" PRIMARY KEY("session_id","skill_id"),
	CONSTRAINT "assessment_recommendations_priority_positive" CHECK ("assessment_recommendations"."priority" > 0),
	CONSTRAINT "assessment_recommendations_level_valid" CHECK ("assessment_recommendations"."level" in ('focus', 'practice', 'maintain'))
);
--> statement-breakpoint
CREATE TABLE "assessment_results" (
	"session_id" uuid PRIMARY KEY NOT NULL,
	"auth_user_id" text NOT NULL,
	"correct_answers" integer NOT NULL,
	"answered_questions" integer NOT NULL,
	"total_questions" integer NOT NULL,
	"percentage" integer NOT NULL,
	"generated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "assessment_results_correct_range" CHECK ("assessment_results"."correct_answers" between 0 and "assessment_results"."total_questions"),
	CONSTRAINT "assessment_results_answered_range" CHECK ("assessment_results"."answered_questions" between 0 and "assessment_results"."total_questions"),
	CONSTRAINT "assessment_results_percentage_range" CHECK ("assessment_results"."percentage" between 0 and 100),
	CONSTRAINT "assessment_results_total_positive" CHECK ("assessment_results"."total_questions" > 0)
);
--> statement-breakpoint
CREATE TABLE "assessment_skill_scores" (
	"session_id" uuid NOT NULL,
	"skill_id" uuid NOT NULL,
	"correct_answers" integer NOT NULL,
	"total_questions" integer NOT NULL,
	"percentage" integer NOT NULL,
	"role_weight" integer NOT NULL,
	CONSTRAINT "assessment_skill_scores_session_id_skill_id_pk" PRIMARY KEY("session_id","skill_id"),
	CONSTRAINT "assessment_skill_scores_correct_range" CHECK ("assessment_skill_scores"."correct_answers" between 0 and "assessment_skill_scores"."total_questions"),
	CONSTRAINT "assessment_skill_scores_percentage_range" CHECK ("assessment_skill_scores"."percentage" between 0 and 100),
	CONSTRAINT "assessment_skill_scores_total_positive" CHECK ("assessment_skill_scores"."total_questions" > 0),
	CONSTRAINT "assessment_skill_scores_weight_range" CHECK ("assessment_skill_scores"."role_weight" between 1 and 100)
);
--> statement-breakpoint
ALTER TABLE "assessment_recommendations" ADD CONSTRAINT "assessment_recommendations_session_id_assessment_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."assessment_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessment_recommendations" ADD CONSTRAINT "assessment_recommendations_skill_id_skills_id_fk" FOREIGN KEY ("skill_id") REFERENCES "public"."skills"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessment_results" ADD CONSTRAINT "assessment_results_session_id_assessment_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."assessment_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessment_skill_scores" ADD CONSTRAINT "assessment_skill_scores_session_id_assessment_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."assessment_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessment_skill_scores" ADD CONSTRAINT "assessment_skill_scores_skill_id_skills_id_fk" FOREIGN KEY ("skill_id") REFERENCES "public"."skills"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "assessment_recommendations_session_priority_unique" ON "assessment_recommendations" USING btree ("session_id","priority");--> statement-breakpoint
CREATE INDEX "assessment_results_user_generated_idx" ON "assessment_results" USING btree ("auth_user_id","generated_at");