import Link from "next/link";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import Brand from "@/components/brand";

function Recorder() {
  return <figure className="recorder" aria-label="Illustration of a five-minute interval recorder with an example HTTP response">
    <div className="recorder-caption"><span>FIG. 01 / INTERVAL RECORDER</span><span>CR—05</span></div>
    <svg viewBox="0 0 340 260" aria-hidden="true">
      <g fill="none" stroke="#557565"><path d="M8 130h324M170 3v252" strokeDasharray="2 5"/><circle cx="170" cy="130" r="111"/><circle cx="170" cy="130" r="84" strokeDasharray="2 6"/></g>
      {/* The same 60 divisions as a clock face; every fifth mark signals an interval. */}
      {Array.from({ length: 60 }, (_, i) => <line key={i} x1="170" x2="170" y1="21" y2={i % 5 ? 28 : 38} stroke={i % 5 ? "#86a390" : "#f2e8d0"} strokeWidth={i % 5 ? 1 : 2} transform={`rotate(${i * 6} 170 130)`} />)}
      <path d="M170 130l66-66" stroke="#fc9861" strokeWidth="4"/><circle cx="170" cy="130" r="8" fill="#fc9861"/>
      <text x="170" y="178" textAnchor="middle" fill="#eee7d3" fontSize="23" fontFamily="monospace">05:00</text>
    </svg>
    <figcaption><span className="eyebrow">Sample reading</span><span>GET /health <b>200 OK</b></span></figcaption>
  </figure>;
}

const steps = [
  ["Set the interval", "Paste your service’s HTTPS endpoint, choose a request method, and set how often to call it."],
  ["Leave it on watch", "The worker picks up due jobs, enforces timeouts, and backs off between retries."],
  ["Read the record", "Inspect each attempt’s status, response code, and latency in your own workspace."],
];

export default function LandingPage() {
  return <div className="sheet"><header className="mast"><Brand /><nav><a className="wide-only" href="#field-guide">Field guide</a><Link className="button outline" href="/dashboard">Open workspace <ArrowUpRight size={15}/></Link></nav></header>
    <main><section className="hero"><div><p className="eyebrow kicker">Operations fieldnotes <i/> No. 01</p>
      <h1>Keep time.<br/><em>Keep watch.</em></h1><p className="lead">A field recorder for your HTTP jobs. Schedule a request, leave it running, and see exactly what came back.</p>
      <div className="actions"><Link className="button primary" href="/dashboard">Start monitoring <ArrowUpRight size={16}/></Link><a className="text-link" href="#field-guide">How it works <ArrowDown size={14}/></a></div>
    </div><Recorder /></section>
    <section id="field-guide" className="guide"><div className="section-label eyebrow">Field guide <i/> From endpoint to evidence</div><div className="steps">{steps.map(([title, text], i) => <article key={title}><span className="number">0{i+1} /</span><h2>{title}</h2><p>{text}</p></article>)}</div></section></main>
    <footer className="foot"><Brand/><span>HTTP scheduling & execution history</span></footer></div>;
}
