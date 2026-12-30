import type { Metadata } from "next";
import { Anton, Geist, Geist_Mono, Sora } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import content from "@/data/content.json";
import { SITE_DESCRIPTION, SITE_URL } from "@/lib/site";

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

const title = `${content.personal.name} - ${content.personal.title}`;

// The preview picture is app/opengraph-image.jpg, which Next.js links by itself.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title,
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: {
    type: "profile",
    url: "/",
    siteName: content.personal.name,
    locale: "en_CA",
    title,
    description: SITE_DESCRIPTION,
  },
  twitter: { card: "summary_large_image", title, description: SITE_DESCRIPTION },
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
      <body suppressHydrationWarning>
        {children}
        {/* Cookieless page-view analytics. Only sends anything from a Vercel
            production deployment, so local development stays silent. */}
        <Analytics />
      </body>
    </html>
  );
}
