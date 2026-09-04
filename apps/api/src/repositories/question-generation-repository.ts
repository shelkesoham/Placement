import { randomUUID } from "node:crypto";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import type { Database } from "../db/index.js";
import { assessmentResults,assessmentSkillScores,profiles,questionGenerations,questionOptions,questions,roles,roleSkills,skills,writtenQuestions } from "../db/schema.js";
import type { QuestionGenerator } from "../services/question-generator.js";

export class GenerationProfileRequiredError extends Error {constructor(){super("Complete onboarding before generating questions.");this.name="GenerationProfileRequiredError";}}
export class GenerationSkillNotAllowedError extends Error {constructor(){super("Choose a skill from your target role.");this.name="GenerationSkillNotAllowedError";}}
export class GeneratedQuestionNotFoundError extends Error {constructor(){super("Generated question not found.");this.name="GeneratedQuestionNotFoundError";}}
export class GenerationLimitExceededError extends Error {constructor(){super("You have reached the 20-question daily generation limit.");this.name="GenerationLimitExceededError";}}

export type GenerationOptions={targetRole:string;experienceLevel:string;skills:Array<{id:string;name:string;description:string}>};
export type SafeGeneratedQuestion={type:"single_choice";id:string;prompt:string;options:Array<{id:string;text:string}>}|{type:"written";id:string;slug:string;title:string;prompt:string;guidance:string;estimatedMinutes:number};
export type GenerationView={id:string;type:"single_choice"|"written";difficulty:"easy"|"medium"|"hard";focus:string|null;status:"pending"|"completed"|"failed";skillName:string;failureReason:string|null;answerCorrect:boolean|null;createdAt:Date;completedAt:Date|null;question:SafeGeneratedQuestion|null};
export type GeneratedMcqResult={correct:boolean;selectedOptionId:string;correctOptionId:string;explanation:string};

export interface QuestionGenerationDataStore {
  getOptions(authUserId:string):Promise<GenerationOptions>;
  generate(authUserId:string,input:{skillId:string;type:"single_choice"|"written";difficulty:"easy"|"medium"|"hard";focus?:string}):Promise<GenerationView>;
  getHistory(authUserId:string):Promise<GenerationView[]>;
  answerMcq(authUserId:string,questionId:string,optionId:string):Promise<GeneratedMcqResult>;
}

export class QuestionGenerationRepository implements QuestionGenerationDataStore {
  constructor(private readonly db:Database,private readonly generator:QuestionGenerator){}

  async getOptions(authUserId:string){
    const rows=await this.db.select({targetRole:roles.name,experienceLevel:profiles.experienceLevel,skillId:skills.id,skillName:skills.name,skillDescription:skills.description}).from(profiles).innerJoin(roles,eq(profiles.targetRoleId,roles.id)).innerJoin(roleSkills,eq(roleSkills.roleId,roles.id)).innerJoin(skills,eq(roleSkills.skillId,skills.id)).where(eq(profiles.authUserId,authUserId)).orderBy(desc(roleSkills.weight));
    if(!rows.length)throw new GenerationProfileRequiredError();
    return {targetRole:rows[0]!.targetRole,experienceLevel:rows[0]!.experienceLevel,skills:rows.map(row=>({id:row.skillId,name:row.skillName,description:row.skillDescription}))};
  }

  async generate(authUserId:string,input:{skillId:string;type:"single_choice"|"written";difficulty:"easy"|"medium"|"hard";focus?:string}){
    const [usage]=await this.db.select({count:sql<number>`count(*)::int`}).from(questionGenerations).where(and(eq(questionGenerations.authUserId,authUserId),gte(questionGenerations.createdAt,new Date(Date.now()-24*60*60*1000))));
    if(Number(usage?.count??0)>=20)throw new GenerationLimitExceededError();
    const options=await this.getOptions(authUserId);const skill=options.skills.find(item=>item.id===input.skillId);if(!skill)throw new GenerationSkillNotAllowedError();
    const id=randomUUID();const focus=input.focus?.trim()||null;
    await this.db.insert(questionGenerations).values({id,authUserId,skillId:input.skillId,type:input.type,difficulty:input.difficulty,focus});
    try{
      const [latestResult]=await this.db.select({sessionId:assessmentResults.sessionId}).from(assessmentResults).where(eq(assessmentResults.authUserId,authUserId)).orderBy(desc(assessmentResults.generatedAt)).limit(1);
      let latestSkillScore:number|null=null;
      if(latestResult){const [score]=await this.db.select({percentage:assessmentSkillScores.percentage}).from(assessmentSkillScores).where(and(eq(assessmentSkillScores.sessionId,latestResult.sessionId),eq(assessmentSkillScores.skillId,input.skillId))).limit(1);latestSkillScore=score?.percentage??null;}
      const [mcqPrompts,writtenPrompts]=await Promise.all([
        this.db.select({prompt:questions.prompt}).from(questions).where(eq(questions.skillId,input.skillId)).orderBy(desc(questions.createdAt)).limit(15),
        this.db.select({prompt:writtenQuestions.prompt}).from(writtenQuestions).where(eq(writtenQuestions.skillId,input.skillId)).orderBy(desc(writtenQuestions.createdAt)).limit(15),
      ]);
      const avoidPrompts=[...mcqPrompts,...writtenPrompts].map(item=>item.prompt);
      const generated=await this.generator.generate({type:input.type,difficulty:input.difficulty,targetRole:options.targetRole,experienceLevel:options.experienceLevel,skillName:skill.name,skillDescription:skill.description,latestSkillScore,focus,avoidPrompts});
      if(avoidPrompts.some(prompt=>this.normalize(prompt)===this.normalize(generated.prompt)))throw new Error("Duplicate generated question");
      const questionId=randomUUID();
      if(generated.type==="single_choice"){
        await this.db.insert(questions).values({id:questionId,skillId:input.skillId,prompt:generated.prompt,difficulty:input.difficulty,source:"ai_generated",reviewStatus:"pending_review",ownerAuthUserId:authUserId,generatedByModel:this.generator.model,promptVersion:"v1",explanation:generated.explanation,isActive:false});
        await this.db.insert(questionOptions).values(generated.options.map((text,index)=>({questionId,text,position:index+1,isCorrect:index===generated.correctIndex})));
      }else{
        await this.db.insert(writtenQuestions).values({id:questionId,skillId:input.skillId,slug:`ai-${id}`,title:generated.title,prompt:generated.prompt,guidance:generated.guidance,referenceAnswer:generated.referenceAnswer,rubric:generated.rubric,difficulty:input.difficulty,estimatedMinutes:generated.estimatedMinutes,source:"ai_generated",reviewStatus:"pending_review",ownerAuthUserId:authUserId,generatedByModel:this.generator.model,promptVersion:"v1",isActive:false});
      }
      await this.db.update(questionGenerations).set({status:"completed",generatedQuestionId:questionId,model:this.generator.model,completedAt:new Date()}).where(eq(questionGenerations.id,id));
    }catch{
      await this.db.update(questionGenerations).set({status:"failed",model:this.generator.model,failureReason:"Question generation is temporarily unavailable. No AI question was published.",completedAt:new Date()}).where(eq(questionGenerations.id,id));
    }
    return this.getById(authUserId,id);
  }

  async getHistory(authUserId:string){const rows=await this.db.select({generation:questionGenerations,skillName:skills.name}).from(questionGenerations).innerJoin(skills,eq(questionGenerations.skillId,skills.id)).where(eq(questionGenerations.authUserId,authUserId)).orderBy(desc(questionGenerations.createdAt)).limit(20);return Promise.all(rows.map(row=>this.hydrate(row.generation,row.skillName)));}

  async answerMcq(authUserId:string,questionId:string,optionId:string){
    const [row]=await this.db.select({generationId:questionGenerations.id,selectedOptionId:questionGenerations.selectedOptionId,isCorrect:questionGenerations.isCorrect,explanation:questions.explanation}).from(questionGenerations).innerJoin(questions,and(eq(questionGenerations.generatedQuestionId,questions.id),eq(questionGenerations.authUserId,authUserId))).where(and(eq(questions.id,questionId),eq(questionGenerations.type,"single_choice"),eq(questionGenerations.status,"completed"))).limit(1);
    if(!row)throw new GeneratedQuestionNotFoundError();
    const options=await this.db.select({id:questionOptions.id,isCorrect:questionOptions.isCorrect}).from(questionOptions).where(eq(questionOptions.questionId,questionId));const selected=options.find(item=>item.id===optionId);const correct=options.find(item=>item.isCorrect);
    if(!correct)throw new GeneratedQuestionNotFoundError();if(row.selectedOptionId)return {correct:row.isCorrect===true,selectedOptionId:row.selectedOptionId,correctOptionId:correct.id,explanation:row.explanation};if(!selected)throw new GeneratedQuestionNotFoundError();await this.db.update(questionGenerations).set({selectedOptionId:optionId,isCorrect:selected.isCorrect,answeredAt:new Date()}).where(and(eq(questionGenerations.id,row.generationId),eq(questionGenerations.authUserId,authUserId)));return {correct:selected.isCorrect,selectedOptionId:optionId,correctOptionId:correct.id,explanation:row.explanation};
  }

  private async getById(authUserId:string,id:string){const [row]=await this.db.select({generation:questionGenerations,skillName:skills.name}).from(questionGenerations).innerJoin(skills,eq(questionGenerations.skillId,skills.id)).where(and(eq(questionGenerations.id,id),eq(questionGenerations.authUserId,authUserId))).limit(1);if(!row)throw new GeneratedQuestionNotFoundError();return this.hydrate(row.generation,row.skillName);}
  private async hydrate(generation:typeof questionGenerations.$inferSelect,skillName:string):Promise<GenerationView>{let question:SafeGeneratedQuestion|null=null;if(generation.generatedQuestionId&&generation.status==="completed"){if(generation.type==="single_choice"){const [base,options]=await Promise.all([this.db.select({id:questions.id,prompt:questions.prompt}).from(questions).where(eq(questions.id,generation.generatedQuestionId)).limit(1),this.db.select({id:questionOptions.id,text:questionOptions.text}).from(questionOptions).where(eq(questionOptions.questionId,generation.generatedQuestionId)).orderBy(questionOptions.position)]);if(base[0])question={type:"single_choice",...base[0],options};}else{const [base]=await this.db.select({id:writtenQuestions.id,slug:writtenQuestions.slug,title:writtenQuestions.title,prompt:writtenQuestions.prompt,guidance:writtenQuestions.guidance,estimatedMinutes:writtenQuestions.estimatedMinutes}).from(writtenQuestions).where(eq(writtenQuestions.id,generation.generatedQuestionId)).limit(1);if(base)question={type:"written",...base};}}return {id:generation.id,type:generation.type,difficulty:generation.difficulty,focus:generation.focus,status:generation.status,skillName,failureReason:generation.failureReason,answerCorrect:generation.isCorrect,createdAt:generation.createdAt,completedAt:generation.completedAt,question};}
  private normalize(value:string){return value.toLowerCase().replace(/\s+/g," ").replace(/[^a-z0-9 ]/g,"").trim();}
}
