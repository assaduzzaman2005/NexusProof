import type { Metadata } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans, Noto_Sans_Bengali } from "next/font/google";
import "./globals.css";

const ibmPlexSans = IBM_Plex_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const ibmPlexMono = IBM_Plex_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const notoBengali = Noto_Sans_Bengali({
  variable: "--font-bn",
  subsets: ["bengali"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "NexusProof | Global Procurement & Financial Forensics",
  description:
    "Bilingual (EN / বাংলা) global public-procurement and financial-network verification engine with custom 6-registry scope governance, AI unstructured report reasoning, and 3-page visual briefs.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${ibmPlexSans.variable} ${ibmPlexMono.variable} ${notoBengali.variable} h-full antialiased overflow-x-hidden`}
    >
      <body className="min-h-full w-full max-w-[100vw] overflow-x-hidden bg-[#F7F6F3] text-[#1C1A17] flex flex-col">
        {children}
      </body>
    </html>
  );
}
