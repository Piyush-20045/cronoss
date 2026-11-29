"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Plus, Radio } from "lucide-react";
import { api, type Job, messageOf, useSnapshot } from "@/lib/workspace-client";
import { formatInterval } from "@/lib/jobs";

const loadJobs = () => api<Job[]>("/api/jobs");

const presets = {
  custom: { label: "Custom HTTP task", interval: 5, timeout: 30, example: "https://your-service.example/health", hint: "Use a public endpoint you operate or have permission to schedule." },
  render: { label: "Render service check", interval: 10, timeout: 90, example: "https://your-service.onrender.com/ping", hint: "Use your Render backend’s health route, rather than a cached frontend page. The longer timeout leaves room for a cold start." },
  supabase: { label: "Supabase database check", interval: 1440, timeout: 30, example: "https://your-project.supabase.co/rest/v1/rpc/cronoss_ping", hint: "Call a read-only database function once a day. A successful response checks the database path, not just the Supabase gateway." },
};

function NewJob({ done, cancel }: { done: () => void; cancel: () => void }) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [method, setMethod] = useState("GET");
  const [kind, setKind] = useState<keyof typeof presets>("custom");
  const preset = presets[kind];
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSaving(true); setError("");
    try {
      const headers = JSON.parse(String(form.get("headers") || "{}"));
      if (kind === "supabase") headers.apikey = String(form.get("publishableKey")).trim();
      await api("/api/jobs", "POST", { name: form.get("name"), url: form.get("url"), method,
        intervalSeconds: Number(form.get("interval")) * 60, timeoutSeconds: Number(form.get("timeout")),
        retryCount: Number(form.get("retries") ?? 0), body: form.get("body") || null, headers });
      done();
    } catch (err) { setError(err instanceof SyntaxError ? "Headers must be a valid JSON object." : messageOf(err)); }
    finally { setSaving(false); }
  }
  return <form onSubmit={submit} className="panel stack" aria-label="Create a job"><h2>New job</h2>
    <label>Start with a recipe<select value={kind} onChange={e => { setKind(e.target.value as keyof typeof presets); setMethod("GET"); }}>{Object.entries(presets).map(([value, item]) => <option key={value} value={value}>{item.label}</option>)}</select></label>
    <label>Name<input name="name" required maxLength={80} placeholder="Production health check" autoFocus /></label>
    <label>Endpoint URL<input name="url" type="url" inputMode="url" required maxLength={2048} placeholder={preset.example} aria-describedby="url-help" /></label>
    <small id="url-help">{preset.hint}</small>
    {kind === "supabase" && <><details><summary>Set up the read-only check</summary><p>Run this in your project’s SQL Editor, then use the RPC URL shown above with your project reference.</p><pre style={{whiteSpace:"pre-wrap"}}>{`create or replace function public.cronoss_ping()\nreturns integer language sql stable security invoker\nas $$ select 1 $$;\ngrant execute on function public.cronoss_ping() to anon;`}</pre></details>
      <label>Supabase publishable key<input name="publishableKey" type="password" required autoComplete="off" placeholder="sb_publishable_…" /></label><small>Use the publishable key from your project’s API settings. No service-role key or database password is needed.</small></>}
    <div className="form-grid"><label>Method<select value={method} onChange={e => setMethod(e.target.value)}>{["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"].map(m => <option key={m}>{m}</option>)}</select></label>
      <label>Interval (minutes)<input key={kind} type="number" name="interval" defaultValue={preset.interval} min="1" max="43200" required /></label>
      <label>Timeout (seconds)<input key={kind} type="number" name="timeout" defaultValue={preset.timeout} min="5" max="120" required /></label>
      {["GET", "HEAD"].includes(method) && <label>Retries<input type="number" name="retries" defaultValue="2" min="0" max="5" required /></label>}</div>
    <details><summary>Request settings</summary><div className="stack"><label>Optional headers (JSON)<textarea name="headers" spellCheck={false} placeholder={'{"accept":"application/json"}'} /></label>
      <small>Allowed keys: accept, authorization, content-type, x-api-key, apikey. Values are encrypted when saved.</small>
      {!["GET", "HEAD"].includes(method) && <label>Request body<textarea name="body" maxLength={10000}/></label>}</div></details>
    {error && <p className="notice" role="alert">{error}</p>}
    <div className="actions"><button className="button primary" disabled={saving}>{saving ? "Saving…" : "Create job"}</button><button type="button" className="button outline" onClick={cancel}>Cancel</button></div></form>;
}

export default function Dashboard() {
  const { data, error, refresh } = useSnapshot(loadJobs);
  const [adding, setAdding] = useState(false), [query, setQuery] = useState("");
  const filtered = data?.filter(job => `${job.name} ${job.url}`.toLowerCase().includes(query.toLowerCase()));
  return <><div className="heading"><div><p className="eyebrow kicker">Workspace / 01</p><h1>Job register<span>.</span></h1><p>Your scheduled requests and their latest readings.</p></div>
    <button className="button primary" onClick={() => setAdding(v => !v)} aria-expanded={adding}><Plus size={16}/> New job</button></div>
    {adding && <NewJob done={() => { setAdding(false); refresh(); }} cancel={() => setAdding(false)} />}
    <div className="stats">{[["Registered", data?.length], ["On schedule", data?.filter(j => j.enabled).length], ["Last run failed", data?.filter(j => j.lastStatus === "failed").length]].map(([k,v]) => <div key={k}><small>{k}</small><strong>{v ?? "—"}</strong></div>)}</div>
    <section aria-label="Monitored jobs"><div className="list-head"><h2>Monitored jobs</h2><input type="search" aria-label="Search jobs" placeholder="Search by name or URL" value={query} onChange={e => setQuery(e.target.value)} /></div>
      {error && <p className="notice" role="alert">{error} <button onClick={refresh}>Retry</button></p>}
      {!data && !error && <p role="status">Loading register…</p>}
      {filtered?.length === 0 && <div className="empty"><Radio size={28}/><h3>{data?.length ? "No matching jobs" : "Your first reading starts here."}</h3><p>{data?.length ? "Try another name or URL." : "Create a job to start recording checks against your endpoint."}</p></div>}
      {filtered?.map(job => <Link className="job-row" key={job.id} href={`/jobs/${job.id}`}><div><strong>{job.name}</strong><small>{job.method} · {job.url}</small></div><span>{formatInterval(job.intervalSeconds)}</span><b className="badge">{!job.enabled ? "Paused" : job.lastStatus ?? "Queued"}</b><ArrowUpRight size={16}/></Link>)}</section></>;
}
