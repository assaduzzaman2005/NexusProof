import type { Screening } from "./screen";
import type { AuditTarget } from "./types";

function cleanStr(s: string): string {
  return s
    .replace(/\s+/g, " ")
    .replace(/^[\s,:;-]+|[\s,:;.-]+$/g, "")
    .trim();
}

function positionBnFor(pos: string): string {
  const p = pos.toLowerCase();
  if (p.includes("decision official")) return "সিদ্ধান্ত প্রদানকারী কর্মকর্তা";
  if (p.includes("prime managing director")) return "প্রধান ব্যবস্থাপনা পরিচালক (MD)";
  if (p.includes("managing director") || p === "md") return "ব্যবস্থাপনা পরিচালক (MD)";
  if (p.includes("director")) return "পরিচালক (Director)";
  if (p.includes("proprietor")) return "স্বত্বাধিকারী (Proprietor)";
  if (p.includes("signatory")) return "স্বাক্ষরকারী (Signatory)";
  if (p.includes("officer") || p.includes("official")) return "সংশ্লিষ্ট কর্মকর্তা";
  if (p.includes("contractor")) return "মূল ঠিকাদার / প্রতিষ্ঠান";
  if (p.includes("sub-contractor") || p.includes("subcontractor")) return "সাব-কন্ট্রাক্টর প্রতিষ্ঠান";
  if (p.includes("vendor") || p.includes("bidder")) return "দরদাতা / সরবরাহকারী";
  return "সংশ্লিষ্ট ব্যক্তি / প্রতিষ্ঠান";
}

export function extractAuditTargets(
  pages: string[],
  screening: Screening,
): AuditTarget[] {
  const targets = new Map<string, AuditTarget>();
  const flaggedKinds = new Set(
    screening.findings
      .filter((f) => f.kind !== "refund")
      .map((f) => f.kind),
  );
  const hasAnyRisk = flaggedKinds.size > 0;
  const partyReasons = new Map<string, { en: string[]; bn: string[] }>();

  const addReason = (idOrName: string, en: string, bn: string) => {
    const k = idOrName.toUpperCase();
    const cur = partyReasons.get(k) ?? { en: [], bn: [] };
    if (!cur.en.includes(en)) cur.en.push(en);
    if (!cur.bn.includes(bn)) cur.bn.push(bn);
    partyReasons.set(k, cur);
  };

  for (const f of screening.findings) {
    for (const node of f.path) {
      if (f.kind === "cycle") {
        addReason(
          node,
          "Involved in circular RTGS/payment loop",
          "চক্রাকার অর্থ লেনদেন (Circular Loop)-এর সাথে যুক্ত",
        );
      } else if (f.kind === "syndicate") {
        addReason(
          node,
          "Linked to shared bid IP / bidder coordination",
          "শেয়ার করা বিড IP / দরদাতা সমন্বয় সংকেতে যুক্ত",
        );
      } else if (f.kind === "pledge") {
        addReason(
          node,
          "Linked to multiple collateral / asset claims",
          "একই সম্পদে একাধিক বন্ধক দাবির সাথে যুক্ত",
        );
      } else if (f.kind === "identity") {
        addReason(
          node,
          "Incomplete identity or missing NID record",
          "পরিচয় বা NID তথ্য অসম্পূর্ণ",
        );
      } else if (f.kind === "vital") {
        addReason(
          node,
          "Activity recorded after reported date of death",
          "মৃত্যুর তারিখের পরে নথিভুক্ত কার্যক্রম",
        );
      }
    }
  }

  const upsert = (t: AuditTarget) => {
    const key = (t.id || t.name).toUpperCase();
    const prev = targets.get(key);
    if (!prev) {
      targets.set(key, t);
      return;
    }
    targets.set(key, {
      ...prev,
      name: prev.name.length >= t.name.length ? prev.name : t.name,
      positionEn: prev.positionEn !== "Involved Entity" ? prev.positionEn : t.positionEn,
      positionBn: prev.positionEn !== "Involved Entity" ? prev.positionBn : t.positionBn,
      nid: prev.nid || t.nid,
      phone: prev.phone || t.phone,
      tradeLicense: prev.tradeLicense || t.tradeLicense,
      regNo: prev.regNo || t.regNo,
      binTin: prev.binTin || t.binTin,
      priority:
        prev.priority === "high" || t.priority === "high"
          ? "high"
          : prev.priority === "medium" || t.priority === "medium"
            ? "medium"
            : "routine",
    });
  };

  pages.forEach((rawPage, idx) => {
    const pageNum = idx + 1;
    const text = rawPage.replace(/\s+/g, " ");

    // 1. Persons with explicit role prefix: "Decision Official: Enayet Sikder (PER-0015, NID 1991551196)"
    const rolePersonRe =
      /\b(Decision Official|Prime Managing Director|Managing Director|Procurement Officer|Authorized Signatory|Signatory|Proprietor|Director|Applicant|Officer|Pensioner|MD)\s*[:\-]?\s*([A-Z][a-zA-Z.'-]+(?:\s+[A-Z][a-zA-Z.'-]+){1,4})\s*\(([^)]+)\)/g;
    let m: RegExpExecArray | null;
    while ((m = rolePersonRe.exec(text)) !== null) {
      const pos = m[1] === "MD" ? "Managing Director" : cleanStr(m[1]);
      const name = cleanStr(m[2]);
      const meta = m[3];
      const id =
        meta.match(/\b(?:PER|OFF|EMP|NID)-?[\w-]+/i)?.[0] ||
        name;
      const nid = meta.match(/\bNID\s*[:#-]?\s*([0-9•*]{6,17})/i)?.[1];
      const phone = meta.match(/\b(?:Phone|Mob|Mobile|Tel)\s*[:#-]?\s*(\+?[\d\s-]{8,16})/i)?.[1];
      upsert({
        id,
        name,
        kind: "person",
        positionEn: pos,
        positionBn: positionBnFor(pos),
        priority: hasAnyRisk ? "high" : "routine",
        nid: nid ? cleanStr(nid) : undefined,
        phone: phone ? cleanStr(phone) : undefined,
        page: pageNum,
        reasonEn: hasAnyRisk
          ? `Verify ${pos} authority, conflict of interest & NID registry record`
          : `Confirm ${pos} identity and official authorization`,
        reasonBn: hasAnyRisk
          ? `${pos}-এর অনুমোদন, স্বার্থের সংঘাত ও NID রেজিস্ট্রি যাচাই করুন`
          : `${pos}-এর পরিচয় ও দাপ্তরিক অনুমোদন নিশ্চিত করুন`,
      });
    }

    // 2. Inline MD inside company parentheses: "MD Zahidul Alam Bhuiyan PER-0009"
    const inlineMdRe =
      /\b(MD|Managing Director|Director|Proprietor)\s+([A-Z][a-zA-Z.'-]+(?:\s+[A-Z][a-zA-Z.'-]+){1,4})\s+(PER-\d+|OFF-\d+)/g;
    while ((m = inlineMdRe.exec(text)) !== null) {
      const pos = m[1] === "MD" ? "Managing Director" : cleanStr(m[1]);
      const name = cleanStr(m[2]);
      const id = m[3];
      upsert({
        id,
        name,
        kind: "person",
        positionEn: pos,
        positionBn: positionBnFor(pos),
        priority: hasAnyRisk ? "high" : "routine",
        page: pageNum,
        reasonEn: `Verify ${pos} beneficial ownership & NID (not listed in text)`,
        reasonBn: `${pos}-এর মালিকানা ও NID যাচাই করুন (নথিতে NID উল্লেখ নেই)`,
      });
    }

    // 3. Companies / Entities with parenthesized registration details
    const compRe =
      /([A-Z][A-Za-z0-9&.,' -]{3,60}?(?:Ltd\.?|Limited|Solutions|Holdings|Consultancy|Enterprise|Corp\.?|Corporation|Associates|Traders|Engineering|Construction))\s*\(([^)]+)\)/g;
    while ((m = compRe.exec(text)) !== null) {
      const name = cleanStr(m[1]);
      const meta = m[2];
      const id = meta.match(/\b(?:COMP|BIDDER|VEND|ACCT|ACC)-?[\w-]+/i)?.[0] || name;
      const regNo = meta.match(/\bReg(?:istration)?\s*[:#-]?\s*([A-Z0-9\/-]{4,24})/i)?.[1];
      const tradeLicense = meta.match(/\b(?:Trade\s*License|TL)\s*[:#-]?\s*([A-Z0-9\/-]{4,24})/i)?.[1];
      const binTin = meta.match(/\b(?:BIN|TIN|VAT)\s*[:#-]?\s*([0-9-]{6,20})/i)?.[1];
      const phone = meta.match(/\b(?:Phone|Mob|Mobile|Tel)\s*[:#-]?\s*(\+?[\d\s-]{8,16})/i)?.[1];
      const reasons = partyReasons.get(id.toUpperCase());
      const isAwardee = new RegExp(`awarded\\s+on\\s+\\d{4}-\\d{2}-\\d{2}\\s+to\\s+${name.slice(0, 12)}`, "i").test(text);
      const posEn = isAwardee ? "Primary Awarded Contractor" : "Contracting / Transacting Entity";
      const posBn = isAwardee ? "মূল চুক্তিপ্রাপ্ত ঠিকাদার প্রতিষ্ঠান" : "লেনদেনকারী / সংশ্লিষ্ট প্রতিষ্ঠান";

      upsert({
        id,
        name,
        kind: "company",
        positionEn: posEn,
        positionBn: posBn,
        priority: reasons ? "high" : hasAnyRisk ? "medium" : "routine",
        regNo: regNo ? cleanStr(regNo) : undefined,
        tradeLicense: tradeLicense ? cleanStr(tradeLicense) : undefined,
        binTin: binTin ? cleanStr(binTin) : undefined,
        phone: phone ? cleanStr(phone) : undefined,
        page: pageNum,
        reasonEn: reasons
          ? reasons.en.join(" · ")
          : "Verify RJSC registration, BIN/TIN & bank clearing records",
        reasonBn: reasons
          ? reasons.bn.join(" · ")
          : "RJSC রেজিস্ট্রেশন, BIN/TIN ও ব্যাংক স্টেটমেন্ট যাচাই করুন",
      });
    }
  });

  // 4. Ensure any flagged party in screening.findings is also included
  for (const f of screening.findings) {
    if (f.kind === "refund") continue;
    for (const node of f.path) {
      if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(node)) continue; // skip raw IP addresses
      const key = node.toUpperCase();
      if (!targets.has(key)) {
        const reasons = partyReasons.get(key);
        upsert({
          id: node,
          name: node,
          kind: /^(PER|OFF|EMP)-/i.test(node) ? "person" : "company",
          positionEn: "Flagged Case Subject",
          positionBn: "ফ্ল্যাগকৃত সংশ্লিষ্ট পক্ষ",
          priority: "high",
          page: f.sources[0]?.page || 1,
          reasonEn: reasons ? reasons.en.join(" · ") : "Requires manual audit review",
          reasonBn: reasons ? reasons.bn.join(" · ") : "ম্যানুয়াল অডিট পর্যালোচনা প্রয়োজন",
        });
      }
    }
  }

  return Array.from(targets.values()).sort((a, b) => {
    const rank = { high: 0, medium: 1, routine: 2 };
    if (rank[a.priority] !== rank[b.priority]) return rank[a.priority] - rank[b.priority];
    if (a.kind !== b.kind) return a.kind === "person" ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
}
