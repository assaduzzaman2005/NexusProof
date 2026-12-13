import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import { writeFileSync, readFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { screen } from "../src/lib/screen";
import { sheets, verdict, layout } from "../src/lib/caseMap";
import { CasePrint } from "../src/components/CasePrint";

const input = [
  "Date From To Amount\n2026-01-02 Alpine Beacon 10200\n2026-01-06 Beacon Cedar 9300\n2026-01-19 Cedar Alpine 9080",
  "Tender Bidder IP\nT19 Atlas 192.0.2.1\nT19 Cedar 192.0.2.1",
  "Asset Bank Status\nPlot-52 Metro active\nPlot-52 Union active",
  "করিম রহিমকে ৫০০ টাকা পাঠাল। রহিম করিমকে ৪০০ টাকা পাঠাল।",
];
const data = screen(input, createHash("sha256").update(input.join("\f")).digest("hex"));
assert.deepEqual(data.findings.map((f) => f.kind).sort(), [
  "cycle",
  "cycle",
  "pledge",
  "syndicate",
]);
assert.equal(verdict(data, false).risks, 4);
assert.equal(verdict(screen(["Unreadable"]), false).incomplete, true);
assert.equal(
  verdict(screen(["Atlas paid BDT 500 to Beacon."]), false).risks,
  0,
);
const released = screen([
  "Asset Bank Status\nPlot-52 Metro active\nPlot-52 Metro released\nPlot-52 Union active",
]);
assert.equal(released.links[0].released, true);
assert.equal(released.findings.length, 0);
const large = screen(
  [
    "from,to,amount",
    ...Array.from(
      { length: 110 },
      (_, i) => "party" + i + ",party" + (i + 1) + ",900",
    ),
  ]
    .join("\n")
    .split("\f"),
);
assert.equal(large.links.length, 110);
for (const d of [large, data, released]) {
  const pages = sheets(d);
  assert.equal(new Set(pages.flatMap((s) => s.ids)).size, d.links.length);
  for (const sheet of pages) {
    const { coords, names, links } = layout(d, sheet);
    assert.equal(names.length, coords.length);
    assert(names.length <= 4);
    assert(links.every((e) => names.includes(e.from) && names.includes(e.to)));
    if (sheet.kind)
      assert(
        links.every((e) =>
          d.findings[sheet.finding!].sources.some((s) => s.linkId === e.linkId),
        ),
      );
  }
}
console.log("Case flags, releases, page coverage and source mappings passed");
if (process.argv[2]) {
  mkdirSync(process.argv[2], { recursive: true });
  const url = pathToFileURL(resolve("src/app/fonts")).href;
  const css = readFileSync("src/app/review.css", "utf8");
  for (const bn of [false, true]) {
    const html = renderToStaticMarkup(
      <CasePrint
        data={data}
        bn={bn}
        id="SAMPLE-019"
        title={
          bn
            ? "লেনদেন, দরপত্র ও বন্ধক পর্যালোচনা"
            : "Payment and collateral review"
        }
      />,
    );
    assert.equal((html.match(/<svg/g) || []).length, sheets(data).length);
    writeFileSync(
      resolve(process.argv[2], bn ? "bn.html" : "en.html"),
      `<!doctype html><meta charset="utf-8"/><style>
 @font-face{font-family:Plex;src:url("${url}/ibm-plex-sans-latin-400-normal.woff2")}
 @font-face{font-family:Noto;src:url("${url}/noto-sans-bengali-bengali-wght-normal.woff2")}
 :root{--font-sans:Plex;--font-bn:Noto;--font-mono:monospace}
 *{box-sizing:border-box;margin:0;padding:0}
 ${css} @page{size:${bn ? "Letter" : "A4"}}</style><body>${html}</body>`,
    );
  }
}


// Optional local export fixture, exercising the same generator as View PDF.
if(process.argv[3]==="pdf" && process.argv[2]){
 async function renderReports(){
  const {createCanvas,GlobalFonts}=await import("@napi-rs/canvas");
  const {auditPdf}=await import("../src/lib/auditPdf");
  GlobalFonts.registerFromPath(resolve("src/app/fonts/noto-sans-bengali-bengali-wght-normal.woff2"),"Noto");
  for(const bn of [false,true]){
   const blob=await auditPdf({data,id:"SAMPLE-019",title:bn?"লেনদেন, দরপত্র ও বন্ধক পর্যালোচনা":"Payment and collateral review",bn},{family:'"Noto", "Nirmala UI"',canvas:()=>createCanvas(1,1) as unknown as HTMLCanvasElement});
   const bytes=Buffer.from(await blob.arrayBuffer());
   assert.equal(bytes.subarray(0,5).toString(),"%PDF-");
   writeFileSync(resolve(process.argv[2],bn?"bn.pdf":"en.pdf"),bytes);
  }
 }
 renderReports().catch(e=>{console.error(e);process.exitCode=1})
}
