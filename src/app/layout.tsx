import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import "./globals.css";

export const metadata: Metadata = {
  title: "Cronoss · The interval recorder",
  description: "Schedule HTTP checks and read the record of every attempt.",
  icons: { icon: "/dial.svg" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body><ClerkProvider
    signInUrl="/sign-in" signUpUrl="/sign-up" signInFallbackRedirectUrl="/dashboard"
    signUpFallbackRedirectUrl="/dashboard" afterSignOutUrl="/"
    appearance={{ variables: { colorPrimary: "#285b45", borderRadius: "0.45rem" } }}
  >{children}</ClerkProvider></body></html>;
}
