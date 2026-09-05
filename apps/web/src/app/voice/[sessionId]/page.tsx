import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AccountMenu } from "@/components/account-menu";
import { VoiceInterviewWorkspace } from "@/components/voice-interview-workspace";
import { getVoiceInterview } from "@/lib/api/server";
import { auth } from "@/lib/auth/server";
export const metadata:Metadata={title:"Voice interview session"};export const dynamic="force-dynamic";
export default async function VoiceSessionPage({params}:PageProps<"/voice/[sessionId]">){const {data}=await auth.getSession();if(!data?.user)redirect("/auth/sign-in");const {sessionId}=await params;const session=await getVoiceInterview(data.user.id,sessionId);return <main className="coding-shell shell"><header className="site-header"><Link className="brand" href="/dashboard"><span className="brand-mark">P</span>PlacementIQ</Link><div className="header-actions"><Link className="button" href="/dashboard">Dashboard</Link><AccountMenu/></div></header><VoiceInterviewWorkspace initialSession={session}/></main>}
