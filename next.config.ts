import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The scheduler is registered once per Node process. npm run dev watches its
  // source separately (nodemon.json); page hot reload alone can't replace its timer.
  // Preserve the original origin on Clerk's same-request rewrite (including local IP bindings).
  skipProxyUrlNormalize: true,
};

export default nextConfig;
