import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AccountMenu } from "@/components/account-menu";
import { CodeWorkspace } from "@/components/code-workspace";
import { ApiError, getCodingProblem } from "@/lib/api/server";
import { auth } from "@/lib/auth/server";

export const metadata:Metadata={title:"Solve coding problem"}; export const dynamic="force-dynamic";
export default async function ProblemPage({params}:{params:Promise<{slug:string}>}){
  const {data:session}=await auth.getSession();if(!session?.user)redirect("/auth/sign-in");
  const {slug}=await params; let problem;
  try{problem=await getCodingProblem(session.user.id,slug);}catch(error){if(error instanceof ApiError&&error.status===404)notFound();throw error;}
  return <main className="coding-shell shell">
    <header className="site-header"><Link className="brand" href="/dashboard"><span className="brand-mark">P</span>PlacementIQ</Link><div className="header-actions"><Link className="button" href="/coding">All problems</Link><AccountMenu/></div></header>
    <div className="coding-layout">
      <article className="problem-detail">
        <div className="problem-card-top"><span className={`difficulty difficulty-${problem.difficulty}`}>{problem.difficulty}</span><span className="muted">{problem.skillName}</span></div>
        <h1>{problem.title}</h1><p className="hero-copy">{problem.summary}</p><p className="problem-statement">{problem.statement}</p>
        <section><h3>Input format</h3><p className="muted">{problem.inputFormat}</p></section><section><h3>Output format</h3><p className="muted">{problem.outputFormat}</p></section><section><h3>Constraints</h3><pre className="sample-block">{problem.constraints}</pre></section>
        <section><h3>Examples</h3>{problem.samples.map((sample,index)=><div className="sample-grid" key={index}><div><span>Input</span><pre>{sample.input}</pre></div><div><span>Output</span><pre>{sample.expectedOutput}</pre></div></div>)}</section>
        {problem.recentSubmissions.length>0&&<section><h3>Recent attempts</h3><div className="submission-list">{problem.recentSubmissions.map(item=><div key={item.id}><span>{item.language}</span><strong className={`status-${item.status}`}>{item.status.replaceAll("_"," ")}</strong><span>{item.passedTests}/{item.totalTests}</span></div>)}</div></section>}
      </article>
      <CodeWorkspace problemId={problem.id} starters={problem.starters}/>
    </div>
  </main>;
}
