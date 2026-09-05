import { and, desc, eq, isNotNull } from "drizzle-orm";
import type { Database } from "../db/index.js";
import {
  assessmentResults,
  assessmentSkillScores,
  codingProblems,
  codingSubmissions,
  profiles,
  roles,
  roleSkills,
  skills,
  writtenQuestions,
  writtenResponses,
} from "../db/schema.js";
import { buildSkillProfile, type SkillProfileItem, type SkillProfileSummary } from "../domain/skill-profile.js";

export type SkillProfileView = {
  roleName: string;
  summary: SkillProfileSummary;
  skills: SkillProfileItem[];
};

export interface SkillProfileDataStore {
  getProfile(authUserId: string): Promise<SkillProfileView | null>;
}

export class SkillProfileRepository implements SkillProfileDataStore {
  constructor(private readonly db: Database) {}

  async getProfile(authUserId: string): Promise<SkillProfileView | null> {
    const catalog = await this.db.select({
      skillId: skills.id,
      skillSlug: skills.slug,
      skillName: skills.name,
      roleWeight: roleSkills.weight,
      roleName: roles.name,
    }).from(profiles)
      .innerJoin(roles, eq(profiles.targetRoleId, roles.id))
      .innerJoin(roleSkills, eq(roleSkills.roleId, roles.id))
      .innerJoin(skills, eq(roleSkills.skillId, skills.id))
      .where(eq(profiles.authUserId, authUserId));
    if (!catalog.length) return null;

    const [assessmentRows, codingRows, writtenRows] = await Promise.all([
      this.db.select({ skillId: assessmentSkillScores.skillId, percentage: assessmentSkillScores.percentage })
        .from(assessmentSkillScores)
        .innerJoin(assessmentResults, eq(assessmentSkillScores.sessionId, assessmentResults.sessionId))
        .where(eq(assessmentResults.authUserId, authUserId))
        .orderBy(desc(assessmentResults.generatedAt)),
      this.db.select({
        skillId: codingProblems.skillId,
        problemId: codingProblems.id,
        passedTests: codingSubmissions.passedTests,
        totalTests: codingSubmissions.totalTests,
        status: codingSubmissions.status,
      }).from(codingSubmissions)
        .innerJoin(codingProblems, eq(codingSubmissions.problemId, codingProblems.id))
        .where(eq(codingSubmissions.authUserId, authUserId))
        .orderBy(desc(codingSubmissions.createdAt)),
      this.db.select({
        skillId: writtenQuestions.skillId,
        questionId: writtenQuestions.id,
        score: writtenResponses.overallScore,
      }).from(writtenResponses)
        .innerJoin(writtenQuestions, eq(writtenResponses.questionId, writtenQuestions.id))
        .where(and(
          eq(writtenResponses.authUserId, authUserId),
          eq(writtenResponses.status, "evaluated"),
          isNotNull(writtenResponses.overallScore),
        ))
        .orderBy(desc(writtenResponses.createdAt)),
    ]);

    const profile = buildSkillProfile(catalog.map((skill) => ({
      skillId: skill.skillId,
      skillSlug: skill.skillSlug,
      skillName: skill.skillName,
      roleWeight: skill.roleWeight,
      assessmentScores: assessmentRows.filter((row) => row.skillId === skill.skillId).map((row) => row.percentage),
      codingProblems: codingRows.filter((row) => row.skillId === skill.skillId).map((row) => ({
        problemId: row.problemId,
        percentage: Math.round((row.passedTests / row.totalTests) * 100),
        accepted: row.status === "accepted",
      })),
      codingAttempts: codingRows.filter((row) => row.skillId === skill.skillId).length,
      writtenScores: writtenRows.filter((row) => row.skillId === skill.skillId).map((row) => ({
        questionId: row.questionId,
        score: row.score!,
      })),
    })));

    return { roleName: catalog[0]!.roleName, ...profile };
  }
}
