import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { startAssessmentAction } from "./actions";
import { AccountMenu } from "@/components/account-menu";
import { getCurrentAssessment } from "@/lib/api/server";
import { auth } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Diagnostic assessment" };
export const dynamic = "force-dynamic";

export default async function AssessmentPage() {
  const { data: session } = await auth.getSession();
  if (!session?.user) redirect("/auth/sign-in");

  const current = await getCurrentAssessment(session.user.id);
  if (current) redirect(`/assessment/${current.id}`);

  return (
    <main className="assessment-shell shell">
      <header className="site-header">
        <Link className="brand" href="/dashboard">
          <span className="brand-mark" aria-hidden="true">P</span>
          PlacementIQ
        </Link>
        <AccountMenu />
      </header>

      <section className="assessment-intro panel">
        <p className="eyebrow">Baseline diagnostic</p>
        <h1>Measure your current role readiness.</h1>
        <p className="hero-copy">
          Your question set is weighted across the skills associated with your current target role.
          Each attempt is selected randomly from that role&apos;s 50-question bank.
        </p>

        <div className="assessment-facts" aria-label="Assessment details">
          <div><strong>9</strong><span>questions</span></div>
          <div><strong>90</strong><span>minutes</span></div>
          <div><strong>Auto</strong><span>save</span></div>
        </div>

        <ul className="assessment-notes">
          <li>You can move between questions and change an answer before submission.</li>
          <li>If you leave, your active session resumes automatically.</li>
          <li>After submission, you will receive an overall score, skill breakdown, and focused recommendations.</li>
        </ul>

        <div className="button-row">
          <form action={startAssessmentAction}>
            <button className="button button-primary" type="submit">Start assessment</button>
          </form>
          <Link className="button" href="/dashboard">Back to dashboard</Link>
        </div>
      </section>
    </main>
  );
}
