// Run after generating synthetic PDFs with make-scan-fixtures.py.
import { createWorker } from "tesseract.js";
import { resolve } from "node:path";
import { readFileSync } from "node:fs";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { createCanvas } from "@napi-rs/canvas";
import {
  pdfPageText,
  ocrModels,
  damagedLayer,
  scanHint,
  scanScale,
} from "../src/lib/readEvidence";
import { SUPPORTED_LANGUAGES } from "../src/lib/i18n";
import { screen } from "../src/lib/screen";
import { verdict } from "../src/lib/caseMap";
import assert from "node:assert/strict";
async function main() {
  for (const { code } of SUPPORTED_LANGUAGES) {
    const worker = await createWorker(ocrModels(code), 1, {
      langPath: resolve("public/readers"),
      cacheMethod: "none",
    });
    try {
      for (const type of ["scan", "text"]) {
        const task = getDocument({
          data: new Uint8Array(
            readFileSync(resolve(process.argv[2], code + "-" + type + ".pdf")),
          ),
          verbosity: 0,
        });
        try {
          const pdf = await task.promise;
          const pages: string[] = [];
          const ocr: number[] = [];
          for (let j = 1; j <= pdf.numPages; j++) {
            const page = await pdf.getPage(j);
            let text = pdfPageText((await page.getTextContent()).items);
            if (!text.trim() || damagedLayer(text)) {
              if (text.trim()) assert.equal(scanHint(text, "auto"), code);
              const { width, height } = page.getViewport({ scale: 1 });
              const viewport = page.getViewport({
                scale: scanScale(text, width, height),
              });
              const canvas = createCanvas(
                Math.floor(viewport.width),
                Math.floor(viewport.height),
              );
              await page.render({
                canvas: canvas as unknown as HTMLCanvasElement,
                viewport,
              }).promise;
              text = (await worker.recognize(canvas.toBuffer("image/png"))).data
                .text;
              ocr.push(j);
            }
            pages.push(text);
          }
          const data = screen(pages, "", ocr);
          console.log(
            code,
            type,
            ocr.length,
            data.clearance?.evidence.filter(Boolean).length,
          );
          assert.equal(data.clearance?.evidence.filter(Boolean).length, 4);
          assert(!data.clearance?.unbound && !data.clearance?.conflict);
          assert.equal(verdict(data, false).documented, ocr.length === 0);
        } finally {
          await task.destroy();
        }
      }
    } finally {
      await worker.terminate();
    }
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
