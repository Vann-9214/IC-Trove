import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { TopBar } from "@/components/TopBar";
import { getSiteContent } from "@/lib/data";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export function generateMetadata(): Metadata {
  const site = getSiteContent();
  return {
    title: {
      default: site.heroHeadline,
      template: `%s · ${site.heroHeadline}`,
    },
    description: site.heroTagline,
    robots: {
      index: false,
      follow: false,
    },
    openGraph: {
      title: site.heroHeadline,
      description: site.heroTagline,
      type: "website",
    },
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body className="font-sans antialiased min-h-screen flex flex-col">
        <TopBar />
        <div className="flex-1">{children}</div>
        <footer className="border-t border-[var(--border)] mt-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs font-mono text-[var(--ink-muted)]">
            <span>IC Trove</span>
            <span>Curated archive · Static export</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
