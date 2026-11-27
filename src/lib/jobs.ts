import { z } from "zod";

export const jobSchema = z.object({
  name: z.string().trim().min(1).max(80),
  url: z.string().url(),
  method: z.enum(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD"]),
  headers: z.record(z.string(), z.string()).optional().default({}),
  body: z.string().max(10000).optional().nullable(),
  intervalSeconds: z.coerce.number().int().min(60).max(60 * 24 * 30),
  timeoutSeconds: z.coerce.number().int().min(5).max(120),
  retryCount: z.coerce.number().int().min(0).max(5),
});

export type JobInput = z.infer<typeof jobSchema>;

export function nextRunFrom(date: Date, intervalSeconds: number) {
  return new Date(date.getTime() + intervalSeconds * 1000);
}

export function formatInterval(seconds: number) {
  if (seconds % 86400 === 0) return `Every ${seconds / 86400} day${seconds === 86400 ? "" : "s"}`;
  if (seconds % 3600 === 0) return `Every ${seconds / 3600} hour${seconds === 3600 ? "" : "s"}`;
  if (seconds % 60 === 0) return `Every ${seconds / 60} minute${seconds === 60 ? "" : "s"}`;
  return `Every ${seconds} seconds`;
}
