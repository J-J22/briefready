import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Newsreader } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

// App text: clean and neutral.
const geist = Geist({ variable: "--font-geist", subsets: ["latin"] });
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
    <html lang="en" className={`${geist.variable} ${geistMono.variable} ${newsreader.variable} antialiased`}>
      <body className="min-h-dvh">
        {children}
        <Toaster position="bottom-center" theme="light" />
      </body>
    </html>
  );
}
