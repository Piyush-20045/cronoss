import AppShell from "@/components/app-shell";
import Dashboard from "@/components/dashboard";
import { allowedTarget } from "@/lib/target";

export const dynamic = "force-dynamic";

export default function DashboardPage() {
  const targets = (process.env.CRONOSS_ALLOWED_TARGETS ?? "").split(",").map(s => s.trim()).filter(url => allowedTarget(url));
  return <AppShell><Dashboard targets={targets} /></AppShell>;
}
