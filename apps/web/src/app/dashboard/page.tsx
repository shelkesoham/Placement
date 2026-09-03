import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AccountMenu } from "@/components/account-menu";
import { ApiError, getDashboard } from "@/lib/api/server";
import { auth } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const { data: session } = await auth.getSession();
  if (!session?.user) redirect("/auth/sign-in");

  let learner;
  try {
    learner = await getDashboard(session.user.id);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) redirect("/onboarding");
    throw error;
  }

  return (
    <main className="dashboard shell">
      <header className="site-header">
        <Link className="brand" href="/">
          <span className="brand-mark" aria-hidden="true">P</span>
          PlacementIQ
        </Link>
        <div className="header-actions">
          <Link className="button" href="/onboarding">Edit goal</Link>
          <AccountMenu />
        </div>
      </header>

      <section className="dashboard-hero">
        <p className="eyebrow">Foundation ready</p>
        <h1>Welcome, {learner.displayName}. Your preparation path starts here.</h1>
        <p className="hero-copy">
          Your learner profile is saved. The next product milestone will add the
          first diagnostic assessment and evidence-backed score.
        </p>
      </section>

      <section className="stats" aria-label="Your preparation settings">
        <article className="stat-card">
          <span className="stat-label">Target role</span>
          <p className="stat-value">{learner.roleName}</p>
        </article>
        <article className="stat-card">
          <span className="stat-label">Current level</span>
          <p className="stat-value">
            {learner.experienceLevel.charAt(0).toUpperCase() + learner.experienceLevel.slice(1)}
          </p>
        </article>
        <article className="stat-card">
          <span className="stat-label">Weekly goal</span>
          <p className="stat-value">{learner.weeklyGoalMinutes / 60} hours</p>
        </article>
      </section>

      <section className="next-step">
        <div>
          <p className="eyebrow">Coming in the next milestone</p>
          <h3>Baseline SDE diagnostic</h3>
          <p className="muted">
            Programming, data structures, and SQL questions tailored to your
            {` ${learner.primaryLanguage}`} preference.
          </p>
        </div>
        <button className="button button-primary" disabled type="button">
          Assessment engine next
        </button>
      </section>
    </main>
  );
}
