import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Preserve the original origin on Clerk's same-request rewrite (including local IP bindings).
  skipProxyUrlNormalize: true,
};

export default nextConfig;
