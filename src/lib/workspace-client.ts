import { useCallback, useEffect, useState } from "react";

export type Job = { id: string; name: string; url: string; method: string; intervalSeconds: number; timeoutSeconds: number; retryCount: number; enabled: boolean; lastStatus: string | null; nextRunAt: string; lastRunAt: string | null; lastLatencyMs: number | null; lastResponseCode: number | null };
export type Run = { id: string; status: string; trigger: string | null; responseCode: number | null; responseTimeMs: number | null; startedAt: string; attemptNumber: number; errorMessage: string | null };

export async function api<T>(url: string, method = "GET", body?: unknown): Promise<T> {
  const res = await fetch(url, { method, cache: "no-store", headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error ?? `Request failed (HTTP ${res.status}).`);
  return data as T;
}

export const messageOf = (error: unknown) => error instanceof Error ? error.message : "Request failed. Please retry.";

// Poll a read-only snapshot; ignore late responses after refreshes or navigation.
export function useSnapshot<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision(n => n + 1), []);
  useEffect(() => {
    let live = true;
    let fetching = false;
    async function poll() {
      if (fetching) return;
      fetching = true;
      try { const result = await load(); if (live) { setData(result); setError(""); } }
      catch (err) { if (live) setError(messageOf(err)); }
      finally { fetching = false; }
    }
    void poll();
    const timer = setInterval(() => { if (!document.hidden) void poll(); }, 15_000);
    return () => { live = false; clearInterval(timer); };
  }, [load, revision]);
  return { data, error, refresh };
}
