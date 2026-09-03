import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { OnboardingForm } from "@/components/onboarding-form";
import { getOnboardingData } from "@/lib/api/server";
import { auth } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Set your goal" };
export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const { data: session } = await auth.getSession();
  if (!session?.user) redirect("/auth/sign-in");

  const { roles: availableRoles, profile } = await getOnboardingData(session.user.id);

  if (!availableRoles.length) {
    throw new Error("No active target roles are configured. Run the database migration.");
  }

  return (
    <main className="onboarding-shell">
      <section className="panel">
        <p className="eyebrow">Your preparation baseline</p>
        <h2>{profile ? "Update your goal" : "Build your learner profile"}</h2>
        <p className="muted">
          This information selects the right assessment track and keeps future
          recommendations realistic for your current level and weekly schedule.
        </p>
        <OnboardingForm roles={availableRoles} profile={profile ?? undefined} />
      </section>
    </main>
  );
}
