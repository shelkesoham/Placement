import { z } from "zod";

export const experienceLevels = [
  { value: "beginner", label: "Beginner", hint: "I am learning the fundamentals" },
  {
    value: "intermediate",
    label: "Intermediate",
    hint: "I can solve basic problems independently",
  },
  {
    value: "advanced",
    label: "Advanced",
    hint: "I am preparing for demanding interviews",
  },
] as const;

export const programmingLanguages = [
  "Python",
  "Java",
  "JavaScript",
  "TypeScript",
  "C++",
] as const;

export const onboardingSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, "Enter at least 2 characters.")
    .max(120, "Name must be 120 characters or fewer."),
  experienceLevel: z.enum(["beginner", "intermediate", "advanced"]),
  targetRoleId: z.uuid("Select a valid target role."),
  primaryLanguage: z.enum(programmingLanguages),
  weeklyGoalMinutes: z.coerce
    .number()
    .int()
    .min(30, "Choose at least 30 minutes per week.")
    .max(2100, "Weekly goal cannot exceed 35 hours."),
});

export type OnboardingInput = z.infer<typeof onboardingSchema>;

export type OnboardingActionState = {
  status: "idle" | "error";
  message?: string;
  fieldErrors?: Partial<Record<keyof OnboardingInput, string[]>>;
};

export const initialOnboardingState: OnboardingActionState = {
  status: "idle",
};
