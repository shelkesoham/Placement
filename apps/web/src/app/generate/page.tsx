import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AccountMenu } from "@/components/account-menu";
import { QuestionGeneratorStudio } from "@/components/question-generator-studio";
import { ApiError,getGenerationHistory,getGenerationOptions } from "@/lib/api/server";
import { auth } from "@/lib/auth/server";

export const metadata:Metadata={title:"AI question generator"};export const dynamic="force-dynamic";
export default async function GeneratePage(){const {data:session}=await auth.getSession();if(!session?.user)redirect("/auth/sign-in");let options;try{options=await getGenerationOptions(session.user.id);}catch(error){if(error instanceof ApiError&&error.status===409)redirect("/onboarding");throw error;}const history=await getGenerationHistory(session.user.id);return <main className="dashboard shell"><header className="site-header"><Link className="brand" href="/dashboard"><span className="brand-mark">P</span>PlacementIQ</Link><div className="header-actions"><Link className="button" href="/dashboard">Dashboard</Link><AccountMenu/></div></header><section className="dashboard-hero compact-hero"><p className="eyebrow">Adaptive practice</p><h1>Generate your next interview question.</h1><p className="hero-copy">Create a private practice question using your role, level, skill evidence, and recent attempts. Generated drafts never enter the shared question bank automatically.</p></section><QuestionGeneratorStudio options={options} initialHistory={history}/></main>;}
