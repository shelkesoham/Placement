import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import type { Database } from "../db/index.js";
import {
  assessmentSessions, proctoringEvents, proctoringSessions, profiles, roles,
  roleWrittenQuestions, voiceInterviewAnswers, voiceInterviewQuestions,
  voiceInterviewSessions, writtenQuestions, writtenResponses,
} from "../db/schema.js";

export class VoiceSessionNotFoundError extends Error { constructor(){super("Voice interview session not found.");this.name="VoiceSessionNotFoundError";} }
export class VoiceQuestionNotFoundError extends Error { constructor(){super("This question does not belong to the voice interview.");this.name="VoiceQuestionNotFoundError";} }
export class VoiceBankUnavailableError extends Error { constructor(){super("There are not enough theory questions for this role.");this.name="VoiceBankUnavailableError";} }
export class ProctoringSessionNotFoundError extends Error { constructor(){super("Proctoring session not found.");this.name="ProctoringSessionNotFoundError";} }
export class ProctoringContextNotFoundError extends Error { constructor(){super("The requested proctoring context is unavailable.");this.name="ProctoringContextNotFoundError";} }

export type VoiceLevel="beginner"|"intermediate"|"advanced";
const levelToDifficulty={beginner:"easy",intermediate:"medium",advanced:"hard"} as const;
const difficultyToLevel={easy:"beginner",medium:"intermediate",hard:"advanced"} as const;
export type VoiceSessionView={id:string;roleName:string;level:VoiceLevel;status:string;startedAt:Date;completedAt:Date|null;questionCount:number;answeredCount:number;questions:Array<{id:string;title:string;prompt:string;guidance:string;position:number;answer:null|{transcript:string;durationSeconds:number;wordCount:number;fillerCount:number;overallScore:number|null;feedback:string|null}}>};
export interface VoiceDataStore { getCurrent(userId:string):Promise<VoiceSessionView|null>; start(userId:string,level:VoiceLevel):Promise<VoiceSessionView>; get(userId:string,id:string):Promise<VoiceSessionView>; saveAnswer(userId:string,input:{sessionId:string;questionId:string;transcript:string;durationSeconds:number;wordCount:number;fillerCount:number;writtenResponseId:string}):Promise<VoiceSessionView>; complete(userId:string,id:string):Promise<VoiceSessionView>; }
export interface ProctoringDataStore { start(userId:string,input:{contextType:"assessment"|"voice";contextId:string;cameraEnabled:boolean}):Promise<{id:string;status:string}>; log(userId:string,id:string,input:{eventType:string;details?:Record<string,string|number|boolean>}):Promise<void>; end(userId:string,id:string):Promise<void>; }

export class VoiceRepository implements VoiceDataStore {
  constructor(private readonly db:Database){}
  async getCurrent(userId:string){const [row]=await this.db.select({id:voiceInterviewSessions.id}).from(voiceInterviewSessions).where(and(eq(voiceInterviewSessions.authUserId,userId),eq(voiceInterviewSessions.status,"in_progress"))).orderBy(desc(voiceInterviewSessions.startedAt)).limit(1);return row?this.get(userId,row.id):null;}
  async start(userId:string,level:VoiceLevel){
    const [profile]=await this.db.select({roleId:profiles.targetRoleId}).from(profiles).where(eq(profiles.authUserId,userId)).limit(1);if(!profile)throw new VoiceBankUnavailableError();
    const difficulty=levelToDifficulty[level];
    const current=await this.getCurrent(userId);if(current){const [row]=await this.db.select({roleId:voiceInterviewSessions.roleId,difficulty:voiceInterviewSessions.difficulty}).from(voiceInterviewSessions).where(eq(voiceInterviewSessions.id,current.id)).limit(1);if(row?.roleId===profile.roleId&&row.difficulty===difficulty)return current;await this.db.update(voiceInterviewSessions).set({status:"abandoned",completedAt:new Date()}).where(eq(voiceInterviewSessions.id,current.id));}
    const selected=await this.db.select({id:writtenQuestions.id}).from(writtenQuestions).innerJoin(roleWrittenQuestions,and(eq(roleWrittenQuestions.questionId,writtenQuestions.id),eq(roleWrittenQuestions.roleId,profile.roleId))).where(and(eq(writtenQuestions.isActive,true),eq(writtenQuestions.difficulty,difficulty))).orderBy(sql`random()`).limit(5);
    if(selected.length<5)throw new VoiceBankUnavailableError();const id=randomUUID();
    await this.db.batch([this.db.insert(voiceInterviewSessions).values({id,authUserId:userId,roleId:profile.roleId,difficulty,questionCount:5}),this.db.insert(voiceInterviewQuestions).values(selected.map((q,index)=>({sessionId:id,questionId:q.id,position:index+1})))]);return this.get(userId,id);
  }
  async get(userId:string,id:string){
    const [session]=await this.db.select({id:voiceInterviewSessions.id,roleName:roles.name,difficulty:voiceInterviewSessions.difficulty,status:voiceInterviewSessions.status,startedAt:voiceInterviewSessions.startedAt,completedAt:voiceInterviewSessions.completedAt,questionCount:voiceInterviewSessions.questionCount}).from(voiceInterviewSessions).innerJoin(roles,eq(voiceInterviewSessions.roleId,roles.id)).where(and(eq(voiceInterviewSessions.id,id),eq(voiceInterviewSessions.authUserId,userId))).limit(1);if(!session)throw new VoiceSessionNotFoundError();
    const rows=await this.db.select({id:writtenQuestions.id,title:writtenQuestions.title,prompt:writtenQuestions.prompt,guidance:writtenQuestions.guidance,position:voiceInterviewQuestions.position,transcript:voiceInterviewAnswers.transcript,durationSeconds:voiceInterviewAnswers.durationSeconds,wordCount:voiceInterviewAnswers.wordCount,fillerCount:voiceInterviewAnswers.fillerCount,overallScore:writtenResponses.overallScore,feedback:writtenResponses.feedback}).from(voiceInterviewQuestions).innerJoin(writtenQuestions,eq(voiceInterviewQuestions.questionId,writtenQuestions.id)).leftJoin(voiceInterviewAnswers,and(eq(voiceInterviewAnswers.sessionId,id),eq(voiceInterviewAnswers.questionId,writtenQuestions.id))).leftJoin(writtenResponses,eq(voiceInterviewAnswers.writtenResponseId,writtenResponses.id)).where(eq(voiceInterviewQuestions.sessionId,id)).orderBy(asc(voiceInterviewQuestions.position));
    const {difficulty,...sessionView}=session;return {...sessionView,level:difficultyToLevel[difficulty],answeredCount:rows.filter(r=>r.transcript!==null).length,questions:rows.map(r=>({...r,answer:r.transcript===null?null:{transcript:r.transcript,durationSeconds:r.durationSeconds!,wordCount:r.wordCount!,fillerCount:r.fillerCount!,overallScore:r.overallScore,feedback:r.feedback}}))};
  }
  async saveAnswer(userId:string,input:{sessionId:string;questionId:string;transcript:string;durationSeconds:number;wordCount:number;fillerCount:number;writtenResponseId:string}){const [valid]=await this.db.select({id:voiceInterviewSessions.id}).from(voiceInterviewSessions).innerJoin(voiceInterviewQuestions,and(eq(voiceInterviewQuestions.sessionId,voiceInterviewSessions.id),eq(voiceInterviewQuestions.questionId,input.questionId))).where(and(eq(voiceInterviewSessions.id,input.sessionId),eq(voiceInterviewSessions.authUserId,userId),eq(voiceInterviewSessions.status,"in_progress"))).limit(1);if(!valid)throw new VoiceQuestionNotFoundError();await this.db.insert(voiceInterviewAnswers).values(input).onConflictDoUpdate({target:[voiceInterviewAnswers.sessionId,voiceInterviewAnswers.questionId],set:{transcript:input.transcript,durationSeconds:input.durationSeconds,wordCount:input.wordCount,fillerCount:input.fillerCount,writtenResponseId:input.writtenResponseId,submittedAt:new Date()}});return this.get(userId,input.sessionId);}
  async complete(userId:string,id:string){const session=await this.get(userId,id);if(session.answeredCount<session.questionCount)throw new VoiceQuestionNotFoundError();await this.db.update(voiceInterviewSessions).set({status:"completed",completedAt:new Date()}).where(and(eq(voiceInterviewSessions.id,id),eq(voiceInterviewSessions.authUserId,userId)));return this.get(userId,id);}
}

export class ProctoringRepository implements ProctoringDataStore {
  constructor(private readonly db:Database){}
  async start(userId:string,input:{contextType:"assessment"|"voice";contextId:string;cameraEnabled:boolean}){const table=input.contextType==="assessment"?assessmentSessions:voiceInterviewSessions;const [context]=await this.db.select({id:table.id}).from(table).where(and(eq(table.id,input.contextId),eq(table.authUserId,userId))).limit(1);if(!context)throw new ProctoringContextNotFoundError();const id=randomUUID();await this.db.insert(proctoringSessions).values({id,authUserId:userId,...input});return {id,status:"active"};}
  async log(userId:string,id:string,input:{eventType:string;details?:Record<string,string|number|boolean>}){const [session]=await this.db.select({id:proctoringSessions.id}).from(proctoringSessions).where(and(eq(proctoringSessions.id,id),eq(proctoringSessions.authUserId,userId),eq(proctoringSessions.status,"active"))).limit(1);if(!session)throw new ProctoringSessionNotFoundError();await this.db.insert(proctoringEvents).values({sessionId:id,...input});}
  async end(userId:string,id:string){const result=await this.db.update(proctoringSessions).set({status:"completed",endedAt:new Date()}).where(and(eq(proctoringSessions.id,id),eq(proctoringSessions.authUserId,userId))).returning({id:proctoringSessions.id});if(!result.length)throw new ProctoringSessionNotFoundError();}
}
