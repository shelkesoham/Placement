import { describe, expect, it } from "vitest";
import { onboardingSchema } from "./onboarding";

const validInput = {
  displayName: "Aarav Sharma",
  experienceLevel: "beginner",
  targetRoleId: "00000000-0000-4000-8000-000000000001",
  primaryLanguage: "Python",
  weeklyGoalMinutes: "180",
};

describe("onboardingSchema", () => {
  it("accepts and normalizes a complete learner profile", () => {
    const result = onboardingSchema.parse(validInput);

    expect(result.displayName).toBe("Aarav Sharma");
    expect(result.weeklyGoalMinutes).toBe(180);
  });

  it("rejects an unrealistic weekly goal", () => {
    const result = onboardingSchema.safeParse({
      ...validInput,
      weeklyGoalMinutes: "4000",
    });

    expect(result.success).toBe(false);
  });

  it("rejects an unsupported programming language", () => {
    const result = onboardingSchema.safeParse({
      ...validInput,
      primaryLanguage: "Cobol",
    });

    expect(result.success).toBe(false);
  });
});
