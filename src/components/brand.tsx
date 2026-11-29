import Link from "next/link";
import { Timer } from "lucide-react";

export default function Brand() {
  return <Link className="brand" href="/" aria-label="Cronoss home"><Timer size={22} />cronoss<span>.</span></Link>;
}
