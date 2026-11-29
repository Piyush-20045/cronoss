import { auth } from "@clerk/nextjs/server";

export const jobFields = {
  id: true, name: true, url: true, method: true, intervalSeconds: true, timeoutSeconds: true,
  retryCount: true, enabled: true, nextRunAt: true, lastRunAt: true, lastStatus: true,
  lastResponseCode: true, lastLatencyMs: true,
} as const;

export const failure = (error: string, status: number) => Response.json({ error }, { status });
export const missing = () => failure("Job not found.", 404);
export const invalidTarget = () => failure("Use an exact HTTPS endpoint listed in CRONOSS_ALLOWED_TARGETS.", 400);

// The ID is derived from the verified session, never from a client-supplied filter.
export async function withOwner(action: (ownerId: string) => Promise<Response>) {
  const { userId } = await auth();
  if (!userId) return failure("Sign in to access your workspace.", 401);
  return action(userId);
}
