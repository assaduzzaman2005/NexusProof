import { analyzePages } from "./documentAnalysis";

import type { Language } from "./i18n";
export const scanModels: Record<Language, string> = {
  en: "eng",
  bn: "ben",
  ar: "ara",
  es: "spa",
  fr: "fra",
  de: "deu",
  zh: "chi_sim",
  hi: "hin",
  ja: "jpn",
};
export function ocrModels(lang: Language | "auto") {
  if (lang === "auto") return ["eng", "ben"];
  return ["en", "zh", "ja"].includes(lang)
    ? [scanModels[lang]]
    : [scanModels[lang], "eng"];
}
// Some embedded fonts return incorrect Unicode even though the page looks fine.
export function damagedLayer(text: string) {
  const glyphs = text.replace(/\s/g, "").length;
  return (
    (text.match(/\uFFFD/g)?.length ?? 0) > glyphs * 0.05 ||
    /[\x01-\x08\x0b\x0c\x0e-\x1f\ue000-\uf8ff]/.test(text) ||
    (/[\u0600-\u06ff\u0900-\u09ff\ufb50-\ufdff\ufe70-\ufeff]/.test(text) &&
      (text.match(/[\u0180-\u02af]/g)?.length ?? 0) >= 2)
  );
}
export function scanScale(text: string, width: number, height: number) {
  const damaged = damagedLayer(text);
  return Math.min(
    damaged ? 3.5 : 2.5,
    (damaged ? 3200 : 2300) / Math.max(width, height),
  );
}
export function scanHint(text: string, lang: Language | "auto") {
  if (lang !== "auto") return lang;
  if (/\p{Script=Arabic}/u.test(text)) return "ar";
  if (/\p{Script=Devanagari}/u.test(text)) return "hi";
  if (/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(text)) return "ja";
  if (/\p{Script=Han}/u.test(text)) return "zh";
  if (/\p{Script=Bengali}/u.test(text)) return "bn";
  return lang;
}
export function pdfPageText(
  items: Array<{ str: string; hasEOL: boolean } | { type: string }>,
) {
  return items
    .map((item) => ("str" in item ? item.str + (item.hasEOL ? "\n" : " ") : ""))
    .join("");
}

export type Phase = {
  stage: "read" | "ocr" | "analyze" | "done";
  page?: number;
  total?: number;
  percent?: number;
};
export async function readEvidence(
  input: File | string,
  title: string,
  progress: (value: Phase) => void,
  scanLanguage: Language | "auto" = "auto",
) {
  progress({ stage: "read" });
  const manual = typeof input === "string";
  const filename = manual ? title || "Report.txt" : input.name;
  const ext = manual ? "txt" : filename.split(".").pop()?.toLowerCase();
  if (!manual && input.size > 32 * 1024 * 1024)
    throw Error("Please split files larger than 32 MB.");
  const bytes = manual
    ? new TextEncoder().encode(input).buffer
    : await input.arrayBuffer();
  if (!bytes.byteLength || filename.length > 255)
    throw Error("Select a non-empty file or shorten the title.");
  if (manual && input.length > 1_000_000)
    throw Error("Split reports longer than 1 million characters.");
  const signature = Array.from(
    new Uint8Array(bytes, 0, Math.min(12, bytes.byteLength)),
  )
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  const signatures: Record<string, RegExp> = {
    pdf: /^255044462d/,
    png: /^89504e470d0a1a0a/,
    jpg: /^ffd8ff/,
    jpeg: /^ffd8ff/,
    webp: /^52494646.{8}57454250/,
    xlsx: /^504b0304/,
  };
  if (ext && Object.hasOwn(signatures, ext) && !signatures[ext].test(signature))
    throw Error("File contents do not match the extension.");
  const hash = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
  const pages: string[] = [],
    ocr: number[] = [];
  let worker: import("tesseract.js").Worker | undefined;
  let current = 1,
    total = 1;
  let active: Language | "auto" | undefined;
  const recognize = async (
    image: File | HTMLCanvasElement,
    hint: Language | "auto" = scanLanguage,
  ) => {
    if (worker && active !== hint) {
      await worker.terminate();
      worker = undefined;
    }
    active = hint;
    progress({ stage: "ocr", page: current, total, percent: 0 });
    if (!worker) {
      const { createWorker } = await import("tesseract.js");
      const base = location.origin + "/readers/";
      const models = ocrModels(hint);
      worker = await createWorker(models, 1, {
        workerPath: base + "worker.min.js",
        corePath: base + "tesseract-core-lstm.wasm.js",
        langPath: base,
        logger: (m) => {
          if (m.status === "recognizing text")
            progress({
              stage: "ocr",
              page: current,
              total,
              percent: Math.round(m.progress * 100),
            });
        },
      });
    }
    ocr.push(current);
    return (await worker.recognize(image)).data.text;
  };
  try {
    if (!manual && ext === "pdf") {
      const pdf = await import("pdfjs-dist");
      pdf.GlobalWorkerOptions.workerSrc = "/readers/pdf.worker.min.mjs";
      const task = pdf.getDocument({ data: bytes });
      const doc = await task.promise;
      try {
        total = doc.numPages;
        if (total > 150) throw Error("Split PDFs longer than 150 pages.");
        for (current = 1; current <= total; current++) {
          progress({ stage: "read", page: current, total });
          const page = await doc.getPage(current);
          const content = await page.getTextContent();
          let text = pdfPageText(content.items);
          const glyphs = text.replace(/\s/g, "").length;
          // A scan may have searchable headers or a page number over a raster ledger.
          const sparseScan =
            glyphs < 180 &&
            glyphs >= 10 &&
            (await page.getOperatorList()).fnArray.some(
              (op) =>
                op === pdf.OPS.paintImageXObject ||
                op === pdf.OPS.paintInlineImageXObject,
            );
          if (glyphs < 10 || sparseScan || damagedLayer(text)) {
            const canvas = document.createElement("canvas");
            const dims = page.getViewport({ scale: 1 });
            const viewport = page.getViewport({
              scale: scanScale(text, dims.width, dims.height),
            });
            canvas.width = viewport.width;
            canvas.height = viewport.height;
            await page.render({ canvas, viewport }).promise;
            const recognized = (
              await recognize(canvas, scanHint(text, scanLanguage))
            ).trim();
            if (
              recognized.replace(/\s/g, "").length >= glyphs ||
              damagedLayer(text)
            )
              text = recognized || text;
          }
          pages.push(text);
          page.cleanup();
        }
      } finally {
        await task.destroy();
      }
    } else if (!manual && /^(png|jpe?g|webp)$/i.test(ext || "")) {
      pages.push(await recognize(input));
    } else if (!manual && ext === "xlsx") {
      const { default: read } = await import("read-excel-file/browser");
      const sheets = await read(input);
      for (const sheet of sheets)
        pages.push(
          sheet.data
            .map((row) =>
              row
                .map((v) =>
                  v instanceof Date ? v.toISOString().slice(0, 10) : v,
                )
                .join("\t"),
            )
            .join("\n"),
        );
    } else if (["txt", "csv", "md", "json", "tsv"].includes(ext || "")) {
      const text = new TextDecoder().decode(bytes);
      if (ext === "json") {
        const json = JSON.parse(text);
        const rows = Array.isArray(json)
          ? json
          : json.transactions || json.records;
        if (!Array.isArray(rows) || !rows.length)
          throw Error("Use an array of records in JSON.");
        if (rows.some((r) => !r || Array.isArray(r) || typeof r !== "object"))
          throw Error("Each JSON row must be an object.");
        const keys = [...new Set<string>(rows.flatMap((r) => Object.keys(r)))];
        if (
          !keys.length ||
          keys.length > 100 ||
          rows.length * keys.length > 1_000_000 ||
          keys.some((k) => /[\t\r\n]/.test(k)) ||
          rows.some((r) =>
            Object.values(r).some(
              (v) =>
                v != null &&
                (typeof v === "object" || /[\t\r\n]/.test(String(v))),
            ),
          )
        )
          throw Error(
            "Use flat JSON records with simple values and at most 100 columns.",
          );
        pages.push(
          [
            keys.join("\t"),
            ...rows.map((r) =>
              keys.map((k) => (Object.hasOwn(r, k) ? r[k] : "")).join("\t"),
            ),
          ].join("\n"),
        );
      } else pages.push(text);
    } else throw Error("Use PDF, PNG, JPG, WebP, TXT, CSV, TSV, JSON or XLSX.");
  } finally {
    await worker?.terminate();
  }
  progress({ stage: "analyze" });
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  const out = analyzePages(
    pages,
    filename,
    hash,
    manual ? bytes.byteLength : input.size,
    ocr,
  );
  if (manual && /[a-zA-Z]/.test(input) && input.length <= 50000) {
    const [{ default: wink }, { default: model }] = await Promise.all([
      import("wink-nlp"),
      import("wink-eng-lite-web-model"),
    ]);
    const nlp = wink(model);
    const doc = nlp.readDoc(input.replace(/\d{8,}/g, "••••"));
    const terms = new Set<string>();
    doc.entities().each((e: import("wink-nlp").ItemEntity) => {
      if (["MONEY", "DATE", "PERCENT", "TIME"].includes(e.out(nlp.its.type)))
        terms.add(e.out());
    });
    let name = "";
    doc.tokens().each((t: import("wink-nlp").ItemToken) => {
      if (t.out(nlp.its.pos) === "PROPN") name = (name + " " + t.out()).trim();
      else {
        if (name.length > 2) terms.add(name);
        name = "";
      }
    });
    const list = Array.from(terms).slice(0, 24);
    out.live_case_detail!.screening!.terms = list;
    if (out.structured_intake && list.length)
      out.structured_intake.structured_report_text += "\n" + list.join(" · ");
  }
  progress({ stage: "done" });
  return out;
}
