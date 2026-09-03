import { z } from "zod";
export declare const programmingLanguages: readonly ["Python", "Java", "JavaScript", "TypeScript", "C++"];
export declare const onboardingSchema: z.ZodObject<{
    displayName: z.ZodString;
    experienceLevel: z.ZodEnum<{
        beginner: "beginner";
        intermediate: "intermediate";
        advanced: "advanced";
    }>;
    targetRoleId: z.ZodUUID;
    primaryLanguage: z.ZodEnum<{
        Python: "Python";
        Java: "Java";
        JavaScript: "JavaScript";
        TypeScript: "TypeScript";
        "C++": "C++";
    }>;
    weeklyGoalMinutes: z.ZodCoercedNumber<unknown>;
}, z.core.$strip>;
export type OnboardingInput = z.infer<typeof onboardingSchema>;
