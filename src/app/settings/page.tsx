import AppShell from "@/components/app-shell";
import Settings from "@/components/settings";

export const dynamic = "force-dynamic";

export default function SettingsPage() {
  return <AppShell><Settings /></AppShell>;
}
