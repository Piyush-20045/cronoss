import AppShell from "@/components/app-shell";
import Dashboard from "@/components/dashboard";

export const dynamic = "force-dynamic";

export default function DashboardPage() {
  return <AppShell><Dashboard /></AppShell>;
}
