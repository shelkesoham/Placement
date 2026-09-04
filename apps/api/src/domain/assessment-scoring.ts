export type ScoredAnswer = {
  skillId: string;
  skillName: string;
  roleWeight: number;
  answered: boolean;
  correct: boolean;
};

export type SkillScore = {
  skillId: string;
  skillName: string;
  roleWeight: number;
  correctAnswers: number;
  totalQuestions: number;
  percentage: number;
};

export type RecommendationLevel = "focus" | "practice" | "maintain";

export type ScoringRecommendation = {
  skillId: string;
  skillName: string;
  priority: number;
  level: RecommendationLevel;
  title: string;
  description: string;
};

export type AssessmentScore = {
  correctAnswers: number;
  answeredQuestions: number;
  totalQuestions: number;
  percentage: number;
  skillScores: SkillScore[];
  recommendations: ScoringRecommendation[];
};

function percentage(correct: number, total: number): number {
  return total === 0 ? 0 : Math.round((correct / total) * 100);
}

function recommendationFor(score: SkillScore): Omit<ScoringRecommendation, "priority"> {
  if (score.percentage < 50) {
    return {
      skillId: score.skillId,
      skillName: score.skillName,
      level: "focus",
      title: `Rebuild ${score.skillName}`,
      description: `Review the core concepts in ${score.skillName}, then complete three focused practice sets before your next diagnostic.`,
    };
  }

  if (score.percentage < 75) {
    return {
      skillId: score.skillId,
      skillName: score.skillName,
      level: "practice",
      title: `Strengthen ${score.skillName}`,
      description: `Use timed practice to improve accuracy in ${score.skillName}, and review every missed question before trying again.`,
    };
  }

  return {
    skillId: score.skillId,
    skillName: score.skillName,
    level: "maintain",
    title: `Maintain ${score.skillName}`,
    description: `This is currently a strong area. Keep ${score.skillName} sharp with one mixed practice set each week.`,
  };
}

export function calculateAssessmentScore(answers: ScoredAnswer[]): AssessmentScore {
  const grouped = new Map<string, SkillScore>();

  for (const answer of answers) {
    const score = grouped.get(answer.skillId) ?? {
      skillId: answer.skillId,
      skillName: answer.skillName,
      roleWeight: answer.roleWeight,
      correctAnswers: 0,
      totalQuestions: 0,
      percentage: 0,
    };
    score.totalQuestions += 1;
    if (answer.correct) score.correctAnswers += 1;
    grouped.set(answer.skillId, score);
  }

  const skillScores = [...grouped.values()]
    .map((score) => ({
      ...score,
      percentage: percentage(score.correctAnswers, score.totalQuestions),
    }))
    .sort((left, right) => left.percentage - right.percentage || right.roleWeight - left.roleWeight);

  const correctAnswers = answers.filter((answer) => answer.correct).length;
  return {
    correctAnswers,
    answeredQuestions: answers.filter((answer) => answer.answered).length,
    totalQuestions: answers.length,
    percentage: percentage(correctAnswers, answers.length),
    skillScores,
    recommendations: skillScores.map((score, index) => ({
      ...recommendationFor(score),
      priority: index + 1,
    })),
  };
}
