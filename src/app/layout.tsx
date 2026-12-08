import type { Metadata, Viewport } from "next";
import { Geist_Mono, Inter, Manrope, Newsreader } from "next/font/google";
import { HandoffProvider } from "@/components/check/HandoffProvider";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

// App text: readable when small and dense.
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
// Headings and the wordmark.
const manrope = Manrope({ variable: "--font-manrope", subsets: ["latin"] });
// Labels, counts and small caps.
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
// The client's own words (and the headline's second line), so they read as quoted speech.
const newsreader = Newsreader({ variable: "--font-newsreader", subsets: ["latin"], style: ["normal", "italic"] });

export const metadata: Metadata = {
  title: "BriefReady: quote the work, not the guess",
  description: "Paste a client's message. See what they said, what's missing, and what to ask before you quote.",
  applicationName: "BriefReady",
};

export const viewport: Viewport = {
  themeColor: "#070b1a",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${manrope.variable} ${geistMono.variable} ${newsreader.variable} antialiased`}>
      <body className="min-h-dvh">
        <HandoffProvider>{children}</HandoffProvider>
        <Toaster position="top-center" theme="light" offset={72} mobileOffset={{ top: 72 }} />
      </body>
    </html>
  );
}
