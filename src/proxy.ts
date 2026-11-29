import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

const workspace = createRouteMatcher(["/dashboard(.*)", "/jobs(.*)", "/settings(.*)"]);

export default clerkMiddleware(async (auth, request) => {
  if (workspace(request)) await auth.protect();
  // API routes return JSON 401s themselves and check ownership at the database.
});

export const config = {
  // Health probes and the public landing page don't need a Clerk handshake.
  matcher: ["/dashboard/:path*", "/jobs/:path*", "/settings/:path*", "/api/jobs/:path*", "/sign-in/:path*", "/sign-up/:path*", "/__clerk/:path*"],
};
