import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import type { Database } from "../db/index.js";
import {
  codingProblems, codingProblemStarters, codingSubmissionCases,
  codingSubmissions, codingTestCases, profiles, roleCodingProblems, skills,
} from "../db/schema.js";
import { Judge0UnavailableError, type Judge0Gateway } from "../services/judge0-client.js";

export const codingLanguages = ["python", "javascript", "java", "cpp"] as const;
export type CodingLanguage = typeof codingLanguages[number];
const languageIds: Record<CodingLanguage, number> = { python: 92, javascript: 97, java: 91, cpp: 105 };
const terminalStatuses = new Set(["accepted", "wrong_answer", "compilation_error", "runtime_error", "time_limit_exceeded", "internal_error"]);

export class CodingProblemNotFoundError extends Error {
  constructor(message = "Coding problem not found.") { super(message); this.name = "CodingProblemNotFoundError"; }
}
export class CodingSubmissionNotFoundError extends Error {
  constructor() { super("Coding submission not found."); this.name = "CodingSubmissionNotFoundError"; }
}

export type CodingProblemListItem = { id: string; slug: string; title: string; summary: string; difficulty: "easy"|"medium"|"hard"; skillName: string; latestStatus: string|null };
export type CodingProblemView = CodingProblemListItem & { statement: string; inputFormat: string; outputFormat: string; constraints: string; samples: Array<{input:string;expectedOutput:string}>; starters: Record<string,string>; recentSubmissions: CodingSubmissionView[] };
export type CodingSubmissionView = { id:string; problemId:string; language:string; status:string; passedTests:number; totalTests:number; time:string|null; memory:number|null; errorOutput:string|null; createdAt:Date; completedAt:Date|null };

export interface CodingDataStore {
  listProblems(authUserId: string): Promise<CodingProblemListItem[]>;
  getProblem(authUserId: string, slug: string): Promise<CodingProblemView>;
  createSubmission(authUserId: string, input: {problemId:string; language:CodingLanguage; sourceCode:string}): Promise<CodingSubmissionView>;
  getSubmission(authUserId: string, id: string): Promise<CodingSubmissionView>;
}

export class CodingRepository implements CodingDataStore {
  constructor(private readonly db: Database, private readonly judge0: Judge0Gateway) {}

  async listProblems(authUserId: string) {
    const rows = await this.db.select({ id:codingProblems.id, slug:codingProblems.slug, title:codingProblems.title, summary:codingProblems.summary, difficulty:codingProblems.difficulty, skillName:skills.name })
      .from(codingProblems).innerJoin(skills, eq(codingProblems.skillId, skills.id))
      .innerJoin(roleCodingProblems, eq(roleCodingProblems.problemId, codingProblems.id))
      .innerJoin(profiles, and(eq(profiles.targetRoleId, roleCodingProblems.roleId), eq(profiles.authUserId, authUserId)))
      .where(eq(codingProblems.isActive, true)).orderBy(sql`random()`);
    return Promise.all(rows.map(async row => {
      const [latest] = await this.db.select({status:codingSubmissions.status}).from(codingSubmissions)
        .where(and(eq(codingSubmissions.authUserId, authUserId), eq(codingSubmissions.problemId, row.id)))
        .orderBy(desc(codingSubmissions.createdAt)).limit(1);
      return {...row, latestStatus: latest?.status ?? null};
    }));
  }

  async getProblem(authUserId: string, slug: string) {
    const [problem] = await this.db.select({ id:codingProblems.id, slug:codingProblems.slug, title:codingProblems.title, summary:codingProblems.summary, statement:codingProblems.statement, inputFormat:codingProblems.inputFormat, outputFormat:codingProblems.outputFormat, constraints:codingProblems.constraints, difficulty:codingProblems.difficulty, skillName:skills.name })
      .from(codingProblems).innerJoin(skills, eq(codingProblems.skillId, skills.id))
      .innerJoin(roleCodingProblems, eq(roleCodingProblems.problemId, codingProblems.id))
      .innerJoin(profiles, and(eq(profiles.targetRoleId, roleCodingProblems.roleId), eq(profiles.authUserId, authUserId)))
      .where(and(eq(codingProblems.slug,slug), eq(codingProblems.isActive,true))).limit(1);
    if (!problem) throw new CodingProblemNotFoundError();
    const [samples, starters, recent] = await Promise.all([
      this.db.select({input:codingTestCases.input, expectedOutput:codingTestCases.expectedOutput}).from(codingTestCases).where(and(eq(codingTestCases.problemId,problem.id),eq(codingTestCases.isSample,true))).orderBy(asc(codingTestCases.position)),
      this.db.select({language:codingProblemStarters.language,sourceCode:codingProblemStarters.sourceCode}).from(codingProblemStarters).where(eq(codingProblemStarters.problemId,problem.id)),
      this.db.select().from(codingSubmissions).where(and(eq(codingSubmissions.problemId,problem.id),eq(codingSubmissions.authUserId,authUserId))).orderBy(desc(codingSubmissions.createdAt)).limit(10),
    ]);
    return {...problem, latestStatus: recent[0]?.status ?? null, samples, starters:Object.fromEntries(starters.map(s=>[s.language,s.sourceCode])), recentSubmissions:recent.map(this.toView)};
  }

  async createSubmission(authUserId: string, input: {problemId:string;language:CodingLanguage;sourceCode:string}) {
    const [problem] = await this.db.select({id:codingProblems.id}).from(codingProblems)
      .innerJoin(roleCodingProblems, eq(roleCodingProblems.problemId, codingProblems.id))
      .innerJoin(profiles, and(eq(profiles.targetRoleId, roleCodingProblems.roleId), eq(profiles.authUserId, authUserId)))
      .where(and(eq(codingProblems.id,input.problemId),eq(codingProblems.isActive,true))).limit(1);
    if (!problem) throw new CodingProblemNotFoundError();
    const tests = await this.db.select().from(codingTestCases).where(eq(codingTestCases.problemId,input.problemId)).orderBy(asc(codingTestCases.position));
    if (!tests.length) throw new CodingProblemNotFoundError("This problem has no tests configured.");
    const id = randomUUID();
    await this.db.insert(codingSubmissions).values({...input,id,authUserId,totalTests:tests.length});
    try {
      const tokens = await this.judge0.submitBatch(tests.map(test=>({sourceCode:input.sourceCode,languageId:languageIds[input.language],stdin:test.input,expectedOutput:test.expectedOutput})));
      await this.db.insert(codingSubmissionCases).values(tests.map((test,index)=>({submissionId:id,testCaseId:test.id,judgeToken:tokens[index]!})));
    } catch (error) {
      await this.db.update(codingSubmissions).set({status:"internal_error",errorOutput:"The code runner is temporarily unavailable.",completedAt:new Date()}).where(eq(codingSubmissions.id,id));
      if (error instanceof Judge0UnavailableError) throw error;
      throw error;
    }
    return this.getSubmission(authUserId,id);
  }

  async getSubmission(authUserId: string, id: string) {
    let [submission] = await this.db.select().from(codingSubmissions).where(and(eq(codingSubmissions.id,id),eq(codingSubmissions.authUserId,authUserId))).limit(1);
    if (!submission) throw new CodingSubmissionNotFoundError();
    if (terminalStatuses.has(submission.status)) return this.toView(submission);
    const cases = await this.db.select().from(codingSubmissionCases).where(eq(codingSubmissionCases.submissionId,id));
    if (!cases.length) return this.toView(submission);
    const results = await this.judge0.getBatch(cases.map(item=>item.judgeToken));
    for (const result of results) {
      await this.db.update(codingSubmissionCases).set({statusId:result.status.id,status:result.status.description,time:result.time,memory:result.memory,stdout:result.stdout,stderr:result.stderr,compileOutput:result.compile_output,message:result.message,completedAt:result.status.id>2?new Date():null}).where(eq(codingSubmissionCases.judgeToken,result.token));
    }
    const pending = results.some(result=>result.status.id<=2);
    const passed = results.filter(result=>result.status.id===3).length;
    const failed = results.find(result=>result.status.id>3);
    const status = pending ? "processing" : passed===results.length ? "accepted" : this.mapStatus(failed?.status.id);
    const times = results.map(r=>Number(r.time)).filter(Number.isFinite);
    const memory = results.map(r=>r.memory ?? 0);
    await this.db.update(codingSubmissions).set({status,passedTests:passed,time:times.length?String(Math.max(...times)):null,memory:memory.length?Math.max(...memory):null,errorOutput:failed ? failed.compile_output||failed.stderr||failed.message||failed.status.description:null,completedAt:pending?null:new Date()}).where(eq(codingSubmissions.id,id));
    [submission] = await this.db.select().from(codingSubmissions).where(eq(codingSubmissions.id,id)).limit(1);
    return this.toView(submission!);
  }

  private mapStatus(id?:number) { if(id===4)return "wrong_answer"; if(id===5)return "time_limit_exceeded"; if(id===6)return "compilation_error"; if(id && id>=7&&id<=12)return "runtime_error"; return "internal_error"; }
  private toView = (row: typeof codingSubmissions.$inferSelect): CodingSubmissionView => ({id:row.id,problemId:row.problemId,language:row.language,status:row.status,passedTests:row.passedTests,totalTests:row.totalTests,time:row.time,memory:row.memory,errorOutput:row.errorOutput,createdAt:row.createdAt,completedAt:row.completedAt});
}
