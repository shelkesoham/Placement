import { z } from "zod";

export const programmingLanguages = ["Python", "Java", "JavaScript", "TypeScript", "C++"] as const;

export const onboardingSchema = z.object({
  displayName: z.string().trim().min(2).max(120),
  experienceLevel: z.enum(["beginner", "intermediate", "advanced"]),
  targetRoleId: z.uuid(),
  primaryLanguage: z.enum(programmingLanguages),
  weeklyGoalMinutes: z.coerce.number().int().min(30).max(2100),
});

export type OnboardingInput = z.infer<typeof onboardingSchema>;
