/** Exact operator-owned endpoints, not host suffixes. Never forward a request to a redirect. */
export function allowedTarget(raw: string, list = process.env.CRONOSS_ALLOWED_TARGETS ?? "") {
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) return false;
    return list.split(",").some((entry) => {
      try { return new URL(entry.trim()).href === url.href; } catch { return false; }
    });
  } catch { return false; }
}
