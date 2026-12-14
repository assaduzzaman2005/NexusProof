// Offline regression for the seven numbered digital-text audit fixtures.
// Run from frontend with tsx scripts/check-audit-files.ts <input-dir> <new-output-dir>.
import { SUPPORTED_LANGUAGES } from "../src/lib/i18n";
import { reportLocale } from "../src/lib/reportLocale";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createCanvas, GlobalFonts } from "@napi-rs/canvas";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { pdfPageText } from "../src/lib/readEvidence";
import { analyzePages } from "../src/lib/documentAnalysis";
import { auditPdf } from "../src/lib/auditPdf";
import { verdict } from "../src/lib/caseMap";
import { screen } from "../src/lib/screen";

const expected = [
  ["cycle", "syndicate"],
  ["refund"],
  ["syndicate"],
  [],
  [],
  ["pledge", "vital"],
  ["identity"],
];
async function main() {
  const [, , input, output] = process.argv;
  assert(input && output, "Provide input and output directories");
  const files = readdirSync(input)
    .filter((n) => /^0[1-7]_.*\.pdf$/i.test(n))
    .sort();
  assert.equal(files.length, 7);
  mkdirSync(output, { recursive: true });
  GlobalFonts.registerFromPath(
    resolve("src/app/fonts/noto-sans-bengali-bengali-wght-normal.woff2"),
    "Noto",
  );
  const seen = new Set<string>();
  for (const [i, name] of files.entries()) {
    assert.equal(Number(name.slice(0, 2)), i + 1);
    const bytes = readFileSync(resolve(input, name));
    const hash = createHash("sha256").update(bytes).digest("hex");
    const task = getDocument({ data: new Uint8Array(bytes), verbosity: 0 });
    const pages: string[] = [];
    try {
      const pdf = await task.promise;
      for (let j = 1; j <= pdf.numPages; j++) {
        const pg = await pdf.getPage(j);
        const text = pdfPageText((await pg.getTextContent()).items);
        assert(
          text.replace(/\s/g, "").length >= 180,
          "This suite expects digital text",
        );
        pages.push(text);
      }
    } finally {
      await task.destroy();
    }
    const detail = analyzePages(
      pages,
      name,
      hash,
      bytes.length,
    ).live_case_detail!;
    const data = detail.screening!,
      id = detail.case_id;
    assert(!seen.has(id));
    seen.add(id);
    assert.equal(data.hash, hash);
    assert.deepEqual(data.findings.map((f) => f.kind).sort(), expected[i]);
    assert.equal(verdict(data, false).risks, [2, 0, 1, 0, 0, 2, 1][i]);
    if (i === 1) {
      assert.deepEqual(
        data.links.map((l) => l.date),
        ["2026-02-22", "2026-02-25"],
      );
      assert(!data.checks?.issues.chronology);
      const wrong = screen(
        pages.map((s) => s.replace("2026-02-25", "2026-02-01")),
      );
      assert(!wrong.findings.some((f) => f.kind === "refund"));
      assert(wrong.checks?.issues.chronology);
      const invalid = screen(
        pages.map((s) => s.replace("2026-02-25", "2026-02-30")),
      );
      assert(invalid.checks?.issues.date);
      assert(!invalid.findings.some((f) => f.kind === "refund"));
    }
    if (i === 5)
      assert.equal(
        data.findings.find((f) => f.kind === "pledge")?.sources[0].linkId,
        0,
      );
    for (const { code: lang } of SUPPORTED_LANGUAGES) {
      const bn = lang === "bn";
      const words = reportLocale(lang, data);
      const blob = await auditPdf(
        { data, id, title: detail.title_en, bn, lang },
        {
          family:
            lang === "ja"
              ? 'Arial, "Yu Gothic", "Noto", sans-serif'
              : 'Arial, "Noto", "Nirmala UI", "Microsoft YaHei", sans-serif',
          canvas: () => createCanvas(1, 1) as unknown as HTMLCanvasElement,
        },
      );
      const buf = new Uint8Array(await blob.arrayBuffer());
      const check = getDocument({ data: buf.slice(), verbosity: 0 });
      try {
        const doc = await check.promise;
        const meta = await doc.getMetadata();
        assert.equal((meta.info as { Subject: string }).Subject, words.audit);

        for (let j = 1; j <= doc.numPages; j++) {
          const page = await doc.getPage(j);
          const text = pdfPageText((await page.getTextContent()).items);
          assert(text.includes(id));
          assert(text.includes(j + " / " + doc.numPages));
        }
        console.log(
          i + 1,
          lang,
          doc.numPages,
          data.links.length,
          verdict(data, false).text,
        );
      } finally {
        await check.destroy();
      }
      writeFileSync(
        resolve(output, name.slice(0, 2) + "-" + lang + ".pdf"),
        buf,
        { flag: "wx" },
      );
    }
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
