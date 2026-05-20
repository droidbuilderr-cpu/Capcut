import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Viral Shorts Evolve — Studio",
  description:
    "Autonomous, ASI-Evolve-style web studio for viral YouTube Shorts about human facts.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
