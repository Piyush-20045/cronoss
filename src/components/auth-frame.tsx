import Brand from "./brand";

export default function AuthFrame({ children }: { children: React.ReactNode }) {
  return <main className="auth-frame"><Brand />{children}</main>;
}
