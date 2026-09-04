"use server";

import { z } from "zod";
import { auth } from "@/lib/auth/server";
import { ApiError, createWrittenEvaluation, retryWrittenEvaluation } from "@/lib/api/server";

const evaluationSchema=z.object({questionId:z.uuid(),answer:z.string().trim().min(30,"Write at least 30 characters before requesting feedback.").max(5000,"Keep your answer below 5,000 characters.")});

export async function evaluateWrittenAnswerAction(input:unknown){
  const {data:session}=await auth.getSession();
  if(!session?.user)return {ok:false as const,message:"Your session expired. Sign in again."};
  const parsed=evaluationSchema.safeParse(input);
  if(!parsed.success)return {ok:false as const,message:parsed.error.issues[0]?.message??"Invalid answer."};
  try{return {ok:true as const,response:await createWrittenEvaluation(session.user.id,parsed.data)};}
  catch(error){if(error instanceof ApiError)return {ok:false as const,message:error.message};throw error;}
}

export async function retryWrittenAnswerAction(responseId:string){
  const {data:session}=await auth.getSession();
  if(!session?.user)return {ok:false as const,message:"Your session expired. Sign in again."};
  const parsed=z.uuid().safeParse(responseId);
  if(!parsed.success)return {ok:false as const,message:"Invalid response."};
  try{return {ok:true as const,response:await retryWrittenEvaluation(session.user.id,parsed.data)};}
  catch(error){if(error instanceof ApiError)return {ok:false as const,message:error.message};throw error;}
}
