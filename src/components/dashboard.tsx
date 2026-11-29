"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Plus, Radio } from "lucide-react";
import { api, type Job, messageOf, useSnapshot } from "@/lib/workspace-client";
import { formatInterval } from "@/lib/jobs";

const loadJobs = () => api<Job[]>("/api/jobs");

function NewJob({ targets, done, cancel }: { targets: string[]; done: () => void; cancel: () => void }) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [method, setMethod] = useState("GET");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSaving(true); setError("");
    try {
      const headers = JSON.parse(String(form.get("headers") || "{}"));
      await api("/api/jobs", "POST", { name: form.get("name"), url: form.get("url"), method,
        intervalSeconds: Number(form.get("interval")) * 60, timeoutSeconds: Number(form.get("timeout")),
        retryCount: Number(form.get("retries") ?? 0), body: form.get("body") || null, headers });
      done();
    } catch (err) { setError(err instanceof SyntaxError ? "Headers must be a valid JSON object." : messageOf(err)); }
    finally { setSaving(false); }
  }
  return <form onSubmit={submit} className="panel stack" aria-label="Create a job"><h2>New job</h2>
    <label>Name<input name="name" required maxLength={80} placeholder="Production health check" autoFocus /></label>
    <label>Approved endpoint<select name="url" required>{targets.map(url => <option key={url}>{url}</option>)}</select></label>
    {!targets.length && <p role="alert">Add an HTTPS URL to CRONOSS_ALLOWED_TARGETS and restart the server first.</p>}
    <div className="form-grid"><label>Method<select value={method} onChange={e => setMethod(e.target.value)}>{["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"].map(m => <option key={m}>{m}</option>)}</select></label>
      <label>Interval (minutes)<input type="number" name="interval" defaultValue="5" min="1" max="43200" required /></label>
      <label>Timeout (seconds)<input type="number" name="timeout" defaultValue="30" min="5" max="120" required /></label>
      {["GET", "HEAD"].includes(method) && <label>Retries<input type="number" name="retries" defaultValue="2" min="0" max="5" required /></label>}</div>
    <details><summary>Request settings</summary><div className="stack"><label>Optional headers (JSON)<textarea name="headers" spellCheck={false} placeholder={'{"accept":"application/json"}'} /></label>
      <small>Allowed keys: accept, authorization, content-type, x-api-key. Values are encrypted when saved.</small>
      {!["GET", "HEAD"].includes(method) && <label>Request body<textarea name="body" maxLength={10000}/></label>}</div></details>
    {error && <p className="notice" role="alert">{error}</p>}
    <div className="actions"><button className="button primary" disabled={saving || !targets.length}>{saving ? "Saving…" : "Create job"}</button><button type="button" className="button outline" onClick={cancel}>Cancel</button></div></form>;
}

export default function Dashboard({ targets }: { targets: string[] }) {
  const { data, error, refresh } = useSnapshot(loadJobs);
  const [adding, setAdding] = useState(false), [query, setQuery] = useState("");
  const filtered = data?.filter(job => `${job.name} ${job.url}`.toLowerCase().includes(query.toLowerCase()));
  return <><div className="heading"><div><p className="eyebrow kicker">Workspace / 01</p><h1>Job register<span>.</span></h1><p>Your scheduled requests and their latest readings.</p></div>
    <button className="button primary" onClick={() => setAdding(v => !v)} aria-expanded={adding}><Plus size={16}/> New job</button></div>
    {adding && <NewJob targets={targets} done={() => { setAdding(false); refresh(); }} cancel={() => setAdding(false)} />}
    <div className="stats">{[["Registered", data?.length], ["On schedule", data?.filter(j => j.enabled).length], ["Last run failed", data?.filter(j => j.lastStatus === "failed").length]].map(([k,v]) => <div key={k}><small>{k}</small><strong>{v ?? "—"}</strong></div>)}</div>
    <section aria-label="Monitored jobs"><div className="list-head"><h2>Monitored jobs</h2><input type="search" aria-label="Search jobs" placeholder="Search by name or URL" value={query} onChange={e => setQuery(e.target.value)} /></div>
      {error && <p className="notice" role="alert">{error} <button onClick={refresh}>Retry</button></p>}
      {!data && !error && <p role="status">Loading register…</p>}
      {filtered?.length === 0 && <div className="empty"><Radio size={28}/><h3>{data?.length ? "No matching jobs" : "Your first reading starts here."}</h3><p>{data?.length ? "Try another name or URL." : "Create a job to start recording checks against your endpoint."}</p></div>}
      {filtered?.map(job => <Link className="job-row" key={job.id} href={`/jobs/${job.id}`}><div><strong>{job.name}</strong><small>{job.method} · {job.url}</small></div><span>{formatInterval(job.intervalSeconds)}</span><b className="badge">{!job.enabled ? "Paused" : job.lastStatus ?? "Queued"}</b><ArrowUpRight size={16}/></Link>)}</section></>;
}
