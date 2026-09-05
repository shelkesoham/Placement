DO $$
DECLARE
  v_role record;
  v_skill_id uuid;
  v_question_id uuid;
  v_problem_id uuid;
  v_written_id uuid;
  v_topics text[];
  v_topic text;
  v_claim text;
  v_prompt text;
  v_difficulty question_difficulty;
  v_correct_position integer;
  v_operation integer;
  v_skill_count integer;
  i integer;
  j integer;
BEGIN
  FOR v_role IN SELECT id, slug, name FROM roles WHERE is_active = true ORDER BY slug LOOP
    v_topics := CASE v_role.slug
      WHEN 'software-development-engineer' THEN ARRAY['algorithms','complexity analysis','object-oriented design','automated testing','debugging','concurrency','version control','system design','application security','performance optimization']
      WHEN 'data-analyst' THEN ARRAY['SQL analysis','data cleaning','data visualization','business metrics','spreadsheet modeling','descriptive statistics','experiment analysis','dashboard design','stakeholder communication','data quality']
      WHEN 'python-developer' THEN ARRAY['Python collections','functions and scope','iterators','generators','exception handling','object-oriented Python','type hints','testing with Python','package design','performance profiling']
      WHEN 'frontend-developer' THEN ARRAY['semantic HTML','responsive CSS','JavaScript events','browser rendering','web accessibility','client-side state','network requests','frontend testing','web performance','component design']
      WHEN 'backend-developer' THEN ARRAY['HTTP semantics','REST API design','authentication','authorization','database transactions','caching','message queues','service observability','horizontal scaling','API security']
      WHEN 'machine-learning-engineer' THEN ARRAY['feature engineering','model selection','training pipelines','classification metrics','regression metrics','cross-validation','data leakage','model serving','drift monitoring','reproducibility']
      WHEN 'data-scientist' THEN ARRAY['exploratory analysis','probability','statistical inference','experiment design','feature engineering','regression','classification','model interpretation','data storytelling','validation strategy']
      WHEN 'full-stack-developer' THEN ARRAY['component architecture','API contracts','relational data','authentication flow','end-to-end testing','error handling','caching strategy','deployment safety','web security','performance tracing']
      ELSE ARRAY['problem solving','testing','data handling','communication','security','performance','design','debugging','reliability','maintainability']
    END;

    SELECT count(*) INTO v_skill_count FROM role_skills WHERE role_id = v_role.id;

    -- Exactly 50 role-owned multiple-choice questions.
    FOR i IN 1..50 LOOP
      SELECT skill_id INTO v_skill_id FROM role_skills WHERE role_id = v_role.id
        ORDER BY weight DESC, skill_id OFFSET ((i - 1) % v_skill_count) LIMIT 1;
      v_topic := v_topics[((i - 1) % array_length(v_topics, 1)) + 1];
      v_claim := format('Use %s with explicit assumptions, edge-case checks, and measurable validation.', v_topic);
      v_prompt := CASE ((i - 1) % 5)
        WHEN 0 THEN format('In a %s interview, which approach to %s is the most defensible?', v_role.name, v_topic)
        WHEN 1 THEN format('What is the strongest way to validate a decision involving %s?', v_topic)
        WHEN 2 THEN format('Which practice best reduces avoidable mistakes when applying %s?', v_topic)
        WHEN 3 THEN format('A %s solution depends on %s. What should be done first?', v_role.name, v_topic)
        ELSE format('Which statement reflects professional use of %s in a %s role?', v_topic, v_role.name)
      END || format(' [Question %s]', i);
      v_difficulty := CASE WHEN i % 5 = 0 THEN 'hard'::question_difficulty WHEN i % 2 = 0 THEN 'medium'::question_difficulty ELSE 'easy'::question_difficulty END;
      v_correct_position := ((i - 1) % 4) + 1;

      INSERT INTO questions (skill_id, prompt, difficulty, explanation)
        VALUES (v_skill_id, v_prompt, v_difficulty, v_claim) RETURNING id INTO v_question_id;
      INSERT INTO role_questions (role_id, question_id) VALUES (v_role.id, v_question_id);
      FOR j IN 1..4 LOOP
        INSERT INTO question_options (question_id, text, position, is_correct) VALUES (
          v_question_id,
          CASE WHEN j = v_correct_position THEN v_claim
            WHEN j = ((v_correct_position) % 4) + 1 THEN format('Apply %s without checking inputs or assumptions.', v_topic)
            WHEN j = ((v_correct_position + 1) % 4) + 1 THEN format('Choose a %s technique only because it is popular.', v_topic)
            ELSE format('Avoid measuring the outcome produced by %s.', v_topic)
          END,
          j,
          j = v_correct_position
        );
      END LOOP;
    END LOOP;

    -- Exactly 50 executable coding problems for the selected role.
    FOR i IN 1..50 LOOP
      SELECT skill_id INTO v_skill_id FROM role_skills WHERE role_id = v_role.id
        ORDER BY weight DESC, skill_id OFFSET ((i - 1) % v_skill_count) LIMIT 1;
      v_topic := v_topics[((i - 1) % array_length(v_topics, 1)) + 1];
      v_operation := ((i - 1) % 4) + 1;
      INSERT INTO coding_problems (
        skill_id, slug, title, summary, statement, input_format, output_format,
        constraints, difficulty
      ) VALUES (
        v_skill_id,
        format('%s-coding-%s', v_role.slug, lpad(i::text, 2, '0')),
        format('%s: %s challenge %s', v_role.name, initcap(v_topic), i),
        CASE v_operation
          WHEN 1 THEN format('Aggregate integer observations for a %s scenario.', v_topic)
          WHEN 2 THEN format('Measure the range of integer observations for a %s scenario.', v_topic)
          WHEN 3 THEN format('Count qualifying integer observations for a %s scenario.', v_topic)
          ELSE format('Find the peak integer observation for a %s scenario.', v_topic)
        END,
        CASE v_operation
          WHEN 1 THEN format('You are validating %s for a %s workflow. Read all whitespace-separated integers and print their sum.', v_topic, v_role.name)
          WHEN 2 THEN format('You are validating %s for a %s workflow. Read all whitespace-separated integers and print maximum minus minimum.', v_topic, v_role.name)
          WHEN 3 THEN format('You are validating %s for a %s workflow. Read all whitespace-separated integers and print how many are even.', v_topic, v_role.name)
          ELSE format('You are validating %s for a %s workflow. Read all whitespace-separated integers and print the maximum value.', v_topic, v_role.name)
        END,
        'One or more whitespace-separated integers.',
        'Print one integer followed by a newline.',
        '1 to 1,000 integers; each integer is between -1,000,000 and 1,000,000.',
        CASE WHEN i % 5 = 0 THEN 'hard'::question_difficulty WHEN i % 2 = 0 THEN 'medium'::question_difficulty ELSE 'easy'::question_difficulty END
      ) RETURNING id INTO v_problem_id;
      INSERT INTO role_coding_problems (role_id, problem_id) VALUES (v_role.id, v_problem_id);
      INSERT INTO coding_problem_starters (problem_id, language, source_code) VALUES
        (v_problem_id, 'python', E'import sys\n\nvalues = list(map(int, sys.stdin.read().split()))\n# TODO: compute and print the requested result\n'),
        (v_problem_id, 'javascript', E'const fs = require("fs");\nconst values = fs.readFileSync(0, "utf8").trim().split(/\\s+/).filter(Boolean).map(Number);\n// TODO: compute and print the requested result\n'),
        (v_problem_id, 'java', E'import java.util.*;\n\npublic class Main {\n  public static void main(String[] args) {\n    Scanner scanner = new Scanner(System.in);\n    List<Integer> values = new ArrayList<>();\n    while (scanner.hasNextInt()) values.add(scanner.nextInt());\n    // TODO: compute and print the requested result\n  }\n}\n'),
        (v_problem_id, 'cpp', E'#include <iostream>\n#include <vector>\nusing namespace std;\n\nint main() {\n  vector<long long> values;\n  long long value;\n  while (cin >> value) values.push_back(value);\n  // TODO: compute and print the requested result\n  return 0;\n}\n');
      INSERT INTO coding_test_cases (problem_id, input, expected_output, is_sample, position) VALUES
        (v_problem_id, '1 2 4 7', CASE v_operation WHEN 1 THEN '14' WHEN 2 THEN '6' WHEN 3 THEN '2' ELSE '7' END, true, 1),
        (v_problem_id, '-5 0 8 12 -2', CASE v_operation WHEN 1 THEN '13' WHEN 2 THEN '17' WHEN 3 THEN '4' ELSE '12' END, false, 2),
        (v_problem_id, '9', CASE v_operation WHEN 1 THEN '9' WHEN 2 THEN '0' WHEN 3 THEN '0' ELSE '9' END, false, 3);
    END LOOP;

    -- Exactly 30 theory questions for AI-assisted written evaluation.
    FOR i IN 1..30 LOOP
      SELECT skill_id INTO v_skill_id FROM role_skills WHERE role_id = v_role.id
        ORDER BY weight DESC, skill_id OFFSET ((i - 1) % v_skill_count) LIMIT 1;
      v_topic := v_topics[((i - 1) % array_length(v_topics, 1)) + 1];
      INSERT INTO written_questions (
        skill_id, slug, title, prompt, guidance, reference_answer, rubric,
        difficulty, estimated_minutes
      ) VALUES (
        v_skill_id,
        format('%s-theory-%s', v_role.slug, lpad(i::text, 2, '0')),
        format('%s: %s', v_role.name, initcap(v_topic)),
        format('Explain how %s should be applied in a %s project. Include one concrete example, one trade-off, and how you would validate the result.', v_topic, v_role.name),
        'Structure your answer around the decision, implementation, trade-off, and evidence you would collect.',
        format('A strong answer defines %s in context, selects an appropriate approach, acknowledges limitations, handles edge cases, and validates the outcome with observable evidence.', v_topic),
        format('Accuracy of the %s explanation; completeness of the example and trade-off; clarity of the validation strategy.', v_topic),
        CASE WHEN i % 5 = 0 THEN 'hard'::question_difficulty WHEN i % 2 = 0 THEN 'medium'::question_difficulty ELSE 'easy'::question_difficulty END,
        CASE WHEN i % 5 = 0 THEN 12 WHEN i % 2 = 0 THEN 9 ELSE 6 END
      ) RETURNING id INTO v_written_id;
      INSERT INTO role_written_questions (role_id, question_id) VALUES (v_role.id, v_written_id);
    END LOOP;
  END LOOP;
END $$;
