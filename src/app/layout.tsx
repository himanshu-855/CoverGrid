import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { LenisProvider } from "@/components/lenis-provider";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const viewport: Viewport = {
  themeColor: "#fff0f4",
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "CoverGrid: Every brand covered, every day",
  description:
    "Deterministic monthly roster scheduling, 11-check coverage validation, and ranked conflict resolution for D2C operations teams.",
  openGraph: {
    title: "CoverGrid: Every brand covered, every day",
    description:
      "Deterministic monthly roster scheduling, 11-check coverage validation, and ranked conflict resolution for D2C operations teams.",
    type: "website",
    siteName: "CoverGrid",
  },
  twitter: {
    card: "summary_large_image",
    title: "CoverGrid: Every brand covered, every day",
    description:
      "Deterministic monthly roster scheduling, 11-check coverage validation, and ranked conflict resolution for D2C operations teams.",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} antialiased`}>
      <body className="min-h-full flex flex-col font-sans bg-background text-foreground">
        <LenisProvider>{children}</LenisProvider>
        <Toaster />
        <Analytics />
      </body>
    </html>
  );
}
