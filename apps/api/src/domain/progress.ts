export type ProgressSummary = {
  completedAssessments: number;
  averagePercentage: number;
  bestPercentage: number;
  latestPercentage: number | null;
  changeFromPrevious: number | null;
};

export function buildProgressSummary(
  completedAssessments: number,
  averagePercentage: number,
  bestPercentage: number,
  recentPercentages: number[],
): ProgressSummary {
  const latestPercentage = recentPercentages[0] ?? null;
  const previousPercentage = recentPercentages[1];

  return {
    completedAssessments,
    averagePercentage,
    bestPercentage,
    latestPercentage,
    changeFromPrevious:
      latestPercentage !== null && previousPercentage !== undefined
        ? latestPercentage - previousPercentage
        : null,
  };
}
