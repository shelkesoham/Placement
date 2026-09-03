import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { auth } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { data: session } = await auth.getSession();
  const authenticated = Boolean(session?.user);

  return (
    <main className="shell">
      <SiteHeader authenticated={authenticated} />
      <section className="hero">
        <div>
          <p className="eyebrow">Know what to improve next</p>
          <h1>Turn interview practice into measurable progress.</h1>
          <p className="hero-copy">
            PlacementIQ evaluates the skills your target role actually needs, then
            builds a focused preparation path from your evidence—not guesswork.
          </p>
          <div className="button-row">
            <Link
              className="button button-primary"
              href={authenticated ? "/dashboard" : "/auth/sign-up"}
            >
              {authenticated ? "Open dashboard" : "Create your free profile"}
            </Link>
            <Link className="button" href={authenticated ? "/onboarding" : "/auth/sign-in"}>
              {authenticated ? "Update goal" : "I already have an account"}
            </Link>
          </div>
        </div>
        <aside className="preview-card" aria-label="Example readiness summary">
          <p className="eyebrow">SDE readiness preview</p>
          <div className="score-ring" aria-label="74 percent readiness" />
          <div className="skill-row">
            <span>Programming</span><div className="meter"><span style={{ width: "82%" }} /></div><b>82</b>
          </div>
          <div className="skill-row">
            <span>DSA</span><div className="meter"><span style={{ width: "68%" }} /></div><b>68</b>
          </div>
          <div className="skill-row">
            <span>SQL</span><div className="meter"><span style={{ width: "72%" }} /></div><b>72</b>
          </div>
        </aside>
      </section>
    </main>
  );
}
