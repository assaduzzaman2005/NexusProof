"use client";

import React from "react";
import { motion } from "framer-motion";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Clock3,
  Fingerprint,
  Landmark,
  Loader2,
  Lock,
  Receipt,
  ShieldCheck,
  Wallet,
} from "lucide-react";

import { getDatabaseDisplayMeta, type Language } from "@/lib/i18n";
import { UI_TRANSLATIONS } from "@/lib/translations";
import type { DatabaseVerificationCard } from "@/lib/types";
import { springSnappy } from "./MotionPrimitives";

interface DatabaseScannerMatrixProps {
  mode: "scanning" | "completed";
  activeIndex?: number;
  cards: DatabaseVerificationCard[];
  lang?: Language;
  excludedDbs?: string[];
}

const DEFAULT_CARDS: DatabaseVerificationCard[] = [
  {
    db_id: "DB-01",
    db_code: "BPPA_EGP",
    db_title: "Public Procurement & Tenders",
    clean_title: "Public Procurement & Tenders",
    clean_title_bn: "সরকারি ক্রয় ও e-GP দরপত্র",
    portal_name: "BPPA / CPTU e-GP",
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
    portal_name: "RJSC Form-12 & Schedule X",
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
    portal_name: "EC NID + DIP + BDRIS",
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
    portal_name: "NBR iVAS + DLRMS Land",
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
    portal_name: "BFIU goAML + iBAS++",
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
    portal_name: "MoPA GEMS + CAG + ACC",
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
    default:
      return ShieldCheck;
  }
}

export function DatabaseScannerMatrix({
  mode,
  activeIndex = 0,
  cards,
  lang = "en",
  excludedDbs = [],
}: DatabaseScannerMatrixProps) {
  const t = UI_TRANSLATIONS[lang] || UI_TRANSLATIONS.en;
  const displayCards = cards.length === 6 ? cards : DEFAULT_CARDS;
  const excludedSet = new Set(excludedDbs.map((d) => d.toUpperCase()));

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {displayCards.map((card, idx) => {
        const Icon = getDbIcon(card.db_code);
        const isScanningThis = mode === "scanning" && idx === activeIndex;
        const isScannedDone = mode === "completed" || idx < activeIndex;

        const isSkipped =
          card.status === "restricted_avoided" || excludedSet.has(card.db_code.toUpperCase());
        const isHold = card.status === "identity_hold" && !isSkipped;
        const isFlagged = (card.status === "anomaly_detected" || isHold) && !isSkipped;

        const dbMeta = getDatabaseDisplayMeta(card.db_code, lang);
        const title =
          lang === "bn"
            ? card.clean_title_bn || card.clean_title || card.db_title
            : lang === "en"
            ? card.clean_title || card.db_title
            : dbMeta.label || card.clean_title || card.db_title;
        const portal = card.portal_name || card.db_id;
        const tier = card.access_tier || "public";
        const tierLabel =
          tier === "restricted" ? t.tierRestricted : tier === "authorized" ? t.tierAuthorized : t.tierPublic;
        const tierBadgeStyle =
          tier === "restricted"
            ? "bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]"
            : tier === "authorized"
            ? "bg-[#F0FDFA] text-[#115E59] border-[#99F6E4]"
            : "bg-[#EEECE6] text-[#1C1A17] border-[#D9D4CA]";

        const summaryText =
          lang === "bn"
            ? card.simple_finding_bn || card.simple_finding_en || card.finding_summary
            : lang === "en"
            ? card.simple_finding_en || card.finding_summary
            : dbMeta.desc || card.simple_finding_en || card.finding_summary;

        let cardSurface = "bg-white border-[#E4E0D8]";
        let pillClass = "bg-[#EEECE6] text-[#5C564E] border-[#D9D4CA]";
        let pillText = t.scanningQueued;

        const excludedFallback = tier === "restricted" ? t.dossierSegSkipped : t.dbExcludedStatus;

        if (isScanningThis) {
          cardSurface = isSkipped
            ? "bg-[#F9F8F5] border-[#D9D4CA] shadow-xs"
            : "bg-[#FDF8EE] border-[#D99B26]/60 shadow-sm";
          pillClass = isSkipped
            ? "bg-[#EEECE6] text-[#5C564E] border-[#D9D4CA]"
            : "bg-[#0B0F12] text-[#F5C451] border-[#0B0F12]";
          pillText = isSkipped ? excludedFallback : t.scanningNow;
        } else if (isScannedDone) {
          if (isSkipped) {
            cardSurface = "bg-[#F9F8F5] border-[#D9D4CA] border-dashed";
            pillClass = "bg-[#EEECE6] text-[#5C564E] border-[#D9D4CA]";
            pillText =
              lang === "bn"
                ? card.direct_status_bn || excludedFallback
                : lang === "en"
                ? card.direct_status_en || excludedFallback
                : excludedFallback;
          } else if (isHold) {
            cardSurface = "bg-[#FDF8EE]/80 border-[#F3D89B]";
            pillClass = "bg-[#FDF8EE] text-[#9A670D] border-[#F3D89B]";
            pillText =
              lang === "bn"
                ? card.direct_status_bn || t.dossierSegHold
                : lang === "en"
                ? card.direct_status_en || t.dossierSegHold
                : t.dossierSegHold;
          } else if (isFlagged) {
            cardSurface = "bg-[#FEF2F2]/65 border-[#FECACA]";
            pillClass = "bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]";
            pillText =
              lang === "bn"
                ? card.direct_status_bn || t.dossierSegSignal
                : lang === "en"
                ? card.direct_status_en || t.dossierSegSignal
                : t.dossierSegSignal;
          } else {
            cardSurface = "bg-[#ECFDF5]/55 border-[#A7F3D0]";
            pillClass = "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]";
            pillText =
              lang === "bn"
                ? card.direct_status_bn || t.dossierSegClean
                : lang === "en"
                ? card.direct_status_en || t.dossierSegClean
                : t.dossierSegClean;
          }
        }

        const matchedCount = card.matched_record_ids?.length || 0;
        const dataRetrieved =
          lang === "bn"
            ? card.data_retrieved_bn || card.data_retrieved_en || ""
            : lang === "en"
            ? card.data_retrieved_en || ""
            : "";

        return (
          <motion.div
            key={card.db_id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            whileHover={{ y: -3 }}
            transition={{ duration: 0.22, delay: idx * 0.04 }}
            className={`group rounded-2xl border p-4 sm:p-5 transition-shadow duration-200 hover:shadow-[0_10px_28px_rgba(28,26,23,0.08)] flex flex-col justify-between min-w-0 ${cardSurface}`}
          >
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
                      className="relative w-10 h-10 rounded-xl flex items-center justify-center border border-[#E4E0D8] bg-white shadow-2xs"
                      style={{ color: isSkipped ? "#8C857B" : card.domain_color || "#059669" }}
                    >
                      <Icon className="w-5 h-5" />
                    </motion.div>
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#5C564E] truncate">
                      {portal}
                    </p>
                    <h4 className="text-base font-bold text-[#1C1A17] leading-snug">
                      {title}
                    </h4>
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-bold ${tierBadgeStyle}`}
                >
                  {tierLabel}
                </span>
              </div>

              <div className="mb-3">
                <motion.span
                  key={pillText}
                  initial={{ opacity: 0.7, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={springSnappy}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-semibold ${pillClass}`}
                >
                  {isScanningThis && !isSkipped ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#F5C451]" />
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
              </div>

              <p className="text-sm leading-relaxed text-[#44403C]">
                {isScanningThis && !isSkipped ? card.scan_ticker : summaryText}
              </p>
            </div>

            <div className="mt-4 pt-3 border-t border-[#E4E0D8]/80 flex items-center justify-between gap-2 text-xs text-[#5C564E]">
              <span className="truncate font-medium">
                {dataRetrieved ||
                  (matchedCount > 0
                    ? `${matchedCount} ${t.scanningMatchedSuffix}`
                    : t.scanningIndexChecked)}
              </span>
              <span className="shrink-0 font-mono text-xs text-[#8C857B]">
                {card.db_id}
              </span>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
