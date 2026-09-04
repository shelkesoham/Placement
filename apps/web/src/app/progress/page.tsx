import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AccountMenu } from "@/components/account-menu";
import {
  AssessmentHistoryTable,
  ProgressChart,
  ProgressSummaryCards,
} from "@/components/progress";
import { getProgress } from "@/lib/api/server";
import { auth } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Progress history" };
export const dynamic = "force-dynamic";

export default async function ProgressPage() {
  const { data: session } = await auth.getSession();
  if (!session?.user) redirect("/auth/sign-in");

  const progress = await getProgress(session.user.id);
  const hasResults = progress.history.length > 0;

  return (
    <main className="dashboard progress-page shell">
      <header className="site-header">
        <Link className="brand" href="/dashboard">
          <span className="brand-mark" aria-hidden="true">P</span>
          PlacementIQ
        </Link>
        <div className="header-actions">
          <Link className="button" href="/dashboard">Dashboard</Link>
          <AccountMenu />
        </div>
      </header>

      <section className="dashboard-hero compact-hero">
        <p className="eyebrow">Progress history</p>
        <h1>Every attempt becomes evidence of improvement.</h1>
        <p className="hero-copy">Compare your scores over time and open any completed assessment to revisit its detailed skill gaps and recommendations.</p>
      </section>

      {hasResults ? (
        <>
          <ProgressSummaryCards summary={progress.summary} />
          <div className="progress-chart-section"><ProgressChart history={progress.history} /></div>
          <section className="dashboard-history full-history">
            <div className="section-title-row">
              <div><p className="eyebrow">Recorded evidence</p><h2>All completed assessments</h2></div>
              <Link className="button button-primary" href="/assessment">New assessment</Link>
            </div>
            <AssessmentHistoryTable history={progress.history} />
          </section>
        </>
      ) : (
        <section className="empty-progress panel">
          <p className="eyebrow">No results yet</p>
          <h2>Complete your first diagnostic.</h2>
          <p className="muted">Your score trend and assessment history will appear here after submission.</p>
          <Link className="button button-primary" href="/assessment">Start assessment</Link>
        </section>
      )}
    </main>
  );
}
