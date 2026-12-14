import { jsPDF } from "jspdf";
import { layout, relation, short, sheets, role, verdict } from "./caseMap";
import { labels } from "./documentAnalysis";
import { approach, copy, explanation, trace } from "./auditText";
import type { Screening, Gap } from "./screen";
export type ReportInput = {
  data: Screening;
  title: string;
  id: string;
  bn: boolean;
};
type Renderer = { canvas: () => HTMLCanvasElement; family: string };
export async function auditPdf(
  { data: d, title, id, bn }: ReportInput,
  renderer?: Renderer,
) {
  const make = renderer?.canvas ?? (() => document.createElement("canvas"));
  const family =
    renderer?.family ??
    getComputedStyle(document.documentElement)
      .getPropertyValue("--evidence-font")
      .trim();
  if (!renderer) {
    // Load only the unicode subsets actually needed, including off-screen evidence.
    const sample = Array.from(
      new Set(
        (title + JSON.stringify(d) + (bn ? "বাংলা যাচাই" : "")).match(
          /[^\x00-\x7f]/gu,
        ) ?? [],
      ),
    ).join("");
    if (sample)
      await Promise.all(
        [400, 600].map((weight) =>
          document.fonts.load(weight + " 16px " + family, sample),
        ),
      );
    await document.fonts.ready;
  }
  const pdf = new jsPDF({
    format: "a4",
    unit: "pt",
    compress: true,
    putOnlyUsedFonts: true,
  });
  const W = pdf.internal.pageSize.width,
    H = pdf.internal.pageSize.height,
    L = 42,
    R = W - L,
    width = R - L,
    bottom = H - 57;
  const ink = "#132e2b",
    muted = "#445f5b",
    teal = "#006858",
    amber = "#92410f";
  const v = verdict(d, bn),
    measure = make().getContext("2d")!;
  const text = (en: string, local: string) => (bn ? local : en);
  const pageRef = (p: number) => text("p. ", "পৃষ্ঠা ") + p;
  const ascii = (s: string) => /^[\x20-\x7e]*$/.test(s);
  const font = (size: number, bold: boolean) =>
    (bold ? "600 " : "400 ") + size + "px " + family + ", Arial, sans-serif";
  function length(s: string, size: number, bold: boolean) {
    if (ascii(s)) {
      pdf.setFont("helvetica", bold ? "bold" : "normal");
      return pdf.getStringUnitWidth(s) * size;
    }
    measure.font = font(size, bold);
    return measure.measureText(s).width;
  }
  // Use the browser's shaping engine for complex scripts. Keep Latin text and paths vector.
  function draw(
    s: string,
    x: number,
    y: number,
    size = 10,
    color = ink,
    bold = false,
    max = width,
  ) {
    s = s.replace(/→/g, "->").replace(/·/g, " / ").replace(/–/g, "-");
    if (!s.trim()) return;
    const n = length(s, size, bold);
    if (ascii(s)) {
      pdf
        .setFont("helvetica", bold ? "bold" : "normal")
        .setTextColor(color)
        .setFontSize(Math.min(size, (size * max) / Math.max(1, n)))
        .text(s, x, y);
      return;
    }
    const canvas = make(),
      scale = 3;
    const fit = Math.min(1, (max - 4) / Math.max(n, 1));
    canvas.width = Math.ceil((n * fit + 6) * scale);
    canvas.height = Math.ceil(size * 2 * scale);
    const c = canvas.getContext("2d")!;
    c.scale(scale, scale);
    c.font = font(size, bold);
    c.fillStyle = color;
    c.textAlign = "left";
    c.direction = /^[^\p{L}]*\p{Script=Arabic}/u.test(s) ? "rtl" : "ltr";
    c.scale(fit, fit);
    c.fillText(s, 2 / fit, (size * 1.28) / fit);
    pdf.addImage(
      canvas.toDataURL("image/png"),
      "PNG",
      x - 2,
      y - size * 1.28,
      canvas.width / scale,
      canvas.height / scale,
      undefined,
      "FAST",
    );
  }
  let y = 0;
  function start() {
    if (y) pdf.addPage();
    pdf.setFillColor(ink).rect(0, 0, W, 59, "F");
    pdf.setFillColor("#55d4ab").rect(L, 19, 5, 22, "F");
    draw("NexusProof", L + 14, 36, 17, "#ffffff", true);
    draw(
      text("FORENSIC AUDIT", "ফরেনসিক অডিট"),
      240,
      35,
      10,
      "#a9f5d6",
      true,
      140,
    );
    draw(id, R - 160, 35, 10, "#ffffff", true, 160);
    y = 86;
  }
  function room(h: number) {
    if (y + h > bottom) start();
  }
  const segment = new Intl.Segmenter(undefined, { granularity: "grapheme" });
  function para(
    raw: string,
    size = 10.5,
    color = ink,
    bold = false,
    indent = 0,
  ) {
    const limit = width - indent - 6,
      step = size * 1.74;
    let line = "";
    function put() {
      if (!line) return;
      room(step);
      draw(line, L + indent, y + size, size, color, bold, limit);
      line = "";
      y += step;
    }
    for (const word of raw
      .replace(/→/g, "->")
      .replace(/·/g, " / ")
      .split(/\s+/)) {
      if (!word) continue;
      const candidate = line ? line + " " + word : word;
      if (length(candidate, size, bold) <= limit) {
        line = candidate;
        continue;
      }
      put();
      if (length(word, size, bold) <= limit) line = word;
      else
        for (const { segment: g } of segment.segment(word)) {
          if (length(line + g, size, bold) > limit) put();
          line += g;
        }
    }
    put();
    y += 5;
  }
  function section(s: string) {
    room(76);
    y += 6;
    pdf.setDrawColor("#bfd5cc").line(L, y, R, y);
    y += 10;
    para(s, 13, teal, true);
  }
  start();
  pdf.setProperties({
    title: "NexusProof | " + id,
    subject: "Document evidence review",
  });
  para(text("Source document", "উৎস নথি"), 10, teal, true);
  para(title, 15, ink, true);
  para(
    [
      d.pages +
        text(d.pages === 1 ? " source page" : " source pages", " পৃষ্ঠা"),
      d.ocr.length + " OCR",
      d.links.length +
        text(d.links.length === 1 ? " link" : " links", " সংযোগ"),
      v.risks + text(v.risks === 1 ? " flag" : " flags", " সংকেত"),
    ].join("  /  "),
    10,
    muted,
  );
  room(47);
  pdf
    .setFillColor(v.risks || v.incomplete ? "#fff0dc" : "#e5f6ef")
    .roundedRect(L, y, width, 36, 6, 6, "F");
  draw(
    v.text,
    L + 12,
    y + 23,
    13,
    v.risks || v.incomplete ? amber : teal,
    true,
  );
  y += 47;
  para(approach(bn));
  section(text("01   Evidence coverage", "০১   তথ্যের পরিধি"));
  if (d.checks) {
    const { rows, accepted, excluded, issues } = d.checks;
    if (rows)
      para(
        text("Table records", "টেবিলের সারি") +
          " " +
          rows +
          " / " +
          text("processed", "পড়া") +
          " " +
          accepted +
          " / " +
          text("excluded", "বাদ") +
          " " +
          excluded +
          " / " +
          text("unresolved", "অমীমাংসিত") +
          " " +
          (rows - accepted - excluded),
      );
    for (const [k, pages] of Object.entries(issues))
      para(
        copy[k as Gap][+bn] +
          " " +
          text("Pages ", "পৃষ্ঠা ") +
          pages.join(", "),
        10,
        amber,
      );
  } else
    para(
      text(
        "Older result. Recheck the original document.",
        "পুরোনো ফলাফল। মূল নথি আবার যাচাই করুন।",
      ),
    );
  if (d.unread.length || d.clipped)
    para(
      text(
        "Partial analysis. Split and recheck. Unreadable pages ",
        "আংশিক বিশ্লেষণ। ভাগ করে আবার যাচাই করুন। অপঠিত পৃষ্ঠা ",
      ) + d.unread.join(", "),
      10,
      amber,
    );
  if (!d.links.length)
    para(
      text(
        "No usable connections extracted.",
        "নির্ভরযোগ্য সংযোগ পাওয়া যায়নি।",
      ),
    );
  section(
    text("02   Findings and verification steps", "০২   সংকেত ও যাচাইয়ের ধাপ"),
  );
  if (!d.findings.length) {
    para(
      d.links.length
        ? v.text
        : text(
            "No supported relationship could be reconstructed. A clearance statement in a document is not independent verification. Check the original records and provide dated transactions, bidder details or asset and lender IDs.",
            "নথি থেকে যাচাইযোগ্য সংযোগ তৈরি করা যায়নি। নথিতে ছাড়পত্রের উল্লেখ স্বাধীন যাচাইয়ের প্রমাণ নয়। মূল রেকর্ড মিলিয়ে তারিখসহ লেনদেন, দরদাতার তথ্য অথবা সম্পদ ও ঋণদাতার আইডি দিন।",
          ),
    );
  }
  for (const [i, f] of d.findings.entries()) {
    room(150);
    para("F" + (i + 1) + "   " + labels[f.kind][+bn], 12, ink, true);
    const [why, check] = explanation(f, bn);
    para(why);
    para(trace(f, d, bn), 10, teal, true);
    para(text("Check", "যাচাই") + " / " + check, 10.5, muted);
    for (const src of f.sources)
      if (src.linkId === undefined)
        para(pageRef(src.page) + "   " + src.quote, 10, muted, false, 10);
  }
  const maps = sheets(d);
  if (maps.length) {
    room(380);
    section(text("03   Relationship maps", "০৩   সম্পর্কের চিত্র"));
  }
  for (const [index, s] of maps.entries()) {
    if (index % 12 === 0) await new Promise((r) => setTimeout(r, 0));
    room(270 + 28 * s.ids.length);
    para(
      text("Map ", "চিত্র ") +
        (index + 1) +
        "/" +
        maps.length +
        "   " +
        (s.kind
          ? "F" + ((s.finding ?? 0) + 1) + "   " + labels[s.kind][+bn]
          : text("Supporting links", "অন্যান্য সংযোগ")),
      11,
      teal,
      true,
    );
    const { links, coords, names } = layout(d, s);
    const point = (name: string) => {
      const [a, b] = coords[names.indexOf(name)];
      return [L + (a * width) / 720, y + b * 0.68];
    };
    pdf.setFillColor("#f3f8f6").roundedRect(L, y, width, 212, 6, 6, "F");
    const color = s.kind && s.kind !== "refund" ? amber : teal;
    for (const [i, e] of links.entries()) {
      const [a, b] = point(e.from),
        [u, v] = point(e.to),
        dx = u - a,
        dy = v - b;
      const same = links.filter(
        (l) => [e.from, e.to].includes(l.from) && [e.from, e.to].includes(l.to),
      );
      const offset = (same.indexOf(e) - (same.length - 1) / 2) * 15;
      const ox = dx ? 0 : offset,
        oy = dx ? offset : 0;
      const factor = Math.max(Math.abs(dx) / 69, Math.abs(dy) / 26);
      const x = u - dx / factor + ox,
        z = v - dy / factor + oy,
        angle = Math.atan2(dy, dx);
      pdf
        .setDrawColor(color)
        .setLineWidth(1.2)
        .line(a + ox, b + oy, x, z);
      pdf
        .setFillColor(color)
        .triangle(
          x,
          z,
          x - 8 * Math.cos(angle + 0.4),
          z - 8 * Math.sin(angle + 0.4),
          x - 8 * Math.cos(angle - 0.4),
          z - 8 * Math.sin(angle - 0.4),
          "F",
        );
      const mx = (a + u) / 2 + ox,
        my = (b + v) / 2 + oy;
      pdf.roundedRect(mx - 17, my - 7, 34, 14, 3, 3, "F");
      draw("#" + (s.ids[i] + 1), mx - 11, my + 3, 9, "#ffffff", true, 24);
    }
    for (const name of names) {
      const [x, z] = point(name);
      pdf
        .setDrawColor("#67a090")
        .setFillColor("#ffffff")
        .roundedRect(x - 68, z - 25, 136, 50, 7, 7, "FD");
      draw(role(name, links, bn), x - 60, z - 5, 9, teal, false, 120);
      draw(short(name, 18), x - 60, z + 12, 10, ink, true, 120);
    }
    y += 221;
    for (const id of s.ids) {
      const e = d.links[id];
      para(
        "#" +
          (id + 1) +
          "   " +
          e.from +
          " -> " +
          e.to +
          "   /   " +
          relation(e, bn) +
          "   /   " +
          (e.date || text("Undated", "তারিখ নেই")) +
          "   /   " +
          pageRef(e.page),
        10,
        ink,
      );
    }
  }
  if (d.links.length)
    section(text("04   Source excerpts", "০৪   উৎসের উদ্ধৃতি"));
  for (const [i, e] of d.links.entries()) {
    if (i % 40 === 0) await new Promise((r) => setTimeout(r, 0));
    para(
      "#" + (i + 1) + "   " + pageRef(e.page) + "   /   " + e.quote,
      10,
      muted,
    );
  }
  if (d.hash) para("SHA-256   " + d.hash, 9, teal);
  const count = pdf.getNumberOfPages();
  for (let i = 1; i <= count; i++) {
    pdf.setPage(i);
    pdf
      .setDrawColor("#bfd5cc")
      .setLineWidth(0.7)
      .line(L, H - 44, R, H - 44);
    draw("NexusProof    /    " + id, L, H - 25, 9, muted);
    draw(i + " / " + count, R - 47, H - 25, 9, muted);
  }
  return pdf.output("blob");
}
