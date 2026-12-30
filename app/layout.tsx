import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "BriefReady: turn a client message into a clear brief",
  description: "Paste a project request. See what is confirmed, what is unclear and what is missing, with the client's own words as proof.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
