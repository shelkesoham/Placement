"use client";

import { AuthView } from "@neondatabase/auth-ui";
import Link from "next/link";

export function AuthScreen({ path }: { path: string }) {
  return (
    <main className="auth-shell">
      <section className={`auth-card${path === "sign-up" ? " auth-sign-up" : ""}`}>
        <Link className="brand" href="/">
          <span className="brand-mark" aria-hidden="true">P</span>
          PlacementIQ
        </Link>
        <AuthView path={path} />
      </section>
    </main>
  );
}
