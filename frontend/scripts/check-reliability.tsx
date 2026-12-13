import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { CasePrint } from "../src/components/CasePrint";
import { screen, type Gap } from "../src/lib/screen";
import { verdict, sheets } from "../src/lib/caseMap";
import { analyzePages } from "../src/lib/documentAnalysis";

const header = "transaction_id,from,to,amount,currency,date,status";
const row = "TX-1,Alpine,Beacon,1000,BDT,2026-01-05,paid";
const clean = header + "\n" + row;
assert(!verdict(screen([clean]), false).incomplete);
const issues: [Gap, string][] = [
  ["date", row.replace("2026-01-05", "2026-02-30")],
  ["chronology", row.replace("2026-01-05", "")],
  ["currency", row.replace("BDT", "")],
  ["amount", row.replace("1000", "-120")],
  ["amount", row.replace("1000", "??9")],
  ["amount", row.replace("1000", "")],
  ["skipped", "TX-2,Beacon,Alpine"],
  ["missing", row.replace("Beacon", "N/A")],
  ["skipped", row.replace("paid", "unknown")],
  [
    "conflict",
    row.replace("Alpine", "Beacon").replace("Beacon,Beacon", "Beacon,Alpine"),
  ],
  ["duplicate", row],
];
for (const [reason, raw] of issues) {
  const line =
    reason === "duplicate" || reason === "conflict"
      ? raw
      : raw.replace("TX-1", "TX-2");
  const d = screen([clean + "\n" + line]);
  assert.deepEqual(d.checks?.issues[reason], [1], reason);
  assert(verdict(d, false).incomplete);
  assert.equal(d.findings.length, 0);
  if (reason === "conflict") assert.equal(d.links.length, 0);
}
const conflict = analyzePages(
  [clean, header + "\n" + row.replace("1000", "3000")],
  "demo.csv",
  "",
  0,
).live_case_detail!;
assert.equal(conflict.overall_status, "Unverified link");
assert.deepEqual(conflict.screening?.checks?.issues.conflict, [1, 2]);
for (const bn of [false, true]) {
  const html = renderToStaticMarkup(
    <CasePrint data={conflict.screening!} id="test" title="Fixture" bn={bn} />,
  );
  assert(html.includes(bn ? "পরস্পরবিরোধী" : "Conflicting records"));
  assert(html.includes("1, 2"));
}
assert(verdict(screen([clean, ""]), false).incomplete);
assert(verdict(screen([clean], "", [1]), false).incomplete);
assert(verdict(screen([clean, "Unknown text"]), false).incomplete);
assert(!screen(["bidder,ip\nA,999.0.0.1\nB,999.0.0.1"]).findings.length);
assert(
  !screen(["asset,bank,status\nunknown,AAA,active\nunknown,BBB,active"])
    .findings.length,
);
const trailing = screen(["from,to,amount\nA,B,10\nbad,row\nB,A,5"]);
assert.equal(trailing.findings[0].kind, "cycle");
assert.equal(trailing.checks?.accepted, 2);
assert.deepEqual(trailing.checks?.issues.skipped, [1]);
const release = screen([
  "asset,bank,status,date\nP1,X,active,2025-01-01\nP1,X,released,2025-06-01\nP1,X,released,2024-06-01\nP1,Y,active,2026-01-01",
]);
assert.equal(release.findings.length, 0);
assert.equal(release.links[0].released, true);
let count = 0;
for (let run = 1; run <= 40; run++) {
  const n = 2 + (run % 8);
  const names = Array.from({ length: n }, (_, j) => "Entity-" + run + "-" + j);
  for (const positive of [true, false]) {
    const records = names
      .map((name, j) =>
        [
          "TX" + j,
          name,
          names[j + 1] || (positive ? names[0] : "End"),
          10000 - j * run,
          "BDT",
          "2026-02-0" + (j + 1),
          "paid",
        ].join(","),
      )
      .reverse();
    const tender = "Q" + run,
      asset = "D" + run;
    const tests = [
      [[header, ...records].join("\n"), "cycle"],
      [
        "bidder,tender,ip,device,owner\nA," +
          tender +
          ",192.0.2.10,Phone,Owner" +
          run +
          "\nB," +
          (positive ? tender : "Other") +
          ",192.0.2.11,Tablet,Owner" +
          run,
        "syndicate",
      ],
      [
        "asset,bank,status\n" +
          asset +
          ",Metro,active\n" +
          asset +
          ",Echo," +
          (positive ? "active" : "cancelled"),
        "pledge",
      ],
    ];
    for (const [text, kind] of tests) {
      const d = screen([text]);
      assert.deepEqual(
        d.findings.map((f) => f.kind),
        positive ? [kind] : [],
      );
      assert.equal(
        new Set(sheets(d).flatMap((s) => s.ids)).size,
        d.links.length,
      );
      if (positive)
        for (const source of d.findings[0].sources)
          assert.equal(d.links[source.linkId!].quote, source.quote);
      count++;
    }
  }
}
console.log(
  count +
    " generated positive/negative cases passed. Data quality and report checks passed.",
);
