CREATE TYPE "public"."generated_question_type" AS ENUM('single_choice', 'written');--> statement-breakpoint
CREATE TYPE "public"."question_generation_status" AS ENUM('pending', 'completed', 'failed');--> statement-breakpoint
CREATE TYPE "public"."question_review_status" AS ENUM('approved', 'pending_review', 'rejected');--> statement-breakpoint
CREATE TABLE "question_generations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"auth_user_id" text NOT NULL,
	"skill_id" uuid NOT NULL,
	"type" "generated_question_type" NOT NULL,
	"difficulty" "question_difficulty" NOT NULL,
	"focus" varchar(300),
	"status" "question_generation_status" DEFAULT 'pending' NOT NULL,
	"generated_question_id" uuid,
	"model" varchar(120),
	"prompt_version" varchar(30) DEFAULT 'v1' NOT NULL,
	"failure_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "questions" ADD COLUMN "review_status" "question_review_status" DEFAULT 'approved' NOT NULL;--> statement-breakpoint
ALTER TABLE "questions" ADD COLUMN "owner_auth_user_id" text;--> statement-breakpoint
ALTER TABLE "questions" ADD COLUMN "generated_by_model" varchar(120);--> statement-breakpoint
ALTER TABLE "questions" ADD COLUMN "prompt_version" varchar(30);--> statement-breakpoint
ALTER TABLE "written_questions" ADD COLUMN "source" "question_source" DEFAULT 'curated' NOT NULL;--> statement-breakpoint
ALTER TABLE "written_questions" ADD COLUMN "review_status" "question_review_status" DEFAULT 'approved' NOT NULL;--> statement-breakpoint
ALTER TABLE "written_questions" ADD COLUMN "owner_auth_user_id" text;--> statement-breakpoint
ALTER TABLE "written_questions" ADD COLUMN "generated_by_model" varchar(120);--> statement-breakpoint
ALTER TABLE "written_questions" ADD COLUMN "prompt_version" varchar(30);--> statement-breakpoint
ALTER TABLE "question_generations" ADD CONSTRAINT "question_generations_skill_id_skills_id_fk" FOREIGN KEY ("skill_id") REFERENCES "public"."skills"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "question_generations_user_created_idx" ON "question_generations" USING btree ("auth_user_id","created_at");--> statement-breakpoint
CREATE INDEX "question_generations_skill_status_idx" ON "question_generations" USING btree ("skill_id","status");