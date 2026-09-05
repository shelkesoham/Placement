"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { auth } from "@/lib/auth/server";
import { ApiError, completeVoiceInterview, saveVoiceAnswer, startVoiceInterview } from "@/lib/api/server";
const startSchema=z.enum(["beginner","intermediate","advanced"]);
export async function startVoiceInterviewAction(formData:FormData){const {data}=await auth.getSession();if(!data?.user)redirect("/auth/sign-in");const parsed=startSchema.safeParse(formData.get("level"));if(!parsed.success)throw new Error("Select an interview level.");const session=await startVoiceInterview(data.user.id,parsed.data);redirect(`/voice/${session.id}`);}
const answerSchema=z.object({sessionId:z.uuid(),questionId:z.uuid(),transcript:z.string().trim().min(30).max(5000),durationSeconds:z.number().int().min(1).max(3600),wordCount:z.number().int().min(1),fillerCount:z.number().int().min(0)});
export async function saveVoiceAnswerAction(input:unknown){const {data}=await auth.getSession();if(!data?.user)return{ok:false as const,message:"Sign in again."};const parsed=answerSchema.safeParse(input);if(!parsed.success)return{ok:false as const,message:parsed.error.issues[0]?.message??"Invalid answer."};try{const {sessionId,...answer}=parsed.data;return{ok:true as const,session:await saveVoiceAnswer(data.user.id,sessionId,answer)};}catch(e){if(e instanceof ApiError)return{ok:false as const,message:e.message};throw e;}}
export async function completeVoiceInterviewAction(id:string){const {data}=await auth.getSession();if(!data?.user)return{ok:false as const,message:"Sign in again."};try{return{ok:true as const,session:await completeVoiceInterview(data.user.id,id)};}catch(e){if(e instanceof ApiError)return{ok:false as const,message:e.message};throw e;}}
