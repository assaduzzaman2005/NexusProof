import type { Screening, Link, Kind } from "./screen";

export const guidance: Record<Kind, [string, string]> = {
  cycle: [
    "Follow the arrows back to the starting party. Check dates, amounts and any refund records.",
    "তীর ধরে প্রথম পক্ষের কাছে টাকা ফেরার পথ দেখুন। তারিখ, অঙ্ক ও ফেরতের রসিদ মিলিয়ে নিন।",
  ],
  pledge: [
    "Check whether the claims on this asset overlap. Ask for release records.",
    "একই সম্পদে বন্ধকের সময়কাল মেলে কি না দেখুন। অবমুক্তির নথি যাচাই করুন।",
  ],
  syndicate: [
    "Compare bidder ownership and submission records. Shared infrastructure can have legitimate uses.",
    "মালিকানা ও দরপত্র জমার তথ্য মিলিয়ে নিন। একই নেটওয়ার্ক বৈধ কারণেও ব্যবহৃত হতে পারে।",
  ],
  vital: [
    "Verify the dates against the original register and signature.",
    "মূল নিবন্ধন ও স্বাক্ষরের তারিখ যাচাই করুন।",
  ],
  identity: [
    "Confirm identity with the original identifier before matching records.",
    "রেকর্ড মেলানোর আগে মূল পরিচয়পত্র যাচাই করুন।",
  ],
  refund: [
    "Match the reversal reference and credit note to the original transfer.",
    "মূল লেনদেনের সঙ্গে ফেরতের রেফারেন্স ও ক্রেডিট নোট মেলান।",
  ],
};
export function verdict(d: Screening, bn: boolean) {
  const risks = d.findings.filter((f) => f.kind !== "refund").length;
  const c = d.clearance;
  const documented = !!(
    c &&
    !c.conflict &&
    c.evidence.length === 4 &&
    !c.unbound &&
    c.evidence.every(Boolean) &&
    !risks &&
    !d.links.length &&
    d.checks &&
    !d.checks.rows &&
    Object.keys(d.checks.issues).every(
      (k) => k === "prose" || k === "missing",
    ) &&
    !d.ocr.length &&
    !d.clipped &&
    !d.unread.length
  );
  const incomplete = !!(
    c ||
    !d.checks ||
    Object.keys(d.checks.issues).length ||
    d.checks.accepted + d.checks.excluded !== d.checks.rows ||
    d.ocr.length ||
    d.clipped ||
    d.unread.length ||
    !d.links.length
  );
  return {
    risks,
    incomplete,
    documented,
    text: documented
      ? bn
        ? "নথিতে তথ্য মিলেছে · অনুমোদন বাকি"
        : "Document checks consistent · clearance pending"
      : risks || c?.conflict || c?.unbound || (c && d.ocr.length)
        ? bn
          ? "পর্যালোচনা প্রয়োজন"
          : "Review required"
        : incomplete
          ? bn
            ? "তথ্য অপর্যাপ্ত"
            : "Insufficient evidence"
          : bn
            ? "পড়া তথ্যে ঝুঁকির সংকেত মেলেনি"
            : "No risk signal in extracted links",
  };
}
export function relation(l: Link, bn: boolean) {
  return l.released
    ? bn
      ? "মুক্ত"
      : "Released"
    : l.type === "bid"
      ? bn
        ? "ব্যবহার"
        : "Used"
      : l.type === "pledge"
        ? bn
          ? "বন্ধক"
          : "Pledged"
        : l.amount || (bn ? "লেনদেন" : "Payment");
}
export type Sheet = { ids: number[]; kind?: Kind; finding?: number };
export function sheets(d: Screening) {
  const out: Sheet[] = [],
    seen = new Set<number>();
  function append(ids: number[], kind?: Kind, finding?: number) {
    // Keep the number of entities per view bounded, never discard a link.
    let group: number[] = [],
      names = new Set<string>();
    for (const id of ids) {
      const { from, to } = d.links[id];
      const next = new Set([...names, from, to]);
      if (
        group.length &&
        (next.size > 4 ||
          group.length >= 4 ||
          (!kind && !names.has(from) && !names.has(to)))
      ) {
        out.push({ ids: group, kind, finding });
        group = [];
        names = new Set();
      }
      names.add(from);
      names.add(to);
      group.push(id);
      seen.add(id);
    }
    if (group.length) out.push({ ids: group, kind, finding });
  }
  d.findings.forEach((f, i) => {
    const ids = f.sources
      .map(
        (s, j) =>
          s.linkId ??
          d.links.findIndex(
            (e) =>
              e.page === s.page &&
              e.quote === s.quote &&
              (f.kind === "cycle"
                ? e.from === f.path[j] &&
                  e.to === f.path[(j + 1) % f.path.length]
                : f.path.includes(e.from) || f.path.includes(e.to)),
          ),
      )
      .filter((n) => n >= 0 && !!d.links[n]);
    append([...new Set(ids)], f.kind, i);
  });
  append(d.links.map((_, i) => i).filter((i) => !seen.has(i)));
  return out;
}
export function role(name: string, links: Link[], bn: boolean) {
  const e = links.find((l) => l.from === name || l.to === name)!;
  const a = e.from === name;
  if (e.type === "bid")
    return a
      ? bn
        ? "দরদাতা"
        : "Bidder"
      : bn
        ? "দরপত্রের তথ্য"
        : "Bid attribute";
  if (e.type === "pledge")
    return a
      ? bn
        ? "সম্পদ"
        : "Collateral"
      : /banks|lenders/i.test(name)
        ? bn
          ? "দাবি"
          : "Claims"
        : bn
          ? "ঋণদাতা"
          : "Lender";
  return bn ? "লেনদেনকারী" : "Payment party";
}
export function layout(d: Screening, s: Sheet) {
  const links = s.ids.map((i) => d.links[i]);
  const names = [...new Set(links.flatMap((l) => [l.from, l.to]))];
  const hub = names.find((n) => links.every((l) => l.from === n || l.to === n));
  if (hub && names.length > 2)
    names.unshift(...names.splice(names.indexOf(hub), 1));
  const coords =
    names.length > 4
      ? names.map((_, i) => {
          const t = (2 * Math.PI * i) / names.length;
          const r = Math.max(360, names.length * 48);
          return [r * Math.cos(t), r * 0.78 * Math.sin(t)];
        })
      : names.length === 2
        ? [
            [112, 152],
            [608, 152],
          ]
        : hub
          ? [
              [112, 152],
              ...[0, 1, 2]
                .slice(0, names.length - 1)
                .map((i) => [608, 50 + i * (204 / (names.length - 2))]),
            ]
          : names.length === 3
            ? [
                [360, 51],
                [608, 254],
                [112, 254],
              ]
            : [
                [112, 51],
                [608, 51],
                [608, 254],
                [112, 254],
              ];
  return { links, names, coords };
}
export function short(s: string, limit = 16) {
  const chars = Array.from(
    new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(s),
    (x) => x.segment,
  );
  return chars.length <= limit ? s : chars.slice(0, limit - 1).join("") + "…";
}
