CREATE TYPE "public"."experience_level" AS ENUM('beginner', 'intermediate', 'advanced');--> statement-breakpoint
CREATE TABLE "profiles" (
	"auth_user_id" text PRIMARY KEY NOT NULL,
	"display_name" varchar(120) NOT NULL,
	"experience_level" "experience_level" NOT NULL,
	"target_role_id" uuid NOT NULL,
	"primary_language" varchar(40) NOT NULL,
	"weekly_goal_minutes" integer NOT NULL,
	"onboarding_completed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "profiles_weekly_goal_range" CHECK ("profiles"."weekly_goal_minutes" between 30 and 2100)
);
--> statement-breakpoint
CREATE TABLE "role_skills" (
	"role_id" uuid NOT NULL,
	"skill_id" uuid NOT NULL,
	"weight" integer NOT NULL,
	CONSTRAINT "role_skills_role_id_skill_id_pk" PRIMARY KEY("role_id","skill_id"),
	CONSTRAINT "role_skill_weight_range" CHECK ("role_skills"."weight" between 1 and 100)
);
--> statement-breakpoint
CREATE TABLE "roles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" varchar(80) NOT NULL,
	"name" varchar(120) NOT NULL,
	"description" text NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "skills" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" varchar(80) NOT NULL,
	"name" varchar(120) NOT NULL,
	"description" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_target_role_id_roles_id_fk" FOREIGN KEY ("target_role_id") REFERENCES "public"."roles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "role_skills" ADD CONSTRAINT "role_skills_role_id_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."roles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "role_skills" ADD CONSTRAINT "role_skills_skill_id_skills_id_fk" FOREIGN KEY ("skill_id") REFERENCES "public"."skills"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "roles_slug_unique" ON "roles" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "skills_slug_unique" ON "skills" USING btree ("slug");--> statement-breakpoint
INSERT INTO "roles" ("id", "slug", "name", "description") VALUES
  ('00000000-0000-4000-8000-000000000001', 'software-development-engineer', 'Software Development Engineer', 'Programming, data structures, algorithms, and SQL foundations for entry-level software roles');--> statement-breakpoint
INSERT INTO "skills" ("id", "slug", "name", "description") VALUES
  ('00000000-0000-4000-8000-000000000101', 'programming-fundamentals', 'Programming fundamentals', 'Core syntax, control flow, functions, debugging, and code quality'),
  ('00000000-0000-4000-8000-000000000102', 'data-structures-algorithms', 'Data structures and algorithms', 'Problem solving, complexity, arrays, strings, maps, trees, and graphs'),
  ('00000000-0000-4000-8000-000000000103', 'sql-databases', 'SQL and databases', 'Relational modeling, queries, joins, aggregation, and database fundamentals');--> statement-breakpoint
INSERT INTO "role_skills" ("role_id", "skill_id", "weight") VALUES
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000101', 35),
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000102', 40),
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000103', 25);
