import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AccountMenu } from "@/components/account-menu";
import { ApiError, getSkillProfile, type SkillProfile, type SkillProfileItem } from "@/lib/api/server";
import { auth } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Skill profile" };
export const dynamic = "force-dynamic";

function displayScore(score: number | null) {
  return score === null ? "—" : `${score}%`;
}

function label(value: string) {
  return value.replaceAll("_", " ").replace(/^./, (character) => character.toUpperCase());
}

function EvidenceMetric({ name, score, detail }: { name: string; score: number | null; detail: string }) {
  return (
    <div className="evidence-metric">
      <span>{name}</span>
      <strong>{displayScore(score)}</strong>
      <small>{detail}</small>
    </div>
  );
}

function SkillCard({ skill }: { skill: SkillProfileItem }) {
  return (
    <article className="skill-profile-card">
      <div className="skill-profile-heading">
        <div>
          <p className="eyebrow">{skill.roleWeight}% role importance</p>
          <h2>{skill.skillName}</h2>
        </div>
        <div className={`skill-profile-score level-${skill.level}`}>
          <strong>{displayScore(skill.score)}</strong>
          <span>{label(skill.level)}</span>
        </div>
      </div>
      <div className="skill-profile-meter" aria-label={`${skill.skillName} score ${displayScore(skill.score)}`}>
        <span style={{ width: `${skill.score ?? 0}%` }} />
      </div>
      <div className="evidence-grid">
        <EvidenceMetric name="Assessment" score={skill.evidence.assessmentScore} detail={`${skill.evidence.assessmentAttempts} attempt${skill.evidence.assessmentAttempts === 1 ? "" : "s"}`} />
        <EvidenceMetric name="Coding" score={skill.evidence.codingScore} detail={`${skill.evidence.codingProblemsSolved}/${skill.evidence.codingProblemsAttempted} solved`} />
        <EvidenceMetric name="Written" score={skill.evidence.writtenScore} detail={`${skill.evidence.writtenResponses} response${skill.evidence.writtenResponses === 1 ? "" : "s"}`} />
      </div>
      <div className="skill-next-action">
        <span>Next action</span>
        <p>{skill.nextAction}</p>
      </div>
      <p className="confidence-label">Evidence confidence: <strong>{label(skill.confidence)}</strong></p>
    </article>
  );
}

export default async function SkillProfilePage() {
  const { data: session } = await auth.getSession();
  if (!session?.user) redirect("/auth/sign-in");
  let profile: SkillProfile;
  try {
    profile = await getSkillProfile(session.user.id);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) redirect("/onboarding");
    throw error;
  }

  return (
    <main className="dashboard skill-profile-page shell">
      <header className="site-header">
        <Link className="brand" href="/dashboard"><span className="brand-mark" aria-hidden="true">P</span>PlacementIQ</Link>
        <div className="header-actions"><Link className="button" href="/dashboard">Dashboard</Link><Link className="button" href="/progress">History</Link><AccountMenu /></div>
      </header>

      <section className="dashboard-hero compact-hero skill-profile-hero">
        <div>
          <p className="eyebrow">Unified skill profile</p>
          <h1>Your evidence for {profile.roleName}.</h1>
          <p className="hero-copy">One profile combining diagnostic answers, code execution, and evaluated written explanations. Scores update automatically as you practise.</p>
        </div>
        <div className="overall-skill-score">
          <span>Overall readiness</span>
          <strong>{displayScore(profile.summary.overallScore)}</strong>
          <p>{profile.summary.readiness}</p>
          <small>{profile.summary.measuredSkills} of {profile.summary.totalSkills} skills measured</small>
        </div>
      </section>

      <section className="skill-profile-summary" aria-label="Skill profile summary">
        <article><span>Strongest skill</span><strong>{profile.summary.strongestSkill ?? "Build evidence"}</strong></article>
        <article><span>Priority skill</span><strong>{profile.summary.prioritySkill ?? "Build evidence"}</strong></article>
        <article><span>Scoring model</span><strong>50 / 30 / 20</strong><small>Assessment / coding / written</small></article>
      </section>

      <div className="skill-profile-grid">{profile.skills.map((skill) => <SkillCard key={skill.skillId} skill={skill} />)}</div>

      <section className="next-step skill-profile-cta">
        <div><p className="eyebrow">Build stronger evidence</p><h3>Scores become more reliable across practice modes.</h3><p className="muted">Start with the recommended action on your priority skill.</p></div>
        <div className="header-actions"><Link className="button" href="/written">Practise explaining</Link><Link className="button button-primary" href="/coding">Practise coding</Link></div>
      </section>
    </main>
  );
}
