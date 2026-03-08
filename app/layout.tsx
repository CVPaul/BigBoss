import type { Metadata } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "BigBoss",
  description: "BigBoss boots an AI boss that proactively hires humans.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
