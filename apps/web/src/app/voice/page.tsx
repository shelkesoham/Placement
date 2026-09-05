import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AccountMenu } from "@/components/account-menu";
import { getCurrentVoiceInterview } from "@/lib/api/server";
import { auth } from "@/lib/auth/server";
import { startVoiceInterviewAction } from "./actions";

export const metadata: Metadata = { title: "Voice interview" };
export const dynamic = "force-dynamic";

const levels = [
  { value: "beginner", title: "Beginner", detail: "Foundational concepts and clear explanations." },
  { value: "intermediate", title: "Intermediate", detail: "Applied knowledge, tradeoffs, and practical decisions." },
  { value: "advanced", title: "Advanced", detail: "Architecture, edge cases, and deeper technical reasoning." },
] as const;

export default async function VoicePage({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  const { data } = await auth.getSession();
  if (!data?.user) redirect("/auth/sign-in");
  const params = await searchParams;
  const current = await getCurrentVoiceInterview(data.user.id);
  if (current && params.new !== "1") redirect(`/voice/${current.id}`);

  return (
    <main className="dashboard shell">
      <header className="site-header">
        <Link className="brand" href="/dashboard"><span className="brand-mark">P</span>PlacementIQ</Link>
        <div className="header-actions"><Link className="button" href="/dashboard">Dashboard</Link><AccountMenu /></div>
      </header>
      <section className="dashboard-hero">
        <p className="eyebrow">Voice interview</p>
        <h1>Choose your interview level.</h1>
        <p className="hero-copy">The voice interviewer will ask five random questions for your selected role and difficulty, listen to each answer, evaluate it, and move to the next question.</p>
      </section>
      <form className="voice-level-form panel" action={startVoiceInterviewAction}>
        <fieldset>
          <legend>Select difficulty</legend>
          <div className="voice-level-grid">
            {levels.map((level, index) => (
              <label key={level.value} className="voice-level-card">
                <input type="radio" name="level" value={level.value} defaultChecked={index === 0} />
                <span><strong>{level.title}</strong><small>{level.detail}</small></span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="voice-start-row">
          <p className="muted">PlacementIQ stores only the editable transcript and scoring metrics. Your browser may process speech according to its own privacy policy.</p>
          <button className="button button-primary" type="submit">Create voice interview</button>
        </div>
      </form>
    </main>
  );
}
