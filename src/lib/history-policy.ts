export const HISTORY_WINDOW_MS = 48 * 60 * 60 * 1000;
export const CLEANUP_INTERVAL_MS = 24 * 60 * 60 * 1000;

/** Daily jobs generate little history. Supabase checks remain exempt at any interval. */
export function hasShortHistory(job: { intervalSeconds: number; url: string }) {
  const host = new URL(job.url).hostname;
  return job.intervalSeconds < 86400 && !host.endsWith(".supabase.co");
}
