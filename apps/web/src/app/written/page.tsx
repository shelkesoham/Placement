import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AccountMenu } from "@/components/account-menu";
import { getWrittenProgress, getWrittenQuestions } from "@/lib/api/server";
import { auth } from "@/lib/auth/server";

export const metadata:Metadata={title:"Written interview practice"};export const dynamic="force-dynamic";
export default async function WrittenPage(){
  const {data:session}=await auth.getSession();if(!session?.user)redirect("/auth/sign-in");
  const [questions,progress]=await Promise.all([getWrittenQuestions(session.user.id),getWrittenProgress(session.user.id)]);
  return <main className="dashboard shell"><header className="site-header"><Link className="brand" href="/dashboard"><span className="brand-mark">P</span>PlacementIQ</Link><div className="header-actions"><Link className="button" href="/dashboard">Dashboard</Link><AccountMenu/></div></header>
    <section className="dashboard-hero compact-hero"><p className="eyebrow">AI interview lab</p><h1>Turn explanations into evidence.</h1><p className="hero-copy">Practice technical written answers and receive rubric-based feedback on accuracy, completeness, and clarity.</p></section>
    <section className="progress-stats"><article className="stat-card"><span className="stat-label">Evaluated answers</span><p className="stat-value">{progress.completedResponses}</p></article><article className="stat-card"><span className="stat-label">Average score</span><p className="stat-value">{progress.averageScore}%</p></article><article className="stat-card"><span className="stat-label">Best score</span><p className="stat-value">{progress.bestScore}%</p></article></section>
    <section className="written-question-grid">{questions.map((question,index)=><article className="problem-card" key={question.id}><div className="problem-card-top"><span className={`difficulty difficulty-${question.difficulty}`}>{question.difficulty}</span><span className="muted">~{question.estimatedMinutes} min</span></div><p className="problem-number">Question {index+1} · {question.skillName}</p><h2>{question.title}</h2><p className="muted written-prompt-preview">{question.prompt}</p><div className="problem-card-footer"><span className="muted">{question.attemptCount?`${question.attemptCount} attempt${question.attemptCount===1?"":"s"}${question.latestScore!==null?` · ${question.latestScore}%`:""}`:"Not attempted"}</span><Link className="button button-primary" href={`/written/${question.slug}`}>Practice answer</Link></div></article>)}</section>
    {progress.history.length>0&&<section className="dashboard-history full-history"><div className="section-title-row"><div><p className="eyebrow">Written evidence</p><h2>Recent evaluations</h2></div></div><div className="history-table-wrap"><table className="history-table"><thead><tr><th>Question</th><th>Overall</th><th>Accuracy</th><th>Completeness</th><th>Clarity</th><th>Date</th></tr></thead><tbody>{progress.history.map(item=><tr key={item.id}><td><Link className="history-link" href={`/written/${item.questionSlug}`}>{item.questionTitle}</Link></td><td>{item.overallScore}%</td><td>{item.accuracyScore}%</td><td>{item.completenessScore}%</td><td>{item.clarityScore}%</td><td>{new Date(item.createdAt).toLocaleDateString("en-IN")}</td></tr>)}</tbody></table></div></section>}
  </main>;
}
