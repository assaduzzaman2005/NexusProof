"use client";

import React from "react";

export function DocsArchitectureDiagram() {
  return (
    <div className="rounded-2xl border border-[#DCE3F1] bg-white p-4 sm:p-6 overflow-x-auto">
      <svg
        viewBox="0 0 880 260"
        className="w-full min-w-[640px] h-auto"
        role="img"
        aria-label="NexusProof System Architecture Diagram"
      >
        <defs>
          <marker id="arch-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <path d="M0,0 L8,4 L0,8 Z" fill="#2B59E8" />
          </marker>
        </defs>

        {/* UI Layer */}
        <rect x="16" y="42" width="175" height="168" rx="14" fill="#F5F8FE" stroke="#2B59E8" strokeWidth="1.8" />
        <text x="103" y="68" textAnchor="middle" fontSize="12" fontWeight="700" fill="#13245F">1. Browser UI</text>
        <text x="103" y="92" textAnchor="middle" fontSize="10.5" fill="#334155">Next.js 16 + React 19</text>
        <text x="103" y="114" textAnchor="middle" fontSize="10.5" fill="#334155">Verify &amp; Upload Intake</text>
        <text x="103" y="136" textAnchor="middle" fontSize="10.5" fill="#334155">@xyflow/react ER Map</text>
        <text x="103" y="158" textAnchor="middle" fontSize="10.5" fill="#334155">9-Language UI + /docs</text>
        <text x="103" y="180" textAnchor="middle" fontSize="10" fill="#047857" fontWeight="600">On-Device Default</text>

        <line x1="191" y1="126" x2="233" y2="126" stroke="#2B59E8" strokeWidth="2" markerEnd="url(#arch-arrow)" />

        {/* Intake & OCR */}
        <rect x="236" y="42" width="185" height="168" rx="14" fill="#ECFDF5" stroke="#059669" strokeWidth="1.8" />
        <text x="328" y="68" textAnchor="middle" fontSize="12" fontWeight="700" fill="#065F46">2. Intake &amp; OCR</text>
        <text x="328" y="92" textAnchor="middle" fontSize="10.5" fill="#334155">readEvidence.ts</text>
        <text x="328" y="114" textAnchor="middle" fontSize="10.5" fill="#334155">PDF.js + unpdf + Excel</text>
        <text x="328" y="136" textAnchor="middle" fontSize="10.5" fill="#334155">Tesseract.js (9 Langs)</text>
        <text x="328" y="158" textAnchor="middle" fontSize="10.5" fill="#334155">wink-nlp Local Terms</text>
        <text x="328" y="180" textAnchor="middle" fontSize="10" fill="#047857" fontWeight="600">0 LLM Tokens</text>

        <line x1="421" y1="126" x2="463" y2="126" stroke="#2B59E8" strokeWidth="2" markerEnd="url(#arch-arrow)" />

        {/* Deterministic Engine */}
        <rect x="466" y="42" width="190" height="168" rx="14" fill="#FDF8EE" stroke="#D99B26" strokeWidth="1.8" />
        <text x="561" y="68" textAnchor="middle" fontSize="12" fontWeight="700" fill="#9A670D">3. Screening Engine</text>
        <text x="561" y="92" textAnchor="middle" fontSize="10.5" fill="#334155">screen.ts &amp; clearance.ts</text>
        <text x="561" y="114" textAnchor="middle" fontSize="10.5" fill="#334155">Cycle / SCC Detection</text>
        <text x="561" y="136" textAnchor="middle" fontSize="10.5" fill="#334155">Refund Counter-Evidence</text>
        <text x="561" y="158" textAnchor="middle" fontSize="10.5" fill="#334155">Collateral &amp; Bidder Overlap</text>
        <text x="561" y="180" textAnchor="middle" fontSize="10" fill="#9A670D" fontWeight="600">100% Deterministic</text>

        <line x1="656" y1="126" x2="698" y2="126" stroke="#2B59E8" strokeWidth="2" markerEnd="url(#arch-arrow)" />

        {/* Output & Optional Backend */}
        <rect x="701" y="24" width="163" height="92" rx="12" fill="#EEF2FF" stroke="#4F46E5" strokeWidth="1.6" />
        <text x="782" y="48" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#312E81">4A. Export &amp; Local</text>
        <text x="782" y="68" textAnchor="middle" fontSize="10" fill="#334155">auditPdf.ts (A4 PDF)</text>
        <text x="782" y="86" textAnchor="middle" fontSize="10" fill="#334155">CasePrint + 20 Checks</text>
        <text x="782" y="102" textAnchor="middle" fontSize="9.5" fill="#4338CA">localStorage Sync</text>

        <rect x="701" y="140" width="163" height="92" rx="12" fill="#F8FAFC" stroke="#64748B" strokeWidth="1.6" />
        <text x="782" y="164" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#0F172A">4B. Optional Proxy</text>
        <text x="782" y="184" textAnchor="middle" fontSize="10" fill="#334155">/api/proxy/* Guard</text>
        <text x="782" y="202" textAnchor="middle" fontSize="10" fill="#334155">FastAPI + SQLite</text>
        <text x="782" y="218" textAnchor="middle" fontSize="9.5" fill="#475569">Serverless Fallback</text>
      </svg>
    </div>
  );
}

export function DocsDataFlowDiagram() {
  const steps = [
    { title: "Input", sub: "PDF, Scan, CSV, Excel, JSON, Text", bg: "#EEF2FF", border: "#2B59E8", fg: "#13245F" },
    { title: "Processing", sub: "PDF.js + Tesseract OCR (<10 chars)", bg: "#ECFDF5", border: "#059669", fg: "#065F46" },
    { title: "Rule & Graph", sub: "Cycles, Bidders, Pledges, Refunds", bg: "#FDF8EE", border: "#D99B26", fg: "#9A670D" },
    { title: "Output", sub: "ER Map, Citations, 9-Lang A4 PDF", bg: "#F5F3FF", border: "#6D28D9", fg: "#4C1D95" },
    { title: "Feedback", sub: "Desk Notes, Review Holds, /docs Sync", bg: "#FFF1F2", border: "#E11D48", fg: "#9F1239" },
  ];
  return (
    <div className="rounded-2xl border border-[#DCE3F1] bg-white p-4 sm:p-6 overflow-x-auto">
      <svg
        viewBox="0 0 880 128"
        className="w-full min-w-[640px] h-auto"
        role="img"
        aria-label="NexusProof Data Flow Diagram"
      >
        <defs>
          <marker id="df-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <path d="M0,0 L8,4 L0,8 Z" fill="#475569" />
          </marker>
        </defs>
        {steps.map((s, idx) => {
          const x = 10 + idx * 176;
          return (
            <g key={s.title}>
              <rect x={x} y="18" width="152" height="90" rx="12" fill={s.bg} stroke={s.border} strokeWidth="1.7" />
              <text x={x + 76} y="46" textAnchor="middle" fontSize="12" fontWeight="700" fill={s.fg}>
                {s.title}
              </text>
              <text x={x + 76} y="68" textAnchor="middle" fontSize="9.8" fill="#334155">
                {s.sub.split(", ").slice(0, 2).join(", ")}
              </text>
              <text x={x + 76} y="84" textAnchor="middle" fontSize="9.8" fill="#475569">
                {s.sub.split(", ").slice(2).join(", ")}
              </text>
              {idx < steps.length - 1 && (
                <line
                  x1={x + 152}
                  y1="63"
                  x2={x + 174}
                  y2="63"
                  stroke="#475569"
                  strokeWidth="1.8"
                  markerEnd="url(#df-arrow)"
                />
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
