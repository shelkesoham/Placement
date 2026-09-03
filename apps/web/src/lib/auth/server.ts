import { createNeonAuth } from "@neondatabase/auth/next/server";

function requireEnvironmentVariable(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is required for Neon Auth.`);
  }
  return value;
}

export const auth = createNeonAuth({
  baseUrl: requireEnvironmentVariable("NEON_AUTH_BASE_URL"),
  cookies: {
    secret: requireEnvironmentVariable("NEON_AUTH_COOKIE_SECRET"),
    sessionDataTtl: 300,
  },
});
