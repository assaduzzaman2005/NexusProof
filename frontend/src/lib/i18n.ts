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
    accentHex: "#1E293B",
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
    tone: "bg-[#EEECE6] text-[#5C564E] border-[#D9D4CA]",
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
};
