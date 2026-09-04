import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { AccountMenu } from "@/components/account-menu";
import { ApiError, getAssessment, getAssessmentResult } from "@/lib/api/server";
import { auth } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Assessment submitted" };
export const dynamic = "force-dynamic";

function readinessLabel(percentage: number) {
  if (percentage >= 75) return "Interview ready";
  if (percentage >= 50) return "Developing";
  return "Foundation stage";
}

export default async function AssessmentCompletePage({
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
  if (assessment.status === "in_progress") redirect(`/assessment/${assessment.id}`);

  if (assessment.status === "abandoned") {
    return (
      <main className="assessment-shell shell">
        <section className="completion-card panel">
          <p className="eyebrow">Session expired</p>
          <h1>This assessment was not submitted.</h1>
          <p className="hero-copy">Expired sessions are not scored. Start a new diagnostic when you are ready.</p>
          <Link className="button button-primary" href="/assessment">Start again</Link>
        </section>
      </main>
    );
  }

  let result;
  try {
    result = await getAssessmentResult(authSession.user.id, parsedId.data);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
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

      <section className="result-hero panel">
        <div>
          <p className="eyebrow">Assessment result</p>
          <h1>{readinessLabel(result.percentage)}</h1>
          <p className="hero-copy">
            Your {result.roleName} diagnostic is scored. Start with the first recommendation below—it targets your largest current skill gap.
          </p>
          <div className="button-row">
            <Link className="button button-primary" href="/assessment">Practice again</Link>
            <Link className="button" href="/dashboard">Return to dashboard</Link>
          </div>
        </div>
        <div
          aria-label={`${result.percentage} percent overall score`}
          className="result-score-ring"
          style={{ background: `conic-gradient(var(--primary) 0 ${result.percentage}%, #e5e8f2 ${result.percentage}% 100%)` }}
        >
          <div><strong>{result.percentage}%</strong><span>overall</span></div>
        </div>
      </section>

      <section className="result-summary" aria-label="Assessment score summary">
        <article className="stat-card"><span className="stat-label">Correct answers</span><p className="stat-value">{result.correctAnswers}/{result.totalQuestions}</p></article>
        <article className="stat-card"><span className="stat-label">Questions answered</span><p className="stat-value">{result.answeredQuestions}/{result.totalQuestions}</p></article>
        <article className="stat-card"><span className="stat-label">Readiness</span><p className="stat-value">{readinessLabel(result.percentage)}</p></article>
      </section>

      <section className="result-section">
        <div className="result-section-heading">
          <div><p className="eyebrow">Gap analysis</p><h2>Score by skill</h2></div>
          <p className="muted">Skills are ordered from the largest gap to the strongest area.</p>
        </div>
        <div className="skill-score-grid">
          {result.skillScores.map((skill) => (
            <article className="skill-score-card panel" key={skill.skillId}>
              <div className="skill-score-heading">
                <div><h3>{skill.skillName}</h3><span>{skill.correctAnswers} of {skill.totalQuestions} correct</span></div>
                <strong>{skill.percentage}%</strong>
              </div>
              <div className="skill-score-meter" aria-hidden="true"><span style={{ width: `${skill.percentage}%` }} /></div>
              <p className="muted">Role importance: {skill.roleWeight}%</p>
            </article>
          ))}
        </div>
      </section>

      <section className="result-section">
        <div className="result-section-heading">
          <div><p className="eyebrow">Personalized prep path</p><h2>What to do next</h2></div>
        </div>
        <ol className="recommendation-list">
          {result.recommendations.map((recommendation) => (
            <li className={`recommendation-card recommendation-${recommendation.level}`} key={recommendation.skillId}>
              <span className="recommendation-priority">{recommendation.priority}</span>
              <div><span className="recommendation-level">{recommendation.level}</span><h3>{recommendation.title}</h3><p>{recommendation.description}</p></div>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
