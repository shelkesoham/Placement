import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { AccountMenu } from "@/components/account-menu";
import { AssessmentRunner } from "@/components/assessment-runner";
import { ApiError, getAssessment } from "@/lib/api/server";
import { auth } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Assessment session" };
export const dynamic = "force-dynamic";

export default async function AssessmentSessionPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { data: authSession } = await auth.getSession();
  if (!authSession?.user) redirect("/auth/sign-in");

  const parsedId = z.uuid().safeParse((await params).sessionId);
  if (!parsedId.success) notFound();

  let assessment;
  try {
    assessment = await getAssessment(authSession.user.id, parsedId.data);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }

  if (assessment.status === "completed") {
    redirect(`/assessment/${assessment.id}/complete`);
  }

  if (assessment.status === "abandoned") {
    return (
      <main className="assessment-shell shell">
        <section className="completion-card panel">
          <p className="eyebrow">Session expired</p>
          <h1>This assessment is closed.</h1>
          <p className="hero-copy">Start a new diagnostic when you are ready.</p>
          <Link className="button button-primary" href="/assessment">Start again</Link>
        </section>
      </main>
    );
  }

  return (
    <main className="assessment-shell shell">
      <header className="site-header">
        <Link className="brand" href="/dashboard">
          <span className="brand-mark" aria-hidden="true">P</span>
          PlacementIQ
        </Link>
        <AccountMenu />
      </header>
      <AssessmentRunner session={assessment} />
    </main>
  );
}
