ALTER TABLE "question_generations" ADD COLUMN "selected_option_id" uuid;--> statement-breakpoint
ALTER TABLE "question_generations" ADD COLUMN "is_correct" boolean;--> statement-breakpoint
ALTER TABLE "question_generations" ADD COLUMN "answered_at" timestamp with time zone;