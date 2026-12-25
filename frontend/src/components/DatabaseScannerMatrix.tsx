"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Clock3,
  Cpu,
  Fingerprint,
  Globe2,
  Landmark,
  Loader2,
  Lock,
  Receipt,
  Scale,
  ShieldCheck,
  Ship,
  Wallet,
} from "lucide-react";

import { getDatabaseDisplayMeta, type Language } from "@/lib/i18n";
import { getLocalizedDbCardFinding, getLocalizedDbCardStatus } from "@/lib/plainLanguage";
import { UI_TRANSLATIONS } from "@/lib/translations";
import type { DatabaseVerificationCard } from "@/lib/types";
import {
  EXTENDED_DB_DISPLAY_I18N,
  getUpgradeText,
  type SchemaProfile,
} from "@/lib/upgradeI18n";
import { springSnappy } from "./MotionPrimitives";
import { Tilt3D } from "./Fx";

interface DatabaseScannerMatrixProps {
  mode: "scanning" | "completed";
  activeIndex?: number;
  cards: DatabaseVerificationCard[];
  extendedCards?: DatabaseVerificationCard[];
  lang?: Language;
  excludedDbs?: string[];
  schemaProfile?: SchemaProfile;
  zeroCopyTokenized?: boolean;
  onToggleSchemaProfile?: () => void;
}

const DEFAULT_CARDS: DatabaseVerificationCard[] = [
  {
    db_id: "DB-01",
    db_code: "BPPA_EGP",
    db_title: "Public Procurement & Tenders",
    clean_title: "Public Procurement & Tenders",
    clean_title_bn: "সরকারি ক্রয় ও e-GP দরপত্র",
    global_title_en: "OCDS Public Contracting & e-Tenders",
    portal_name: "BPPA / CPTU e-GP",
    global_portal_name: "OCDS-1.1 • Open Contracting",
    canonical_standard: "OCDS-1.1",
    zero_copy_token: "SHA-256:a8f5e1…9c2a",
    access_tier: "public",
    csv_file: "",
    domain_color: "#2563EB",
    scan_ticker: "Checking tender awards and evaluation records...",
    status: "verified_clean",
    badge_text: "Clear — No Risk Matched",
    direct_status_en: "Clear — No Risk Matched",
    direct_status_bn: "স্বাভাবিক — ঝুঁকির মিল নেই",
    simple_finding_en: "Checking contract awards and bidding committee records.",
    simple_finding_bn: "দরপত্র ও মূল্যায়ন কমিটির তথ্য যাচাই করা হচ্ছে।",
    data_retrieved_en: "Tender NOA & TEC roster",
    data_retrieved_bn: "দরপত্র ও মূল্যায়ন তথ্য",
    matched_record_ids: [],
    matched_attributes_count: 3,
    match_confidence_pct: 99,
    finding_summary: "Checking procurement tender records.",
  },
  {
    db_id: "DB-02",
    db_code: "RJSC_FORM12",
    db_title: "Company Ownership & Directors",
    clean_title: "Company Ownership & Directors",
    clean_title_bn: "কোম্পানি মালিকানা ও পরিচালক (RJSC)",
    global_title_en: "BODS Beneficial Ownership & Corporate",
    portal_name: "RJSC Form-12 & Schedule X",
    global_portal_name: "BODS-0.4 • OpenOwnership",
    canonical_standard: "BODS-0.4",
    zero_copy_token: "SHA-256:4d91b0…7f18",
    access_tier: "public",
    csv_file: "",
    domain_color: "#7C3AED",
    scan_ticker: "Checking registered owners and company directors...",
    status: "verified_clean",
    badge_text: "Clear — No Risk Matched",
    direct_status_en: "Clear — No Risk Matched",
    direct_status_bn: "স্বাভাবিক — ঝুঁকির মিল নেই",
    simple_finding_en: "Checking corporate ownership and director filings.",
    simple_finding_bn: "কোম্পানির মালিকানা ও পরিচালকের তথ্য যাচাই করা হচ্ছে।",
    data_retrieved_en: "Form-12 directors & shares",
    data_retrieved_bn: "পরিচালক ও শেয়ার তথ্য",
    matched_record_ids: [],
    matched_attributes_count: 3,
    match_confidence_pct: 98,
    finding_summary: "Checking corporate registry filings.",
  },
  {
    db_id: "DB-03",
    db_code: "EC_NID_BDRIS",
    db_title: "National ID, Passport & Vital Records",
    clean_title: "National ID, Passport & Vital Records",
    clean_title_bn: "জাতীয় পরিচয়পত্র, পাসপোর্ট ও BDRIS",
    global_title_en: "Civil Identity, Vital & Kinship Graph",
    portal_name: "EC NID + DIP + BDRIS",
    global_portal_name: "FtM-Civil • Vital Gateway",
    canonical_standard: "FtM-Civil",
    zero_copy_token: "SHA-256:c307a4…1e90",
    access_tier: "restricted",
    csv_file: "",
    domain_color: "#0D9488",
    scan_ticker: "Checking verified NID and family lineage...",
    status: "verified_clean",
    badge_text: "Clear — No Risk Matched",
    direct_status_en: "Clear — No Risk Matched",
    direct_status_bn: "স্বাভাবিক — ঝুঁকির মিল নেই",
    simple_finding_en: "Checking identity, passport, and vital status records.",
    simple_finding_bn: "NID, পাসপোর্ট ও জন্ম-মৃত্যু তথ্য যাচাই করা হচ্ছে।",
    data_retrieved_en: "NID & vital status records",
    data_retrieved_bn: "NID ও জন্ম-মৃত্যু রেকর্ড",
    matched_record_ids: [],
    matched_attributes_count: 3,
    match_confidence_pct: 100,
    finding_summary: "Checking identity records.",
  },
  {
    db_id: "DB-04",
    db_code: "NBR_ETIN_DLRMS",
    db_title: "Taxpayer e-TIN & Land Records",
    clean_title: "Taxpayer e-TIN & Land Records",
    clean_title_bn: "আয়কর (e-TIN) ও ভূমি রেকর্ড",
    global_title_en: "Taxpayer TIN & ISO-19152 Land Cadastre",
    portal_name: "NBR iVAS + DLRMS Land",
    global_portal_name: "OECD-TIN • Land Cadastre",
    canonical_standard: "OECD-TIN",
    zero_copy_token: "SHA-256:88f2d9…4b03",
    access_tier: "restricted",
    csv_file: "",
    domain_color: "#D97706",
    scan_ticker: "Checking taxpayer records and registered addresses...",
    status: "verified_clean",
    badge_text: "Clear — No Risk Matched",
    direct_status_en: "Clear — No Risk Matched",
    direct_status_bn: "স্বাভাবিক — ঝুঁকির মিল নেই",
    simple_finding_en: "Checking e-TIN tax records and registered property holdings.",
    simple_finding_bn: "আয়কর (e-TIN) ও ভূমি রেকর্ড যাচাই করা হচ্ছে।",
    data_retrieved_en: "e-TIN & land address index",
    data_retrieved_bn: "e-TIN ও ভূমি ঠিকানা তথ্য",
    matched_record_ids: [],
    matched_attributes_count: 3,
    match_confidence_pct: 96,
    finding_summary: "Checking tax and land registry.",
  },
  {
    db_id: "DB-05",
    db_code: "BFIU_IBAS_BANK",
    db_title: "Bank Transfers & Financial Flow",
    clean_title: "Bank Transfers & Financial Flow",
    clean_title_bn: "ব্যাংক লেনদেন ও অর্থ প্রবাহ (BFIU)",
    global_title_en: "ISO 20022 Settlement & goAML Clearing",
    portal_name: "BFIU goAML + iBAS++",
    global_portal_name: "ISO-20022 • camt.053 / goAML",
    canonical_standard: "ISO-20022",
    zero_copy_token: "SHA-256:19b4c2…6d55",
    access_tier: "restricted",
    csv_file: "",
    domain_color: "#E11D48",
    scan_ticker: "Tracing bank settlement and outgoing transfer loops...",
    status: "verified_clean",
    badge_text: "Clear — No Risk Matched",
    direct_status_en: "Clear — No Risk Matched",
    direct_status_bn: "স্বাভাবিক — ঝুঁকির মিল নেই",
    simple_finding_en: "Tracing bank payments and account-to-account money flows.",
    simple_finding_bn: "ব্যাংক লেনদেন ও অর্থ প্রবাহ যাচাই করা হচ্ছে।",
    data_retrieved_en: "RTGS/BEFTN clearing ledger",
    data_retrieved_bn: "RTGS/BEFTN ব্যাংক লেজার",
    matched_record_ids: [],
    matched_attributes_count: 3,
    match_confidence_pct: 99,
    finding_summary: "Checking bank settlement records.",
  },
  {
    db_id: "DB-06",
    db_code: "MOPA_CAG_ACC",
    db_title: "Public Officials & Audit Oversight",
    clean_title: "Public Officials & Audit Oversight",
    clean_title_bn: "সরকারি কর্মকর্তা ও অডিট তদারকি",
    global_title_en: "Supreme Audit & Civil Service PEP Ledger",
    portal_name: "MoPA GEMS + CAG + ACC",
    global_portal_name: "INTOSAI-PEP • Oversight",
    canonical_standard: "INTOSAI-PEP",
    zero_copy_token: "SHA-256:72e9a1…3c11",
    access_tier: "authorized",
    csv_file: "",
    domain_color: "#4F46E5",
    scan_ticker: "Checking official postings and audit notes...",
    status: "verified_clean",
    badge_text: "Clear — No Risk Matched",
    direct_status_en: "Clear — No Risk Matched",
    direct_status_bn: "স্বাভাবিক — ঝুঁকির মিল নেই",
    simple_finding_en: "Checking government officer postings and oversight notes.",
    simple_finding_bn: "সরকারি কর্মকর্তা পদায়ন ও নিরীক্ষা নোট যাচাই করা হচ্ছে।",
    data_retrieved_en: "Posting & CAG audit memos",
    data_retrieved_bn: "পদায়ন ও CAG নিরীক্ষা তথ্য",
    matched_record_ids: [],
    matched_attributes_count: 3,
    match_confidence_pct: 97,
    finding_summary: "Checking public oversight records.",
  },
];

function getDbIcon(dbCode: string) {
  switch (dbCode) {
    case "BPPA_EGP":
      return Landmark;
    case "RJSC_FORM12":
      return Building2;
    case "EC_NID_BDRIS":
      return Fingerprint;
    case "NBR_ETIN_DLRMS":
      return Receipt;
    case "BFIU_IBAS_BANK":
      return Wallet;
    case "CUSTOMS_ASYCUDA":
      return Ship;
    case "GLOBAL_SANCTIONS_BODS":
      return Globe2;
    case "CIB_JUDICIAL_LITIGATION":
      return Scale;
    case "DIGITAL_FOOTPRINT_OC4IDS":
      return Cpu;
    default:
      return ShieldCheck;
  }
}

export function DatabaseScannerMatrix({
  mode,
  activeIndex = 0,
  cards,
  extendedCards = [],
  lang = "en",
  excludedDbs = [],
  schemaProfile = "global_standards",
  zeroCopyTokenized = true,
  onToggleSchemaProfile,
}: DatabaseScannerMatrixProps) {
  const t = UI_TRANSLATIONS[lang] || UI_TRANSLATIONS.en;
  const u = getUpgradeText(lang);
  const [activeLayer, setActiveLayer] = useState<"core" | "extended">("core");

  const coreCards = cards.length === 6 ? cards : DEFAULT_CARDS;
  const hasExtended = extendedCards.length > 0;
  const displayCards =
    mode === "completed" && activeLayer === "extended" && hasExtended
      ? extendedCards
      : coreCards;

  const excludedSet = new Set(excludedDbs.map((d) => d.toUpperCase()));
  const extFlaggedCount = extendedCards.filter(
    (c) => c.status === "anomaly_detected" || c.status === "identity_hold"
  ).length;

  return (
    <div className="space-y-3.5">
      {/* Smart Slot Layer Switcher: Core 6 vs Extended Global +4 */}
      {mode === "completed" && hasExtended && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-2xl border border-[#DCE3F1] bg-[#E8EDF8] p-1">
            {(
              [
                { id: "core" as const, label: u.coreRegistriesTab, alertCount: 0 },
                {
                  id: "extended" as const,
                  label: u.extendedRegistriesTab,
                  alertCount: extFlaggedCount,
                },
              ] as const
            ).map((tab) => {
              const active = activeLayer === tab.id;
              return (
                <motion.button
                  key={tab.id}
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.96 }}
                  transition={springSnappy}
                  onClick={() => setActiveLayer(tab.id)}
                  className="relative inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold cursor-pointer"
                >
                  {active && (
                    <motion.span
                      layoutId="db-matrix-layer-pill"
                      transition={springSnappy}
                      className="absolute inset-0 rounded-xl pill-active"
                    />
                  )}
                  <span
                    className={`relative z-10 inline-flex items-center gap-1.5 ${
                      active ? "text-white" : "text-[#4A5578] hover:text-[#0F1A3A]"
                    }`}
                  >
                    <span>{tab.label}</span>
                    {tab.alertCount > 0 && (
                      <span className="rounded-full bg-[#B91C1C] px-1.5 py-0 text-[10px] font-mono text-white">
                        {tab.alertCount}
                      </span>
                    )}
                  </span>
                </motion.button>
              );
            })}
          </div>

          {onToggleSchemaProfile ? (
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.96 }}
              transition={springSnappy}
              onClick={onToggleSchemaProfile}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE3F1] bg-white px-3 py-1.5 text-[11px] font-mono font-bold text-[#0F1A3A] hover:border-[#C68B1C] cursor-pointer shadow-2xs"
            >
              <Globe2 className="h-3.5 w-3.5 text-[#C68B1C]" />
              <span>
                {schemaProfile === "global_standards" ? u.profileGlobal : u.profileNational}
              </span>
            </motion.button>
          ) : (
            <span className="text-[11px] font-mono text-[#4A5578]">
              {schemaProfile === "global_standards" ? u.profileGlobal : u.profileNational}
            </span>
          )}
        </div>
      )}

      <div
        className={`grid grid-cols-1 md:grid-cols-2 ${
          displayCards.length === 4 ? "lg:grid-cols-2 xl:grid-cols-4" : "lg:grid-cols-3"
        } gap-4`}
      >
        {displayCards.map((card, idx) => {
          const Icon = getDbIcon(card.db_code);
          const isScanningThis = mode === "scanning" && idx === activeIndex;
          const isScannedDone = mode === "completed" || idx < activeIndex;

          const isSkipped =
            card.status === "restricted_avoided" ||
            excludedSet.has(card.db_code.toUpperCase());
          const isHold = card.status === "identity_hold" && !isSkipped;
          const isFlagged =
            (card.status === "anomaly_detected" || isHold) && !isSkipped;

          const extMeta = EXTENDED_DB_DISPLAY_I18N[card.db_code];
          const dbMeta = getDatabaseDisplayMeta(card.db_code, lang);
          const useGlobal = schemaProfile === "global_standards";

          const title = extMeta
            ? lang === "bn"
              ? useGlobal
                ? extMeta.bn.globalLabel
                : extMeta.bn.label
              : useGlobal
              ? extMeta.en.globalLabel
              : extMeta.en.label
            : useGlobal
            ? lang === "bn"
              ? card.global_title_bn || card.clean_title_bn || dbMeta.label
              : lang === "en"
              ? card.global_title_en || card.clean_title || card.db_title
              : `${card.canonical_standard || "OCDS"} • ${dbMeta.label}`
            : lang === "bn"
            ? card.clean_title_bn || card.clean_title || card.db_title
            : lang === "en"
            ? card.clean_title || card.db_title
            : dbMeta.label || card.clean_title || card.db_title;

          const portal = useGlobal
            ? card.global_portal_name || card.canonical_standard || card.portal_name || card.db_id
            : card.portal_name || card.db_id;

          const tier = card.access_tier || "public";
          const tierLabel =
            tier === "restricted"
              ? t.tierRestricted
              : tier === "authorized"
              ? t.tierAuthorized
              : t.tierPublic;
          const tierBadgeStyle =
            tier === "restricted"
              ? "bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]"
              : tier === "authorized"
              ? "bg-[#F0FDFA] text-[#115E59] border-[#99F6E4]"
              : "bg-[#E8EDF8] text-[#0F1A3A] border-[#CBD4E8]";

          const summaryText = extMeta
            ? lang === "bn"
              ? card.simple_finding_bn || extMeta.bn.desc
              : card.simple_finding_en || extMeta.en.desc
            : getLocalizedDbCardFinding(card, lang);

          let cardSurface = "bg-white border-[#DCE3F1]";
          let pillClass = "bg-[#E8EDF8] text-[#4A5578] border-[#CBD4E8]";
          let pillText = t.scanningQueued;

          const excludedFallback =
            tier === "restricted" ? t.dossierSegSkipped : t.dbExcludedStatus;

          if (isScanningThis) {
            cardSurface = isSkipped
              ? "bg-[#F5F8FE] border-[#CBD4E8] shadow-xs"
              : "bg-[#FDF8EE] border-[#D99B26]/60 shadow-sm";
            pillClass = isSkipped
              ? "bg-[#E8EDF8] text-[#4A5578] border-[#CBD4E8]"
              : "bg-[#13245F] text-white border-[#13245F]";
            pillText = isSkipped ? excludedFallback : t.scanningNow;
          } else if (isScannedDone) {
            pillText = extMeta
              ? lang === "bn"
                ? card.direct_status_bn || card.badge_text
                : card.direct_status_en || card.badge_text
              : getLocalizedDbCardStatus(card, lang);
            if (isSkipped) {
              cardSurface = "bg-[#F5F8FE] border-[#CBD4E8] border-dashed";
              pillClass = "bg-[#E8EDF8] text-[#4A5578] border-[#CBD4E8]";
            } else if (isHold) {
              cardSurface = "bg-[#FDF8EE]/80 border-[#F3D89B]";
              pillClass = "bg-[#FDF8EE] text-[#9A670D] border-[#F3D89B]";
            } else if (isFlagged) {
              cardSurface = "bg-[#FEF2F2]/65 border-[#FECACA]";
              pillClass = "bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]";
            } else {
              cardSurface = "bg-[#ECFDF5]/55 border-[#A7F3D0]";
              pillClass = "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]";
            }
          }

          const matchedCount = card.matched_record_ids?.length || 0;
          const dataRetrieved =
            lang === "bn"
              ? card.data_retrieved_bn || card.data_retrieved_en || ""
              : lang === "en"
              ? card.data_retrieved_en || ""
              : "";

          const psiToken = card.zero_copy_token || `SHA-256:${card.db_id.toLowerCase()}…e9a1`;

          return (
            <Tilt3D key={`${activeLayer}-${card.db_id}`} className="h-full rounded-2xl" max={4} lift={8}>
            <motion.div
              initial={{ opacity: 0, y: 26, rotateX: 12 }}
              animate={{ opacity: 1, y: 0, rotateX: 0 }}
              transition={{ duration: 0.65, delay: idx * 0.07, ease: [0.16, 1, 0.3, 1] }}
              style={{ transformPerspective: 1000 }}
              className={`group relative overflow-hidden h-full rounded-2xl border p-4 sm:p-5 transition-shadow duration-300 hover:shadow-[0_22px_44px_-22px_rgba(15,31,92,0.45)] flex flex-col justify-between min-w-0 ${cardSurface}`}
            >
              <span
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-[3px]"
                style={{
                  background: isSkipped
                    ? "#CBD4E8"
                    : `linear-gradient(90deg, ${card.domain_color || "#2B59E8"}, ${card.domain_color || "#2B59E8"}33)`,
                }}
              />
              <div>
                <div className="flex items-start justify-between gap-2.5 mb-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative shrink-0">
                      {isScanningThis && !isSkipped && (
                        <motion.span
                          animate={{ scale: [1, 1.38, 1], opacity: [0.65, 0, 0.65] }}
                          transition={{ duration: 1.15, repeat: Infinity }}
                          className="absolute inset-0 rounded-xl bg-[#D99B26]/40"
                        />
                      )}
                      <motion.div
                        animate={
                          !isSkipped && isScannedDone
                            ? { scale: [1, 1.04, 1] }
                            : undefined
                        }
                        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                        whileHover={{ rotate: 6, scale: 1.08 }}
                        className="relative w-10 h-10 rounded-xl flex items-center justify-center border border-[#DCE3F1] bg-white shadow-2xs"
                        style={{
                          color: isSkipped ? "#8691AC" : card.domain_color || "#059669",
                        }}
                      >
                        <Icon className="w-5 h-5" />
                      </motion.div>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#4A5578] truncate font-mono">
                        {portal}
                      </p>
                      <h4 className="text-sm sm:text-base font-bold text-[#0F1A3A] leading-snug">
                        {title}
                      </h4>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${tierBadgeStyle}`}
                  >
                    {tierLabel}
                  </span>
                </div>

                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <motion.span
                    key={pillText}
                    initial={{ opacity: 0.7, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={springSnappy}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-semibold ${pillClass}`}
                  >
                    {isScanningThis && !isSkipped ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
                    ) : isSkipped ? (
                      <Lock className="w-3.5 h-3.5" />
                    ) : isScannedDone ? (
                      isFlagged ? (
                        <AlertCircle className="w-3.5 h-3.5" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      )
                    ) : (
                      <Clock3 className="w-3.5 h-3.5" />
                    )}
                    <span>{pillText}</span>
                  </motion.span>
                  {isScannedDone && !isSkipped && card.match_confidence_pct > 0 && (
                    <span className="inline-flex items-center rounded-full border border-[#DCE3F1] bg-white px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#0F1A3A] shadow-2xs">
                      {card.match_confidence_pct}% {({
                        en: "match",
                        bn: "মিল",
                        ar: "تطابق",
                        es: "coincidencia",
                        fr: "correspondance",
                        de: "Übereinstimmung",
                        hi: "मिलान",
                        zh: "匹配",
                        ja: "一致",
                      } as Record<string, string>)[lang] || "match"}
                    </span>
                  )}
                </div>

                <p className="text-xs sm:text-sm leading-relaxed text-[#2B3558]">
                  {isScanningThis && !isSkipped ? card.scan_ticker : summaryText}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-[#DCE3F1]/80 space-y-2">
                {zeroCopyTokenized && !isSkipped && (
                  <div className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1 text-[10.5px] font-mono font-semibold text-[#13245F]">
                    <Lock className="h-3 w-3 text-[#13245F] shrink-0" />
                    <span className="truncate">
                      {psiToken} {u.proofOnlySuffix}
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 text-xs text-[#4A5578]">
                  <span className="truncate font-medium">
                    {dataRetrieved ||
                      (matchedCount > 0
                        ? `${matchedCount} ${t.scanningMatchedSuffix}`
                        : t.scanningIndexChecked)}
                  </span>
                  <span className="shrink-0 font-mono text-xs text-[#8691AC]">
                    {card.canonical_standard || card.db_id}
                  </span>
                </div>
              </div>
            </motion.div>
            </Tilt3D>
          );
        })}
      </div>
    </div>
  );
}
