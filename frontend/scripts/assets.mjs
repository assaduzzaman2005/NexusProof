import { mkdirSync, copyFileSync } from "node:fs";
const dst = "public/readers/";
mkdirSync(dst, { recursive: true });
for (const file of [
  "pdfjs-dist/build/pdf.worker.min.mjs",
  "tesseract.js/dist/worker.min.js",
  "tesseract.js-core/tesseract-core-lstm.wasm.js",
  ...["eng", "ben", "ara", "spa", "fra", "deu", "hin", "chi_sim", "jpn"].map(
    (lang) =>
      "@tesseract.js-data/" +
      lang +
      "/4.0.0_best_int/" +
      lang +
      ".traineddata.gz",
  ),
])
  copyFileSync("node_modules/" + file, dst + file.split("/").pop());
