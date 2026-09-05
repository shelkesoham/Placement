"use server";
import { z } from "zod";
import { auth } from "@/lib/auth/server";
import { ApiError, endProctoring, logProctoringEvent, startProctoring } from "@/lib/api/server";
const startSchema=z.object({contextType:z.enum(["assessment","voice"]),contextId:z.uuid(),cameraEnabled:z.boolean()});
export async function startProctoringAction(input:unknown){const {data}=await auth.getSession();if(!data?.user)return{ok:false as const,message:"Sign in again."};const parsed=startSchema.safeParse(input);if(!parsed.success)return{ok:false as const,message:"Invalid proctoring request."};try{return{ok:true as const,session:await startProctoring(data.user.id,parsed.data)};}catch(error){if(error instanceof ApiError)return{ok:false as const,message:error.message};throw error;}}
export async function logProctoringEventAction(id:string,eventType:string,details?:Record<string,string|number|boolean>){const {data}=await auth.getSession();if(!data?.user)return;await logProctoringEvent(data.user.id,id,{eventType,details});}
export async function endProctoringAction(id:string){const {data}=await auth.getSession();if(data?.user)await endProctoring(data.user.id,id);}
