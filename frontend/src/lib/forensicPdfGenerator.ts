import { toPng } from "html-to-image";
import { jsPDF } from "jspdf";
import QRCode from "qrcode";
import type { CaseDetail } from "./types";

export async function exportVisualDossierPdf(
  containerEl: HTMLElement,
  filename: string
): Promise<void> {
  const sheets = Array.from(containerEl.querySelectorAll<HTMLElement>(".print-page-sheet"));
  const targets = sheets.length > 0 ? sheets : [containerEl];

  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });

  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const margin = 8;
  const maxW = pageW - margin * 2;
  const maxH = pageH - margin * 2;

  for (let i = 0; i < targets.length; i++) {
    const el = targets[i];
    const dataUrl = await toPng(el, {
      pixelRatio: 2,
      backgroundColor: "#ffffff",
      cacheBust: true,
      filter: (node) => {
        if (node instanceof HTMLElement && node.classList.contains("no-print")) {
          return false;
        }
        return true;
      },
    });

    const imgProps = pdf.getImageProperties(dataUrl);
    const ratio = Math.min(maxW / imgProps.width, maxH / imgProps.height);
    const drawW = imgProps.width * ratio;
    const drawH = imgProps.height * ratio;
    const x = (pageW - drawW) / 2;
    const y = margin;

    if (i > 0) pdf.addPage();
    pdf.addImage(dataUrl, "PNG", x, y, drawW, drawH, undefined, "FAST");
  }

  pdf.save(filename);
}

export interface ForensicPdfOptions {
  excludedDbs?: string[];
  maskPii?: boolean;
  template?: "forensic" | "clearance";
}

function pdfEsc(str: string): string {
  return String(str || "")
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function wrapText(text: string, maxChars: number): string[] {
  const clean = String(text || "").replace(/[^\x20-\x7E]/g, " ").replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const words = clean.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if (!cur) {
      cur = w;
    } else if (cur.length + 1 + w.length <= maxChars) {
      cur += " " + w;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function fmtBdtAscii(amount?: number | null): string {
  if (!amount || Number.isNaN(amount)) return "BDT 0";
  return `BDT ${Math.round(amount).toLocaleString("en-US")}`;
}

function getQrMatrixSync(payload: string): { size: number; data: Uint8Array } | null {
  try {
    const qr = QRCode.create(payload, { errorCorrectionLevel: "M" });
    return { size: qr.modules.size, data: qr.modules.data };
  } catch {
    return null;
  }
}

class PdfPageBuilder {
  private pages: string[][] = [];
  private ops: string[] = [];
  private y = 780;
  private readonly pageW = 595;
  private readonly pageH = 842;
  private readonly margin = 42;
  private readonly headerTitle: string;
  private readonly caseRef: string;

  constructor(headerTitle: string, caseRef: string) {
    this.headerTitle = headerTitle;
    this.caseRef = caseRef;
    this.newPage();
  }

  newPage() {
    if (this.ops.length > 0) {
      this.pages.push(this.ops);
    }
    this.ops = [];
    // Top navy header bar
    this.ops.push("0.075 0.141 0.373 rg");
    this.ops.push(`0 ${this.pageH - 54} ${this.pageW} 54 re f`);
    this.ops.push("1 1 1 rg");
    this.ops.push("BT /F2 12 Tf 42 806 Td (" + pdfEsc(this.headerTitle) + ") Tj ET");
    this.ops.push("0.72 0.85 1.0 rg");
    this.ops.push("BT /F1 8.5 Tf 42 793 Td (" + pdfEsc(`Case Ref: ${this.caseRef} | Zero-Copy Deterministic Forensic Mesh`) + ") Tj ET");
    this.y = 762;
  }

  ensureSpace(needed: number) {
    if (this.y - needed < 56) {
      this.newPage();
    }
  }

  sectionHeading(title: string) {
    this.ensureSpace(34);
    this.y -= 6;
    this.ops.push("0.93 0.95 0.99 rg");
    this.ops.push(`${this.margin} ${this.y - 16} ${this.pageW - this.margin * 2} 20 re f`);
    this.ops.push("0.075 0.141 0.373 rg");
    this.ops.push(`${this.margin} ${this.y - 16} 4 20 re f`);
    this.ops.push("BT /F2 10.5 Tf " + (this.margin + 10) + " " + (this.y - 10) + " Td (" + pdfEsc(title) + ") Tj ET");
    this.y -= 28;
  }

  keyValue(label: string, value: string, accentRgb?: string) {
    const valLines = wrapText(value, 74);
    const needed = Math.max(1, valLines.length) * 13 + 4;
    this.ensureSpace(needed);
    this.ops.push("0.29 0.33 0.47 rg");
    this.ops.push("BT /F2 9 Tf " + this.margin + " " + this.y + " Td (" + pdfEsc(label + ":") + ") Tj ET");
    this.ops.push(accentRgb || "0.06 0.10 0.23 rg");
    valLines.forEach((ln, idx) => {
      this.ops.push("BT /F1 9 Tf " + (this.margin + 130) + " " + (this.y - idx * 13) + " Td (" + pdfEsc(ln) + ") Tj ET");
    });
    this.y -= needed;
  }

  paragraph(text: string, fontSize = 9, colorRgb = "0.17 0.21 0.35 rg") {
    const lines = wrapText(text, 94);
    if (lines.length === 0) return;
    this.ensureSpace(lines.length * (fontSize + 4) + 6);
    this.ops.push(colorRgb);
    for (const ln of lines) {
      this.ops.push("BT /F1 " + fontSize + " Tf " + this.margin + " " + this.y + " Td (" + pdfEsc(ln) + ") Tj ET");
      this.y -= fontSize + 4;
    }
    this.y -= 4;
  }

  tableRow(cols: string[], widths: number[], isHeader = false, statusColor?: string) {
    const wrapped = cols.map((c, i) => wrapText(c, Math.max(10, Math.floor(widths[i] / 5.2))));
    const maxLines = Math.max(1, ...wrapped.map((w) => w.length));
    const rowH = maxLines * 11 + 8;
    this.ensureSpace(rowH + 4);

    if (isHeader) {
      this.ops.push("0.075 0.141 0.373 rg");
      this.ops.push(`${this.margin} ${this.y - rowH + 6} ${this.pageW - this.margin * 2} ${rowH} re f`);
    } else {
      this.ops.push("0.97 0.98 1.0 rg");
      this.ops.push(`${this.margin} ${this.y - rowH + 6} ${this.pageW - this.margin * 2} ${rowH} re f`);
      this.ops.push("0.86 0.89 0.95 RG 0.5 w");
      this.ops.push(`${this.margin} ${this.y - rowH + 6} ${this.pageW - this.margin * 2} ${rowH} re S`);
    }

    let x = this.margin + 6;
    cols.forEach((_c, idx) => {
      const lines = wrapped[idx].length > 0 ? wrapped[idx] : [""];
      if (isHeader) {
        this.ops.push("1 1 1 rg");
      } else if (idx === cols.length - 1 && statusColor) {
        this.ops.push(statusColor);
      } else {
        this.ops.push("0.09 0.13 0.25 rg");
      }
      lines.forEach((ln, li) => {
        const font = isHeader || idx === 0 ? "/F2" : "/F1";
        this.ops.push(`BT ${font} 8.2 Tf ${x} ${this.y - 6 - li * 11} Td (${pdfEsc(ln)}) Tj ET`);
      });
      x += widths[idx];
    });

    this.y -= rowH + 2;
  }

  drawQrSealBox(qrPayload: string, clrCode: string, sigHex: string, tl: string) {
    this.ensureSpace(125);
    const boxH = 108;
    const boxY = this.y - boxH;
    this.ops.push("0.96 0.98 0.99 rg");
    this.ops.push(`${this.margin} ${boxY} ${this.pageW - this.margin * 2} ${boxH} re f`);
    this.ops.push("0.75 0.82 0.91 RG 0.8 w");
    this.ops.push(`${this.margin} ${boxY} ${this.pageW - this.margin * 2} ${boxH} re S`);

    const qr = getQrMatrixSync(qrPayload);
    const qrBoxSize = 86;
    const qrX = this.margin + 12;
    const qrY = boxY + 11;
    // White quiet zone
    this.ops.push("1 1 1 rg");
    this.ops.push(`${qrX - 3} ${qrY - 3} ${qrBoxSize + 6} ${qrBoxSize + 6} re f`);

    if (qr && qr.size > 0) {
      const cell = qrBoxSize / qr.size;
      this.ops.push("0.075 0.141 0.373 rg");
      for (let r = 0; r < qr.size; r++) {
        for (let c = 0; c < qr.size; c++) {
          if (qr.data[r * qr.size + c]) {
            const rx = (qrX + c * cell).toFixed(2);
            const ry = (qrY + (qr.size - 1 - r) * cell).toFixed(2);
            const cw = (cell + 0.08).toFixed(2);
            this.ops.push(`${rx} ${ry} ${cw} ${cw} re f`);
          }
        }
      }
    }

    const tx = qrX + qrBoxSize + 18;
    this.ops.push("0.02 0.47 0.34 rg");
    this.ops.push(`BT /F2 9.5 Tf ${tx} ${boxY + 76} Td (${pdfEsc(`VERIFICATION QR SEAL (${tl})`)}) Tj ET`);
    this.ops.push("0.075 0.141 0.373 rg");
    this.ops.push(`BT /F2 9 Tf ${tx} ${boxY + 58} Td (${pdfEsc(`Verification Code: ${clrCode}`)}) Tj ET`);
    this.ops.push("0.39 0.45 0.55 rg");
    this.ops.push(`BT /F1 8.2 Tf ${tx} ${boxY + 34} Td (${pdfEsc("Scan this QR code with any smartphone camera to verify")}) Tj ET`);
    this.ops.push(`BT /F1 8.2 Tf ${tx} ${boxY + 21} Td (${pdfEsc("authenticity and open this forensic report directly.")}) Tj ET`);

    this.y = boxY - 12;
  }

  buildBytes(): Uint8Array {
    if (this.ops.length > 0) {
      this.pages.push(this.ops);
      this.ops = [];
    }
    const totalPages = this.pages.length;
    const finalizedPages = this.pages.map((pageOps, idx) => {
      const footerOps = [
        "0.86 0.89 0.95 RG 0.5 w",
        `${this.margin} 38 ${this.pageW - this.margin * 2} 0.5 re S`,
        "0.42 0.46 0.57 rg",
        `BT /F1 7.5 Tf ${this.margin} 25 Td (${pdfEsc("NexusProof Deterministic Forensic Engine | Investigative Lead Only (Zero-Copy PII Protected)")}) Tj ET`,
        `BT /F2 7.5 Tf ${this.pageW - 95} 25 Td (${pdfEsc(`Page ${idx + 1} of ${totalPages}`)}) Tj ET`,
      ];
      return [...pageOps, ...footerOps].join("\n");
    });

    // Object IDs: 1=Catalog, 2=Pages, 3=Font F1(Helvetica), 4=Font F2(Helvetica-Bold), then per-page [PageObj, ContentObj]
    const pageObjIds: number[] = [];
    const objs: string[] = [];
    objs.push(""); // placeholder 1 Catalog
    objs.push(""); // placeholder 2 Pages
    objs.push("3 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n");
    objs.push("4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj\n");

    let nextId = 5;
    for (const contentStr of finalizedPages) {
      const pageId = nextId++;
      const contentId = nextId++;
      pageObjIds.push(pageId);
      objs.push(
        `${pageId} 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 ${this.pageW} ${this.pageH}] /Contents ${contentId} 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> >> endobj\n`
      );
      objs.push(
        `${contentId} 0 obj << /Length ${contentStr.length} >> stream\n${contentStr}\nendstream endobj\n`
      );
    }

    objs[0] = "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n";
    objs[1] = `2 0 obj << /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageObjIds.length} >> endobj\n`;

    const chunks: string[] = ["%PDF-1.4\n"];
    let byteOffset = 9;
    const offsets: number[] = [];
    for (const o of objs) {
      offsets.push(byteOffset);
      chunks.push(o);
      byteOffset += o.length;
    }
    const xrefPos = byteOffset;
    chunks.push(`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`);
    for (const off of offsets) {
      chunks.push(`${String(off).padStart(10, "0")} 00000 n \n`);
    }
    chunks.push(`trailer << /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`);

    const fullStr = chunks.join("");
    const out = new Uint8Array(fullStr.length);
    for (let i = 0; i < fullStr.length; i++) {
      out[i] = fullStr.charCodeAt(i) & 0xff;
    }
    return out;
  }
}

export function buildForensicPdfBytes(
  caseDetail: CaseDetail,
  options?: ForensicPdfOptions
): Uint8Array {
  const excludedSet = new Set(options?.excludedDbs || []);
  const maskPii = options?.maskPii ?? true;
  const isClearance = options?.template === "clearance";

  const doc = new PdfPageBuilder(
    isClearance
      ? "NEXUSPROOF - 1-MINUTE CLEARANCE PASSPORT & NOC"
      : "NEXUSPROOF - OFFICIAL FORENSIC AUDIT DOSSIER",
    caseDetail.case_id
  );

  // Page 1: Executive Summary + Telemetry + QR Seal
  doc.sectionHeading("1. EXECUTIVE CASE SUMMARY & DETERMINISTIC VERDICT");
  doc.keyValue("Case Reference", caseDetail.case_id);
  doc.keyValue("Title", caseDetail.title_en || caseDetail.case_id);
  doc.keyValue("Contract / Tender ID", caseDetail.contract_id || "N/A");
  doc.keyValue("Award Amount", fmtBdtAscii(caseDetail.award_amount_bdt));
  const statusRgb =
    caseDetail.overall_status === "No matching evidence found"
      ? "0.02 0.47 0.34 rg"
      : caseDetail.overall_status === "Unverified link"
      ? "0.71 0.33 0.04 rg"
      : "0.73 0.11 0.11 rg";
  doc.keyValue("Verification Verdict", caseDetail.overall_status, statusRgb);
  doc.keyValue("Financial Cycle (SCC)", caseDetail.is_financial_cycle ? "YES - Directed Money Loop Detected" : "NO");
  doc.keyValue("Privacy Protection", maskPii ? "STRICT PII MASKING ACTIVE (Four-Eyes Required)" : "AUTHORIZED UNMASKED AUDIT");
  doc.paragraph(caseDetail.case_summary_en || caseDetail.decision_banner?.direct_reason_en || "");

  if (caseDetail.analytics_summary) {
    const a = caseDetail.analytics_summary;
    doc.sectionHeading("2. FINANCIAL & REGISTRY TELEMETRY");
    doc.tableRow(["Metric", "Value"], [260, 250], true);
    doc.tableRow(["Contract Award Amount", fmtBdtAscii(a.contract_award_bdt)], [260, 250]);
    doc.tableRow(["Treasury Disbursed (iBAS++)", fmtBdtAscii(a.treasury_disbursed_bdt)], [260, 250]);
    doc.tableRow(["Connected Entity Flow", fmtBdtAscii(a.connected_flow_bdt)], [260, 250]);
    doc.tableRow(["Registries Flagged / Clean", `${a.databases_flagged_count} Flagged | ${a.databases_verified_count} Clean`], [260, 250]);
  }

  const cp = caseDetail.clearance_passport;
  if (cp) {
    doc.sectionHeading("3. VERIFIABLE CRYPTOGRAPHIC QR SEAL");
    doc.drawQrSealBox(
      cp.qr_payload || `https://nexus-proof.vercel.app/?verify=${cp.clearance_code}&case=${caseDetail.case_id}`,
      cp.clearance_code || "NXP-CLR-VERIFIED",
      cp.verification_hash || "",
      cp.traffic_light || "AMBER"
    );
  }

  // Page 2: 10-Registry Verification Matrix + Risk Signals & Counter-Evidence
  doc.newPage();
  doc.sectionHeading("4. CROSS-REGISTRY ZERO-COPY VERIFICATION MATRIX");
  doc.tableRow(["Registry / Authority", "Standard", "Zero-Copy Token", "Result"], [175, 85, 130, 120], true);
  const allRows = [
    ...(caseDetail.database_verification_matrix || []),
    ...(caseDetail.extended_verification_matrix || []),
  ];
  for (const row of allRows) {
    const isExcluded = excludedSet.has(row.db_code) || String(row.status) === "excluded_by_policy" || row.status === "restricted_avoided";
    const statusText = isExcluded ? "Excluded by Policy" : row.direct_status_en || row.badge_text || row.status;
    const sColor = isExcluded
      ? "0.45 0.50 0.60 rg"
      : row.status === "anomaly_detected"
      ? "0.73 0.11 0.11 rg"
      : row.status === "identity_hold"
      ? "0.71 0.33 0.04 rg"
      : "0.02 0.47 0.34 rg";
    doc.tableRow(
      [
        row.clean_title || row.db_title || row.db_code,
        row.canonical_standard || "OCDS-1.1",
        row.zero_copy_token || "SHA-256:PSI",
        statusText,
      ],
      [175, 85, 130, 120],
      false,
      sColor
    );
  }

  doc.sectionHeading("5. TRIGGERED FORENSIC ALERTS & BENIGN COUNTER-EVIDENCE SHIELD");
  if ((caseDetail.alerts || []).length === 0) {
    doc.paragraph("No forensic anomaly rules triggered. Cross-registry checks clear.");
  } else {
    for (const al of caseDetail.alerts) {
      doc.keyValue(al.rule_code, `${al.rule_title_en} (${al.status}) — ${al.explanation_en}`, "0.73 0.11 0.11 rg");
    }
  }
  const mitChecks = caseDetail.counter_evidence?.mitigating_checks || [];
  if (mitChecks.length > 0) {
    doc.paragraph(
      `Counter-Evidence Shield (${caseDetail.counter_evidence?.corroborated_benign_count || 0} corroborated, ${caseDetail.counter_evidence?.ruled_out_benign_count || 0} ruled out):`,
      9,
      "0.075 0.141 0.373 rg"
    );
    for (const mc of mitChecks) {
      doc.tableRow([mc.registry_checked, mc.title_en, mc.outcome.toUpperCase()], [130, 280, 100]);
    }
  }

  // Page 3+: Entities, Evidence Edges & Full Chronological Timeline
  doc.newPage();
  doc.sectionHeading("6. INVOLVED ENTITIES (PII PROTECTED)");
  doc.tableRow(["Entity Name", "Type", "Identifier / Reg", "Status"], [195, 105, 115, 95], true);
  for (const n of caseDetail.node_details || []) {
    const idVal = maskPii
      ? n.nid_10_digit
        ? `NID-***-${n.nid_10_digit.slice(-4)}`
        : n.company_reg_no || n.node_id
      : n.nid_10_digit || n.company_reg_no || n.node_id;
    doc.tableRow(
      [n.label_en || n.node_id, n.node_type, idVal, n.verification_status || "Verified"],
      [195, 105, 115, 95]
    );
  }

  doc.sectionHeading("7. EVIDENCE & FINANCIAL FLOW TRAIL");
  doc.tableRow(["Date", "Source -> Target", "Relation / Amount", "Document Ref"], [75, 175, 140, 120], true);
  for (const ev of caseDetail.timeline_events || []) {
    const rel = ev.amount_bdt ? `${ev.event_type} (${fmtBdtAscii(ev.amount_bdt)})` : ev.event_type;
    doc.tableRow(
      [ev.event_date || "N/A", `${ev.source_label_en} -> ${ev.target_label_en}`, rel, ev.document_reference || "REGISTRY"],
      [75, 175, 140, 120]
    );
  }

  return doc.buildBytes();
}

export function downloadForensicPdfInBrowser(
  caseDetail: CaseDetail,
  options?: ForensicPdfOptions
): void {
  const bytes = buildForensicPdfBytes(caseDetail, options);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  const prefix = options?.template === "clearance" ? "NexusProof_Clearance_NOC" : "NexusProof_Forensic_Report";
  a.download = `${prefix}_${caseDetail.case_id}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}
