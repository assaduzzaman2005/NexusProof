import { jsPDF } from "jspdf";
import { layout, short, sheets, verdict } from "./caseMap";
import type { Language } from "./i18n";
import { mapRole, mapRelation } from "./mapLocale";
import { reportLocale } from "./reportLocale";
import type { Screening, Gap } from "./screen";
export type ReportInput = {
  data: Screening;
  title: string;
  id: string;
  bn: boolean;
  lang?: Language;
};
type Renderer = { canvas: () => HTMLCanvasElement; family: string };
export async function auditPdf(
  { data: d, title, id, bn, lang = bn ? "bn" : "en" }: ReportInput,
  renderer?: Renderer,
) {
  const t = reportLocale(lang, d);
  const make = renderer?.canvas ?? (() => document.createElement("canvas"));
  const baseFamily =
    renderer?.family ??
    getComputedStyle(document.documentElement)
      .getPropertyValue("--evidence-font")
      .trim();
  const family =
    !renderer && lang === "ja"
      ? baseFamily.replace('"Noto Sans SC Variable"', '"Noto Sans JP Variable"')
      : baseFamily;
  if (!renderer) {
    // Load only the unicode subsets actually needed, including off-screen evidence.
    const sample = Array.from(
      new Set(
        (
          title +
          JSON.stringify(d) +
          JSON.stringify(t) +
          d.findings.map((f) => t.explain(f).join(" ")).join(" ") +
          Object.keys(d.checks?.issues ?? {})
            .map((k) => t.issue(k as Gap))
            .join(" ")
        ).match(/[^\x00-\x7f]/gu) ?? [],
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
  const pageRef = (p: number) => t.m.page + " " + p;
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
    draw(t.audit, 240, 35, 10, "#a9f5d6", true, 140);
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
      const right = lang === "ar" && /[\u0600-\u06ff]/.test(line);
      draw(
        line,
        right
          ? R - indent - 6 - Math.min(limit, length(line, size, bold))
          : L + indent,
        y + size,
        size,
        color,
        bold,
        limit,
      );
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
    pdf.setLineWidth(0.55).setDrawColor("#bfd5cc").line(L, y, R, y);
    pdf.setFillColor(teal).rect(L, y - 1, 34, 2, "F");
    y += 10;
    para(s, 13, teal, true);
  }
  start();
  pdf.setLanguage(lang);
  pdf.setProperties({
    title: "NexusProof | " + id,
    subject: t.audit,
  });
  para(t.source, 10, teal, true);
  para(title, 15, ink, true);
  const metrics = [
    [t.pages, d.pages],
    ["OCR", d.ocr.length],
    [t.m.links, d.links.length],
    [t.flags, v.risks],
  ] as const;
  room(100);
  metrics.forEach(([label, value], i) => {
    const cell = (width + 6) / 4,
      left = L + (lang === "ar" ? 3 - i : i) * cell;
    pdf.setFillColor("#edf5f3").roundedRect(left, y, cell - 6, 43, 5, 5, "F");
    draw(label, left + 9, y + 14, 9, muted, true, cell - 24);
    draw(
      String(value),
      left + 9,
      y + 34,
      15,
      i === 3 && value ? amber : ink,
      true,
      cell - 24,
    );
  });
  y += 50;
  pdf
    .setFillColor(v.risks || v.incomplete ? "#fff0dc" : "#e5f6ef")
    .roundedRect(L, y, width, 36, 6, 6, "F");
  draw(
    t.status,
    lang === "ar" ? R - 12 - length(t.status, 13, true) : L + 12,
    y + 23,
    13,
    v.risks || v.incomplete ? amber : teal,
    true,
    width - 24,
  );
  y += 47;
  para(t.method);
  section("01   " + t.coverage);
  if (d.checks) {
    const { rows, accepted, excluded, issues } = d.checks;
    if (rows)
      para(
        [
          t.rows + " " + rows,
          t.processed + " " + accepted,
          t.excluded + " " + excluded,
          t.unresolved + " " + (rows - accepted - excluded),
        ].join(" / "),
      );
    for (const [k, pages] of Object.entries(issues).filter(
      ([k]) => !d.clearance || k !== "missing",
    ))
      para(
        t.issue(k as Gap) + " " + t.m.page + " " + pages.join(", "),
        10,
        amber,
      );
  } else para(t.older);
  if (d.unread.length || d.clipped)
    para(t.partial + " " + d.unread.join(", "), 10, amber);
  if (!d.links.length && !d.clearance) para(t.none);
  for (const [i, item] of t.clearance.items.entries()) {
    const refs = t.clearance.pages(i);
    para((refs ? t.m.page + " " + refs + "   " : "") + item, 10, ink);
  }
  room(225);
  section("02   " + t.findings);
  if (d.clearance || !d.findings.length)
    para(t.clearance.note || (d.links.length ? t.status : t.request));
  for (const [i, f] of d.findings.entries()) {
    room(150);
    para("F" + (i + 1) + "   " + t.label(f.kind), 12, ink, true);
    const [why, check] = t.explain(f);
    para(why);
    para(t.trace(f), 10, teal, true);
    para(t.verify + " / " + check, 10.5, muted);
    for (const src of f.sources)
      if (src.linkId === undefined)
        para(pageRef(src.page) + "   " + src.quote, 10, muted, false, 10);
  }
  const maps = sheets(d);
  if (maps.length) {
    room(380);
    section("03   " + t.maps);
  }
  for (const [index, s] of maps.entries()) {
    if (index % 12 === 0) await new Promise((r) => setTimeout(r, 0));
    room(270 + 28 * s.ids.length);
    para(
      t.m.map +
        " " +
        (index + 1) +
        "/" +
        maps.length +
        "   " +
        (s.kind
          ? "F" + ((s.finding ?? 0) + 1) + "   " + t.label(s.kind)
          : t.m.other),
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
      pdf.roundedRect(mx - 17, my - 7, 34, 14, 6, 6, "F");
      draw("#" + (s.ids[i] + 1), mx - 11, my + 3, 9, "#ffffff", true, 24);
    }
    for (const [ordinal, name] of names.entries()) {
      const [x, z] = point(name);
      pdf
        .setLineWidth(0.8)
        .setDrawColor("#67a090")
        .setFillColor("#ffffff")
        .roundedRect(x - 68, z - 25, 136, 50, 7, 7, "FD");
      pdf.setFillColor(ink).roundedRect(x - 60, z - 18, 20, 15, 4, 4, "F");
      draw(
        String(ordinal + 1).padStart(2, "0"),
        x - 56,
        z - 7,
        9,
        "#ffffff",
        true,
        14,
      );
      draw(mapRole(name, links, t.m), x - 35, z - 7, 9, teal, true, 94);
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
          mapRelation(e, t.m) +
          "   /   " +
          (e.date || t.m.undated) +
          "   /   " +
          pageRef(e.page),
        10,
        ink,
      );
    }
  }
  if (d.links.length) section("04   " + t.excerpts);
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
    pdf.setFillColor(teal).rect(L, H - 45, (width * i) / count, 1.5, "F");
    draw("NexusProof    /    " + id, L, H - 25, 9, muted);
    draw(i + " / " + count, R - 47, H - 25, 9, muted);
  }
  return pdf.output("blob");
}
