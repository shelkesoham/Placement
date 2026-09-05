export type SkillEvidenceInput = {
  skillId: string;
  skillSlug: string;
  skillName: string;
  roleWeight: number;
  assessmentScores: number[];
  codingProblems: Array<{ problemId: string; percentage: number; accepted: boolean }>;
  codingAttempts: number;
  writtenScores: Array<{ questionId: string; score: number }>;
};

export type SkillProfileItem = {
  skillId: string;
  skillSlug: string;
  skillName: string;
  roleWeight: number;
  score: number | null;
  level: "no_evidence" | "foundation" | "developing" | "ready" | "strong";
  confidence: "none" | "low" | "medium" | "high";
  evidence: {
    assessmentScore: number | null;
    assessmentAttempts: number;
    codingScore: number | null;
    codingAttempts: number;
    codingProblemsAttempted: number;
    codingProblemsSolved: number;
    writtenScore: number | null;
    writtenResponses: number;
  };
  nextAction: string;
};

export type SkillProfileSummary = {
  overallScore: number | null;
  readiness: "Not measured" | "Foundation" | "Developing" | "Interview ready" | "Strong";
  measuredSkills: number;
  totalSkills: number;
  strongestSkill: string | null;
  prioritySkill: string | null;
};

function average(values: number[]): number | null {
  if (!values.length) return null;
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
}

function scoreLevel(score: number | null): SkillProfileItem["level"] {
  if (score === null) return "no_evidence";
  if (score < 40) return "foundation";
  if (score < 65) return "developing";
  if (score < 80) return "ready";
  return "strong";
}

function readiness(score: number | null): SkillProfileSummary["readiness"] {
  const level = scoreLevel(score);
  if (level === "no_evidence") return "Not measured";
  if (level === "foundation") return "Foundation";
  if (level === "developing") return "Developing";
  if (level === "ready") return "Interview ready";
  return "Strong";
}

function latestPerItem(items: Array<{ id: string; score: number }>): number[] {
  const latest = new Map<string, number>();
  for (const item of items) {
    if (!latest.has(item.id)) latest.set(item.id, item.score);
  }
  return [...latest.values()];
}

function nextAction(item: Omit<SkillProfileItem, "nextAction">): string {
  if (item.score === null) return `Complete an assessment section for ${item.skillName} to establish a baseline.`;
  if (item.evidence.codingProblemsAttempted === 0) return `Solve a coding problem that uses ${item.skillName} to add practical evidence.`;
  if (item.evidence.writtenResponses === 0) return `Explain one ${item.skillName} concept in the written practice area.`;
  if (item.score < 65) return `Review your lowest-scoring ${item.skillName} attempt, then practise it again.`;
  return `Keep ${item.skillName} fresh with one new practice attempt this week.`;
}

export function buildSkillProfile(inputs: SkillEvidenceInput[]): {
  summary: SkillProfileSummary;
  skills: SkillProfileItem[];
} {
  const skills = inputs.map((input) => {
    const assessmentScore = input.assessmentScores[0] ?? null;
    const codingByProblem = new Map<string, { percentage: number; accepted: boolean }>();
    for (const attempt of input.codingProblems) {
      const current = codingByProblem.get(attempt.problemId);
      if (!current || attempt.percentage > current.percentage) codingByProblem.set(attempt.problemId, attempt);
    }
    const codingScore = average([...codingByProblem.values()].map((item) => item.percentage));
    const writtenScore = average(latestPerItem(input.writtenScores.map((item) => ({ id: item.questionId, score: item.score }))));
    const sources = [
      assessmentScore === null ? null : { score: assessmentScore, weight: 50 },
      codingScore === null ? null : { score: codingScore, weight: 30 },
      writtenScore === null ? null : { score: writtenScore, weight: 20 },
    ].filter((source): source is { score: number; weight: number } => source !== null);
    const sourceWeight = sources.reduce((sum, source) => sum + source.weight, 0);
    const score = sourceWeight
      ? Math.round(sources.reduce((sum, source) => sum + source.score * source.weight, 0) / sourceWeight)
      : null;
    const sourceCount = sources.length;
    const evidenceCount = input.assessmentScores.length + input.codingAttempts + input.writtenScores.length;
    const base = {
      skillId: input.skillId,
      skillSlug: input.skillSlug,
      skillName: input.skillName,
      roleWeight: input.roleWeight,
      score,
      level: scoreLevel(score),
      confidence: sourceCount === 3 && evidenceCount >= 5 ? "high" as const
        : sourceCount >= 2 ? "medium" as const
          : sourceCount === 1 ? "low" as const
            : "none" as const,
      evidence: {
        assessmentScore,
        assessmentAttempts: input.assessmentScores.length,
        codingScore,
        codingAttempts: input.codingAttempts,
        codingProblemsAttempted: codingByProblem.size,
        codingProblemsSolved: [...codingByProblem.values()].filter((item) => item.accepted).length,
        writtenScore,
        writtenResponses: input.writtenScores.length,
      },
    };
    return { ...base, nextAction: nextAction(base) };
  }).sort((a, b) => b.roleWeight - a.roleWeight || a.skillName.localeCompare(b.skillName));

  const measured = skills.filter((skill) => skill.score !== null);
  const measuredWeight = measured.reduce((sum, skill) => sum + skill.roleWeight, 0);
  const overallScore = measuredWeight
    ? Math.round(measured.reduce((sum, skill) => sum + skill.score! * skill.roleWeight, 0) / measuredWeight)
    : null;
  const ranked = [...measured].sort((a, b) => b.score! - a.score!);

  return {
    summary: {
      overallScore,
      readiness: readiness(overallScore),
      measuredSkills: measured.length,
      totalSkills: skills.length,
      strongestSkill: ranked[0]?.skillName ?? null,
      prioritySkill: ranked.at(-1)?.skillName ?? skills[0]?.skillName ?? null,
    },
    skills,
  };
}
