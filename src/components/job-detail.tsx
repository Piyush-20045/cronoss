"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { api, type Job, type Run, messageOf, useSnapshot } from "@/lib/workspace-client";
import { formatInterval } from "@/lib/jobs";
import { hasShortHistory } from "@/lib/history-policy";

export default function JobDetail({ id }: { id: string }) {
  const url = `/api/jobs/${id}`;
  const router = useRouter();
  const load = useCallback(() => Promise.all([api<Job>(url), api<Run[]>(`${url}/runs`)]), [url]);
  const { data, error, refresh } = useSnapshot(load);
  const [busy, setBusy] = useState(false), [message, setMessage] = useState(""), [editing, setEditing] = useState(false);
  async function action(fn: () => Promise<string>) {
    setBusy(true); setMessage("");
    try { setMessage(await fn()); refresh(); } catch (err) { setMessage(messageOf(err)); } finally { setBusy(false); }
  }
  const back = <Link className="text-link" href="/dashboard">← Job register</Link>;
  if (error || !data) return <>{back}<p role="status">{error || "Loading readings…"}</p></>;
  const [job, runs] = data;
  return <>{back}<div className="heading"><div><p className="eyebrow kicker">Job record / {job.enabled ? "Active" : "Paused"}</p><h1>{job.name}</h1><p className="mono">{job.method} · {job.url}</p></div></div>
    <div className="actions"><button disabled={busy} className="button primary" onClick={() => void action(async () => {
      const result = await api<{ error: string | null; responseCode: number | null }>(`${url}/run`, "POST");
      return result.error ?? `Received HTTP ${result.responseCode}.`;
    })}>{busy ? "Working…" : "Run now"}</button><button disabled={busy} className="button outline" onClick={() => void action(async () => { await api(url, "PATCH", { enabled: !job.enabled }); return job.enabled ? "Schedule paused." : "Schedule resumed."; })}>{job.enabled ? "Pause" : "Resume"}</button>
    <button className="button outline" onClick={() => setEditing(!editing)}>Edit schedule</button></div>
    {editing && <form className="panel stack" onSubmit={e => { e.preventDefault(); const form = new FormData(e.currentTarget); void action(async () => {
      await api(url, "PATCH", { name: form.get("name"), intervalSeconds: Number(form.get("interval")), timeoutSeconds: Number(form.get("timeout")), retryCount: Number(form.get("retries") ?? 0) }); setEditing(false); return "Schedule saved.";
    }); }}><h2>Edit schedule</h2><label>Name<input name="name" required defaultValue={job.name} maxLength={80}/></label><div className="form-grid"><label>Interval (seconds)<input type="number" name="interval" required min="60" max="2592000" defaultValue={job.intervalSeconds}/></label><label>Timeout (seconds)<input type="number" name="timeout" required min="5" max="120" defaultValue={job.timeoutSeconds}/></label>{["GET", "HEAD"].includes(job.method) && <label>Retries<input type="number" name="retries" required min="0" max="5" defaultValue={job.retryCount}/></label>}</div><div><button className="button primary" disabled={busy}>Save schedule</button></div></form>}
    {message && <p className="notice" role="status">{message}</p>}
    <div className="stats"><div><small>Interval</small><b>{formatInterval(job.intervalSeconds)}</b></div><div><small>Next due · local time</small><b>{job.enabled ? new Date(job.nextRunAt).toLocaleString() : "Paused"}</b></div><div><small>Last latency</small><b>{job.lastLatencyMs == null ? "—" : `${job.lastLatencyMs} ms`}</b></div></div>
    <h2>Execution history</h2><p>{hasShortHistory(job) ? "Latest 50 attempts from the last 48 hours · older completed attempts are deleted daily" : "Latest 50 attempts · history retained for Supabase and daily-or-slower jobs"} · times shown in your timezone</p>
    {runs.length ? <div className="table-wrap"><table><thead><tr>{["Started", "Trigger", "Attempt", "Result", "HTTP", "Latency", "Note"].map(t => <th key={t}>{t}</th>)}</tr></thead><tbody>{runs.map(run => <tr key={run.id}><td>{new Date(run.startedAt).toLocaleString()}</td><td>{run.trigger ?? "Unrecorded"}</td><td>{run.attemptNumber}</td><td>{run.status}</td><td>{run.responseCode ?? "—"}</td><td>{run.responseTimeMs == null ? "—" : `${run.responseTimeMs} ms`}</td><td>{run.errorMessage === "Target is no longer approved." ? "Legacy worker blocked this URL before sending HTTP. Restart or redeploy old workers using this database." : run.errorMessage ?? "—"}</td></tr>)}</tbody></table></div> : <p className="empty">{hasShortHistory(job) ? "No attempts in the last 48 hours. Run the job or wait for its schedule." : "No attempts recorded yet. Run the job or wait for the next poll."}</p>}
    <button className="danger" disabled={busy} onClick={() => { if (window.confirm(`Delete ${job.name} and its run history?`)) void action(async () => { await api(url, "DELETE"); router.replace("/dashboard"); return "Deleted."; }); }}>Delete job and history</button></>;
}
