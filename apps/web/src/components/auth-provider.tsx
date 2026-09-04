"use client";

import { NeonAuthUIProvider } from "@neondatabase/auth-ui";
import type { ReactNode } from "react";
import { authClient } from "@/lib/auth/client";

export function AuthProvider({ children }: { children: ReactNode }) {
  return (
    <NeonAuthUIProvider
      authClient={authClient}
      credentials={{ passwordValidation: { minLength: 8, maxLength: 128 } }}
      redirectTo="/dashboard"
    >
      {children}
    </NeonAuthUIProvider>
  );
}
