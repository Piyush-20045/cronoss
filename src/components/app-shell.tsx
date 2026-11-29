import { UserButton } from "@clerk/nextjs";
import Link from "next/link";
import Brand from "./brand";

export default function AppShell({ children }: { children: React.ReactNode }) {
  return <div className="sheet"><header className="mast"><Brand/><nav aria-label="Workspace"><Link href="/dashboard">Jobs</Link><Link href="/settings">Settings</Link><UserButton /></nav></header>
    <main className="workspace">{children}</main><footer className="foot"><span>Cronoss / Workspace</span><Link href="/#field-guide">Field guide ↗</Link></footer></div>;
}
