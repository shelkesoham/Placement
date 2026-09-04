import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AccountMenu } from "@/components/account-menu";
import { getCodingProblems } from "@/lib/api/server";
import { auth } from "@/lib/auth/server";

export const metadata: Metadata = {title:"Coding practice"};
export const dynamic = "force-dynamic";

export default async function CodingPage(){
  const {data:session}=await auth.getSession(); if(!session?.user)redirect("/auth/sign-in");
  const problems=await getCodingProblems(session.user.id);
  return <main className="dashboard shell">
    <header className="site-header"><Link className="brand" href="/dashboard"><span className="brand-mark">P</span>PlacementIQ</Link><div className="header-actions"><Link className="button" href="/dashboard">Dashboard</Link><AccountMenu/></div></header>
    <section className="dashboard-hero compact-hero"><p className="eyebrow">Coding lab</p><h1>Practice code with real execution.</h1><p className="hero-copy">Choose a problem, write a complete program, and get a verdict across sample and hidden test cases.</p></section>
    <section className="problem-grid" aria-label="Coding problems">{problems.map((problem,index)=><article className="problem-card" key={problem.id}>
      <div className="problem-card-top"><span className={`difficulty difficulty-${problem.difficulty}`}>{problem.difficulty}</span><span className="muted">{problem.skillName}</span></div>
      <p className="problem-number">Problem {index+1}</p><h2>{problem.title}</h2><p className="muted">{problem.summary}</p>
      <div className="problem-card-footer"><span className={problem.latestStatus?`status-text status-${problem.latestStatus}`:"muted"}>{problem.latestStatus?problem.latestStatus.replaceAll("_"," "):"Not attempted"}</span><Link className="button button-primary" href={`/coding/${problem.slug}`}>Solve problem</Link></div>
    </article>)}</section>
  </main>;
}
