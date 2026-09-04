import type { Metadata } from "next";
import Link from "next/link";
import { notFound,redirect } from "next/navigation";
import { AccountMenu } from "@/components/account-menu";
import { WrittenAnswerWorkspace } from "@/components/written-answer-workspace";
import { ApiError,getWrittenQuestion } from "@/lib/api/server";
import { auth } from "@/lib/auth/server";

export const metadata:Metadata={title:"Written interview question"};export const dynamic="force-dynamic";
export default async function WrittenQuestionPage({params}:{params:Promise<{slug:string}>}){
  const {data:session}=await auth.getSession();if(!session?.user)redirect("/auth/sign-in");const {slug}=await params;let question;
  try{question=await getWrittenQuestion(session.user.id,slug);}catch(error){if(error instanceof ApiError&&error.status===404)notFound();throw error;}
  return <main className="coding-shell shell"><header className="site-header"><Link className="brand" href="/dashboard"><span className="brand-mark">P</span>PlacementIQ</Link><div className="header-actions"><Link className="button" href="/written">All written questions</Link><AccountMenu/></div></header>
    <section className="written-question-header panel"><div className="problem-card-top"><span className={`difficulty difficulty-${question.difficulty}`}>{question.difficulty}</span><span className="muted">{question.skillName} · about {question.estimatedMinutes} minutes</span></div><p className="eyebrow">Technical interview question</p><h1>{question.title}</h1><p className="written-main-prompt">{question.prompt}</p><div className="guidance-box"><strong>What to cover</strong><span>{question.guidance}</span></div></section>
    <WrittenAnswerWorkspace questionId={question.id} initialResponse={question.recentResponses[0]??null}/>
  </main>;
}
