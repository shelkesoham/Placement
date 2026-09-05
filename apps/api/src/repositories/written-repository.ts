import { randomUUID } from "node:crypto";
import { and, desc, eq, sql } from "drizzle-orm";
import type { Database } from "../db/index.js";
import { profiles, roleWrittenQuestions, skills, writtenQuestions, writtenResponses } from "../db/schema.js";
import type { ModelEvaluation, WrittenEvaluator } from "../services/written-evaluator.js";

export class WrittenQuestionNotFoundError extends Error {
  constructor() { super("Written interview question not found."); this.name = "WrittenQuestionNotFoundError"; }
}
export class WrittenResponseNotFoundError extends Error {
  constructor() { super("Written response not found."); this.name = "WrittenResponseNotFoundError"; }
}

export type WrittenResponseView = {
  id:string; questionId:string; status:"pending"|"evaluated"|"failed"; answer:string;
  overallScore:number|null; accuracyScore:number|null; completenessScore:number|null; clarityScore:number|null;
  strengths:string[]; missingConcepts:string[]; feedback:string|null; improvedAnswer:string|null;
  recommendations:string[]; failureReason:string|null; createdAt:Date; evaluatedAt:Date|null;
};
export type WrittenQuestionListItem = {id:string;slug:string;title:string;prompt:string;guidance:string;difficulty:"easy"|"medium"|"hard";estimatedMinutes:number;skillName:string;latestScore:number|null;attemptCount:number};
export type WrittenQuestionView = WrittenQuestionListItem & {recentResponses:WrittenResponseView[]};
export type WrittenProgressView = {completedResponses:number;averageScore:number;bestScore:number;history:Array<WrittenResponseView & {questionTitle:string;questionSlug:string}>};

export interface WrittenDataStore {
  listQuestions(authUserId:string):Promise<WrittenQuestionListItem[]>;
  getQuestion(authUserId:string,slug:string):Promise<WrittenQuestionView>;
  evaluate(authUserId:string,input:{questionId:string;answer:string}):Promise<WrittenResponseView>;
  retry(authUserId:string,responseId:string):Promise<WrittenResponseView>;
  getProgress(authUserId:string):Promise<WrittenProgressView>;
}

export class WrittenRepository implements WrittenDataStore {
  constructor(private readonly db:Database,private readonly evaluator:WrittenEvaluator) {}

  async listQuestions(authUserId:string) {
    const rows=await this.db.select({id:writtenQuestions.id,slug:writtenQuestions.slug,title:writtenQuestions.title,prompt:writtenQuestions.prompt,guidance:writtenQuestions.guidance,difficulty:writtenQuestions.difficulty,estimatedMinutes:writtenQuestions.estimatedMinutes,skillName:skills.name})
      .from(writtenQuestions).innerJoin(skills,eq(writtenQuestions.skillId,skills.id))
      .innerJoin(roleWrittenQuestions,eq(roleWrittenQuestions.questionId,writtenQuestions.id))
      .innerJoin(profiles,and(eq(profiles.targetRoleId,roleWrittenQuestions.roleId),eq(profiles.authUserId,authUserId)))
      .where(eq(writtenQuestions.isActive,true)).orderBy(sql`random()`);
    return Promise.all(rows.map(async row=>{
      const [summary]=await this.db.select({attemptCount:sql<number>`count(*)::int`,latestScore:sql<number|null>`(array_agg(${writtenResponses.overallScore} order by ${writtenResponses.createdAt} desc) filter (where ${writtenResponses.status} = 'evaluated'))[1]`})
        .from(writtenResponses).where(and(eq(writtenResponses.authUserId,authUserId),eq(writtenResponses.questionId,row.id)));
      return {...row,attemptCount:Number(summary?.attemptCount??0),latestScore:summary?.latestScore??null};
    }));
  }

  async getQuestion(authUserId:string,slug:string) {
    const [question]=await this.db.select({id:writtenQuestions.id,slug:writtenQuestions.slug,title:writtenQuestions.title,prompt:writtenQuestions.prompt,guidance:writtenQuestions.guidance,difficulty:writtenQuestions.difficulty,estimatedMinutes:writtenQuestions.estimatedMinutes,skillName:skills.name})
      .from(writtenQuestions).innerJoin(skills,eq(writtenQuestions.skillId,skills.id)).where(eq(writtenQuestions.slug,slug)).limit(1);
    if(!question)throw new WrittenQuestionNotFoundError();
    if (!(await this.canAccessQuestion(authUserId, question.id))) throw new WrittenQuestionNotFoundError();
    const recent=await this.db.select().from(writtenResponses).where(and(eq(writtenResponses.authUserId,authUserId),eq(writtenResponses.questionId,question.id))).orderBy(desc(writtenResponses.createdAt)).limit(10);
    const views=recent.map(this.toView);
    return {...question,attemptCount:views.length,latestScore:views.find(item=>item.status==="evaluated")?.overallScore??null,recentResponses:views};
  }

  async evaluate(authUserId:string,input:{questionId:string;answer:string}) {
    const [question]=await this.db.select().from(writtenQuestions).where(eq(writtenQuestions.id,input.questionId)).limit(1);
    if(!question)throw new WrittenQuestionNotFoundError();
    if (!(await this.canAccessQuestion(authUserId, question.id, question))) throw new WrittenQuestionNotFoundError();
    const id=randomUUID();
    await this.db.insert(writtenResponses).values({id,authUserId,questionId:question.id,answer:input.answer});
    return this.runEvaluation(authUserId,id,question,input.answer);
  }

  async retry(authUserId:string,responseId:string) {
    const [row]=await this.db.select({response:writtenResponses,question:writtenQuestions}).from(writtenResponses).innerJoin(writtenQuestions,eq(writtenResponses.questionId,writtenQuestions.id)).where(and(eq(writtenResponses.id,responseId),eq(writtenResponses.authUserId,authUserId))).limit(1);
    if(!row)throw new WrittenResponseNotFoundError();
    await this.db.update(writtenResponses).set({status:"pending",failureReason:null}).where(eq(writtenResponses.id,responseId));
    return this.runEvaluation(authUserId,responseId,row.question,row.response.answer);
  }

  private async runEvaluation(authUserId:string,id:string,question:typeof writtenQuestions.$inferSelect,answer:string) {
    try {
      const result=await this.evaluator.evaluate({title:question.title,prompt:question.prompt,guidance:question.guidance,referenceAnswer:question.referenceAnswer,rubric:question.rubric,studentAnswer:answer});
      const overallScore=this.overall(result);
      await this.db.update(writtenResponses).set({status:"evaluated",overallScore,accuracyScore:result.accuracyScore,completenessScore:result.completenessScore,clarityScore:result.clarityScore,strengths:result.strengths,missingConcepts:result.missingConcepts,feedback:result.feedback,improvedAnswer:result.improvedAnswer,recommendations:result.recommendations,model:this.evaluator.model,failureReason:null,evaluatedAt:new Date()}).where(and(eq(writtenResponses.id,id),eq(writtenResponses.authUserId,authUserId)));
    } catch {
      await this.db.update(writtenResponses).set({status:"failed",failureReason:"AI evaluation is temporarily unavailable. Your answer was saved; retry when the evaluator is configured.",evaluatedAt:new Date()}).where(and(eq(writtenResponses.id,id),eq(writtenResponses.authUserId,authUserId)));
    }
    const [saved]=await this.db.select().from(writtenResponses).where(and(eq(writtenResponses.id,id),eq(writtenResponses.authUserId,authUserId))).limit(1);
    if(!saved)throw new WrittenResponseNotFoundError();
    return this.toView(saved);
  }

  async getProgress(authUserId:string) {
    const history=await this.db.select({response:writtenResponses,questionTitle:writtenQuestions.title,questionSlug:writtenQuestions.slug}).from(writtenResponses).innerJoin(writtenQuestions,eq(writtenResponses.questionId,writtenQuestions.id)).where(and(eq(writtenResponses.authUserId,authUserId),eq(writtenResponses.status,"evaluated"))).orderBy(desc(writtenResponses.createdAt)).limit(50);
    const scores=history.map(item=>item.response.overallScore).filter((score):score is number=>score!==null);
    return {completedResponses:scores.length,averageScore:scores.length?Math.round(scores.reduce((sum,value)=>sum+value,0)/scores.length):0,bestScore:scores.length?Math.max(...scores):0,history:history.map(item=>({...this.toView(item.response),questionTitle:item.questionTitle,questionSlug:item.questionSlug}))};
  }

  private overall(result:ModelEvaluation){return Math.round(result.accuracyScore*.4+result.completenessScore*.35+result.clarityScore*.25);}
  private async canAccessQuestion(authUserId:string,questionId:string,question?:typeof writtenQuestions.$inferSelect) {
    const row=question ?? (await this.db.select().from(writtenQuestions).where(eq(writtenQuestions.id,questionId)).limit(1))[0];
    if(!row)return false;
    if(row.source==="ai_generated"&&row.ownerAuthUserId===authUserId)return true;
    if(!row.isActive)return false;
    const [assigned]=await this.db.select({questionId:roleWrittenQuestions.questionId}).from(roleWrittenQuestions)
      .innerJoin(profiles,and(eq(profiles.targetRoleId,roleWrittenQuestions.roleId),eq(profiles.authUserId,authUserId)))
      .where(eq(roleWrittenQuestions.questionId,questionId)).limit(1);
    return Boolean(assigned);
  }
  private toView=(row:typeof writtenResponses.$inferSelect):WrittenResponseView=>({id:row.id,questionId:row.questionId,status:row.status,answer:row.answer,overallScore:row.overallScore,accuracyScore:row.accuracyScore,completenessScore:row.completenessScore,clarityScore:row.clarityScore,strengths:row.strengths??[],missingConcepts:row.missingConcepts??[],feedback:row.feedback,improvedAnswer:row.improvedAnswer,recommendations:row.recommendations??[],failureReason:row.failureReason,createdAt:row.createdAt,evaluatedAt:row.evaluatedAt});
}
