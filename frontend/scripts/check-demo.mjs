import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { jsPDF } from "jspdf";

const root = "http://127.0.0.1:3147/api/proxy/api/";
async function upload(bytes, name = "anonymous.pdf") {
  const data = new FormData();
  data.append("file", new Blob([bytes], { type: "application/pdf" }), name);
  const r = await fetch(root + "documents/upload", {
    method: "POST",
    body: data,
  });
  assert.equal(r.status, 200);
  const json = await r.json();
  assert.equal(
    json.sha256_hash,
    createHash("sha256").update(bytes).digest("hex"),
  );
  const c = json.live_case_detail;
  assert(!c.demo_reference && !c.clearance_passport);
  return c.screening.findings.map((x) => x.kind).sort();
}
const dir = process.argv[2];
if (dir) {
  const files = readdirSync(dir)
    .filter((f) => /^0[1-7]_.*\.pdf$/i.test(f))
    .sort();
  assert.equal(files.length, 7);
  for (const [i, file] of files.entries()) {
    const actual = await upload(readFileSync(join(dir, file)));
    console.log(i + 1, actual);
    assert.deepEqual(
      actual,
      [
        ["cycle", "syndicate"],
        ["refund"],
        ["syndicate"],
        [],
        [],
        ["pledge", "vital"],
        ["identity"],
      ][i],
    );
  }
}
const tests = [
  ["দরদাতা ক ও খ একই আইপি ব্যবহার করেছে।", ["syndicate"]],
  ["জমি ১২৩ সোনালী ব্যাংকে বন্ধক। জমি ১২৩ রূপালী ব্যাংকে বন্ধক।", ["pledge"]],
  ["asset_id,bank,status\\nX23,ABC,inactive\\nX23,DEF,active", []],
  ["bidder,ip\\nAcme,unknown\\nBeta,unknown", []],
  ["A paid BDT 10 to B, B paid BDT 8 to C, C paid BDT 7 to A.", ["cycle"]],
  [
    "Alpha paid BDT 1000 to Bravo. Bravo paid BDT 950 to Charlie. Charlie paid BDT 900 to Alpha.",
    ["cycle"],
  ],
  [
    "Alpha paid BDT 1000 to Bravo. Bravo paid BDT 950 to Charlie. Charlie paid BDT 900 to Delta.",
    [],
  ],
  ["CNT-2025-0004. No suspicious activity.", []],
  [
    "On 2026-01-01 Red sent $40 to Blue. On 2026-01-03 Blue sent $38 to Lime. On 2026-01-02 Lime sent $36 to Red.",
    [],
  ],
  [
    "Bidder Alpha submitted from IP 203.0.113.11. Bidder Beta submitted from IP 203.0.113.11.",
    ["syndicate"],
  ],
  [
    "Bidder Alpha submitted from IP 203.0.113.11. Bidder Beta submitted from IP 203.0.113.12.",
    [],
  ],
  [
    "Parcel X-427 was pledged to Falcon Bank. Parcel X-427 was pledged to Echo Bank.",
    ["pledge"],
  ],
  [
    "Parcel X-427 was pledged to Falcon Bank. Parcel X-427 was released by Falcon Bank. Parcel X-427 was pledged to Echo Bank.",
    [],
  ],
  ["A -> B -> C -> A", ["cycle"]],
  ["from,to,amount\nAcme,Beta,80\nBeta,Acme,77", ["cycle"]],
  ["asset,bank,status\nH99,Metro,active\nH99,Blue,active", ["pledge"]],
  ["bidder,tender,ip\nA,Q1,1.2.3.4\nB,Q2,1.2.3.4", []],
  ["করিম রহিমকে ৫০০ টাকা পাঠাল। রহিম করিমকে ৪০০ টাকা পাঠাল।", ["cycle"]],
];
tests.push(
  ["Date From To Amount\n2026-01-01 X Y 1,500\n2026-02-01 Y X 1400", ["cycle"]],
  ["Tender Bidder IP\nT1 A 1.2.3.4\nT1 B 1.2.3.4", ["syndicate"]],
  ["Asset Bank Status\nL121 A active\nL121 B active", ["pledge"]],
  ["From To Amount Status\nX Y 120 failed\nY X 110 paid", []],
  ["Parcel DE-501 is already\nsimultaneously pledged across 3 different banks.", ["pledge"]]
);
for (const [text, expected] of tests) {
  const res = await fetch(root + "reports/analyze-text", {
    method: "POST",
    headers: {"Content-Type":"application/json"},
    body: JSON.stringify({ raw_text: text }),
  });
  assert.equal(res.status,200);
  const actual = (await res.json()).live_case_detail.screening.findings.map(
    (x) => x.kind,
  );
  console.log(text.slice(0, 34), actual);
  assert.deepEqual(actual, expected);
}
for (const [text, expected] of tests.slice(5, 13)) {
  const pdf = new jsPDF();
  text.split(". ").forEach((line, i) => {
    if (i) pdf.addPage();
    pdf.text(line + ".", 10, 20);
  });
  assert.deepEqual(
    await upload(new Uint8Array(pdf.output("arraybuffer")), "clean.pdf"),
    expected,
  );
}
console.log("All manual and generated PDF checks passed");
