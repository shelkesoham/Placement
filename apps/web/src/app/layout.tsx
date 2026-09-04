import type { Metadata } from "next";
import "@neondatabase/auth-ui/css";
import "./globals.css";
import { AuthProvider } from "@/components/auth-provider";

export const metadata: Metadata = {
  title: {
    default: "PlacementIQ",
    template: "%s | PlacementIQ",
  },
  description:
    "Role-based assessments, evidence-backed scores, and focused preparation plans.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
