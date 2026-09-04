import { describe, expect, it } from "vitest";
import { calculateAssessmentScore, type ScoredAnswer } from "./assessment-scoring.js";

const answers: ScoredAnswer[] = [
  { skillId: "programming", skillName: "Programming", roleWeight: 35, answered: true, correct: true },
  { skillId: "programming", skillName: "Programming", roleWeight: 35, answered: true, correct: false },
  { skillId: "dsa", skillName: "DSA", roleWeight: 40, answered: true, correct: false },
  { skillId: "dsa", skillName: "DSA", roleWeight: 40, answered: false, correct: false },
];

describe("calculateAssessmentScore", () => {
  it("calculates overall and per-skill percentages", () => {
    const result = calculateAssessmentScore(answers);

    expect(result).toMatchObject({
      correctAnswers: 1,
      answeredQuestions: 3,
      totalQuestions: 4,
      percentage: 25,
    });
    expect(result.skillScores).toEqual([
      expect.objectContaining({ skillId: "dsa", percentage: 0, correctAnswers: 0 }),
      expect.objectContaining({ skillId: "programming", percentage: 50, correctAnswers: 1 }),
    ]);
  });

  it("prioritizes the weakest skill and assigns actionable levels", () => {
    const result = calculateAssessmentScore(answers);

    expect(result.recommendations[0]).toMatchObject({ skillId: "dsa", priority: 1, level: "focus" });
    expect(result.recommendations[1]).toMatchObject({ skillId: "programming", priority: 2, level: "practice" });
  });
});
