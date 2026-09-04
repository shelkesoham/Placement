"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import {
  ApiError,
  saveAssessmentAnswer,
  startAssessment,
  submitAssessment,
} from "@/lib/api/server";
import { auth } from "@/lib/auth/server";

const answerSchema = z.object({
  sessionId: z.uuid(),
  questionId: z.uuid(),
  optionId: z.uuid(),
});

export async function startAssessmentAction() {
  const { data: session } = await auth.getSession();
  if (!session?.user) redirect("/auth/sign-in");

  const assessment = await startAssessment(session.user.id);
  redirect(`/assessment/${assessment.id}`);
}

export async function saveAnswerAction(input: unknown) {
  const { data: session } = await auth.getSession();
  if (!session?.user) return { ok: false as const, message: "Your session has expired. Sign in again." };

  const parsed = answerSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, message: "That answer could not be saved." };

  try {
    await saveAssessmentAnswer(
      session.user.id,
      parsed.data.sessionId,
      parsed.data.questionId,
      parsed.data.optionId,
    );
    return { ok: true as const };
  } catch (error) {
    if (error instanceof ApiError) return { ok: false as const, message: error.message };
    throw error;
  }
}

export async function submitAssessmentAction(sessionId: string) {
  const { data: session } = await auth.getSession();
  if (!session?.user) redirect("/auth/sign-in");

  const parsedSessionId = z.uuid().parse(sessionId);
  await submitAssessment(session.user.id, parsedSessionId);
  redirect(`/assessment/${parsedSessionId}/complete`);
}
