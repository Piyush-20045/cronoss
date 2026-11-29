import AppShell from "@/components/app-shell";
import JobDetail from "@/components/job-detail";

export default async function JobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AppShell><JobDetail id={id} /></AppShell>;
}
