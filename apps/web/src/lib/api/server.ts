import "server-only";
import type { OnboardingInput } from "@/lib/onboarding";

export type Role = {
  id: string;
  slug: string;
  name: string;
  description: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type Profile = OnboardingInput & {
  authUserId: string;
  onboardingCompletedAt: string;
  createdAt: string;
  updatedAt: string;
};

export type DashboardLearner = {
  displayName: string;
  experienceLevel: "beginner" | "intermediate" | "advanced";
  primaryLanguage: string;
  weeklyGoalMinutes: number;
  roleName: string;
};

export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = "ApiError";
  }
}

function getApiConfiguration() {
  const url = process.env.API_INTERNAL_URL ?? "http://127.0.0.1:4000";
  const key = process.env.INTERNAL_API_KEY ?? process.env.NEON_AUTH_COOKIE_SECRET;
  if (!key) throw new Error("INTERNAL_API_KEY must be configured.");
  return { url, key };
}

async function apiRequest<T>(path: string, userId: string, init?: RequestInit): Promise<T> {
  const { url, key } = getApiConfiguration();
  const response = await fetch(new URL(path, url), {
    ...init,
    cache: "no-store",
    headers: {
      "content-type": "application/json",
      "x-internal-api-key": key,
      "x-user-id": userId,
      ...init?.headers,
    },
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => ({ error: "Backend request failed" })) as { error?: string };
    throw new ApiError(response.status, payload.error ?? "Backend request failed");
  }
  return response.json() as Promise<T>;
}

export function getOnboardingData(userId: string) {
  return apiRequest<{ roles: Role[]; profile: Profile | null }>("/v1/onboarding", userId);
}

export function saveProfile(userId: string, input: OnboardingInput) {
  return apiRequest<{ profile: Profile }>("/v1/profile", userId, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export async function getDashboard(userId: string) {
  const response = await apiRequest<{ learner: DashboardLearner }>("/v1/dashboard", userId);
  return response.learner;
}
