import type { Database } from "../db/index.js";
import { profiles, roles } from "../db/schema.js";
import type { OnboardingInput } from "../domain/onboarding.js";
export type OnboardingData = {
    roles: Array<typeof roles.$inferSelect>;
    profile: typeof profiles.$inferSelect | null;
};
export type DashboardData = {
    displayName: string;
    experienceLevel: "beginner" | "intermediate" | "advanced";
    primaryLanguage: string;
    weeklyGoalMinutes: number;
    roleName: string;
} | null;
export interface LearnerDataStore {
    checkHealth(): Promise<void>;
    getOnboarding(authUserId: string): Promise<OnboardingData>;
    saveProfile(authUserId: string, input: OnboardingInput): Promise<unknown>;
    getDashboard(authUserId: string): Promise<DashboardData>;
}
export declare class RoleNotFoundError extends Error {
    constructor();
}
export declare class LearnerRepository implements LearnerDataStore {
    private readonly db;
    constructor(db: Database);
    checkHealth(): Promise<void>;
    getOnboarding(authUserId: string): Promise<OnboardingData>;
    saveProfile(authUserId: string, input: OnboardingInput): Promise<{
        displayName: string;
        experienceLevel: "beginner" | "intermediate" | "advanced";
        targetRoleId: string;
        primaryLanguage: string;
        weeklyGoalMinutes: number;
        createdAt: Date;
        updatedAt: Date;
        authUserId: string;
        onboardingCompletedAt: Date;
    } | undefined>;
    getDashboard(authUserId: string): Promise<DashboardData>;
}
