import { and, eq, sql } from "drizzle-orm";
import { assessmentSessions, profiles, roles, voiceInterviewSessions } from "../db/schema.js";
export class RoleNotFoundError extends Error {
    constructor() {
        super("The selected role is unavailable.");
        this.name = "RoleNotFoundError";
    }
}
export class LearnerRepository {
    db;
    constructor(db) {
        this.db = db;
    }
    async checkHealth() {
        await this.db.execute(sql `select 1`);
    }
    async getOnboarding(authUserId) {
        const [availableRoles, existingProfiles] = await Promise.all([
            this.db.select().from(roles).where(eq(roles.isActive, true)).orderBy(roles.name),
            this.db.select().from(profiles).where(eq(profiles.authUserId, authUserId)).limit(1),
        ]);
        return { roles: availableRoles, profile: existingProfiles[0] ?? null };
    }
    async saveProfile(authUserId, input) {
        const [targetRole] = await this.db.select({ id: roles.id }).from(roles)
            .where(and(eq(roles.id, input.targetRoleId), eq(roles.isActive, true))).limit(1);
        if (!targetRole)
            throw new RoleNotFoundError();
        const [existing] = await this.db.select({ targetRoleId: profiles.targetRoleId })
            .from(profiles).where(eq(profiles.authUserId, authUserId)).limit(1);
        const [profile] = await this.db.insert(profiles).values({ authUserId, ...input })
            .onConflictDoUpdate({
            target: profiles.authUserId,
            set: { ...input, onboardingCompletedAt: new Date(), updatedAt: new Date() },
        }).returning();
        if (existing && existing.targetRoleId !== input.targetRoleId) {
            await this.db.update(assessmentSessions).set({ status: "abandoned" }).where(and(eq(assessmentSessions.authUserId, authUserId), eq(assessmentSessions.status, "in_progress")));
            await this.db.update(voiceInterviewSessions).set({ status: "abandoned", completedAt: new Date() }).where(and(eq(voiceInterviewSessions.authUserId, authUserId), eq(voiceInterviewSessions.status, "in_progress")));
        }
        return profile;
    }
    async getDashboard(authUserId) {
        const [learner] = await this.db.select({
            displayName: profiles.displayName,
            experienceLevel: profiles.experienceLevel,
            primaryLanguage: profiles.primaryLanguage,
            weeklyGoalMinutes: profiles.weeklyGoalMinutes,
            roleName: roles.name,
        }).from(profiles).innerJoin(roles, eq(profiles.targetRoleId, roles.id))
            .where(eq(profiles.authUserId, authUserId)).limit(1);
        return learner ?? null;
    }
}
//# sourceMappingURL=learner-repository.js.map