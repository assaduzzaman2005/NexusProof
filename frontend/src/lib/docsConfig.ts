export interface TeamMember {
  id: string;
  name: string;
  role: string;
  email: string;
  avatarUrl?: string;
}

export interface PitchSlide {
  id: string;
  title: string;
  body: string;
}

export interface DocSectionItem {
  id: string;
  code: string;
  title: string;
  summary: string;
  bullets: string[];
}

export interface AccessControlConfig {
  enabled: boolean;
  scheduleMode: "always" | "window";
  startDateTime: string;
  endDateTime: string;
}

export interface DocsVersionSnapshot {
  version: string;
  savedAt: string;
  note: string;
  config: DocsContentState;
}

export interface DocsContentState {
  teamName: string;
  teamMembers: TeamMember[];
  pitchSlides: PitchSlide[];
  sections: DocSectionItem[];
}

export interface DocsStorePayload {
  access: AccessControlConfig;
  published: DocsContentState;
  draft: DocsContentState;
  versions: DocsVersionSnapshot[];
}

export const DOCS_STORAGE_KEY = "nexusproof_docs_hub_v1";

export const DEFAULT_ACCESS_CONFIG: AccessControlConfig = {
  enabled: true,
  scheduleMode: "always",
  startDateTime: "2026-06-10T00:00",
  endDateTime: "2026-06-14T23:59",
};

export const DEFAULT_DOCS_CONTENT: DocsContentState = {
  teamName: "NexusProof Core",
  teamMembers: [
    {
      id: "tm-1",
      name: "Assaduzzaman Akash",
      role: "Lead Architect & Full-Stack Engineer",
      email: "assaduzzaman2005@github.com",
      avatarUrl: "https://avatars.githubusercontent.com/assaduzzaman2005",
    },
    {
      id: "tm-2",
      name: "Forensic Systems & OCR QA",
      role: "Deterministic Rules, Multilingual PDF & QA",
      email: "forensics@nexusproof.local",
      avatarUrl: "",
    },
  ],
  pitchSlides: [
    {
      id: "problem",
      title: "Problem",
      body: "Auditors and compliance teams spend weeks reading scattered procurement PDFs, scanned images, bid sheets, and bank ledgers. Simple rule tools miss cross-document links, while black-box AI guesses hallucinate and flag legitimate goods-return refunds as fraud.",
    },
    {
      id: "solution",
      title: "Solution",
      body: "NexusProof is a deterministic, browser-native forensic screening and relationship-mapping workspace. It extracts text and tables on-device, traces circular payments, bidder overlap, and double-pledged collateral, and links every arrow to an exact page number and quoted excerpt.",
    },
    {
      id: "why-now",
      title: "Why Now",
      body: "Modern browsers can now run PDF.js, 9-language Tesseract.js WebAssembly OCR, and local NLP directly on client CPUs—making zero-token, privacy-preserving document audits practical without shipping sensitive national IDs or bank records to cloud LLMs.",
    },
    {
      id: "product-demo",
      title: "Product Demo",
      body: "Seven reference cases (circular loop vs. documented refund, shared-IP bidders, clean vendor & pension checks, double-pledged collateral, and ambiguous-identity holds) run live at nexus-proof.vercel.app with 9-language UI, ER diagram, and A4 PDF export.",
    },
    {
      id: "market",
      title: "Market Opportunity",
      body: "Public procurement oversight bodies, commercial banks (collateral & loan due diligence), anti-corruption agencies, and donor-funded infrastructure audits (World Bank, ADB, UNDP) across emerging and global markets.",
    },
    {
      id: "business-model",
      title: "Business Model",
      body: "Open browser screening core for transparency and adoption, paired with institutional sidecar licensing (FastAPI + registry adapters, SSO/RBAC, and custom compliance rules) for banks, ministries, and audit firms.",
    },
    {
      id: "traction",
      title: "Traction",
      body: "Live production deployment on Vercel with 9-language OCR & A4 PDF export, 7 validated reference cases, automated regression suites (63-PDF multilingual export verification + 40x synthetic reliability variations), and optional Kaggle/FastAPI backend.",
    },
    {
      id: "competition",
      title: "Competition",
      body: "Traditional BI dashboards require clean pre-structured databases; generic LLM chat wrappers hallucinate and leak sensitive PII. NexusProof combines messy-document OCR with deterministic graph rules and benign counter-evidence checks.",
    },
    {
      id: "advantage",
      title: "Unique Advantage",
      body: "Zero-LLM runtime screening (0 per-audit token cost), explicit false-positive counter-evidence (separating documented refunds from fraud loops), and source-pinned citations on every graph edge.",
    },
    {
      id: "gtm",
      title: "Go-To-Market",
      body: "Bottom-up adoption via zero-login browser screening for auditors and investigators, expanding into institutional deployments using the documented registry integration and sidecar API architecture.",
    },
    {
      id: "vision",
      title: "Vision",
      body: "Make every public tender, subsidy disbursement, and collateral check auditable in minutes—with deterministic proof that stands up to human review.",
    },
  ],
  sections: [
    {
      id: "overview",
      code: "B",
      title: "Product Overview",
      summary:
        "Browser-first document screening, relationship mapping, and 9-language forensic A4 PDF reporting for FinSphere AI and FraudShield.",
      bullets: [
        "Target Users: Procurement auditors, bank credit/collateral reviewers, anti-corruption investigators, and compliance officers.",
        "Core Use Cases: Circular payment loop tracing, benign refund separation, bidder IP/device/owner overlap, collateral double-pledging, and multipage vendor/pension consistency checks.",
        "Supported Inputs: PDFs, scanned images (PNG/JPG), CSV, Excel spreadsheets, JSON, and pasted text up to 50,000 characters.",
      ],
    },
    {
      id: "feature-matrix",
      code: "C",
      title: "Feature Matrix",
      summary: "Live capabilities synced with the NexusProof TypeScript engine and optional FastAPI service.",
      bullets: [
        "LIVE — On-Device PDF & Spreadsheet Intake (PDF.js, unpdf, read-excel-file up to 32 MB / 150 pages).",
        "LIVE — 9-Language WebAssembly OCR (Tesseract.js for English, Bengali, Arabic, Spanish, French, German, Hindi, Chinese, Japanese).",
        "LIVE — Deterministic Graph & Cycle Screening (directed payment loops, bidder overlap, collateral double-pledge, conflicting IDs).",
        "LIVE — Benign Counter-Evidence & Human Review Hold (separates documented refunds, released claims, and fuzzy/missing IDs).",
        "LIVE — Interactive ER Map & 9-Language A4 PDF Export (Case paths, Full network, Step-by-step, Timeline, jsPDF).",
        "PLANNED — Direct Institutional Registry Adapters (BNDA / e-GP / RJSC / CIB via server-side mutual TLS & operator RBAC).",
      ],
    },
    {
      id: "tech-stack",
      code: "F",
      title: "Technology Stack",
      summary: "Self-contained Next.js 16 + TypeScript client engine with optional FastAPI & SQLite sidecar.",
      bullets: [
        "Frontend: Next.js 16 (App Router, Turbopack), React 19, TypeScript 5, Tailwind CSS 4, Framer Motion, Lucide Icons.",
        "Document & NLP Layer: PDF.js (pdfjs-dist), unpdf, Tesseract.js (9 traineddata packs), read-excel-file, wink-nlp (wink-eng-lite-web-model).",
        "Visualization & Export: @xyflow/react (ER diagrams), jsPDF, html-to-image, qrcode, self-hosted Noto Sans & IBM Plex fonts.",
        "Optional Backend & Infra: Python FastAPI, SQLite tamper-evident audit chain, PyMuPDF test fixtures, Vercel Production Hosting.",
      ],
    },
    {
      id: "api-docs",
      code: "G",
      title: "API Documentation",
      summary: "Same-origin Next.js proxy with resilient serverless fallback and optional FastAPI upstream.",
      bullets: [
        "GET /api/proxy/api/health — Service health and active mesh status.",
        "GET /api/proxy/api/dashboard/summary & /api/system/status — Live node, edge, audit chain, and review queue counts.",
        "POST /api/proxy/api/documents/upload — Multipart PDF/document ingestion with SHA-256 hashing and entity extraction.",
        "POST /api/proxy/api/reports/analyze-text — Pasted text screening and structured lead generation.",
        "GET /api/proxy/api/reports/{case_id}/export?format=pdf|json — Forensic dossier export.",
        "Auth Model: Local screening requires no login; protected proxy writes use HTTPS Basic Auth with server-only NEXUS_OPERATOR_PASSWORD (20+ chars).",
      ],
    },
    {
      id: "data-layer",
      code: "H",
      title: "Data Layer & Privacy",
      summary: "Zero-upload default processing with strict local retention limits and identifier masking.",
      bullets: [
        "Browser-First Storage: Up to 20 recent checks, local notes, and completion statuses stay in the user's browser.",
        "Evidence Grounding: Every extracted link preserves its exact source page number, row index, and quoted text excerpt.",
        "PII Protection: Raw national IDs and personal identifiers are masked in default views; users are prompted to inspect excerpts before sharing exports.",
      ],
    },
    {
      id: "ai-layer",
      code: "I",
      title: "AI, OCR & GraphRAG Layer",
      summary: "Hybrid on-device OCR/NLP paired with deterministic Knowledge Graph traversal—zero LLM hallucination risk.",
      bullets: [
        "On-Device OCR & NLP: Tesseract.js automatically runs on images or PDF pages with <10 non-space characters; wink-nlp extracts terms from English narrative text.",
        "Graph & Hybrid Retrieval: Indexes entities and transactions into a directed graph supporting Case paths, Full network, and Step-by-step subgraph queries.",
        "Explainability: Every flagged pattern lists supporting evidence, alternative benign explanations, and missing/conflicting records.",
      ],
    },
    {
      id: "roadmap",
      code: "J",
      title: "Product Roadmap",
      summary: "Phased rollout from browser-native screening to institutional registry integration.",
      bullets: [
        "Short Term: Completed 9-language OCR, multipage vendor/pension screening, 63-PDF export tests, and live /docs showcase.",
        "Mid Term: Institutional SSO/RBAC, signed audit receipts, and standardized OCDS / BODS / ISO-20022 data adapters.",
        "Long Term: Federated zero-copy registry connectors (e-GP, RJSC, NBR, CIB) with mutual TLS and formal audit-trail anchoring.",
      ],
    },
    {
      id: "performance",
      code: "K",
      title: "Performance & Scalability",
      summary: "Zero-token client execution scales horizontally across user devices with predictable bounds.",
      bullets: [
        "Client Guardrails: 32 MB file cap, 150 PDF pages, 50,000 pasted chars, 600 graph links, and 60 findings per run.",
        "Lazy Asset Loading: Language OCR traineddata loads on demand from self-hosted static assets only when selected.",
        "Regression Verified: Tested with 110-link graph pagination (check-map.tsx) and 63-PDF batch exports (check-audit-files.ts).",
      ],
    },
    {
      id: "security",
      code: "L",
      title: "Security & Access Control",
      summary: "Defense-in-depth across browser intake, proxy validation, and admin-controlled /docs visibility.",
      bullets: [
        "Same-Origin Request Guard: Validates JSON and multipart request sizes in requestGuard.ts before proxying.",
        "Operator Protection: Manual kernel launch and protected writes require 20+ character server-only NEXUS_OPERATOR_PASSWORD.",
        "No Premature Clearance: Vendor and pension checks explicitly keep official clearance pending until verified against authoritative registries.",
      ],
    },
    {
      id: "changelog",
      code: "O",
      title: "Changelog",
      summary: "Recent verified milestones on main.",
      bullets: [
        "d687fa3 — Bound multipage clearance evidence, added 9-language OCR, and scanned PDF test suite.",
        "6f32cfb — Separated vendor/pension evidence checks from relationship graphs; kept official clearance pending.",
        "29d725d — Added 9-language A4 PDF forensic export and 7-case walkthrough video guide.",
        "bbc1af9 — Added browser-native document screening (PDF.js + Tesseract.js + screen.ts) and simplified Desk/CaseMap.",
      ],
    },
  ],
};

export function evaluateDocsAccess(
  access: AccessControlConfig,
  now: Date = new Date()
): { allowed: boolean; reason: string } {
  if (!access.enabled) {
    return { allowed: false, reason: "Visibility is currently turned OFF by the administrator." };
  }
  if (access.scheduleMode === "window") {
    const startMs = Date.parse(access.startDateTime);
    const endMs = Date.parse(access.endDateTime);
    const nowMs = now.getTime();
    if (!Number.isNaN(startMs) && nowMs < startMs) {
      return {
        allowed: false,
        reason: `Scheduled publishing opens on ${new Date(startMs).toLocaleString()}.`,
      };
    }
    if (!Number.isNaN(endMs) && nowMs > endMs) {
      return {
        allowed: false,
        reason: `Scheduled publishing window ended on ${new Date(endMs).toLocaleString()}.`,
      };
    }
  }
  return { allowed: true, reason: "Publicly available." };
}

export function loadDocsStore(): DocsStorePayload {
  const initial: DocsStorePayload = {
    access: DEFAULT_ACCESS_CONFIG,
    published: DEFAULT_DOCS_CONTENT,
    draft: DEFAULT_DOCS_CONTENT,
    versions: [
      {
        version: "v1.4.0",
        savedAt: "2026-12-14T18:00:00Z",
        note: "Synced with commit d687fa3 (9-language OCR, multipage clearance & A4 PDF export).",
        config: DEFAULT_DOCS_CONTENT,
      },
    ],
  };
  if (typeof window === "undefined") return initial;
  try {
    const raw = window.localStorage.getItem(DOCS_STORAGE_KEY);
    if (!raw) return initial;
    const parsed = JSON.parse(raw) as Partial<DocsStorePayload>;
    return {
      access: { ...DEFAULT_ACCESS_CONFIG, ...(parsed.access || {}) },
      published: parsed.published || DEFAULT_DOCS_CONTENT,
      draft: parsed.draft || parsed.published || DEFAULT_DOCS_CONTENT,
      versions: Array.isArray(parsed.versions) && parsed.versions.length > 0 ? parsed.versions : initial.versions,
    };
  } catch {
    return initial;
  }
}

export function saveDocsStore(payload: DocsStorePayload): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DOCS_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
}

export function exportDocsAsMarkdown(content: DocsContentState): string {
  const lines: string[] = [
    "# NexusProof — Live Pitch Deck & Technical Documentation",
    "",
    `## Team: ${content.teamName}`,
    ...content.teamMembers.map((m) => `- **${m.name}** — ${m.role} (${m.email})`),
    "",
    "## A. YC-Style Pitch Deck",
    ...content.pitchSlides.flatMap((s) => [`### ${s.title}`, s.body, ""]),
    "## Technical Documentation",
    ...content.sections.flatMap((sec) => [
      `### ${sec.code}. ${sec.title}`,
      sec.summary,
      "",
      ...sec.bullets.map((b) => `- ${b}`),
      "",
    ]),
  ];
  return lines.join("\n");
}
