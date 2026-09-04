"use server";

import { z } from "zod";
import { auth } from "@/lib/auth/server";
import { ApiError, createCodingSubmission, getCodingSubmission } from "@/lib/api/server";

const inputSchema = z.object({
  problemId: z.uuid(),
  language: z.enum(["python","javascript","java","cpp"]),
  sourceCode: z.string().min(1,"Write a solution before submitting.").max(100_000),
});

export async function submitCodeAction(input: unknown) {
  const {data:session} = await auth.getSession();
  if (!session?.user) return {ok:false as const,message:"Your session expired. Sign in again."};
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return {ok:false as const,message:parsed.error.issues[0]?.message ?? "Invalid submission."};
  try { return {ok:true as const,submission:await createCodingSubmission(session.user.id,parsed.data)}; }
  catch(error) { if(error instanceof ApiError)return {ok:false as const,message:error.message}; throw error; }
}

export async function pollSubmissionAction(id: string) {
  const {data:session} = await auth.getSession();
  if (!session?.user) return {ok:false as const,message:"Your session expired. Sign in again."};
  const parsed = z.uuid().safeParse(id);
  if(!parsed.success)return {ok:false as const,message:"Invalid submission."};
  try { return {ok:true as const,submission:await getCodingSubmission(session.user.id,parsed.data)}; }
  catch(error) { if(error instanceof ApiError)return {ok:false as const,message:error.message}; throw error; }
}
