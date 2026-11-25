import { getDatabaseDisplayMeta, type Language } from "./i18n";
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
  return map[nodeType] || nodeType;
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
