import { db } from "@/lib/db";

export default async function Settings() {
  const reachable = await db.$queryRaw`SELECT 1`.then(() => true, () => false);
  return <><div className="heading"><div><p className="eyebrow kicker">Workspace / 02</p><h1>Settings<span>.</span></h1><p>Configuration for this Cronoss instance.</p></div></div>
    <dl className="settings"><dt>Account</dt><dd>Open your avatar in the navigation to manage your Clerk profile or sign out.</dd><dt>Database</dt><dd>{reachable ? "PostgreSQL responded to a test query." : "Database unavailable. Check DATABASE_URL and your database service."}</dd><dt>Automatic checks</dt><dd>{process.env.CRONOSS_SCHEDULER === "off" ? "Disabled by configuration." : "Configured to poll every 15 seconds while the server is running."}</dd><dt>Approved endpoints</dt><dd>Set CRONOSS_ALLOWED_TARGETS on the server and restart to change the list in the job form.</dd></dl></>;
}
