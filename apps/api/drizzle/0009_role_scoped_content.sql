CREATE TABLE "role_coding_problems" (
	"role_id" uuid NOT NULL,
	"problem_id" uuid NOT NULL,
	CONSTRAINT "role_coding_problems_role_id_problem_id_pk" PRIMARY KEY("role_id","problem_id")
);
--> statement-breakpoint
CREATE TABLE "role_questions" (
	"role_id" uuid NOT NULL,
	"question_id" uuid NOT NULL,
	CONSTRAINT "role_questions_role_id_question_id_pk" PRIMARY KEY("role_id","question_id")
);
--> statement-breakpoint
CREATE TABLE "role_written_questions" (
	"role_id" uuid NOT NULL,
	"question_id" uuid NOT NULL,
	CONSTRAINT "role_written_questions_role_id_question_id_pk" PRIMARY KEY("role_id","question_id")
);
--> statement-breakpoint
ALTER TABLE "role_coding_problems" ADD CONSTRAINT "role_coding_problems_role_id_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."roles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "role_coding_problems" ADD CONSTRAINT "role_coding_problems_problem_id_coding_problems_id_fk" FOREIGN KEY ("problem_id") REFERENCES "public"."coding_problems"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "role_questions" ADD CONSTRAINT "role_questions_role_id_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."roles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "role_questions" ADD CONSTRAINT "role_questions_question_id_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."questions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "role_written_questions" ADD CONSTRAINT "role_written_questions_role_id_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."roles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "role_written_questions" ADD CONSTRAINT "role_written_questions_question_id_written_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."written_questions"("id") ON DELETE cascade ON UPDATE no action;