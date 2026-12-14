import assert from "node:assert/strict";
import { SUPPORTED_LANGUAGES } from "../src/lib/i18n";
import {
  mapText,
  mapTip,
  mapRole,
  mapRelation,
  findingText,
} from "../src/lib/mapLocale";
import { screen } from "../src/lib/screen";
import { short } from "../src/lib/caseMap";

const names = [
  "র‍্যাপিড নির্মাণ",
  "प्रगति",
  "النور",
  "東京",
  "北京",
  "München",
  "Énergie",
  "España",
  "Office",
];
const data = screen([
  [
    "Date,From,To,Amount,Currency",
    ...names.map(
      (name, i) =>
        "2026-06-01," + name + "," + names[(i + 1) % names.length] + ",300,USD",
    ),
  ].join("\n"),
]);
assert.deepEqual(
  data.links.map((l) => l.from),
  names.map((n) => n.normalize("NFKC")),
);
assert.equal(short("র‍্যাপিড নির্মাণ", 2), "র‍্যা…");
for (const { code } of SUPPORTED_LANGUAGES) {
  const t = mapText[code];
  assert(Object.values(t).every((v) => v.trim().length > 0));
  assert.equal(mapRole(data.links[0].from, data.links, t), t.party);
  assert.equal(mapRelation(data.links[0], t), data.links[0].amount);
  for (const key of [
    "cycle",
    "refund",
    "pledge",
    "identity",
    "vital",
    "syndicate",
  ] as const) {
    assert(mapTip(key, code));
    assert(findingText(key, t));
  }
}
console.log("Nine map languages and mixed-script entity boundaries passed.");
