import { describe, expect, it } from "vitest";
import { buildSkillProfile, type SkillEvidenceInput } from "./skill-profile.js";

const base: SkillEvidenceInput = {
  skillId: "skill-1",
  skillSlug: "programming",
  skillName: "Programming",
  roleWeight: 60,
  assessmentScores: [70, 50],
  codingProblems: [
    { problemId: "p1", percentage: 50, accepted: false },
    { problemId: "p1", percentage: 100, accepted: true },
  ],
  codingAttempts: 2,
  writtenScores: [{ questionId: "w1", score: 80 }],
};

describe("skill profile", () => {
  it("combines latest assessment and best practical evidence with fixed source weights", () => {
    const profile = buildSkillProfile([base]);
    expect(profile.skills[0]).toMatchObject({
      score: 81,
      level: "strong",
      confidence: "high",
      evidence: { assessmentScore: 70, codingScore: 100, codingProblemsSolved: 1, writtenScore: 80 },
    });
    expect(profile.summary).toMatchObject({ overallScore: 81, readiness: "Strong", measuredSkills: 1 });
  });

  it("does not turn missing evidence into a zero score", () => {
    const profile = buildSkillProfile([{ ...base, assessmentScores: [], codingProblems: [], codingAttempts: 0, writtenScores: [] }]);
    expect(profile.skills[0]).toMatchObject({ score: null, level: "no_evidence", confidence: "none" });
    expect(profile.summary).toMatchObject({ overallScore: null, readiness: "Not measured", measuredSkills: 0 });
  });

  it("weights the overall score by role importance", () => {
    const profile = buildSkillProfile([
      { ...base, assessmentScores: [90], codingProblems: [], codingAttempts: 0, writtenScores: [], roleWeight: 80 },
      { ...base, skillId: "skill-2", skillName: "SQL", skillSlug: "sql", assessmentScores: [50], codingProblems: [], codingAttempts: 0, writtenScores: [], roleWeight: 20 },
    ]);
    expect(profile.summary.overallScore).toBe(82);
    expect(profile.summary.prioritySkill).toBe("SQL");
  });
});
