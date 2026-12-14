import type { Finding, Screening, Gap } from "./screen";
import { guidance } from "./caseMap";
export function explanation(f: Finding, bn: boolean) {
  const n = f.sources.length;
  const why = {
    cycle: bn
      ? `${n}টি নির্দেশিত লেনদেনের পথ ঘুরে প্রথম পক্ষের কাছে পৌঁছেছে। তারিখ থাকলে ক্রম মিলিয়ে দেখা হয়েছে। একই টাকা ফিরেছে কি না বা জালিয়াতি হয়েছে কি না শুধু এই চক্রে প্রমাণ হয় না।`
      : `A chain of ${n} directed payments returns to the starting party. Available dates were checked in order. A closed path alone proves neither fraud nor that the same funds returned.`,
    syndicate: bn
      ? "একাধিক দরদাতার রেকর্ডে একই শনাক্তকারী পাওয়া গেছে। একই অফিস বা নেটওয়ার্ক ব্যবহারের বৈধ কারণ থাকতে পারে।"
      : "Bidder records share an identifier. Shared offices or network access may explain the match.",
    pledge: bn
      ? "একই সম্পদের ওপর একাধিক ঋণদাতার দাবির ইঙ্গিত মিলেছে। আগের ঋণ পরিশোধ বা যৌথ ঋণ হতে পারে।"
      : "The document indicates multiple lender claims against one asset. Refinancing or a syndicated facility may explain the overlap.",
    refund: bn
      ? "মিল থাকা অঙ্ক, ফেরত কোড ও ক্রেডিট নোটের উল্লেখ পাওয়া গেছে। মূল লেনদেন থেকে ফেরতদাতার পরিচয় অনুমান করা হয়েছে। প্রেরকের হিসাব মিলিয়ে দেখুন।"
      : "The amount matches a reported reversal and credit note. The return sender is inferred from the original transfer. Verify the sending account.",
    identity: bn
      ? "প্রাথমিক পরিচয়পত্রের তথ্য অনুপস্থিত বলে নথিতে উল্লেখ আছে।"
      : "The document reports missing primary identification.",
    vital: bn
      ? "নথিতে উল্লিখিত মৃত্যুর বছরের পরের বছরে কার্যক্রমের ইঙ্গিত রয়েছে।"
      : "The activity year in the document is later than the reported year of death.",
  };
  const check = {
    cycle: bn
      ? "ব্যাংক স্টেটমেন্টে প্রতিটি ডেবিট ও ক্রেডিটের রেফারেন্স, সময়, মুদ্রা ও হিসাবধারী মেলান। ইনভয়েস, ফেরত, রিভার্সাল ও বৈধ আন্তঃপ্রতিষ্ঠান লেনদেনের নথি দেখুন।"
      : "Match both sides of each bank entry by reference, timestamp, currency and account holder. Check invoices, refunds, reversals and legitimate intercompany settlements.",
    syndicate: bn
      ? "দরপত্র আইডি, জমাদানের সময়, মালিকানার রেকর্ড ও অনুমোদিত প্রতিনিধির পরিচয় স্বাধীনভাবে মিলিয়ে দেখুন।"
      : "Verify tender IDs, submission times, ownership and authorized agents independently.",
    pledge: bn
      ? "মূল দলিল, ঋণচুক্তি, নিবন্ধিত দায়, অবমুক্তির সনদ ও কার্যকর তারিখ সংশ্লিষ্ট সব ঋণদাতার কাছ থেকে সংগ্রহ করুন।"
      : "Reconcile the deed, loan agreements, registered charges and dated release documents with all lenders involved.",
  };
  return [
    why[f.kind],
    f.kind in check
      ? check[f.kind as keyof typeof check]
      : guidance[f.kind][+bn],
  ];
}
export function trace(f: Finding, d: Screening, bn: boolean, page=bn ? "পৃষ্ঠা " : "p. ") {
  const path = (f.kind === "cycle" ? [...f.path, f.path[0]] : f.path).join(
    f.kind === "cycle" ? " → " : " · ",
  );
  const refs = f.sources.map(
    (s) =>
      (s.linkId !== undefined && d.links[s.linkId]
        ? "#" + (s.linkId + 1) + " / "
        : "") +
      page +
      s.page,
  );
  return [path, [...new Set(refs)].join(", ")].filter(Boolean).join("  |  ");
}
export function approach(bn: boolean) {
  return bn
    ? "নথি থেকে পাওয়া পক্ষ ও সংযোগের দিক ধরে চক্র খোঁজা হয়েছে। দরদাতার শনাক্তকারী ও সম্পদের দাবি মিলিয়ে দেখা হয়েছে। অনুপস্থিত রেকর্ড, ছদ্মনাম বা ভুল OCR ফল বদলাতে পারে। স্বাধীন যাচাই ছাড়া এটি ছাড়পত্র বা জালিয়াতির সিদ্ধান্ত নয়।"
    : "Screening follows directed payments, compares bidder attributes and groups claims by asset ID. Missing records, aliases and OCR errors can affect the result. Confirm findings independently before drawing conclusions. This report provides no clearance.";
}
export const copy: Record<Gap, [string, string]> = {
  ocr: [
    "Compare OCR text with the original scan.",
    "স্ক্যানের সঙ্গে OCR-এর লেখা মিলিয়ে নিন।",
  ],
  prose: [
    "Check free text against the extracted links. Some statements may be missed.",
    "নথির বর্ণনার সঙ্গে পাওয়া সংযোগ মিলিয়ে নিন। সব বক্তব্য শনাক্ত না-ও হতে পারে।",
  ],
  skipped: [
    "Unrecognized row format or status. Recheck the columns.",
    "সারি বা অবস্থার তথ্য বোঝা যায়নি। কলামগুলো মিলিয়ে নিন।",
  ],
  date: [
    "Invalid or ambiguous date. Use YYYY-MM-DD.",
    "তারিখ অস্পষ্ট বা ভুল। YYYY-MM-DD ব্যবহার করুন।",
  ],
  amount: [
    "Payment amount missing or invalid. Verify against the ledger.",
    "টাকার অঙ্ক নেই বা ভুল। খতিয়ান মিলিয়ে নিন।",
  ],
  conflict: [
    "Conflicting records for a transaction ID were held out of the map.",
    "একই লেনদেন আইডির তথ্য পরস্পরবিরোধী। এগুলো ম্যাপে রাখা হয়নি।",
  ],
  attribute: [
    "Bidder attribute missing or unsupported. Check the identifier.",
    "দরদাতার শনাক্তকারী অনুপস্থিত বা অগ্রহণযোগ্য।",
  ],
  release: [
    "Verify claim status and release dates before assessing overlap.",
    "বন্ধক ও অবমুক্তির সময়কাল মিলিয়ে নিন।",
  ],
  currency: [
    "Currency is missing, inconsistent or unsupported.",
    "মুদ্রার তথ্য অনুপস্থিত, অসামঞ্জস্যপূর্ণ বা অজানা।",
  ],
  chronology: [
    "Payment sequence cannot be confirmed without dates.",
    "তারিখ ছাড়া লেনদেনের ক্রম নিশ্চিত করা যায় না।",
  ],
  scope: [
    "Tender ID missing. Confirm these bidders competed together.",
    "দরপত্রের আইডি নেই। একই দরপত্রে অংশ নেওয়া নিশ্চিত করুন।",
  ],
  missing: [
    "No usable relationship or missing identifier.",
    "সংযোগ পাওয়া যায়নি অথবা শনাক্তকারী অসম্পূর্ণ।",
  ],
  duplicate: [
    "Repeated record counted once. Confirm the original.",
    "একই রেকর্ডের পুনরাবৃত্তি একবার গণনা হয়েছে। মূল রেকর্ড মিলিয়ে নিন।",
  ],
};
