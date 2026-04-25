import type { Metadata } from "next";
import { Space_Grotesk, IBM_Plex_Mono } from "next/font/google";

import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"]
});

const ibmPlexMono = IBM_Plex_Mono({
  variable: "--font-ibm-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500", "700"]
});

export const metadata: Metadata = {
  metadataBase: new URL("https://api-response-time-sla-monitor.vercel.app"),
  title: "API Response Time SLA Monitor | Track Breaches and Claim Vendor Credits",
  description:
    "Monitor response times and uptime across API providers, quantify SLA breach costs, and generate vendor-ready claim reports.",
  keywords: [
    "API monitoring",
    "SLA breach tracking",
    "vendor uptime reporting",
    "response time monitoring",
    "SRE tooling"
  ],
  openGraph: {
    type: "website",
    title: "API Response Time SLA Monitor",
    description:
      "Track API uptime and latency, calculate SLA penalties, and export reports for vendor credit claims.",
    url: "https://api-response-time-sla-monitor.vercel.app",
    siteName: "API Response Time SLA Monitor"
  },
  twitter: {
    card: "summary_large_image",
    title: "API Response Time SLA Monitor",
    description:
      "Realtime API SLA tracking, breach cost estimation, and vendor reporting in one dashboard."
  }
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${spaceGrotesk.variable} ${ibmPlexMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
