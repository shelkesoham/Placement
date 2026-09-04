export type QuestionCandidate = {
  id: string;
  skillId: string;
  weight: number;
};

type SkillBucket = {
  skillId: string;
  weight: number;
  questions: QuestionCandidate[];
  allocation: number;
  remainder: number;
};

function shuffle<T>(items: T[], random: () => number): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex]!, result[index]!];
  }
  return result;
}

export function selectQuestionIds(
  candidates: QuestionCandidate[],
  requestedCount: number,
  random: () => number = Math.random,
): string[] {
  const grouped = new Map<string, SkillBucket>();
  for (const candidate of candidates) {
    const bucket = grouped.get(candidate.skillId) ?? {
      skillId: candidate.skillId,
      weight: candidate.weight,
      questions: [],
      allocation: 0,
      remainder: 0,
    };
    bucket.questions.push(candidate);
    grouped.set(candidate.skillId, bucket);
  }

  const buckets = [...grouped.values()];
  const targetCount = Math.min(requestedCount, candidates.length);
  const totalWeight = buckets.reduce((sum, bucket) => sum + bucket.weight, 0);
  if (targetCount < 1 || totalWeight < 1) return [];

  for (const bucket of buckets) {
    const exact = (bucket.weight / totalWeight) * targetCount;
    bucket.allocation = Math.min(Math.floor(exact), bucket.questions.length);
    bucket.remainder = exact - Math.floor(exact);
  }

  let allocated = buckets.reduce((sum, bucket) => sum + bucket.allocation, 0);
  const distributionOrder = [...buckets].sort(
    (left, right) => right.remainder - left.remainder || right.weight - left.weight,
  );

  while (allocated < targetCount) {
    const available = distributionOrder.find(
      (bucket) => bucket.allocation < bucket.questions.length,
    );
    if (!available) break;
    available.allocation += 1;
    allocated += 1;
    distributionOrder.push(distributionOrder.shift()!);
  }

  const selected = buckets.flatMap((bucket) =>
    shuffle(bucket.questions, random).slice(0, bucket.allocation),
  );
  return shuffle(selected, random).map((question) => question.id);
}
