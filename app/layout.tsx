import type { Metadata } from "next";
import { Anton, Geist, Geist_Mono, Sora } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import content from "@/data/content.json";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const sora = Sora({
  variable: "--font-sora",
  subsets: ["latin"],
});

// Compact poster face for the keywords written across the sky.
const anton = Anton({ variable: "--font-anton", subsets: ["latin"], weight: ["400"] });

export const metadata: Metadata = {
  title: `${content.personal.name} - ${content.personal.title}`,
  description: content.personal.summary,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // suppressHydrationWarning: the theme script may add .light before
    // hydration, and browser extensions inject attributes on <body>.
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${sora.variable} ${anton.variable} h-full antialiased`}
    >
      <head>
        {/* Applies the saved theme and covers the page for the phone intro.
            It has to block: next/script's beforeInteractive runs before
            hydration but after the first paint, which shows as a flash. */}
        {/* eslint-disable-next-line @next/next/no-sync-scripts */}
        <script src="/theme-init.js" />
      </head>
      <body suppressHydrationWarning className="min-h-full flex flex-col">
        {children}
        {/* Cookieless page-view analytics. Only sends anything from a Vercel
            production deployment, so local development stays silent. */}
        <Analytics />
      </body>
    </html>
  );
}
