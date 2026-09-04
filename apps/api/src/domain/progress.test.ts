import { describe, expect, it } from "vitest";
import { buildProgressSummary } from "./progress.js";

describe("buildProgressSummary", () => {
  it("reports the latest score and change from the previous attempt", () => {
    expect(buildProgressSummary(3, 68, 82, [74, 61])).toEqual({
      completedAssessments: 3,
      averagePercentage: 68,
      bestPercentage: 82,
      latestPercentage: 74,
      changeFromPrevious: 13,
    });
  });

  it("returns empty-state values when no assessment has been completed", () => {
    expect(buildProgressSummary(0, 0, 0, [])).toEqual({
      completedAssessments: 0,
      averagePercentage: 0,
      bestPercentage: 0,
      latestPercentage: null,
      changeFromPrevious: null,
    });
  });
});
