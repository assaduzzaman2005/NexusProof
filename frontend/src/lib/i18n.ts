export type Language = "bn" | "en" | "ar" | "es" | "fr" | "de" | "hi" | "zh" | "ja";

export interface LanguageOption {
  code: Language;
  name: string;
  nativeName: string;
  flag: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: "bn", name: "Bengali", nativeName: "বাংলা", flag: "🇧🇩" },
  { code: "en", name: "English", nativeName: "English", flag: "🇬🇧" },
  { code: "ar", name: "Arabic", nativeName: "العربية", flag: "🇸🇦" },
  { code: "es", name: "Spanish", nativeName: "Español", flag: "🇪🇸" },
  { code: "fr", name: "French", nativeName: "Français", flag: "🇫🇷" },
  { code: "de", name: "German", nativeName: "Deutsch", flag: "🇩🇪" },
  { code: "hi", name: "Hindi", nativeName: "हिन्दी", flag: "🇮🇳" },
  { code: "zh", name: "Chinese", nativeName: "中文", flag: "🇨🇳" },
  { code: "ja", name: "Japanese", nativeName: "日本語", flag: "🇯🇵" },
];

export const LOCALE_BY_LANG: Record<Language, string> = {
  bn: "bn-BD",
  en: "en-US",
  ar: "ar-SA",
  es: "es-ES",
  fr: "fr-FR",
  de: "de-DE",
  hi: "hi-IN",
  zh: "zh-CN",
  ja: "ja-JP",
};

export interface DatabaseOption {
  dbCode: string;
  shortCode: string;
  shortCodeBn: string;
  labelEn: string;
  labelBn: string;
  descEn: string;
  descBn: string;
  tier: "public" | "authorized" | "restricted";
  accentHex: string;
}

export const ALL_DATABASE_OPTIONS: DatabaseOption[] = [
  {
    dbCode: "BPPA_EGP",
    shortCode: "Procurement",
    shortCodeBn: "দরপত্র",
    labelEn: "Public Procurement & e-Tenders",
    labelBn: "সরকারি ক্রয় ও দরপত্র পোর্টাল",
    descEn: "Contract awards, NOA & tender disclosures",
    descBn: "দরপত্র, চুক্তিমূল্য ও মূল্যায়ন কমিটি রেকর্ড",
    tier: "public",
    accentHex: "#2B59E8",
  },
  {
    dbCode: "RJSC_FORM12",
    shortCode: "Corporate",
    shortCodeBn: "কোম্পানি (RJSC)",
    labelEn: "Corporate Ownership & Directors",
    labelBn: "কোম্পানি মালিকানা ও পরিচালক (RJSC)",
    descEn: "Beneficial owners, Form-12 & shareholdings",
    descBn: "শেয়ার মালিকানা, পরিচালক ও বাণিজ্য সনদ",
    tier: "public",
    accentHex: "#6D28D9",
  },
  {
    dbCode: "MOPA_CAG_ACC",
    shortCode: "Oversight",
    shortCodeBn: "তদারকি ও অডিট",
    labelEn: "Public Officials & Audit Oversight",
    labelBn: "সরকারি কর্মকর্তা ও অডিট তদারকি",
    descEn: "Service postings, assets & audit memos",
    descBn: "কর্মকর্তার পদায়ন ও নিরীক্ষা প্রতিবেদন",
    tier: "authorized",
    accentHex: "#0F766E",
  },
  {
    dbCode: "EC_NID_BDRIS",
    shortCode: "Identity",
    shortCodeBn: "পরিচয় (NID)",
    labelEn: "National ID, Passport & Vital Status",
    labelBn: "জাতীয় পরিচয়পত্র, পাসপোর্ট ও জন্ম-মৃত্যু",
    descEn: "Civil identity, family lineage & vital dates",
    descBn: "পরিচয় যাচাই, পারিবারিক সূত্র ও জন্ম-মৃত্যু",
    tier: "restricted",
    accentHex: "#059669",
  },
  {
    dbCode: "NBR_ETIN_DLRMS",
    shortCode: "Tax & Land",
    shortCodeBn: "টিন ও ভূমি",
    labelEn: "Taxpayer Registry & Land Records",
    labelBn: "আয়কর (e-TIN) ও ভূমি রেকর্ড",
    descEn: "Tax IDs, filings & registered property",
    descBn: "করদাতা শনাক্তকরণ ও নিবন্ধিত সম্পত্তি ঠিকানা",
    tier: "restricted",
    accentHex: "#C68B1C",
  },
  {
    dbCode: "BFIU_IBAS_BANK",
    shortCode: "Financial",
    shortCodeBn: "ব্যাংক প্রবাহ",
    labelEn: "Bank Settlements & Financial Flows",
    labelBn: "ব্যাংক লেনদেন ও অর্থ প্রবাহ (BFIU)",
    descEn: "RTGS/SWIFT/treasury clearing & nominees",
    descBn: "ব্যাংক স্থানান্তর, নমিনি ও চক্রাকার লুপ",
    tier: "restricted",
    accentHex: "#B91C1C",
  },
];

const DB_I18N: Record<
  Language,
  Record<string, { shortCode: string; label: string; desc: string }>
> = {
  bn: {
    BPPA_EGP: { shortCode: "দরপত্র", label: "সরকারি ক্রয় ও দরপত্র পোর্টাল", desc: "দরপত্র, চুক্তিমূল্য ও মূল্যায়ন কমিটি রেকর্ড" },
    RJSC_FORM12: { shortCode: "কোম্পানি (RJSC)", label: "কোম্পানি মালিকানা ও পরিচালক (RJSC)", desc: "শেয়ার মালিকানা, পরিচালক ও বাণিজ্য সনদ" },
    MOPA_CAG_ACC: { shortCode: "তদারকি ও অডিট", label: "সরকারি কর্মকর্তা ও অডিট তদারকি", desc: "কর্মকর্তার পদায়ন ও নিরীক্ষা প্রতিবেদন" },
    EC_NID_BDRIS: { shortCode: "পরিচয় (NID)", label: "জাতীয় পরিচয়পত্র, পাসপোর্ট ও জন্ম-মৃত্যু", desc: "পরিচয় যাচাই, পারিবারিক সূত্র ও জন্ম-মৃত্যু" },
    NBR_ETIN_DLRMS: { shortCode: "টিন ও ভূমি", label: "আয়কর (e-TIN) ও ভূমি রেকর্ড", desc: "করদাতা শনাক্তকরণ ও নিবন্ধিত সম্পত্তি ঠিকানা" },
    BFIU_IBAS_BANK: { shortCode: "ব্যাংক প্রবাহ", label: "ব্যাংক লেনদেন ও অর্থ প্রবাহ (BFIU)", desc: "ব্যাংক স্থানান্তর, নমিনি ও চক্রাকার লুপ" },
  },
  en: {
    BPPA_EGP: { shortCode: "Procurement", label: "Public Procurement & e-Tenders", desc: "Contract awards, NOA & tender disclosures" },
    RJSC_FORM12: { shortCode: "Corporate", label: "Corporate Ownership & Directors", desc: "Beneficial owners, Form-12 & shareholdings" },
    MOPA_CAG_ACC: { shortCode: "Oversight", label: "Public Officials & Audit Oversight", desc: "Service postings, assets & audit memos" },
    EC_NID_BDRIS: { shortCode: "Identity", label: "National ID, Passport & Vital Status", desc: "Civil identity, family lineage & vital dates" },
    NBR_ETIN_DLRMS: { shortCode: "Tax & Land", label: "Taxpayer Registry & Land Records", desc: "Tax IDs, filings & registered property" },
    BFIU_IBAS_BANK: { shortCode: "Financial", label: "Bank Settlements & Financial Flows", desc: "RTGS/SWIFT/treasury clearing & nominees" },
  },
  es: {
    BPPA_EGP: { shortCode: "Licitaciones", label: "Contratación Pública y e-Tenders", desc: "Adjudicaciones, NOA y licitaciones" },
    RJSC_FORM12: { shortCode: "Empresas", label: "Propiedad Corporativa y Directores", desc: "Beneficiarios finales y participaciones" },
    MOPA_CAG_ACC: { shortCode: "Supervisión", label: "Funcionarios y Auditoría Pública", desc: "Cargos públicos, activos e informes" },
    EC_NID_BDRIS: { shortCode: "Identidad", label: "ID Nacional, Pasaporte y Registro Civil", desc: "Identidad civil, linaje familiar y fechas vitales" },
    NBR_ETIN_DLRMS: { shortCode: "Impuestos", label: "Registro Fiscal y Tierras", desc: "IDs fiscales, declaraciones y propiedades" },
    BFIU_IBAS_BANK: { shortCode: "Finanzas", label: "Liquidaciones Bancarias y Flujos", desc: "Giros RTGS/SWIFT y cuentas beneficiarias" },
  },
  fr: {
    BPPA_EGP: { shortCode: "Marchés", label: "Marchés Publics et Appels d'Offres", desc: "Attributions de marchés et avis" },
    RJSC_FORM12: { shortCode: "Sociétés", label: "Actionnariat et Dirigeants", desc: "Bénéficiaires effectifs et statuts" },
    MOPA_CAG_ACC: { shortCode: "Audit", label: "Agents Publics et Contrôle d'Audit", desc: "Affectations, patrimoine et audits" },
    EC_NID_BDRIS: { shortCode: "Identité", label: "Identité Nationale et État Civil", desc: "État civil, filiation et dates vitales" },
    NBR_ETIN_DLRMS: { shortCode: "Impôts", label: "Registre Fiscal et Foncier", desc: "Identifiants fiscaux et biens enregistrés" },
    BFIU_IBAS_BANK: { shortCode: "Finances", label: "Flux Bancaires et Règlements", desc: "Virements RTGS/SWIFT et mandataires" },
  },
  de: {
    BPPA_EGP: { shortCode: "Vergabe", label: "Öffentliche Beschaffung & Ausschreibung", desc: "Auftragsvergaben und Ausschreibungen" },
    RJSC_FORM12: { shortCode: "Firmen", label: "Unternehmensbesitz & Direktoren", desc: "Wirtschaftliche Eigentümer und Anteile" },
    MOPA_CAG_ACC: { shortCode: "Aufsicht", label: "Amtsträger & Rechnungsprüfung", desc: "Dienstposten, Vermögen und Prüfberichte" },
    EC_NID_BDRIS: { shortCode: "Identität", label: "Personalausweis & Personenstand", desc: "Bürgeridentität, Familie und Lebensdaten" },
    NBR_ETIN_DLRMS: { shortCode: "Steuern", label: "Steuer- & Grundbuchregister", desc: "Steuer-IDs, Erklärungen und Immobilien" },
    BFIU_IBAS_BANK: { shortCode: "Finanzen", label: "Bankzahlungen & Finanzflüsse", desc: "RTGS/SWIFT-Clearing und Treuhänder" },
  },
  ar: {
    BPPA_EGP: { shortCode: "المشتريات", label: "المشتريات الحكومية والمناقصات", desc: "ترسية العقود وإفصاحات العطاءات" },
    RJSC_FORM12: { shortCode: "الشركات", label: "ملكية الشركات والمديرين", desc: "الملاك المستفيدون والأسهم والسجلات" },
    MOPA_CAG_ACC: { shortCode: "الرقابة", label: "المسؤولون والرقابة والتدقيق", desc: "التعيينات الوظيفية والأصول وتقارير التدقيق" },
    EC_NID_BDRIS: { shortCode: "الهوية", label: "الهوية الوطنية والجوازات والحالة المدنية", desc: "الهوية المدنية والروابط العائلية والوفيات" },
    NBR_ETIN_DLRMS: { shortCode: "الضرائب", label: "سجل الضرائب والأراضي", desc: "المعرفات الضريبية والممتلكات المسجلة" },
    BFIU_IBAS_BANK: { shortCode: "البنوك", label: "التسويات البنكية والتدفقات المالية", desc: "حوالات RTGS/SWIFT والمستفيدون" },
  },
  hi: {
    BPPA_EGP: { shortCode: "खरीद", label: "सार्वजनिक खरीद और ई-निविदा", desc: "अनुबंध पुरस्कार, NOA और निविदा विवरण" },
    RJSC_FORM12: { shortCode: "कॉर्पोरेट", label: "कंपनी स्वामित्व और निदेशक", desc: "लाभकारी स्वामी, फॉर्म-12 और शेयरधारिता" },
    MOPA_CAG_ACC: { shortCode: "निगरानी", label: "लोक सेवक और ऑडिट निगरानी", desc: "सेवा पदस्थापना, संपत्ति और ऑडिट नोट" },
    EC_NID_BDRIS: { shortCode: "पहचान", label: "राष्ट्रीय आईडी, पासपोर्ट और जन्म-मृत्यु", desc: "नागरिक पहचान, पारिवारिक संबंध और स्थिति" },
    NBR_ETIN_DLRMS: { shortCode: "कर और भूमि", label: "करदाता रजिस्ट्री और भूमि रिकॉर्ड", desc: "टैक्स आईडी, फाइलिंग और पंजीकृत संपत्ति" },
    BFIU_IBAS_BANK: { shortCode: "वित्तीय", label: "बैंक निपटान और वित्तीय प्रवाह", desc: "RTGS/SWIFT क्लियरिंग और नामांकित व्यक्ति" },
  },
  zh: {
    BPPA_EGP: { shortCode: "招标采购", label: "政府采购与电子招投标", desc: "中标授标、中标通知及采购披露" },
    RJSC_FORM12: { shortCode: "企业股权", label: "企业所有权与董事名录", desc: "实益拥有人、股权及董监高备案" },
    MOPA_CAG_ACC: { shortCode: "审计监管", label: "公职人员与审计监察", desc: "任职履历、资产申报与审计备忘" },
    EC_NID_BDRIS: { shortCode: "身份户籍", label: "国民身份、护照及生命登记", desc: "公民身份、直系亲属与生死记录" },
    NBR_ETIN_DLRMS: { shortCode: "税务房产", label: "税务登记与土地不动产", desc: "税号、纳税申报及登记房产地址" },
    BFIU_IBAS_BANK: { shortCode: "银行资金", label: "银行清算与资金流向", desc: "RTGS/SWIFT 资金清算与代持账户" },
  },
  ja: {
    BPPA_EGP: { shortCode: "調達", label: "公共調達・電子入札ポータル", desc: "契約授与、落札通知、入札開示" },
    RJSC_FORM12: { shortCode: "法人登記", label: "企業所有権・取締役登記", desc: "実質的支配者、株式保有状況" },
    MOPA_CAG_ACC: { shortCode: "監査監視", label: "公務員・会計監査監督", desc: "人事配置、資産、監査報告書" },
    EC_NID_BDRIS: { shortCode: "本人確認", label: "国民ID・旅券・戸籍台帳", desc: "市民身分、親族関係、生死登録" },
    NBR_ETIN_DLRMS: { shortCode: "税務不動産", label: "納税者台帳・登記簿", desc: "納税者ID、申告、登録不動産" },
    BFIU_IBAS_BANK: { shortCode: "銀行決済", label: "銀行決済・資金フロー", desc: "RTGS/SWIFT決済および名義人" },
  },
};

export function getDatabaseDisplayMeta(
  dbCode: string,
  lang: Language
): { shortCode: string; label: string; desc: string } {
  return DB_I18N[lang]?.[dbCode] || DB_I18N.en[dbCode] || { shortCode: dbCode, label: dbCode, desc: "" };
}

export const PATTERN_LABELS: Record<string, { en: string; bn: string; tone: string }> = {
  conflict_of_interest: {
    en: "Conflict Link",
    bn: "স্বার্থের সংঘাত",
    tone: "bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]",
  },
  one_way_payment_flow: {
    en: "One-Way Payment Flow",
    bn: "একমুখী অর্থ প্রবাহ",
    tone: "bg-[#FDF8EE] text-[#9A670D] border-[#F3D89B]",
  },
  circular_fund_flow: {
    en: "Circular Money Flow",
    bn: "চক্রাকার অর্থ প্রবাহ",
    tone: "bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]",
  },
  identity_hold: {
    en: "Identity Check Needed",
    bn: "পরিচয় যাচাই বাকি",
    tone: "bg-[#FDF8EE] text-[#9A670D] border-[#F3D89B]",
  },
  vital_status_anomaly: {
    en: "Post-Death Filing",
    bn: "মৃত্যু-পরবর্তী ফাইলিং",
    tone: "bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]",
  },
  soft_clue_only: {
    en: "Soft Clue Only",
    bn: "প্রাথমিক সূত্র মাত্র",
    tone: "bg-[#E8EDF8] text-[#4A5578] border-[#CBD4E8]",
  },
  partial_restricted_coverage: {
    en: "Custom DB Scope",
    bn: "কাস্টম ডেটাবেস স্কোপ",
    tone: "bg-[#F5F3FF] text-[#5B21B6] border-[#DDD6FE]",
  },
  clean_record: {
    en: "Clean Record",
    bn: "স্বাভাবিক রেকর্ড",
    tone: "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]",
  },
  benign_refund_verified: {
    en: "Verified Benign Refund",
    bn: "বৈধ রিফান্ড প্রমাণিত",
    tone: "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]",
  },
};

const PATTERN_LABELS_9L: Record<Language, Record<string, string>> = {
  bn: {
    conflict_of_interest: "স্বার্থের সংঘাত",
    one_way_payment_flow: "একমুখী অর্থ প্রবাহ",
    circular_fund_flow: "চক্রাকার অর্থ প্রবাহ",
    identity_hold: "পরিচয় যাচাই বাকি",
    vital_status_anomaly: "মৃত্যু-পরবর্তী ফাইলিং",
    soft_clue_only: "প্রাথমিক সূত্র মাত্র",
    partial_restricted_coverage: "কাস্টম ডেটাবেস স্কোপ",
    clean_record: "স্বাভাবিক রেকর্ড",
  },
  en: {
    conflict_of_interest: "Conflict Link",
    one_way_payment_flow: "One-Way Payment Flow",
    circular_fund_flow: "Circular Money Flow",
    identity_hold: "Identity Check Needed",
    vital_status_anomaly: "Post-Death Filing",
    soft_clue_only: "Soft Clue Only",
    partial_restricted_coverage: "Custom DB Scope",
    clean_record: "Clean Record",
  },
  es: {
    conflict_of_interest: "Conflicto de Interés",
    one_way_payment_flow: "Flujo Unidireccional",
    circular_fund_flow: "Flujo Circular",
    identity_hold: "Verificar Identidad",
    vital_status_anomaly: "Registro Post-Fallecimiento",
    soft_clue_only: "Solo Indicio Suave",
    partial_restricted_coverage: "Alcance Personalizado",
    clean_record: "Registro Limpio",
  },
  fr: {
    conflict_of_interest: "Conflit d'Intérêts",
    one_way_payment_flow: "Flux Unidirectionnel",
    circular_fund_flow: "Flux Circulaire",
    identity_hold: "Vérification d'Identité",
    vital_status_anomaly: "Déclaration Post-Décès",
    soft_clue_only: "Indice Faible Uniquement",
    partial_restricted_coverage: "Périmètre Personnalisé",
    clean_record: "Dossier Conforme",
  },
  de: {
    conflict_of_interest: "Interessenkonflikt",
    one_way_payment_flow: "Einseitiger Geldfluss",
    circular_fund_flow: "Zirkulärer Geldkreislauf",
    identity_hold: "Identitätsprüfung Nötig",
    vital_status_anomaly: "Post-Mortem-Meldung",
    soft_clue_only: "Nur Schwacher Hinweis",
    partial_restricted_coverage: "Benutzerdefinierter Bereich",
    clean_record: "Sauberer Datensatz",
  },
  ar: {
    conflict_of_interest: "تعارض مصالح",
    one_way_payment_flow: "تدفق مالي أحادي",
    circular_fund_flow: "تدفق مالي دائري",
    identity_hold: "مطلوب تأكيد الهوية",
    vital_status_anomaly: "معاملة بعد الوفاة",
    soft_clue_only: "قرينة أولية فقط",
    partial_restricted_coverage: "نطاق قواعد بيانات مخصص",
    clean_record: "سجل نظيف",
  },
  hi: {
    conflict_of_interest: "हितों का टकराव",
    one_way_payment_flow: "एकतरफ़ा भुगतान प्रवाह",
    circular_fund_flow: "चक्रीय धन प्रवाह",
    identity_hold: "पहचान जांच आवश्यक",
    vital_status_anomaly: "मृत्यु के बाद फाइलिंग",
    soft_clue_only: "केवल प्रारंभिक संकेत",
    partial_restricted_coverage: "कस्टम डेटाबेस दायरा",
    clean_record: "स्वच्छ रिकॉर्ड",
  },
  zh: {
    conflict_of_interest: "利益冲突关联",
    one_way_payment_flow: "单向资金流向",
    circular_fund_flow: "循环资金回流",
    identity_hold: "需人工身份核验",
    vital_status_anomaly: "身故后异常申报",
    soft_clue_only: "仅弱关联线索",
    partial_restricted_coverage: "自定义核查范围",
    clean_record: "正常无风险记录",
  },
  ja: {
    conflict_of_interest: "利益相反リンク",
    one_way_payment_flow: "一方向資金フロー",
    circular_fund_flow: "循環資金フロー",
    identity_hold: "本人確認が必要",
    vital_status_anomaly: "死亡後異常登記",
    soft_clue_only: "参考手がかりのみ",
    partial_restricted_coverage: "カスタム照合範囲",
    clean_record: "正常レコード",
  },
};

export function getPatternLabelText(tag: string, lang: Language): string {
  return PATTERN_LABELS_9L[lang]?.[tag] || PATTERN_LABELS[tag]?.en || tag;
}
