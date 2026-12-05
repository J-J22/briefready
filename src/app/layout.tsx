import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Noto_Serif } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

// App text: clean and neutral.
const geist = Geist({ variable: "--font-geist", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
// The client's own words, so they read differently from the app's text.
const notoSerif = Noto_Serif({ variable: "--font-noto-serif", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "BriefReady: check a client request before you quote",
  description: "Paste a messy client request. See what they said, what they left open, and what to ask.",
  applicationName: "BriefReady",
};

export const viewport: Viewport = {
  themeColor: "#0f5e63",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geist.variable} ${geistMono.variable} ${notoSerif.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        {children}
        <Toaster position="bottom-center" theme="light" />
      </body>
    </html>
  );
}
