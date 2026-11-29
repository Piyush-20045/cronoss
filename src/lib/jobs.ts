import { z } from "zod";

export const jobSchema = z.object({
  name: z.string().trim().min(1).max(80),
  url: z.url({ protocol: /^https$/ }).max(2048),
  method: z.enum(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD"]),
  // Only application headers: routing, hop-by-hop and proxy headers are not user input.
  headers: z.partialRecord(z.enum(["authorization", "content-type", "accept", "x-api-key", "apikey"]), z.string().max(4096).regex(/^[\x20-\x7e]*$/)).optional(),
  body: z.string().max(10000).optional().nullable(),
  intervalSeconds: z.number().int().min(60).max(86400 * 30),
  timeoutSeconds: z.number().int().min(5).max(120),
  retryCount: z.number().int().min(0).max(5),
}).strict();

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
