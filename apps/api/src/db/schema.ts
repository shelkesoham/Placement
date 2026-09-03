import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const experienceLevel = pgEnum("experience_level", ["beginner", "intermediate", "advanced"]);

export const roles = pgTable("roles", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: varchar("slug", { length: 80 }).notNull(),
  name: varchar("name", { length: 120 }).notNull(),
  description: text("description").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [uniqueIndex("roles_slug_unique").on(table.slug)]);

export const skills = pgTable("skills", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: varchar("slug", { length: 80 }).notNull(),
  name: varchar("name", { length: 120 }).notNull(),
  description: text("description").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [uniqueIndex("skills_slug_unique").on(table.slug)]);

export const roleSkills = pgTable("role_skills", {
  roleId: uuid("role_id").notNull().references(() => roles.id, { onDelete: "cascade" }),
  skillId: uuid("skill_id").notNull().references(() => skills.id, { onDelete: "cascade" }),
  weight: integer("weight").notNull(),
}, (table) => [
  primaryKey({ columns: [table.roleId, table.skillId] }),
  check("role_skill_weight_range", sql`${table.weight} between 1 and 100`),
]);

export const profiles = pgTable("profiles", {
  authUserId: text("auth_user_id").primaryKey(),
  displayName: varchar("display_name", { length: 120 }).notNull(),
  experienceLevel: experienceLevel("experience_level").notNull(),
  targetRoleId: uuid("target_role_id").notNull().references(() => roles.id, { onDelete: "restrict" }),
  primaryLanguage: varchar("primary_language", { length: 40 }).notNull(),
  weeklyGoalMinutes: integer("weekly_goal_minutes").notNull(),
  onboardingCompletedAt: timestamp("onboarding_completed_at", { withTimezone: true }).notNull().defaultNow(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  check("profiles_weekly_goal_range", sql`${table.weeklyGoalMinutes} between 30 and 2100`),
]);

export type Profile = typeof profiles.$inferSelect;
export type Role = typeof roles.$inferSelect;
