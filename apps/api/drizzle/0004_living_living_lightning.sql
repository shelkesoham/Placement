CREATE TABLE "coding_problem_starters" (
	"problem_id" uuid NOT NULL,
	"language" varchar(20) NOT NULL,
	"source_code" text NOT NULL,
	CONSTRAINT "coding_problem_starters_problem_id_language_pk" PRIMARY KEY("problem_id","language"),
	CONSTRAINT "coding_problem_starters_language_valid" CHECK ("coding_problem_starters"."language" in ('python', 'javascript', 'java', 'cpp'))
);
--> statement-breakpoint
CREATE TABLE "coding_problems" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"skill_id" uuid NOT NULL,
	"slug" varchar(100) NOT NULL,
	"title" varchar(180) NOT NULL,
	"summary" text NOT NULL,
	"statement" text NOT NULL,
	"input_format" text NOT NULL,
	"output_format" text NOT NULL,
	"constraints" text NOT NULL,
	"difficulty" "question_difficulty" NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "coding_submission_cases" (
	"submission_id" uuid NOT NULL,
	"test_case_id" uuid NOT NULL,
	"judge_token" varchar(100) NOT NULL,
	"status_id" integer,
	"status" varchar(80) DEFAULT 'In Queue' NOT NULL,
	"time" varchar(30),
	"memory" integer,
	"stdout" text,
	"stderr" text,
	"compile_output" text,
	"message" text,
	"completed_at" timestamp with time zone,
	CONSTRAINT "coding_submission_cases_submission_id_test_case_id_pk" PRIMARY KEY("submission_id","test_case_id")
);
--> statement-breakpoint
CREATE TABLE "coding_submissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"auth_user_id" text NOT NULL,
	"problem_id" uuid NOT NULL,
	"language" varchar(20) NOT NULL,
	"source_code" text NOT NULL,
	"status" varchar(40) DEFAULT 'queued' NOT NULL,
	"passed_tests" integer DEFAULT 0 NOT NULL,
	"total_tests" integer NOT NULL,
	"time" varchar(30),
	"memory" integer,
	"error_output" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone,
	CONSTRAINT "coding_submissions_language_valid" CHECK ("coding_submissions"."language" in ('python', 'javascript', 'java', 'cpp')),
	CONSTRAINT "coding_submissions_test_counts_valid" CHECK ("coding_submissions"."passed_tests" between 0 and "coding_submissions"."total_tests" and "coding_submissions"."total_tests" > 0)
);
--> statement-breakpoint
CREATE TABLE "coding_test_cases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"problem_id" uuid NOT NULL,
	"input" text NOT NULL,
	"expected_output" text NOT NULL,
	"is_sample" boolean DEFAULT false NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "coding_test_cases_position_positive" CHECK ("coding_test_cases"."position" > 0)
);
--> statement-breakpoint
ALTER TABLE "coding_problem_starters" ADD CONSTRAINT "coding_problem_starters_problem_id_coding_problems_id_fk" FOREIGN KEY ("problem_id") REFERENCES "public"."coding_problems"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_problems" ADD CONSTRAINT "coding_problems_skill_id_skills_id_fk" FOREIGN KEY ("skill_id") REFERENCES "public"."skills"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_submission_cases" ADD CONSTRAINT "coding_submission_cases_submission_id_coding_submissions_id_fk" FOREIGN KEY ("submission_id") REFERENCES "public"."coding_submissions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_submission_cases" ADD CONSTRAINT "coding_submission_cases_test_case_id_coding_test_cases_id_fk" FOREIGN KEY ("test_case_id") REFERENCES "public"."coding_test_cases"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_submissions" ADD CONSTRAINT "coding_submissions_problem_id_coding_problems_id_fk" FOREIGN KEY ("problem_id") REFERENCES "public"."coding_problems"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_test_cases" ADD CONSTRAINT "coding_test_cases_problem_id_coding_problems_id_fk" FOREIGN KEY ("problem_id") REFERENCES "public"."coding_problems"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "coding_problems_slug_unique" ON "coding_problems" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "coding_problems_active_difficulty_idx" ON "coding_problems" USING btree ("is_active","difficulty");--> statement-breakpoint
CREATE UNIQUE INDEX "coding_submission_cases_token_unique" ON "coding_submission_cases" USING btree ("judge_token");--> statement-breakpoint
CREATE INDEX "coding_submissions_user_created_idx" ON "coding_submissions" USING btree ("auth_user_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "coding_test_cases_problem_position_unique" ON "coding_test_cases" USING btree ("problem_id","position");
--> statement-breakpoint
INSERT INTO "coding_problems" ("id","skill_id","slug","title","summary","statement","input_format","output_format","constraints","difficulty") VALUES
('00000000-0000-4000-8000-000000000501','00000000-0000-4000-8000-000000000101','sum-two-integers','Sum of two integers','Read two integers and print their sum.','Given two integers a and b, output a + b.','One line containing two space-separated integers.','Print one integer: their sum.','-10^9 ≤ a, b ≤ 10^9','easy'),
('00000000-0000-4000-8000-000000000502','00000000-0000-4000-8000-000000000102','palindrome-string','Palindrome string','Determine whether a word reads the same in both directions.','Given a lowercase string s, print YES if it is a palindrome; otherwise print NO.','One line containing a lowercase word.','Print YES or NO.','1 ≤ length(s) ≤ 100000','easy'),
('00000000-0000-4000-8000-000000000503','00000000-0000-4000-8000-000000000102','second-largest-distinct','Second largest distinct value','Find the second largest distinct integer in an array.','Given n integers, print the second largest distinct value. Print NONE when fewer than two distinct values exist.','The first line contains n. The second line contains n space-separated integers.','Print the second largest distinct integer, or NONE.','1 ≤ n ≤ 100000; -10^9 ≤ value ≤ 10^9','medium');
--> statement-breakpoint
INSERT INTO "coding_problem_starters" ("problem_id","language","source_code") VALUES
('00000000-0000-4000-8000-000000000501','python',$$a, b = map(int, input().split())
# Write your solution here
$$),
('00000000-0000-4000-8000-000000000501','javascript',$$const fs = require('fs');
const [a, b] = fs.readFileSync(0, 'utf8').trim().split(/\s+/).map(Number);
// Write your solution here
$$),
('00000000-0000-4000-8000-000000000501','java',$$import java.util.*;
public class Main {
  public static void main(String[] args) {
    Scanner in = new Scanner(System.in);
    long a = in.nextLong(), b = in.nextLong();
    // Write your solution here
  }
}
$$),
('00000000-0000-4000-8000-000000000501','cpp',$$#include <iostream>
using namespace std;
int main() {
  long long a, b; cin >> a >> b;
  // Write your solution here
  return 0;
}
$$),
('00000000-0000-4000-8000-000000000502','python',$$s = input().strip()
# Write your solution here
$$),
('00000000-0000-4000-8000-000000000502','javascript',$$const fs = require('fs');
const s = fs.readFileSync(0, 'utf8').trim();
// Write your solution here
$$),
('00000000-0000-4000-8000-000000000502','java',$$import java.util.*;
public class Main {
  public static void main(String[] args) {
    String s = new Scanner(System.in).next();
    // Write your solution here
  }
}
$$),
('00000000-0000-4000-8000-000000000502','cpp',$$#include <iostream>
using namespace std;
int main() {
  string s; cin >> s;
  // Write your solution here
  return 0;
}
$$),
('00000000-0000-4000-8000-000000000503','python',$$n = int(input())
values = list(map(int, input().split()))
# Write your solution here
$$),
('00000000-0000-4000-8000-000000000503','javascript',$$const fs = require('fs');
const data = fs.readFileSync(0, 'utf8').trim().split(/\s+/).map(Number);
const n = data[0], values = data.slice(1);
// Write your solution here
$$),
('00000000-0000-4000-8000-000000000503','java',$$import java.util.*;
public class Main {
  public static void main(String[] args) {
    Scanner in = new Scanner(System.in);
    int n = in.nextInt();
    // Write your solution here
  }
}
$$),
('00000000-0000-4000-8000-000000000503','cpp',$$#include <iostream>
#include <vector>
using namespace std;
int main() {
  int n; cin >> n; vector<long long> values(n);
  for (auto &value : values) cin >> value;
  // Write your solution here
  return 0;
}
$$);
--> statement-breakpoint
INSERT INTO "coding_test_cases" ("id","problem_id","input","expected_output","is_sample","position") VALUES
('00000000-0000-4000-8000-000000000601','00000000-0000-4000-8000-000000000501','2 3\n','5\n',true,1),
('00000000-0000-4000-8000-000000000602','00000000-0000-4000-8000-000000000501','-4 10\n','6\n',true,2),
('00000000-0000-4000-8000-000000000603','00000000-0000-4000-8000-000000000501','1000000000 1000000000\n','2000000000\n',false,3),
('00000000-0000-4000-8000-000000000604','00000000-0000-4000-8000-000000000501','-17 -25\n','-42\n',false,4),
('00000000-0000-4000-8000-000000000605','00000000-0000-4000-8000-000000000502','level\n','YES\n',true,1),
('00000000-0000-4000-8000-000000000606','00000000-0000-4000-8000-000000000502','placement\n','NO\n',true,2),
('00000000-0000-4000-8000-000000000607','00000000-0000-4000-8000-000000000502','a\n','YES\n',false,3),
('00000000-0000-4000-8000-000000000608','00000000-0000-4000-8000-000000000502','abccba\n','YES\n',false,4),
('00000000-0000-4000-8000-000000000609','00000000-0000-4000-8000-000000000503','5\n1 7 3 7 5\n','5\n',true,1),
('00000000-0000-4000-8000-000000000610','00000000-0000-4000-8000-000000000503','4\n9 9 9 9\n','NONE\n',true,2),
('00000000-0000-4000-8000-000000000611','00000000-0000-4000-8000-000000000503','3\n-10 -20 -30\n','-20\n',false,3),
('00000000-0000-4000-8000-000000000612','00000000-0000-4000-8000-000000000503','6\n5 1 5 4 4 3\n','4\n',false,4);
