"use server";

import { redirect } from "next/navigation";
import { ApiError, saveProfile } from "@/lib/api/server";
import { auth } from "@/lib/auth/server";
import {
  onboardingSchema,
  type OnboardingActionState,
} from "@/lib/onboarding";

export async function completeOnboarding(
  _previousState: OnboardingActionState,
  formData: FormData,
): Promise<OnboardingActionState> {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    redirect("/auth/sign-in");
  }

  const result = onboardingSchema.safeParse({
    displayName: formData.get("displayName"),
    experienceLevel: formData.get("experienceLevel"),
    targetRoleId: formData.get("targetRoleId"),
    primaryLanguage: formData.get("primaryLanguage"),
    weeklyGoalMinutes: formData.get("weeklyGoalMinutes"),
  });

  if (!result.success) {
    return {
      status: "error",
      message: "Please correct the highlighted fields.",
      fieldErrors: result.error.flatten().fieldErrors,
    };
  }

  try {
    await saveProfile(session.user.id, result.data);
  } catch (error) {
    if (error instanceof ApiError && error.status < 500) {
      return { status: "error", message: error.message };
    }
    throw error;
  }

  redirect("/dashboard");
}
