import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "@fontsource-variable/noto-sans-devanagari";
import "@fontsource-variable/noto-sans-arabic";
import "@fontsource-variable/noto-sans-sc";
import "@fontsource-variable/noto-sans-jp";
import "./globals.css";
import "./workspace.css";
import "./studio.css";
import "./orbit.css";
import "./review.css";
import "./audit.css";
import "./compact.css";
import "./scripts.css";

// Fonts are self-hosted (src/app/fonts) so builds never depend on reaching
// fonts.googleapis.com — the same IBM Plex / Noto Bengali families as before,
// plus Newsreader as the editorial display face.
const ibmPlexSans = localFont({
  variable: "--font-sans",
  display: "swap",
  src: [
    { path: "./fonts/ibm-plex-sans-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/ibm-plex-sans-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "./fonts/ibm-plex-sans-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "./fonts/ibm-plex-sans-latin-700-normal.woff2", weight: "700", style: "normal" },
  ],
});

const ibmPlexMono = localFont({
  variable: "--font-mono",
  display: "swap",
  src: [
    { path: "./fonts/ibm-plex-mono-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/ibm-plex-mono-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "./fonts/ibm-plex-mono-latin-600-normal.woff2", weight: "600", style: "normal" },
  ],
});

const notoBengali = localFont({
  variable: "--font-bn",
  display: "swap",
  src: [
    {
      path: "./fonts/noto-sans-bengali-bengali-wght-normal.woff2",
      weight: "100 900",
      style: "normal",
    },
  ],
});

const newsreader = localFont({
  variable: "--font-display",
  display: "swap",
  src: [
    { path: "./fonts/newsreader-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "./fonts/newsreader-latin-600-normal.woff2", weight: "600", style: "normal" },
  ],
});

export const metadata: Metadata = {
  title: "NexusProof | Global Procurement & Financial Forensics",
  description: "Trace payment paths, shared bid attributes and collateral claims in documents. Explore the bilingual evidence map and print a case report.",
};

export const viewport: Viewport = {
  themeColor: "#f6f5ef",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${ibmPlexSans.variable} ${ibmPlexMono.variable} ${notoBengali.variable} ${newsreader.variable} h-full antialiased overflow-x-hidden`}
    >
      <body className="min-h-full w-full max-w-[100vw] overflow-x-hidden bg-[#F3F6FC] text-[#0F1A3A] flex flex-col">
        {children}
      </body>
    </html>
  );
}
