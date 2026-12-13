import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import "./workspace.css";
import "./studio.css";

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
  description:
    "Bilingual (EN / বাংলা) global public-procurement and financial-network verification engine with custom 6-registry scope governance, AI unstructured report reasoning, and 3-page visual briefs.",
};

export const viewport: Viewport = {
  themeColor: "#f5f7fc",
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
