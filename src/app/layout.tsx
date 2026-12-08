import type { Metadata } from "next";
import { getClientEnv } from "@/lib/env/client";
import "./globals.css";

const env = getClientEnv();

export const metadata: Metadata = {
  metadataBase: new URL(env.NEXT_PUBLIC_APP_URL),
  title: {
    default: "QueueCast — Smart Campus Queue Management System",
    template: "%s | QueueCast",
  },
  description:
    "QueueCast eliminates unnecessary physical waiting in college administrative offices with verified digital queues, live position tracking, and timely turn notifications.",
  keywords: [
    "campus queue management",
    "digital student queue",
    "college office appointment queue",
    "smart campus queue system",
    "QueueCast",
  ],
  openGraph: {
    type: "website",
    title: "QueueCast — Smart Campus Queue Management System",
    description:
      "Digital campus queue management with student verification, real-time tracking, role-based staff desks, and two-ahead turn alerts.",
    siteName: "QueueCast",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col bg-background font-sans text-foreground antialiased">
        {children}
      </body>
    </html>
  );
}
