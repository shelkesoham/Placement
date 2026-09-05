import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AccountMenu } from "@/components/account-menu";
import {
  AssessmentHistoryTable,
  NextRecommendationCard,
  ProgressSummaryCards,
  SkillSnapshot,
  readinessLabel,
} from "@/components/progress";
import { ApiError, getDashboard, getProgress } from "@/lib/api/server";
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
  const progress = await getProgress(session.user.id);
  const hasResults = progress.summary.completedAssessments > 0;

  return (
    <main className="dashboard shell">
      <header className="site-header">
        <Link className="brand" href="/dashboard">
          <span className="brand-mark" aria-hidden="true">P</span>
          PlacementIQ
        </Link>
        <div className="header-actions">
          <Link className="button" href="/coding">Coding practice</Link>
          <Link className="button" href="/written">Written practice</Link>
          <Link className="button" href="/generate">Generate question</Link>
          <Link className="button" href="/voice">Voice interview</Link>
          <Link className="button" href="/skills">Skill profile</Link>
          {hasResults && <Link className="button" href="/progress">Progress history</Link>}
          <Link className="button" href="/onboarding">Edit goal</Link>
          <AccountMenu />
        </div>
      </header>

      <section className="dashboard-hero">
        <p className="eyebrow">{hasResults ? "Readiness dashboard" : "Diagnostic ready"}</p>
        <h1>
          Welcome, {learner.displayName}. {hasResults
            ? `Your latest readiness is ${readinessLabel(progress.summary.latestPercentage).toLowerCase()}.`
            : "Your preparation path starts here."}
        </h1>
        <p className="hero-copy">
          {hasResults
            ? `Track your evidence for ${learner.roleName}, close the weakest skill gap, and compare every new attempt with your previous result.`
            : `Your learner profile is saved. Start the baseline diagnostic to record evidence across the skills required for ${learner.roleName}.`}
        </p>
        <div className="profile-chips" aria-label="Current preparation profile">
          <span>{learner.roleName}</span>
          <span>{learner.primaryLanguage}</span>
          <span>{learner.weeklyGoalMinutes / 60} hours/week</span>
        </div>
      </section>

      {hasResults ? (
        <>
          <ProgressSummaryCards summary={progress.summary} />
          <div className="dashboard-insights">
            <SkillSnapshot skills={progress.latestSkillScores} />
            {progress.nextRecommendation && <NextRecommendationCard recommendation={progress.nextRecommendation} />}
          </div>
          <section className="dashboard-history">
            <div className="section-title-row">
              <div><p className="eyebrow">Recent evidence</p><h2>Assessment history</h2></div>
              <Link className="text-link" href="/progress">View full history →</Link>
            </div>
            <AssessmentHistoryTable history={progress.history} limit={5} />
          </section>
          <section className="next-step">
            <div>
              <p className="eyebrow">Keep progressing</p>
              <h3>Strengthen skills with code</h3>
              <p className="muted">Solve programming challenges and validate your solution against hidden test cases.</p>
            </div>
            <Link className="button button-primary" href="/coding">Open coding lab</Link>
          </section>
        </>
      ) : (
        <>
          <section className="stats" aria-label="Your preparation settings">
            <article className="stat-card"><span className="stat-label">Target role</span><p className="stat-value">{learner.roleName}</p></article>
            <article className="stat-card"><span className="stat-label">Current level</span><p className="stat-value">{learner.experienceLevel.charAt(0).toUpperCase() + learner.experienceLevel.slice(1)}</p></article>
            <article className="stat-card"><span className="stat-label">Weekly goal</span><p className="stat-value">{learner.weeklyGoalMinutes / 60} hours</p></article>
          </section>
          <section className="next-step">
            <div>
              <p className="eyebrow">Your next step</p>
              <h3>Baseline SDE diagnostic</h3>
              <p className="muted">Complete nine questions to unlock scoring, skill gaps, recommendations, and progress tracking.</p>
            </div>
            <Link className="button button-primary" href="/assessment">Start assessment</Link>
          </section>
        </>
      )}
    </main>
  );
}
