import Link from "next/link";

export function SiteHeader({ authenticated = false }: { authenticated?: boolean }) {
  return (
    <header className="site-header">
      <Link className="brand" href="/">
        <span className="brand-mark" aria-hidden="true">P</span>
        PlacementIQ
      </Link>
      <nav className="header-actions" aria-label="Primary navigation">
        {authenticated ? (
          <Link className="button" href="/dashboard">Dashboard</Link>
        ) : (
          <>
            <Link className="button" href="/auth/sign-in">Sign in</Link>
            <Link className="button button-primary" href="/auth/sign-up">Start free</Link>
          </>
        )}
      </nav>
    </header>
  );
}
