import type { Language } from "./i18n";
import type { GraphEdge } from "./types";

export interface RegistryPalette {
  code: string;
  shortLabel: string;
  accentHex: string;
  softFillHex: string;
  borderHex: string;
  textHex: string;
}

export const REGISTRY_PALETTE_MAP: Record<string, RegistryPalette> = {
  BPPA_EGP: {
    code: "BPPA_EGP",
    shortLabel: "Procurement Portal",
    accentHex: "#1E293B",
    softFillHex: "#F1F0EC",
    borderHex: "#CBD5E1",
    textHex: "#0B0F12",
  },
  RJSC_FORM12: {
    code: "RJSC_FORM12",
    shortLabel: "Corporate Registry",
    accentHex: "#6D28D9",
    softFillHex: "#F3E8FF",
    borderHex: "#C4B5FD",
    textHex: "#5B21B6",
  },
  EC_NID_BDRIS: {
    code: "EC_NID_BDRIS",
    shortLabel: "Civil ID / Vital",
    accentHex: "#059669",
    softFillHex: "#DCFCE7",
    borderHex: "#6EE7B7",
    textHex: "#047857",
  },
  NBR_ETIN_DLRMS: {
    code: "NBR_ETIN_DLRMS",
    shortLabel: "Tax & Property",
    accentHex: "#C68B1C",
    softFillHex: "#FDF8EE",
    borderHex: "#F3D89B",
    textHex: "#9A670D",
  },
  BFIU_IBAS_BANK: {
    code: "BFIU_IBAS_BANK",
    shortLabel: "Financial Clearing",
    accentHex: "#B91C1C",
    softFillHex: "#FEE2E2",
    borderHex: "#FCA5A5",
    textHex: "#991B1B",
  },
  MOPA_CAG_ACC: {
    code: "MOPA_CAG_ACC",
    shortLabel: "Oversight & Audit",
    accentHex: "#0F766E",
    softFillHex: "#CCFBF1",
    borderHex: "#5EEAD4",
    textHex: "#115E59",
  },
};

export function getEdgeDatabaseStyle(edge?: GraphEdge, lang: Language = "en"): {
  badgeText: string;
  accentHex: string;
  softFillHex: string;
  borderHex: string;
  textHex: string;
} {
  const badgeEn = edge?.database_badge || "Matched in: Official Registry";
  const badgeBn = edge?.database_badge_bn || badgeEn;
  const badge = lang === "bn" ? badgeBn : badgeEn;
  const upper = (edge?.db_code || badgeEn).toUpperCase();
  if (upper.includes("BFIU") || upper.includes("IBAS")) {
    return { badgeText: badge, ...REGISTRY_PALETTE_MAP.BFIU_IBAS_BANK };
  }
  if (upper.includes("RJSC")) {
    return { badgeText: badge, ...REGISTRY_PALETTE_MAP.RJSC_FORM12 };
  }
  if (upper.includes("NID") || upper.includes("BDRIS")) {
    return { badgeText: badge, ...REGISTRY_PALETTE_MAP.EC_NID_BDRIS };
  }
  if (upper.includes("NBR") || upper.includes("LAND")) {
    return { badgeText: badge, ...REGISTRY_PALETTE_MAP.NBR_ETIN_DLRMS };
  }
  if (upper.includes("MOPA") || upper.includes("GEMS")) {
    return { badgeText: badge, ...REGISTRY_PALETTE_MAP.MOPA_CAG_ACC };
  }
  return { badgeText: badge, ...REGISTRY_PALETTE_MAP.BPPA_EGP };
}

export const PLAIN_NODE_ROLES_EN: Record<string, string> = {
  GovernmentAgency: "Procuring Public Authority",
  Official: "Approving Decision Official",
  Contract: "Procurement Contract",
  Company: "Registered Corporate Entity",
  Person: "Beneficial Owner / Individual",
  Address: "Registered Office Address",
};

export const PLAIN_NODE_ROLES_BN: Record<string, string> = {
  GovernmentAgency: "ক্রয়কারী সরকারি সংস্থা",
  Official: "অনুমোদনকারী সরকারি কর্মকর্তা",
  Contract: "সরকারি ক্রয় চুক্তি",
  Company: "নিবন্ধিত ব্যবসায়িক প্রতিষ্ঠান",
  Person: "মালিক / সংশ্লিষ্ট ব্যক্তি",
  Address: "নিবন্ধিত অফিস ঠিকানা",
};

export const PLAIN_EDGE_LABELS_EN: Record<string, string> = {
  OFFICIAL_PARTICIPATED_IN_DECISION: "Decision Official",
  TENDER_AWARDED_TO: "Awarded Contract",
  OWNS: "Owns Company",
  CONTROLS: "Controls Company",
  DIRECTOR_OF: "Company Director",
  PAID_TO: "Bank Transfer",
  SUBCONTRACTED_TO: "Subcontracted To",
  DECLARED_RELATION: "Family Relation",
  SHARES_ADDRESS_WITH: "Shared Address (Soft Clue)",
  ASSOCIATED_IN_DOCUMENT: "Document Co-occurrence",
};

export const PLAIN_EDGE_LABELS_BN: Record<string, string> = {
  OFFICIAL_PARTICIPATED_IN_DECISION: "অনুমোদনকারী কর্মকর্তা",
  TENDER_AWARDED_TO: "চুক্তি প্রদান",
  OWNS: "প্রতিষ্ঠানের মালিক",
  CONTROLS: "নিয়ন্ত্রণকারী সংযোগ",
  DIRECTOR_OF: "কোম্পানি পরিচালক",
  PAID_TO: "ব্যাংক অর্থ স্থানান্তর",
  SUBCONTRACTED_TO: "সাব-কন্ট্রাক্ট প্রদান",
  DECLARED_RELATION: "পারিবারিক সম্পর্ক",
  SHARES_ADDRESS_WITH: "অভিন্ন ঠিকানা (প্রাথমিক সূত্র)",
  ASSOCIATED_IN_DOCUMENT: "নথিতে উল্লিখিত সংযোগ",
};

export function formatPlainStatus(status: string, lang: Language = "en"): string {
  const s = (status || "").trim();
  if (s === "Verified fact" || s === "Verified Fact" || s === "human_verified" || s === "registry_verified") {
    return lang === "bn" ? "যাচাইকৃত তথ্য" : "Verified Fact";
  }
  if (s === "Potential concern" || s === "Potential Concern") {
    return lang === "bn" ? "পর্যালোচনা প্রয়োজন" : "Potential Concern";
  }
  if (s === "Unverified link" || s === "Unverified Link" || s === "candidate_match") {
    return lang === "bn" ? "অযাচাইকৃত লিংক" : "Unverified Link";
  }
  if (s === "extracted_unverified") {
    return lang === "bn" ? "সংগৃহীত (অযাচাইকৃত)" : "Extracted (Unverified)";
  }
  if (s === "restricted_db_skipped") {
    return lang === "bn" ? "সীমাবদ্ধ — স্কিপ" : "Restricted — Skipped";
  }
  if (s === "No matching evidence found" || s === "No Matching Evidence Found") {
    return lang === "bn" ? "ঝুঁকির মিল নেই" : "No Matching Evidence Found";
  }
  return s || (lang === "bn" ? "অযাচাইকৃত লিংক" : "Unverified Link");
}

export function getPlainEdgeLabel(
  edgeType: string,
  verificationStatus?: string,
  lang: Language = "en"
): string {
  if (edgeType === "DECLARED_RELATION" && verificationStatus === "Unverified link") {
    return lang === "bn" ? "নামের আংশিক মিল (অযাচাইকৃত)" : "Similar Name (Unverified)";
  }
  const map = lang === "bn" ? PLAIN_EDGE_LABELS_BN : PLAIN_EDGE_LABELS_EN;
  return map[edgeType] || edgeType.replace(/_/g, " ");
}

export function getPlainNodeRole(nodeType: string, lang: Language = "en"): string {
  const map = lang === "bn" ? PLAIN_NODE_ROLES_BN : PLAIN_NODE_ROLES_EN;
  return map[nodeType] || nodeType;
}

export function formatSourceCitation(docRef?: string | null, lang: Language = "en"): {
  documentName: string;
  pageOrRecord: string;
} {
  const raw = (docRef || (lang === "bn" ? "সরকারি রেজিস্ট্রি রেকর্ড" : "Official Registry Record")).trim();
  if (raw.includes("#page=")) {
    const [doc, pagePart] = raw.split("#");
    return {
      documentName: doc,
      pageOrRecord: pagePart.replace("page=", lang === "bn" ? "পৃষ্ঠা " : "Page "),
    };
  }
  return {
    documentName: raw,
    pageOrRecord: lang === "bn" ? "নথিভুক্ত রেকর্ড" : "Verified Record",
  };
}

export function cleanEntityDisplayName(raw?: string | null): string {
  if (!raw) return "";
  let cleaned = String(raw)
    .normalize("NFC")
    .replace(/[\u200B\uFEFF\u00AD]/g, "")
    .replace(/(\p{M})\1+/gu, "$1")
    .replace(/\s*\((?:Cycle(?:\s+Shell)?\s+Node\s+[A-Z0-9]+|DFS\s*\/\s*SCC\s*Detected)\)/gi, "")
    // Fix any broken leading fragments like "িং লিঃ" or "িং এমডি"
    .replace(/^িং\s*(?:লিঃ|লিমিটেড)/g, "ভ্যানগার্ড ইঞ্জিনিয়ারিং লিঃ")
    .replace(/^িং\s*এমডি/g, "ভ্যানগার্ড ইঞ্জিনিয়ারিং এমডি")
    .replace(/^[\u0981-\u0983\u09BC-\u09CD\u09D7\u09E2\u09E3\p{M}]+\s*/gu, "")
    .replace(/(?<=\s)[\u0981-\u0983\u09BC-\u09CD\u09D7\u09E2\u09E3\p{M}]+/gu, "")
    .replace(/\s*\([^)]*$/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
  const arrowParts = cleaned.split(/\s*->\s*/);
  if (arrowParts.length === 2 && arrowParts[0].toLowerCase() === arrowParts[1].toLowerCase()) {
    cleaned = arrowParts[0].trim();
  }
  return cleaned;
}

export function cleanExcerptForDisplay(raw?: string | null): string {
  if (!raw) return "";
  return String(raw)
    .normalize("NFC")
    .replace(/[\u200B\uFEFF\u00AD]/g, "")
    .replace(/(\p{M})\1+/gu, "$1")
    .replace(/\r?\n+/g, " • ")
    .replace(/\s*\|\s*/g, " • ")
    .replace(/^[•|\s]+/, "")
    .replace(/^[\u0981-\u0983\u09BC-\u09CD\u09D7\u09E2\u09E3\p{M}]+\s*/gu, "")
    .replace(/\s*\([^)]*$/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export function getPlainCaseTitle(
  caseId: string,
  fallbackTitleEn: string,
  lang: Language = "en",
  fallbackTitleBn?: string
): string {
  if (lang === "bn" && fallbackTitleBn) {
    return cleanEntityDisplayName(fallbackTitleBn);
  }
  const mapEn: Record<string, string> = {
    CASE_1_CLEAN_PROCUREMENT: "Case 1: Standard Public Procurement Check (Clean)",
    CASE_2_VERIFIED_CONFLICT_AND_PAYMENT_PATH:
      "Case 2: Official Family Link & One-Way Payment Trail",
    CASE_3_AMBIGUOUS_IDENTITY_HUMAN_REVIEW:
      "Case 3: Unverified Name Similarity (Identity Check Needed)",
    CASE_4_TRUE_FINANCIAL_CYCLE: "Case 4: Circular Bank Money Flow Check",
    CASE_5_DECEASED_OWNER_ANOMALY:
      "Case 5: Deceased Person Listed in Company Filing",
  };
  return mapEn[caseId] || cleanEntityDisplayName(fallbackTitleEn);
}

export function getShortCaseRef(caseId: string): string {
  const map: Record<string, string> = {
    CASE_1_CLEAN_PROCUREMENT: "NP-2025-01",
    CASE_2_VERIFIED_CONFLICT_AND_PAYMENT_PATH: "NP-2025-02",
    CASE_3_AMBIGUOUS_IDENTITY_HUMAN_REVIEW: "NP-2025-03",
    CASE_4_TRUE_FINANCIAL_CYCLE: "NP-2025-04",
    CASE_5_DECEASED_OWNER_ANOMALY: "NP-2025-05",
  };
  return map[caseId] || caseId;
}

export function maskIdentifier(value?: string | null, maskPii = true): string {
  const raw = (value || "").trim();
  if (!raw || !maskPii) return raw;
  if (
    raw === "UNVERIFIED_OCR_MISSING" ||
    raw === "MISSING_REG_NO" ||
    raw === "RESTRICTED_DB_SKIPPED"
  ) {
    return raw;
  }
  if (raw.length <= 6) return `${raw.slice(0, 2)}****`;
  return `${raw.slice(0, 4)}****${raw.slice(-2)}`;
}
