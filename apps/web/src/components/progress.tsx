import Link from "next/link";
import type {
  AssessmentHistoryItem,
  AssessmentProgress,
  AssessmentRecommendation,
  AssessmentSkillScore,
} from "@/lib/api/server";

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function readinessLabel(percentage: number | null) {
  if (percentage === null) return "Not measured";
  if (percentage >= 75) return "Interview ready";
  if (percentage >= 50) return "Developing";
  return "Foundation stage";
}

function trendText(change: number | null) {
  if (change === null) return "Complete another assessment to unlock a trend";
  if (change > 0) return `Up ${change} points from your previous attempt`;
  if (change < 0) return `Down ${Math.abs(change)} points from your previous attempt`;
  return "No change from your previous attempt";
}

export function ProgressSummaryCards({ summary }: { summary: AssessmentProgress["summary"] }) {
  return (
    <section className="progress-stats" aria-label="Progress summary">
      <article className="stat-card stat-card-featured">
        <span className="stat-label">Latest readiness</span>
        <p className="stat-value">{summary.latestPercentage ?? "—"}{summary.latestPercentage === null ? "" : "%"}</p>
        <span className="stat-detail">{readinessLabel(summary.latestPercentage)}</span>
      </article>
      <article className="stat-card">
        <span className="stat-label">Score change</span>
        <p className={`stat-value ${summary.changeFromPrevious !== null && summary.changeFromPrevious > 0 ? "positive" : ""}`}>
          {summary.changeFromPrevious === null ? "—" : `${summary.changeFromPrevious > 0 ? "+" : ""}${summary.changeFromPrevious}`}
        </p>
        <span className="stat-detail">{trendText(summary.changeFromPrevious)}</span>
      </article>
      <article className="stat-card">
        <span className="stat-label">Personal best</span>
        <p className="stat-value">{summary.completedAssessments === 0 ? "—" : `${summary.bestPercentage}%`}</p>
        <span className="stat-detail">Highest diagnostic score</span>
      </article>
      <article className="stat-card">
        <span className="stat-label">Completed</span>
        <p className="stat-value">{summary.completedAssessments}</p>
        <span className="stat-detail">Recorded assessments</span>
      </article>
    </section>
  );
}

export function SkillSnapshot({ skills }: { skills: AssessmentSkillScore[] }) {
  return (
    <section className="dashboard-card">
      <div className="section-title-row">
        <div><p className="eyebrow">Latest skill profile</p><h2>Where you stand</h2></div>
      </div>
      <div className="dashboard-skill-list">
        {skills.map((skill) => (
          <div className="dashboard-skill" key={skill.skillId}>
            <div><span>{skill.skillName}</span><strong>{skill.percentage}%</strong></div>
            <div className="skill-score-meter" aria-label={`${skill.skillName}: ${skill.percentage}%`}>
              <span style={{ width: `${skill.percentage}%` }} />
            </div>
            <small>{skill.correctAnswers}/{skill.totalQuestions} correct · {skill.roleWeight}% role importance</small>
          </div>
        ))}
      </div>
    </section>
  );
}

export function NextRecommendationCard({ recommendation }: { recommendation: AssessmentRecommendation }) {
  return (
    <section className={`dashboard-card focus-card recommendation-${recommendation.level}`}>
      <p className="eyebrow">Your next focus</p>
      <span className="focus-level">Priority {recommendation.priority} · {recommendation.level}</span>
      <h2>{recommendation.title}</h2>
      <p className="muted">{recommendation.description}</p>
      <Link className="button button-primary" href="/assessment">Start focused practice</Link>
    </section>
  );
}

export function ProgressChart({ history }: { history: AssessmentHistoryItem[] }) {
  const attempts = history.slice(0, 12).reverse();
  return (
    <section className="dashboard-card progress-chart-card">
      <div className="section-title-row">
        <div><p className="eyebrow">Score trend</p><h2>Your trajectory</h2></div>
        <span className="muted">Oldest to newest</span>
      </div>
      <div className="progress-chart" aria-label="Assessment score trend">
        {attempts.map((attempt, index) => (
          <div className="chart-column" key={attempt.sessionId}>
            <span className="chart-value">{attempt.percentage}%</span>
            <div className="chart-track"><span style={{ height: `${Math.max(attempt.percentage, 4)}%` }} /></div>
            <small>{index + 1}</small>
          </div>
        ))}
      </div>
    </section>
  );
}

export function AssessmentHistoryTable({
  history,
  limit,
}: {
  history: AssessmentHistoryItem[];
  limit?: number;
}) {
  const visibleHistory = limit ? history.slice(0, limit) : history;
  return (
    <div className="history-table-wrap">
      <table className="history-table">
        <thead><tr><th>Completed</th><th>Assessment</th><th>Score</th><th>Correct</th><th><span className="sr-only">View result</span></th></tr></thead>
        <tbody>
          {visibleHistory.map((attempt) => (
            <tr key={attempt.sessionId}>
              <td>{dateFormatter.format(new Date(attempt.generatedAt))}</td>
              <td>{attempt.roleName}</td>
              <td><strong>{attempt.percentage}%</strong></td>
              <td>{attempt.correctAnswers}/{attempt.totalQuestions}</td>
              <td><Link className="history-link" href={`/assessment/${attempt.sessionId}/complete`}>View result</Link></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
