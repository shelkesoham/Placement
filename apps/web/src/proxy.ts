import { auth } from "@/lib/auth/server";

export default auth.middleware({ loginUrl: "/auth/sign-in" });

export const config = {
  matcher: ["/dashboard/:path*", "/progress/:path*", "/skills/:path*", "/onboarding/:path*", "/assessment/:path*", "/coding/:path*", "/written/:path*", "/generate/:path*", "/voice/:path*"],
};
