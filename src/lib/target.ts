import { Resolver } from "node:dns/promises";
import { request } from "node:https";
import { isIP } from "node:net";
import ipaddr from "ipaddr.js";

export class TargetError extends Error {}
const resolver = new Resolver({ timeout: 2000, tries: 2 });

export function targetUrl(raw: string) {
  let url: URL;
  try { url = new URL(raw); } catch { throw new TargetError("Enter a valid HTTPS endpoint."); }
  if (url.protocol !== "https:" || url.port || url.username || url.password || /[?#]/.test(url.href)) {
    throw new TargetError("Use HTTPS on port 443 without credentials, query parameters, or a fragment.");
  }
  if (!url.hostname.includes(".") || isIP(url.hostname) || !/^[a-z0-9.-]+$/.test(url.hostname) || /(?:^|\.)(?:localhost|local|internal)\.?$/.test(url.hostname)) {
    throw new TargetError("Use a public domain name rather than a local hostname or IP address.");
  }
  return url;
}

// Vet every DNS answer. Keep outbound support IPv4-only rather than silently falling back
// to an unchecked IPv6 address. The Azure fabric IP is special despite its global prefix.
export async function resolveTarget(raw: string, lookup = (host: string) => resolver.resolve4(host)) {
  const url = targetUrl(raw);
  const addresses = await lookup(url.hostname).catch(() => { throw new TargetError("This domain has no reachable public IPv4 DNS record."); });
  if (!addresses.length || addresses.some(ip => isIP(ip) !== 4 || ipaddr.parse(ip).range() !== "unicast" || ip === "168.63.129.16")) {
    throw new TargetError("This domain must resolve only to public IPv4 addresses.");
  }
  return { url, address: addresses[0] };
}

type OutboundRequest = { method: string; headers?: Record<string, string>; body?: string | null; timeoutSeconds: number };

export async function requestStatus(raw: string, options: OutboundRequest): Promise<number> {
  const signal = AbortSignal.timeout(options.timeoutSeconds * 1000);
  const { url, address } = await resolveTarget(raw);
  // Connect to the address we just checked; keep the domain for TLS verification and Host.
  // No second DNS lookup, redirect following, proxy environment, or response-body buffering.
  return new Promise((resolve, reject) => {
    const req = request({ hostname: address, port: 443, servername: url.hostname,
      path: url.pathname, method: options.method, agent: false, signal, maxHeaderSize: 16384,
      headers: { ...options.headers, host: url.host },
    }, response => { resolve(response.statusCode ?? 0); response.destroy(); });
    req.on("error", reject);
    req.end(options.body ?? undefined);
  });
}
