"use server";

import { z } from "zod";
import { auth } from "@/lib/auth/server";
import { answerGeneratedMcq,ApiError,generateQuestion } from "@/lib/api/server";

const generationSchema=z.object({skillId:z.uuid(),type:z.enum(["single_choice","written"]),difficulty:z.enum(["easy","medium","hard"]),focus:z.string().trim().max(300).optional()});
export async function generateQuestionAction(input:unknown){const {data:session}=await auth.getSession();if(!session?.user)return {ok:false as const,message:"Your session expired."};const parsed=generationSchema.safeParse(input);if(!parsed.success)return {ok:false as const,message:parsed.error.issues[0]?.message??"Invalid request."};try{return {ok:true as const,generation:await generateQuestion(session.user.id,parsed.data)};}catch(error){if(error instanceof ApiError)return {ok:false as const,message:error.message};throw error;}}
export async function answerGeneratedMcqAction(questionId:string,optionId:string){const {data:session}=await auth.getSession();if(!session?.user)return {ok:false as const,message:"Your session expired."};const ids=z.object({questionId:z.uuid(),optionId:z.uuid()}).safeParse({questionId,optionId});if(!ids.success)return {ok:false as const,message:"Invalid answer."};try{return {ok:true as const,result:await answerGeneratedMcq(session.user.id,questionId,optionId)};}catch(error){if(error instanceof ApiError)return {ok:false as const,message:error.message};throw error;}}
