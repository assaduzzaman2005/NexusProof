import { getDatabaseDisplayMeta, type Language } from "./i18n";
import type { CaseDetail, DatabaseVerificationCard, GraphEdge } from "./types";
import { UI_TRANSLATIONS } from "./translations";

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
    accentHex: "#2B59E8",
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
  const upper = (edge?.db_code || badgeEn).toUpperCase();

  let dbKey = "BPPA_EGP";
  if (upper.includes("BFIU") || upper.includes("IBAS")) dbKey = "BFIU_IBAS_BANK";
  else if (upper.includes("RJSC")) dbKey = "RJSC_FORM12";
  else if (upper.includes("NID") || upper.includes("BDRIS")) dbKey = "EC_NID_BDRIS";
  else if (upper.includes("NBR") || upper.includes("LAND")) dbKey = "NBR_ETIN_DLRMS";
  else if (upper.includes("MOPA") || upper.includes("GEMS")) dbKey = "MOPA_CAG_ACC";

  const badge =
    lang === "bn"
      ? badgeBn
      : lang === "en"
      ? badgeEn
      : getDatabaseDisplayMeta(dbKey, lang).label;

  return { badgeText: badge, ...REGISTRY_PALETTE_MAP[dbKey] };
}

export const PLAIN_NODE_ROLES_EN: Record<string, string> = {
  GovernmentAgency: "Procuring Public Authority",
  Official: "Approving Decision Official",
  Contract: "Procurement Contract",
  Company: "Registered Corporate Entity",
  Party: "Bidder / Counterparty",
  BidAttribute: "Shared Bid IP / Device",
  Lender: "Lender / Bank",
  Collateral: "Pledged Collateral",
  Person: "Beneficial Owner / Individual",
  Address: "Registered Office Address",
};

export const PLAIN_NODE_ROLES_BN: Record<string, string> = {
  GovernmentAgency: "Procuring Agency (সরকারি সংস্থা)",
  Official: "Approving Official (কর্মকর্তা)",
  Contract: "Procurement Contract (চুক্তি)",
  Company: "Company / Entity (প্রতিষ্ঠান)",
  Party: "Bidder / Party (দরদাতা)",
  BidAttribute: "Shared Bid IP / Device",
  Lender: "Lender / Bank (ব্যাংক)",
  Collateral: "Collateral / Asset (বন্ধকী সম্পত্তি)",
  Person: "Owner / Person (ব্যক্তি)",
  Address: "Registered Address (ঠিকানা)",
};

const NODE_ROLES_9L: Record<Language, Record<string, string>> = {
  bn: PLAIN_NODE_ROLES_BN,
  en: PLAIN_NODE_ROLES_EN,
  es: {
    GovernmentAgency: "Autoridad Contratante",
    Official: "Funcionario Decisor",
    Contract: "Contrato de Adquisición",
    Company: "Entidad Corporativa",
    Person: "Propietario / Individuo",
    Address: "Dirección Registrada",
  },
  fr: {
    GovernmentAgency: "Autorité Publique",
    Official: "Décideur Public",
    Contract: "Marché Public",
    Company: "Société Enregistrée",
    Person: "Propriétaire / Individu",
    Address: "Adresse Enregistrée",
  },
  de: {
    GovernmentAgency: "Öffentliche Behörde",
    Official: "Genehmigender Beamter",
    Contract: "Beschaffungsauftrag",
    Company: "Eingetragenes Unternehmen",
    Person: "Eigentümer / Person",
    Address: "Gemeldete Adresse",
  },
  ar: {
    GovernmentAgency: "الجهة الحكومية المشترية",
    Official: "المسؤول المعتمد",
    Contract: "عقد المشتريات",
    Company: "شركة مسجلة",
    Person: "المالك / الفرد",
    Address: "العنوان المسجل",
  },
  hi: {
    GovernmentAgency: "क्रय सरकारी प्राधिकरण",
    Official: "अनुमोदन अधिकारी",
    Contract: "खरीद अनुबंध",
    Company: "पंजीकृत कंपनी",
    Person: "लाभकारी स्वामी / व्यक्ति",
    Address: "पंजीकृत पता",
  },
  zh: {
    GovernmentAgency: "采购政府部门",
    Official: "审批公职人员",
    Contract: "政府采购合同",
    Company: "注册企业实体",
    Person: "实际受益人 / 个人",
    Address: "注册办公地址",
  },
  ja: {
    GovernmentAgency: "調達官公庁",
    Official: "承認担当公務員",
    Contract: "調達契約",
    Company: "登録法人企業",
    Person: "実質的支配者 / 個人",
    Address: "登記住所",
  },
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

const EDGE_LABELS_9L: Record<Language, Record<string, string>> = {
  bn: PLAIN_EDGE_LABELS_BN,
  en: PLAIN_EDGE_LABELS_EN,
  es: {
    OFFICIAL_PARTICIPATED_IN_DECISION: "Aprobado por Oficial",
    TENDER_AWARDED_TO: "Contrato Adjudicado",
    OWNS: "Propietario de Empresa",
    CONTROLS: "Controla Empresa",
    DIRECTOR_OF: "Director de Empresa",
    PAID_TO: "Transferencia Bancaria",
    SUBCONTRACTED_TO: "Subcontratado a",
    DECLARED_RELATION: "Relación Familiar",
    SHARES_ADDRESS_WITH: "Misma Dirección (Indicio)",
    ASSOCIATED_IN_DOCUMENT: "Mencionado en Documento",
  },
  fr: {
    OFFICIAL_PARTICIPATED_IN_DECISION: "Approuvé par Officiel",
    TENDER_AWARDED_TO: "Marché Attribué",
    OWNS: "Propriétaire",
    CONTROLS: "Contrôle la Société",
    DIRECTOR_OF: "Directeur",
    PAID_TO: "Virement Bancaire",
    SUBCONTRACTED_TO: "Sous-traité à",
    DECLARED_RELATION: "Lien Familial",
    SHARES_ADDRESS_WITH: "Adresse Partagée (Indice)",
    ASSOCIATED_IN_DOCUMENT: "Co-occurrence Document",
  },
  de: {
    OFFICIAL_PARTICIPATED_IN_DECISION: "Genehmigt durch Beamten",
    TENDER_AWARDED_TO: "Auftrag Vergeben",
    OWNS: "Eigentümer",
    CONTROLS: "Kontrolliert Firma",
    DIRECTOR_OF: "Geschäftsführer",
    PAID_TO: "Banküberweisung",
    SUBCONTRACTED_TO: "Unterauftrag an",
    DECLARED_RELATION: "Familienbeziehung",
    SHARES_ADDRESS_WITH: "Gleiche Adresse (Hinweis)",
    ASSOCIATED_IN_DOCUMENT: "Im Dokument Genannt",
  },
  ar: {
    OFFICIAL_PARTICIPATED_IN_DECISION: "اعتماد المسؤول",
    TENDER_AWARDED_TO: "ترسية العقد",
    OWNS: "يمتلك الشركة",
    CONTROLS: "يتحكم بالشركة",
    DIRECTOR_OF: "مدير الشركة",
    PAID_TO: "تحويل بنكي",
    SUBCONTRACTED_TO: "مقاولة من الباطن",
    DECLARED_RELATION: "صلة عائلية",
    SHARES_ADDRESS_WITH: "عنوان مشترك (قرينة)",
    ASSOCIATED_IN_DOCUMENT: "مذكور في الوثيقة",
  },
  hi: {
    OFFICIAL_PARTICIPATED_IN_DECISION: "निर्णय अधिकारी",
    TENDER_AWARDED_TO: "अनुबंध आवंटित",
    OWNS: "कंपनी का स्वामी",
    CONTROLS: "कंपनी नियंत्रण",
    DIRECTOR_OF: "कंपनी निदेशक",
    PAID_TO: "बैंक हस्तांतरण",
    SUBCONTRACTED_TO: "उप-अनुबंधित",
    DECLARED_RELATION: "पारिवारिक संबंध",
    SHARES_ADDRESS_WITH: "साझा पता (संकेत)",
    ASSOCIATED_IN_DOCUMENT: "दस्तावेज़ उल्लेख",
  },
  zh: {
    OFFICIAL_PARTICIPATED_IN_DECISION: "审批负责人",
    TENDER_AWARDED_TO: "授标中标",
    OWNS: "控股所有",
    CONTROLS: "实际控制",
    DIRECTOR_OF: "担任董事",
    PAID_TO: "银行转账",
    SUBCONTRACTED_TO: "分包转包",
    DECLARED_RELATION: "亲属关联",
    SHARES_ADDRESS_WITH: "共用地址 (弱线索)",
    ASSOCIATED_IN_DOCUMENT: "文档共现关联",
  },
  ja: {
    OFFICIAL_PARTICIPATED_IN_DECISION: "承認担当者",
    TENDER_AWARDED_TO: "契約授与",
    OWNS: "会社所有",
    CONTROLS: "実質支配",
    DIRECTOR_OF: "取締役",
    PAID_TO: "銀行送金",
    SUBCONTRACTED_TO: "下請け委託",
    DECLARED_RELATION: "親族関係",
    SHARES_ADDRESS_WITH: "同一住所 (参考)",
    ASSOCIATED_IN_DOCUMENT: "文書共起リンク",
  },
};

const SIMILAR_UNVERIFIED_9L: Record<Language, string> = {
  bn: "নামের আংশিক মিল (অযাচাইকৃত)",
  en: "Similar Name (Unverified)",
  es: "Nombre Similar (Sin Verificar)",
  fr: "Nom Similaire (Non Vérifié)",
  de: "Ähnlicher Name (Ungeprüft)",
  ar: "تشابه اسمي (غير مؤكد)",
  hi: "समान नाम (असत्यापित)",
  zh: "近似姓名 (未核实)",
  ja: "類似氏名 (未確認)",
};

const STATUS_9L: Record<
  Language,
  {
    verified: string;
    concern: string;
    unverified: string;
    extracted: string;
    skipped: string;
    noMatch: string;
  }
> = {
  bn: { verified: "যাচাইকৃত তথ্য", concern: "পর্যালোচনা প্রয়োজন", unverified: "অযাচাইকৃত লিংক", extracted: "সংগৃহীত (অযাচাইকৃত)", skipped: "সীমাবদ্ধ — স্কিপ", noMatch: "ঝুঁকির মিল নেই" },
  en: { verified: "Verified Fact", concern: "Potential Concern", unverified: "Unverified Link", extracted: "Extracted (Unverified)", skipped: "Restricted — Skipped", noMatch: "No Matching Evidence Found" },
  es: { verified: "Hecho Verificado", concern: "Posible Alerta", unverified: "Vínculo Sin Verificar", extracted: "Extraído (Sin Verificar)", skipped: "Restringido — Omitido", noMatch: "Sin Evidencia Adversa" },
  fr: { verified: "Fait Vérifié", concern: "Point de Vigilance", unverified: "Lien Non Vérifié", extracted: "Extrait (Non Vérifié)", skipped: "Restreint — Ignoré", noMatch: "Aucune Preuve Contraire" },
  de: { verified: "Verifizierter Fakt", concern: "Mögliches Risiko", unverified: "Ungeprüfter Link", extracted: "Extrahiert (Ungeprüft)", skipped: "Eingeschränkt — Übersprungen", noMatch: "Kein Risikotreffer" },
  ar: { verified: "حقيقة مؤكدة", concern: "مؤشر يحتاج مراجعة", unverified: "رابط غير مؤكد", extracted: "مستخرج (غير مؤكد)", skipped: "مقيد — تم التجاوز", noMatch: "لا توجد أدلة مطابقة" },
  hi: { verified: "सत्यापित तथ्य", concern: "संभावित चिंता", unverified: "असत्यापित लिंक", extracted: "निष्कर्षित (असत्यापित)", skipped: "प्रतिबंधित — छोड़ा गया", noMatch: "कोई मिलान साक्ष्य नहीं" },
  zh: { verified: "核实事实", concern: "潜在风险关注", unverified: "未核实关联", extracted: "已提取 (未核实)", skipped: "受限 — 已跳过", noMatch: "未发现风险匹配" },
  ja: { verified: "確認済み事実", concern: "要精査シグナル", unverified: "未確認リンク", extracted: "抽出済み (未確認)", skipped: "制限 — スキップ", noMatch: "リスク一致なし" },
};

export function formatPlainStatus(status: string, lang: Language = "en"): string {
  const s = (status || "").trim();
  const dict = STATUS_9L[lang] || STATUS_9L.en;
  if (s === "Verified fact" || s === "Verified Fact" || s === "human_verified" || s === "registry_verified") {
    return dict.verified;
  }
  if (s === "Potential concern" || s === "Potential Concern") {
    return dict.concern;
  }
  if (s === "Unverified link" || s === "Unverified Link" || s === "candidate_match") {
    return dict.unverified;
  }
  if (s === "extracted_unverified") {
    return dict.extracted;
  }
  if (s === "restricted_db_skipped") {
    return dict.skipped;
  }
  if (s === "No matching evidence found" || s === "No Matching Evidence Found") {
    return dict.noMatch;
  }
  return s || dict.unverified;
}

export function getPlainEdgeLabel(
  edgeType: string,
  verificationStatus?: string,
  lang: Language = "en"
): string {
  if (edgeType === "DECLARED_RELATION" && verificationStatus === "Unverified link") {
    return SIMILAR_UNVERIFIED_9L[lang] || SIMILAR_UNVERIFIED_9L.en;
  }
  const map = EDGE_LABELS_9L[lang] || EDGE_LABELS_9L.en;
  return map[edgeType] || edgeType.replace(/_/g, " ");
}

export function getPlainNodeRole(nodeType: string, lang: Language = "en"): string {
  const map = NODE_ROLES_9L[lang] || NODE_ROLES_9L.en;
  return map[nodeType] || NODE_ROLES_9L.en[nodeType] || nodeType;
}

const CITATION_LABELS_9L: Record<Language, { docFallback: string; pageWord: string; recWord: string }> = {
  bn: { docFallback: "সরকারি রেজিস্ট্রি রেকর্ড", pageWord: "পৃষ্ঠা ", recWord: "নথিভুক্ত রেকর্ড" },
  en: { docFallback: "Official Registry Record", pageWord: "Page ", recWord: "Verified Record" },
  es: { docFallback: "Registro Oficial", pageWord: "Página ", recWord: "Registro Verificado" },
  fr: { docFallback: "Registre Officiel", pageWord: "Page ", recWord: "Enregistrement Vérifié" },
  de: { docFallback: "Offizielles Register", pageWord: "Seite ", recWord: "Verifizierter Eintrag" },
  ar: { docFallback: "سجل رسمي معتمد", pageWord: "صفحة ", recWord: "سجل موثق" },
  hi: { docFallback: "आधिकारिक रजिस्ट्री रिकॉर्ड", pageWord: "पृष्ठ ", recWord: "सत्यापित रिकॉर्ड" },
  zh: { docFallback: "官方注册库记录", pageWord: "第页 ", recWord: "核实记录" },
  ja: { docFallback: "公的台帳記録", pageWord: "ページ ", recWord: "確認済み記録" },
};

export function formatSourceCitation(docRef?: string | null, lang: Language = "en"): {
  documentName: string;
  pageOrRecord: string;
} {
  const c = CITATION_LABELS_9L[lang] || CITATION_LABELS_9L.en;
  const raw = (docRef || c.docFallback).trim();
  if (raw.includes("#page=")) {
    const [doc, pagePart] = raw.split("#");
    return {
      documentName: doc,
      pageOrRecord: pagePart.replace("page=", c.pageWord),
    };
  }
  return {
    documentName: raw,
    pageOrRecord: c.recWord,
  };
}

export function cleanEntityDisplayName(raw?: string | null): string {
  if (!raw) return "";
  let cleaned = String(raw)
    .normalize("NFC")
    .replace(/[\u200B\uFEFF\u00AD]/g, "")
    .replace(/(\p{M})\1+/gu, "$1")
    .replace(/\s*\((?:Cycle(?:\s+Shell)?\s+Node\s+[A-Z0-9]+|DFS\s*\/\s*SCC\s*Detected)\)/gi, "")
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

const CASE_TITLES_9L: Record<Language, Record<string, string>> = {
  bn: {
    CASE_1_CLEAN_PROCUREMENT: "কেস ১: স্বাভাবিক সরকারি ক্রয় যাচাই (ঝুঁকিমুক্ত)",
    CASE_2_VERIFIED_CONFLICT_AND_PAYMENT_PATH: "কেস ২: পারিবারিক স্বার্থের সংঘাত ও একমুখী অর্থ প্রবাহ",
    CASE_3_AMBIGUOUS_IDENTITY_HUMAN_REVIEW: "কেস ৩: নামের আংশিক মিল — মানব যাচাই বাধ্যতামূলক",
    CASE_4_TRUE_FINANCIAL_CYCLE: "কেস ৪: চক্রাকার ব্যাংক অর্থ প্রবাহ যাচাই",
    CASE_5_DECEASED_OWNER_ANOMALY: "কেস ৫: মৃত্যু-পরবর্তী কোম্পানি ফাইলিং অসঙ্গতি",
  },
  en: {
    CASE_1_CLEAN_PROCUREMENT: "Case 1: Standard Public Procurement Check (Clean)",
    CASE_2_VERIFIED_CONFLICT_AND_PAYMENT_PATH: "Case 2: Official Family Link & One-Way Payment Trail",
    CASE_3_AMBIGUOUS_IDENTITY_HUMAN_REVIEW: "Case 3: Unverified Name Similarity (Identity Check Needed)",
    CASE_4_TRUE_FINANCIAL_CYCLE: "Case 4: Circular Bank Money Flow Check",
    CASE_5_DECEASED_OWNER_ANOMALY: "Case 5: Deceased Person Listed in Company Filing",
  },
  es: {
    CASE_1_CLEAN_PROCUREMENT: "Caso 1: Verificación Estándar de Licitación (Limpio)",
    CASE_2_VERIFIED_CONFLICT_AND_PAYMENT_PATH: "Caso 2: Vínculo Familiar Oficial y Ruta de Pago",
    CASE_3_AMBIGUOUS_IDENTITY_HUMAN_REVIEW: "Caso 3: Similitud de Nombre Sin Verificar (Revisión Humana)",
    CASE_4_TRUE_FINANCIAL_CYCLE: "Caso 4: Verificación de Flujo Bancario Circular",
    CASE_5_DECEASED_OWNER_ANOMALY: "Caso 5: Persona Fallecida en Registro Societario",
  },
  fr: {
    CASE_1_CLEAN_PROCUREMENT: "Cas 1 : Contrôle Standard de Marché Public (Conforme)",
    CASE_2_VERIFIED_CONFLICT_AND_PAYMENT_PATH: "Cas 2 : Lien Familial Officiel et Flux Financier",
    CASE_3_AMBIGUOUS_IDENTITY_HUMAN_REVIEW: "Cas 3 : Similitude Nominative Non Vérifiée (Revue Humaine)",
    CASE_4_TRUE_FINANCIAL_CYCLE: "Cas 4 : Contrôle de Boucle Bancaire Circulaire",
    CASE_5_DECEASED_OWNER_ANOMALY: "Cas 5 : Personne Décédée dans les Statuts",
  },
  de: {
    CASE_1_CLEAN_PROCUREMENT: "Fall 1: Standard-Vergabeprüfung (Unauffällig)",
    CASE_2_VERIFIED_CONFLICT_AND_PAYMENT_PATH: "Fall 2: Familiäre Verflechtung & Einseitiger Zahlungsweg",
    CASE_3_AMBIGUOUS_IDENTITY_HUMAN_REVIEW: "Fall 3: Ähnlicher Name Ungeprüft (Prüfung Nötig)",
    CASE_4_TRUE_FINANCIAL_CYCLE: "Fall 4: Zirkulärer Bankgeldfluss",
    CASE_5_DECEASED_OWNER_ANOMALY: "Fall 5: Verstorbene Person in Firmenregister",
  },
  ar: {
    CASE_1_CLEAN_PROCUREMENT: "الحالة 1: تدقيق مناقصة عامة قياسية (سليم)",
    CASE_2_VERIFIED_CONFLICT_AND_PAYMENT_PATH: "الحالة 2: صلة عائلية رسمية ومسار دفع أحادي",
    CASE_3_AMBIGUOUS_IDENTITY_HUMAN_REVIEW: "الحالة 3: تشابه اسم غير مؤكد (مراجعة بشرية)",
    CASE_4_TRUE_FINANCIAL_CYCLE: "الحالة 4: تدقيق التدفق البنكي الدائري",
    CASE_5_DECEASED_OWNER_ANOMALY: "الحالة 5: إدراج شخص متوفى في سجل الشركة",
  },
  hi: {
    CASE_1_CLEAN_PROCUREMENT: "केस 1: मानक सार्वजनिक खरीद जांच (स्वच्छ)",
    CASE_2_VERIFIED_CONFLICT_AND_PAYMENT_PATH: "केस 2: आधिकारिक पारिवारिक संबंध और भुगतान मार्ग",
    CASE_3_AMBIGUOUS_IDENTITY_HUMAN_REVIEW: "केस 3: असत्यापित नाम समानता (मानव जांच आवश्यक)",
    CASE_4_TRUE_FINANCIAL_CYCLE: "केस 4: चक्रीय बैंक धन प्रवाह जांच",
    CASE_5_DECEASED_OWNER_ANOMALY: "केस 5: कंपनी फाइलिंग में मृत व्यक्ति का नाम",
  },
  zh: {
    CASE_1_CLEAN_PROCUREMENT: "案例 1：标准政府采购核验（正常无风险）",
    CASE_2_VERIFIED_CONFLICT_AND_PAYMENT_PATH: "案例 2：公职亲属关联与单向资金路径",
    CASE_3_AMBIGUOUS_IDENTITY_HUMAN_REVIEW: "案例 3：未核实姓名相似度（需人工审核）",
    CASE_4_TRUE_FINANCIAL_CYCLE: "案例 4：银行循环资金流向核查",
    CASE_5_DECEASED_OWNER_ANOMALY: "案例 5：企业申报中出现已故人员异常",
  },
  ja: {
    CASE_1_CLEAN_PROCUREMENT: "ケース1：標準的な公共調達チェック（正常）",
    CASE_2_VERIFIED_CONFLICT_AND_PAYMENT_PATH: "ケース2：公的親族関係および一方向資金ルート",
    CASE_3_AMBIGUOUS_IDENTITY_HUMAN_REVIEW: "ケース3：未確認の類似氏名（要人間の確認）",
    CASE_4_TRUE_FINANCIAL_CYCLE: "ケース4：銀行循環資金フロー監査",
    CASE_5_DECEASED_OWNER_ANOMALY: "ケース5：企業登記における故人記載の異常",
  },
};

export function getPlainCaseTitle(
  caseId: string,
  fallbackTitleEn: string,
  lang: Language = "en",
  fallbackTitleBn?: string
): string {
  const mapped = CASE_TITLES_9L[lang]?.[caseId];
  if (mapped) return mapped;
  if (lang === "bn" && fallbackTitleBn) {
    return cleanEntityDisplayName(fallbackTitleBn);
  }
  return cleanEntityDisplayName(fallbackTitleEn);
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

export interface LocalizedVerdictContent {
  badge: string;
  title: string;
  reason: string;
  guardrail: string;
}

const VERDICT_9L: Record<
  Language,
  {
    noAudit: LocalizedVerdictContent;
    idCheck: LocalizedVerdictContent;
    cycleLoop: LocalizedVerdictContent;
    deceased: LocalizedVerdictContent;
    softClue: LocalizedVerdictContent;
    conflict: LocalizedVerdictContent;
    unverifiedCycle: LocalizedVerdictContent;
  }
> = {
  bn: {
    noAudit: {
      badge: "স্বাভাবিক — ঝুঁকিমুক্ত মিল",
      title: "উপলব্ধ সরকারি রেকর্ডে কোনো অসঙ্গতি পাওয়া যায়নি",
      reason: "নির্বাচিত সরকারি ও ব্যাংক ডেটাবেস যাচাইয়ে কোনো ঝুঁকিপূর্ণ সংযোগ মেলেনি।",
      guardrail: "বর্তমানে উপলব্ধ ডেটা অনুযায়ী অসঙ্গতি নেই; তবে এটি ভবিষ্যৎ প্রমাণের ঊর্ধ্বে নয়।",
    },
    idCheck: {
      badge: "হোল্ড — আগে পরিচয় নিশ্চিত করুন",
      title: "সংযুক্ত করার আগে মানব কর্মকর্তার পরিচয় যাচাই প্রয়োজন",
      reason: "নথিতে NID ছাড়া নামের আংশিক মিল পাওয়া গেছে; অনুমোদন ছাড়া কোনো লিংক নিশ্চিত ধরা হবে না।",
      guardrail: "কেবল নামের সাদৃশ্য দিয়ে কাউকে অভিযুক্ত করা যাবে না—NID/পাসপোর্ট যাচাই বাধ্যতামূলক।",
    },
    cycleLoop: {
      badge: "রিভিউ — চক্রাকার অর্থ প্রবাহ শনাক্ত",
      title: "বৃত্তাকার লেনদেন লুপ পাওয়া গেছে — ব্যাংক ও ইনভয়েস অডিট জরুরি",
      reason: "চুক্তির অর্থ একাধিক ধাপ ঘুরে প্রারম্ভিক প্রতিষ্ঠানের অনুকূলে ফিরে আসার সংযোগ ধরা পড়েছে।",
      guardrail: "এটি কেবল তদন্তের সূত্র; চূড়ান্ত আইনি সিদ্ধান্ত প্রাসঙ্গিক নথি ও ব্যাংক ভাউচার দেখে নেবেন।",
    },
    deceased: {
      badge: "রিভিউ — মৃত্যু-পরবর্তী অসঙ্গতি",
      title: "মৃত ব্যক্তির নামে পরবর্তী কর্পোরেট ফাইলিং শনাক্ত হয়েছে",
      reason: "BDRIS মৃত্যু তারিখের পরও সংশ্লিষ্ট ব্যক্তির নামে নথিতে সক্রিয় মালিকানা বা স্বাক্ষর দেখা গেছে।",
      guardrail: "ডেটা এন্ট্রি ভুল না ইচ্ছাকৃত অসঙ্গতি—তা মূল নিবন্ধন সনদ দেখে নিশ্চিত করতে হবে।",
    },
    softClue: {
      badge: "প্রাথমিক সূত্র — নিম্ন ঝুঁকির মিল",
      title: "কেবল অভিন্ন ঠিকানার মিল (উচ্চ False-Positive ঝুঁকি)",
      reason: "দুটি প্রতিষ্ঠানের ঠিকানা এক হওয়ায় প্রাথমিক সূত্র হিসেবে চিহ্নিত হয়েছে।",
      guardrail: "একই ভবন বা বাণিজ্যিক মার্কেটে একাধিক বৈধ ব্যবসা থাকতে পারে; সরাসরি অপরাধ নয়।",
    },
    conflict: {
      badge: "রিভিউ — স্বার্থের সংঘাত / সংযোগ সূত্র",
      title: "সম্ভাব্য স্বার্থের সংঘাত বা অর্থ প্রবাহের সংযোগ শনাক্ত",
      reason: "ক্রয়কারী কর্মকর্তা, কোম্পানি ও লেনদেনের মধ্যে যাচাইযোগ্য সম্পর্ক ধরা পড়েছে।",
      guardrail: "সফটওয়্যার কেবল সূত্র তুলে ধরে; চূড়ান্ত নির্দোষ বা দায় নির্ধারণ মানুষের ওপর ন্যস্ত।",
    },
    unverifiedCycle: {
      badge: "ইনটেকে সাইকেল সূত্র — অযাচাইকৃত",
      title: "নথিতে চক্রাকার প্রবাহ বর্ণিত — সরকারি রেজিস্ট্রি যাচাই বাকি",
      reason: "ইনপুট টেক্সটে বৃত্তাকার লেনদেনের উল্লেখ আছে, তবে রেজিস্ট্রিতে চূড়ান্ত প্রমাণ যাচাই চলছে।",
      guardrail: "সরকারি ব্যাংক ও কর্পোরেট রেকর্ড যাচাই ছাড়া এটি প্রাথমিক নোট হিসেবে বিবেচ্য।",
    },
  },
  en: {
    noAudit: {
      badge: "CLEAN — NO RISK LINK MATCHED",
      title: "No Audit Escalation Indicated From Available Records",
      reason: "Checked procurement, ownership, and banking registries show no risk linkage.",
      guardrail: "No risk matched in current records; this is not a guarantee against future evidence.",
    },
    idCheck: {
      badge: "HOLD — VERIFY PERSON IDENTITY FIRST",
      title: "Human Identity Verification Required Before Linking",
      reason: "A fuzzy name match appeared without a verified NID; human confirmation is required.",
      guardrail: "Never merge or accuse based on similar names alone without primary ID verification.",
    },
    cycleLoop: {
      badge: "REVIEW — CIRCULAR FUND FLOW DETECTED",
      title: "Circular Money Loop Found — Invoice & Bank Audit Recommended",
      reason: "Funds routed through intermediaries returned toward the originating entity across records.",
      guardrail: "This is a source-cited investigative lead only; human auditors make the final determination.",
    },
    deceased: {
      badge: "REVIEW — POST-DEATH FILING MISMATCH",
      title: "Deceased Individual Listed on Subsequent Corporate Filing",
      reason: "Corporate/tender activity appears after the verified BDRIS death date.",
      guardrail: "Verify whether the mismatch is a clerical typo or improper proxy usage.",
    },
    softClue: {
      badge: "SOFT CLUE — LOW CONFIDENCE OVERLAP",
      title: "Secondary Address Overlap Only (High False-Positive Risk)",
      reason: "Entities share a building/street string without verified ownership or fund transfer.",
      guardrail: "Shared commercial buildings frequently house unrelated legitimate firms.",
    },
    conflict: {
      badge: "REVIEW — CONNECTED CONFLICT / ONE-WAY FLOW",
      title: "Connected Relationship or Payment Trail Found",
      reason: "Cross-registry evidence links procurement approvals, ownership, or bank transfers.",
      guardrail: "NexusProof flags investigative paths without declaring guilt or misconduct.",
    },
    unverifiedCycle: {
      badge: "CYCLE LEAD IN INTAKE — UNVERIFIED",
      title: "Reported Circular Fund Loop Reconstructed — Awaiting Registry Proof",
      reason: "Submitted notes describe a loop awaiting confirmation from live official registries.",
      guardrail: "Treat uncorroborated document claims as preliminary until registry checks complete.",
    },
  },
  es: {
    noAudit: {
      badge: "LIMPIO — SIN VÍNCULOS DE RIESGO",
      title: "No se requiere auditoría según los registros disponibles",
      reason: "Los registros públicos, societarios y bancarios consultados no muestran vínculos de riesgo.",
      guardrail: "Sin coincidencias adversas actuales; la ausencia de hallazgos no excluye nuevas pruebas.",
    },
    idCheck: {
      badge: "ESPERA — VERIFICAR IDENTIDAD PRIMERO",
      title: "Se requiere verificación humana de identidad antes de vincular",
      reason: "Apareció una coincidencia parcial de nombre sin NID verificado; no se fusiona automáticamente.",
      guardrail: "Nunca vincular ni acusar solo por nombres similares sin verificación documental de NID.",
    },
    cycleLoop: {
      badge: "REVISIÓN — FLUJO CIRCULAR DETECTADO",
      title: "Bucle monetario circular hallado — Se recomienda auditar facturas y bancos",
      reason: "Los fondos pasaron por intermediarios y retornaron hacia el contratista de origen.",
      guardrail: "Es solo un indicio de investigación con fuentes; la decisión final corresponde a auditores humanos.",
    },
    deceased: {
      badge: "REVISIÓN — REGISTRO POSTERIOR AL FALLECIMIENTO",
      title: "Persona fallecida figura en registro societario posterior",
      reason: "Se detectó actividad contractual o societaria después de la fecha oficial de fallecimiento BDRIS.",
      guardrail: "Verifique registros originales para distinguir un error administrativo de suplantación.",
    },
    softClue: {
      badge: "PISTA INICIAL — BAJA CONFIANZA",
      title: "Solo coincidencia de dirección compartida (Alto riesgo de falso positivo)",
      reason: "Las entidades comparten domicilio sin evidencia de propiedad común ni transferencias.",
      guardrail: "Un mismo edificio comercial suele albergar empresas legítimas no relacionadas.",
    },
    conflict: {
      badge: "REVISIÓN — CONFLICTO DE INTERÉS / FLUJO",
      title: "Vínculo conectado o ruta de pago detectada",
      reason: "La evidencia entre registros relaciona aprobaciones de licitación, propiedad o pagos.",
      guardrail: "NexusProof expone rutas probatorias sin emitir condenas ni acusaciones legales.",
    },
    unverifiedCycle: {
      badge: "PISTA DE CICLO EN INGRESO — SIN VERIFICAR",
      title: "Bucle circular reconstruido — En espera de prueba en registros",
      reason: "El texto enviado describe un retorno circular pendiente de confirmación oficial.",
      guardrail: "Trate los reclamos documentales no corroborados como preliminares hasta validar registros.",
    },
  },
  fr: {
    noAudit: {
      badge: "CONFORME — AUCUN LIEN À RISQUE",
      title: "Aucune escalade d'audit requise d'après les registres disponibles",
      reason: "Les registres d'achats, de sociétés et bancaires vérifiés ne montrent aucun lien suspect.",
      guardrail: "Aucune anomalie détectée à ce stade ; cela ne préjuge pas de nouvelles preuves futures.",
    },
    idCheck: {
      badge: "ATTENTE — VÉRIFIER L'IDENTITÉ D'ABORD",
      title: "Validation humaine d'identité requise avant tout rapprochement",
      reason: "Une similarité de nom sans NID vérifié a été détectée ; aucune fusion automatique effectuée.",
      guardrail: "Ne jamais fusionner ou accuser sur la seule base d'un nom similaire sans pièce officielle.",
    },
    cycleLoop: {
      badge: "REVUE — BOUCLE FINANCIÈRE CIRCULAIRE DÉTECTÉE",
      title: "Circuit financier circulaire détecté — Audit bancaire et factures recommandé",
      reason: "Des fonds acheminés via des intermédiaires sont revenus vers l'entité d'origine.",
      guardrail: "Ceci constitue une piste d'enquête sourcée ; le jugement final appartient aux auditeurs humains.",
    },
    deceased: {
      badge: "REVUE — ANOMALIE POST-DÉCÈS",
      title: "Personne décédée mentionnée dans un dépôt sociétaire ultérieur",
      reason: "Une activité figure dans les registres après la date de décès confirmée au BDRIS.",
      guardrail: "Vérifiez les actes originaux pour écarter une erreur matérielle de saisie.",
    },
    softClue: {
      badge: "INDICE LÉGER — FAIBLE CONFIANCE",
      title: "Simple adresse partagée (Risque élevé de faux positif)",
      reason: "Les entités partagent une même adresse sans preuve de contrôle ou de virement.",
      guardrail: "Un immeuble commercial abrite souvent des sociétés indépendantes légitimes.",
    },
    conflict: {
      badge: "REVUE — CONFLIT D'INTÉRÊT / FLUX LIÉ",
      title: "Relation connectée ou piste de paiement identifiée",
      reason: "Le croisement des bases relie des approbations publiques, des parts sociales ou des paiements.",
      guardrail: "NexusProof rassemble des indices vérifiables sans déclarer de culpabilité.",
    },
    unverifiedCycle: {
      badge: "INDICE DE BOUCLE — NON VÉRIFIÉ",
      title: "Boucle financière signalée dans la note — En attente de preuve officielle",
      reason: "Les notes soumises décrivent un retour circulaire restant à confirmer par les registres.",
      guardrail: "Considérez ces mentions comme préliminaires tant que les registres n'ont pas répondu.",
    },
  },
  de: {
    noAudit: {
      badge: "SAUBER — KEIN RISIKOTREFFER",
      title: "Keine Prüfungs-Eskalation aus verfügbaren Registern angezeigt",
      reason: "Geprüfte Vergabe-, Handels- und Bankregister zeigen keine verdächtige Verknüpfung.",
      guardrail: "Keine Risikotreffer in aktuellen Daten; keine Garantie gegen zukünftige Belege.",
    },
    idCheck: {
      badge: "WARTEN — IDENTITÄT ZUERST PRÜFEN",
      title: "Menschliche Identitätsprüfung vor Verknüpfung erforderlich",
      reason: "Ähnlicher Name ohne verifizierte NID erkannt; keine automatische Zusammenführung.",
      guardrail: "Personen nie allein wegen Namensähnlichkeit ohne primären ID-Abgleich verknüpfen.",
    },
    cycleLoop: {
      badge: "PRÜFUNG — ZIRKULÄRER GELDFLUSS ERKANNT",
      title: "Geldkreislauf gefunden — Rechnungs- und Bankprüfung empfohlen",
      reason: "Mittel flossen über Vermittler zurück in Richtung des ursprünglichen Auftragnehmers.",
      guardrail: "Quellenbasierter Ermittlungshinweis; die endgültige Bewertung liegt bei menschlichen Prüfern.",
    },
    deceased: {
      badge: "PRÜFUNG — EINTRAG NACH TODESDATUM",
      title: "Verstorbene Person in späterer Firmenmeldung aufgeführt",
      reason: "Nach dem bestätigten BDRIS-Sterbedatum liegt ein aktiver Registereintrag vor.",
      guardrail: "Originalunterlagen prüfen, um Schreibfehler von unzulässiger Vertretung zu trennen.",
    },
    softClue: {
      badge: "SCHWACHER HINWEIS — GERINGE KONFIDENZ",
      title: "Nur gemeinsame Adresse (Hohes Fehlalarm-Risiko)",
      reason: "Einheiten teilen eine Gebäudeadresse ohne belegte Eigentums- oder Zahlungsverbindung.",
      guardrail: "Gewerbegebäude beherbergen häufig voneinander unabhängige legitime Firmen.",
    },
    conflict: {
      badge: "PRÜFUNG — INTERESSENKONFLIKT / ZAHLUNGSPFAD",
      title: "Verbundener Interessenkonflikt oder Zahlungsweg gefunden",
      reason: "Registerübergreifende Daten verbinden Vergabeentscheidungen, Inhaberschaft oder Überweisungen.",
      guardrail: "NexusProof dokumentiert Prüfpfade objektiv ohne rechtliche Schuldzuweisung.",
    },
    unverifiedCycle: {
      badge: "ZYKLUS-HINWEIS IM EINGANG — UNGEPRÜFT",
      title: "Gemeldeter Geldkreislauf rekonstruiert — Registerbestätigung ausstehend",
      reason: "Eingereichte Notizen beschreiben einen Kreislauf, der noch amtlich bestätigt werden muss.",
      guardrail: "Unbestätigte Dokumentenangaben bis zum Abschluss der Registerprüfung vorläufig behandeln.",
    },
  },
  ar: {
    noAudit: {
      badge: "سليم — لا توجد روابط خطورة",
      title: "لا يتطلب الأمر تصعيداً تدقيقياً وفق السجلات المتاحة",
      reason: "تظهر سجلات المناقصات والملكية والبنوك المفحوصة خلو الملف من روابط الخطر.",
      guardrail: "عدم وجود تطابق حالياً لا ينفي احتمال ظهور أدلة إضافية مستقبلاً.",
    },
    idCheck: {
      badge: "معلق — يجب تأكيد الهوية أولاً",
      title: "مطلوب تحقق بشري من الهوية قبل الربط",
      reason: "ظهر تشابه اسمي تقريبي بدون رقم هوية وطنية NID موثق؛ لن يتم الدمج تلقائياً.",
      guardrail: "يُحظر ربط الأشخاص أو اتهامهم بناءً على تشابه الأسماء فقط دون تأكيد الهوية الرسمية.",
    },
    cycleLoop: {
      badge: "مراجعة — رصد تدفق مالي دائري",
      title: "تم رصد حلقة عودة مالية — يوصى بتدقيق الفواتير والبنوك",
      reason: "تتبعت السجلات أموالاً مرت عبر وسطاء وعادت نحو الجهة المتعاقدة الأصلية.",
      guardrail: "هذا مؤشر استقصائي موثق بالمصادر فقط؛ القرار النهائي يعود للمدققين البشريين.",
    },
    deceased: {
      badge: "مراجعة — تسجيل بعد تاريخ الوفاة",
      title: "إدراج شخص متوفى في سجل شركات لاحق",
      reason: "ظهرت معاملات أو ملكية في السجل بعد تاريخ الوفاة الموثق في BDRIS.",
      guardrail: "يجب فحص السجلات الأصلية للتمييز بين الخطأ الكتابي وسوء الاستخدام.",
    },
    softClue: {
      badge: "مؤشر أولي — ثقة منخفضة",
      title: "تطابق عنوان ثانوي فقط (احتمال مرتفع للخطأ الإيجابي)",
      reason: "تشترك الكيانات في عنوان مبنى دون إثبات ملكية مشتركة أو تحويلات مالية.",
      guardrail: "غالباً ما تضم المباني التجارية شركات مستقلة ومشروعة لا علاقة بينها.",
    },
    conflict: {
      badge: "مراجعة — تضارب مصالح / مسار مالي",
      title: "رصد صلة مترابطة أو مسار تحويل مالي",
      reason: "تربط الأدلة المشتركة بين الموافقات الحكومية وملكية الشركات أو التحويلات البنكية.",
      guardrail: "يجمع NexusProof مسارات الأدلة بموضوعية دون إصدار أحكام إدانة.",
    },
    unverifiedCycle: {
      badge: "مؤشر حلقة بالملف — غير مؤكد",
      title: "إعادة بناء حلقة مالية مبلّغ عنها — بانتظار إثبات السجلات",
      reason: "تصف الملاحظات المقدمة تدفقاً دائرياً ينتظر المطابقة مع السجلات الرسمية.",
      guardrail: "تُعامل ادعاءات المستندات غير المؤكدة كمؤشرات أولية حتى اكتمال فحص السجلات.",
    },
  },
  hi: {
    noAudit: {
      badge: "स्वच्छ — कोई जोखिम लिंक नहीं मिला",
      title: "उपलब्ध रिकॉर्ड के आधार पर ऑडिट की आवश्यकता नहीं",
      reason: "जांचे गए खरीद, कॉर्पोरेट और बैंक डेटाबेस में कोई संदिग्ध संबंध नहीं मिला।",
      guardrail: "वर्तमान डेटा में जोखिम न मिलना भविष्य के नए साक्ष्यों की अनुपस्थिति की गारंटी नहीं है।",
    },
    idCheck: {
      badge: "लंबित — पहले पहचान सत्यापित करें",
      title: "लिंक करने से पहले अधिकारी द्वारा पहचान की पुष्टि आवश्यक",
      reason: "सत्यापित NID के बिना आंशिक नाम मिलान मिला है; मानव पुष्टि तक इसे जोड़ा नहीं जाएगा।",
      guardrail: "प्राथमिक ID सत्यापन के बिना केवल मिलते-जुलते नामों के आधार पर आरोप न लगाएं।",
    },
    cycleLoop: {
      badge: "समीक्षा — चक्रीय धन प्रवाह पाया गया",
      title: "चक्रीय धन लूप मिला — बैंक और चालान ऑडिट की सलाह",
      reason: "अनुबंध की राशि मध्यस्थों से घूमकर वापस मूल ठेकेदार से जुड़ी इकाई में लौटती दिखी।",
      guardrail: "यह स्रोत-आधारित जांच संकेत है; अंतिम निर्णय अधिकृत मानव ऑडिटर लेते हैं।",
    },
    deceased: {
      badge: "समीक्षा — मृत्यु के बाद फाइलिंग विसंगति",
      title: "मृत्यु तिथि के बाद कॉर्पोरेट फाइलिंग में व्यक्ति का नाम दर्ज",
      reason: "BDRIS मृत्यु तिथि के बाद भी कंपनी रिकॉर्ड या लेनदेन में उपस्थिति पाई गई।",
      guardrail: "मूल दस्तावेज़ जांचें कि यह लिपिकीय त्रुटि है या अनुचित प्रॉक्सी उपयोग।",
    },
    softClue: {
      badge: "प्रारंभिक संकेत — कम विश्वास मिलान",
      title: "केवल साझा पते का मिलान (गलत अलर्ट की उच्च संभावना)",
      reason: "बिना स्वामित्व या धन हस्तांतरण के केवल एक ही इमारत/पते का उल्लेख मिला।",
      guardrail: "एक ही व्यावसायिक भवन में कई स्वतंत्र और वैध कंपनियां हो सकती हैं।",
    },
    conflict: {
      badge: "समीक्षा — हितों का टकराव / भुगतान मार्ग",
      title: "संबंधित हित-टकराव या भुगतान श्रृंखला का संकेत मिला",
      reason: "क्रॉस-रजिस्ट्री साक्ष्य खरीद स्वीकृति, कंपनी स्वामित्व या बैंक ट्रांसफर को जोड़ता है।",
      guardrail: "NexusProof केवल साक्ष्य मार्ग दिखाता है, किसी को दोषी घोषित नहीं करता।",
    },
    unverifiedCycle: {
      badge: "इनटेक में चक्र संकेत — असत्यापित",
      title: "रिपोर्ट किया गया धन लूप पुनर्गठित — सरकारी पुष्टि लंबित",
      reason: "दस्तावेज़ में चक्रीय प्रवाह का वर्णन है, जिसकी आधिकारिक रजिस्ट्री से पुष्टि बाकी है।",
      guardrail: "रजिस्ट्री मिलान पूरा होने तक अपुष्ट दावों को केवल प्रारंभिक नोट मानें।",
    },
  },
  zh: {
    noAudit: {
      badge: "正常 — 未发现风险关联",
      title: "根据现有官方记录无需升级审计",
      reason: "已核验的采购、工商及银行注册库均未发现风险关联线索。",
      guardrail: "当前记录无异常匹配，并不排除未来出现新证据的可能。",
    },
    idCheck: {
      badge: "暂缓 — 请先核实个人身份",
      title: "建立关联前必须由人工审核员核验身份",
      reason: "发现未附带已核实 NID 的模糊姓名匹配；人工确认前不会自动合并。",
      guardrail: "严禁在缺乏主键身份证明的情况下仅凭近似姓名合并或指控实体。",
    },
    cycleLoop: {
      badge: "复核 — 检测到资金循环回流",
      title: "发现资金循环闭环 — 建议审计银行流水与发票",
      reason: "跨库追踪显示资金经多方流转后回流至原中标关联方。",
      guardrail: "本结果仅为附出处的调查线索，最终认定须由专业人工审计员作出。",
    },
    deceased: {
      badge: "复核 — 死亡后申报记录异常",
      title: "已故人员仍出现在后续企业登记文件中",
      reason: "在官方 BDRIS 死亡日期之后仍检索到该人员的工商或合同记录。",
      guardrail: "请核对原始档案以区分录入笔误或违规冒用身份。",
    },
    softClue: {
      badge: "初步线索 — 低置信度地址重叠",
      title: "仅发现次级地址重叠（误报风险较高）",
      reason: "实体共用同一街区/楼宇地址，但未发现持股控制或资金往来。",
      guardrail: "同一商务楼宇内常驻有互不关联的合法企业，不应视为直接违规。",
    },
    conflict: {
      badge: "复核 — 利益冲突 / 单向资金流",
      title: "发现关联利益冲突或资金支付链路",
      reason: "跨库证据将招标审批、企业股权或银行转账连接起来。",
      guardrail: "NexusProof 仅客观呈现证据链路径，不作任何法律定罪声明。",
    },
    unverifiedCycle: {
      badge: "录入中存在闭环线索 — 待核实",
      title: "已重构上报的循环资金路径 — 等待注册库核验",
      reason: "提交文本中描述了资金回流闭环，仍需官方注册库交叉印证。",
      guardrail: "在官方注册库确认前，未佐证的文本描述仅作初步参考。",
    },
  },
  ja: {
    noAudit: {
      badge: "正常 — リスク関連一致なし",
      title: "利用可能な台帳記録では追加監査は不要です",
      reason: "照合済みの調達・法人・銀行台帳においてリスク関連は検出されませんでした。",
      guardrail: "現行記録での不一致なしは、将来の新たな証拠の不存在を保証するものではありません。",
    },
    idCheck: {
      badge: "保留 — 先に本人確認が必要",
      title: "関連付け前に担当者による本人確認が必要です",
      reason: "確認済み NID のない類似氏名が検出されました。人間が確認するまで統合しません。",
      guardrail: "一次身分証明書なしに類似氏名のみで人物を統合・断定してはなりません。",
    },
    cycleLoop: {
      badge: "要精査 — 循環資金フローを検出",
      title: "資金循環ループを検出 — 請求書および銀行口座監査を推奨",
      reason: "資金が仲介先を経由して発注先・元請側へ還流する経路が台帳横断で確認されました。",
      guardrail: "これは出典付きの調査手掛かりであり、最終判断は人間の監査担当者が行います。",
    },
    deceased: {
      badge: "要精査 — 死亡後の法人登記不整合",
      title: "死去後の日付で法人登記に故人の記載を検出",
      reason: "BDRIS の死亡確認日以降に該当人物の登記・契約記録が存在します。",
      guardrail: "転記ミスか不正な名義使用か、原本台帳で必ず確認してください。",
    },
    softClue: {
      badge: "初期手掛かり — 低信頼度の一致",
      title: "同一住所の重複のみ（誤検知リスク高）",
      reason: "支配関係や資金移動の証拠なく、住所表記のみが一致しています。",
      guardrail: "商業ビル等では無関係な適法法人が同一住所を共有することが一般的です。",
    },
    conflict: {
      badge: "要精査 — 利益相反 / 資金ルート検出",
      title: "関連する利益相反または送金経路を検出",
      reason: "台帳横断の証拠が入札承認・法人所有・銀行送金を結び付けています。",
      guardrail: "NexusProof は証拠経路を提示するのみであり、違法性や有罪を断定しません。",
    },
    unverifiedCycle: {
      badge: "入力メモに循環手掛かり — 未確認",
      title: "報告された循環フローを再構成 — 台帳裏付け待ち",
      reason: "提出メモに循環送金の記述がありますが、公的台帳との照合が未完了です。",
      guardrail: "台帳照合が完了するまで、未裏付けの記述は暫定メモとして扱ってください。",
    },
  },
};

export function getLocalizedVerdict(
  caseDetail: CaseDetail,
  lang: Language = "en"
): LocalizedVerdictContent {
  const banner = caseDetail.decision_banner;
  const urgency = banner?.urgency_level || "audit_recommended";
  if (lang === "bn") {
    return {
      badge: banner?.verdict_badge_bn || caseDetail.overall_status,
      title:
        banner?.verdict_title_bn ||
        getPlainCaseTitle(caseDetail.case_id, caseDetail.title_en, lang, caseDetail.title_bn),
      reason: banner?.direct_reason_bn || caseDetail.case_summary_bn || caseDetail.case_summary_en,
      guardrail: banner?.guardrail_note_bn || VERDICT_9L.bn.conflict.guardrail,
    };
  }
  if (lang === "en") {
    return {
      badge: banner?.verdict_badge_en || caseDetail.overall_status,
      title:
        banner?.verdict_title_en ||
        getPlainCaseTitle(caseDetail.case_id, caseDetail.title_en, lang, caseDetail.title_bn),
      reason: banner?.direct_reason_en || caseDetail.case_summary_en,
      guardrail: banner?.guardrail_note_en || VERDICT_9L.en.conflict.guardrail,
    };
  }

  const dict = VERDICT_9L[lang] || VERDICT_9L.en;
  const badgeEn = (banner?.verdict_badge_en || "").toUpperCase();
  if (urgency === "no_audit_needed") return dict.noAudit;
  if (urgency === "identity_check_required") return dict.idCheck;
  if (badgeEn.includes("UNVERIFIED") || badgeEn.includes("INTAKE")) return dict.unverifiedCycle;
  if (badgeEn.includes("POST-DEATH") || caseDetail.pattern_tags?.includes("POST_DEATH_ANOMALY")) {
    return dict.deceased;
  }
  if (badgeEn.includes("SOFT CLUE") || caseDetail.pattern_tags?.includes("SOFT_CLUE_ONLY")) {
    return dict.softClue;
  }
  if (caseDetail.is_financial_cycle || badgeEn.includes("CIRCULAR")) return dict.cycleLoop;
  return dict.conflict;
}

export function getLocalizedDbCardStatus(
  card: DatabaseVerificationCard,
  lang: Language = "en"
): string {
  const t = UI_TRANSLATIONS[lang] || UI_TRANSLATIONS.en;
  if (lang === "bn") return card.direct_status_bn || card.badge_text || t.dossierSegClean;
  if (lang === "en") return card.direct_status_en || card.badge_text || t.dossierSegClean;
  if (card.status === "restricted_avoided") {
    return card.access_tier === "restricted" ? t.dossierSegSkipped : t.dbExcludedStatus;
  }
  if (card.status === "identity_hold") return t.dossierSegHold;
  if (card.status === "anomaly_detected") return t.dossierSegSignal;
  return t.dossierSegClean;
}

const DB_FINDING_BY_STATUS_9L: Record<
  Language,
  {
    skippedRestricted: string;
    skippedExcluded: string;
    hold: string;
    flagged: string;
    clean: string;
  }
> = {
  bn: {
    skippedRestricted: "সীমাবদ্ধ অ্যাক্সেস বা নির্বাচনের কারণে এই রেজিস্ট্রি স্কিপ করা হয়েছে।",
    skippedExcluded: "আপনার নির্বাচনের কারণে এই রেজিস্ট্রি বাদ দেওয়া হয়েছে।",
    hold: "সম্ভাব্য নামের মিল পাওয়া গেছে — মানব পরিচয় যাচাই বাকি।",
    flagged: "ক্রস-রেজিস্ট্রি সংযোগ বা অসঙ্গতির সূত্র শনাক্ত হয়েছে।",
    clean: "যাচাইকৃত রেকর্ডে কোনো ঝুঁকিপূর্ণ সংযোগ পাওয়া যায়নি।",
  },
  en: {
    skippedRestricted: "Restricted access or excluded — skipped per policy.",
    skippedExcluded: "Excluded from active verification by your selection.",
    hold: "Fuzzy candidate name found — awaiting human NID verification.",
    flagged: "Cross-registry linkage or anomaly signal corroborated here.",
    clean: "No adverse linkage matched within checked registry records.",
  },
  es: {
    skippedRestricted: "Acceso restringido u omitido por selección activa.",
    skippedExcluded: "Excluido de esta verificación por su selección.",
    hold: "Coincidencia parcial de nombre hallada — falta confirmar NID humano.",
    flagged: "Se detectó un vínculo entre registros o señal de anomalía.",
    clean: "Sin vínculos adversos encontrados en este registro oficial.",
  },
  fr: {
    skippedRestricted: "Accès restreint ou ignoré selon vos paramètres.",
    skippedExcluded: "Exclu de cette vérification selon votre sélection.",
    hold: "Nom similaire détecté — en attente de validation NID humaine.",
    flagged: "Un lien inter-registres ou signal d'anomalie a été relevé ici.",
    clean: "Aucun lien suspect détecté dans les dossiers vérifiés.",
  },
  de: {
    skippedRestricted: "Eingeschränkter Zugriff oder gemäß Auswahl übersprungen.",
    skippedExcluded: "Aufgrund Ihrer Auswahl aus dieser Prüfung ausgeschlossen.",
    hold: "Namensähnlichkeit erkannt — menschliche NID-Prüfung ausstehend.",
    flagged: "Registerübergreifende Verknüpfung oder Risikosignal hier bestätigt.",
    clean: "Keine verdächtige Verknüpfung in den geprüften Registerdaten.",
  },
  ar: {
    skippedRestricted: "وصول مقيد أو مستبعد وفق السياسة الحالية.",
    skippedExcluded: "تم استبعاد هذا السجل من الفحص بناءً على اختيارك.",
    hold: "تم العثور على تشابه اسمي — بانتظار تأكيد الهوية الوطنية بشرياً.",
    flagged: "تم رصد ارتباط بين السجلات أو مؤشر يتطلب المراجعة هنا.",
    clean: "لم يُعثر على أي ارتباط خطر في السجلات المفحوصة.",
  },
  hi: {
    skippedRestricted: "प्रतिबंधित पहुंच या नीति के अनुसार इस रजिस्ट्री को छोड़ा गया।",
    skippedExcluded: "आपके चयन के कारण इस जांच से बाहर रखा गया।",
    hold: "संभावित नाम मिलान मिला — मानव NID सत्यापन की प्रतीक्षा है।",
    flagged: "क्रॉस-रजिस्ट्री संबंध या विसंगति संकेत यहां पुष्ट हुआ है।",
    clean: "जांचे गए रजिस्ट्री रिकॉर्ड में कोई संदिग्ध लिंक नहीं मिला।",
  },
  zh: {
    skippedRestricted: "权限受限或按策略已跳过该注册库核验。",
    skippedExcluded: "已根据您的设置从本次核验中排除。",
    hold: "发现近似姓名线索 — 等待人工核对身份证 NID。",
    flagged: "在此注册库中发现跨库关联或异常风险信号。",
    clean: "在已核验的注册库记录中未发现异常关联。",
  },
  ja: {
    skippedRestricted: "アクセス制限または選択設定によりこの台帳はスキップされました。",
    skippedExcluded: "選択設定により今回の照合対象から除外されました。",
    hold: "類似氏名を検出 — 担当者による NID 本人確認待ちです。",
    flagged: "この台帳で横断関連リンクまたは異常シグナルが確認されました。",
    clean: "照合した台帳記録内でリスク関連は検出されませんでした。",
  },
};

export function getLocalizedDbCardFinding(
  card: DatabaseVerificationCard,
  lang: Language = "en"
): string {
  if (lang === "bn") {
    return card.simple_finding_bn || card.simple_finding_en || card.finding_summary;
  }
  if (lang === "en") {
    return card.simple_finding_en || card.finding_summary;
  }
  const dbMeta = getDatabaseDisplayMeta(card.db_code || card.db_id, lang);
  const f = DB_FINDING_BY_STATUS_9L[lang] || DB_FINDING_BY_STATUS_9L.en;
  if (card.status === "restricted_avoided") {
    return card.access_tier === "restricted" ? f.skippedRestricted : f.skippedExcluded;
  }
  const count = card.matched_record_ids?.length || 0;
  const suffix = count > 0 ? ` (${count})` : "";
  if (card.status === "identity_hold") return `${f.hold}${suffix}`;
  if (card.status === "anomaly_detected") return `${f.flagged}${suffix}`;
  return `${dbMeta.label}: ${f.clean}`;
}

export function getNodeBadgePrefixes(lang: Language = "en"): {
  reg: string;
  deceased: string;
} {
  const map: Record<Language, { reg: string; deceased: string }> = {
    bn: { reg: "নিবন্ধন", deceased: "BDRIS মৃত" },
    en: { reg: "Reg", deceased: "BDRIS Deceased" },
    es: { reg: "Reg", deceased: "BDRIS Fallecido" },
    fr: { reg: "Enreg.", deceased: "BDRIS Décédé" },
    de: { reg: "Reg.", deceased: "BDRIS Verstorben" },
    ar: { reg: "سجل", deceased: "متوفى BDRIS" },
    hi: { reg: "पंजीकरण", deceased: "BDRIS मृत" },
    zh: { reg: "注册号", deceased: "BDRIS 已故" },
    ja: { reg: "登録番号", deceased: "BDRIS 故人" },
  };
  return map[lang] || map.en;
}
