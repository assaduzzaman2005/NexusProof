import type { Metadata } from "next";
import { DocsHub } from "@/components/DocsHub";

export const metadata: Metadata = {
  title: "NexusProof /docs | Live Pitch Deck & Technical Documentation",
  description:
    "YC-style pitch deck, architecture & data-flow diagrams, live system telemetry, team showcase, and admin-controlled documentation for NexusProof.",
};

export default function DocsPage() {
  return <DocsHub />;
}
