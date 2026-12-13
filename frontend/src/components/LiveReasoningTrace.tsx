"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Cpu,
  Database,
  FileSearch,
  Lock,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";

import type { Language } from "@/lib/i18n";
import { cleanEntityDisplayName, maskIdentifier } from "@/lib/plainLanguage";
import type {
  CaseDetail,
  DatabaseVerificationCard,
  DocumentUploadResult,
} from "@/lib/types";
import { springSnappy, staggerContainer, staggerItem } from "./MotionPrimitives";

interface LiveReasoningTraceProps {
  lang: Language;
  sourceLabel: string;
  activeDbCount: number;
  excludedDbs: string[];
  pendingResult: CaseDetail | null;
  pendingUpload: DocumentUploadResult | null;
  onProceedToResults: () => void;
}

const STREAM_LABELS = {
  bn: {
    kicker: "লাইভ ফরেনসিক ও ক্রিপ্টোগ্রাফিক রিজনিং",
    headingRunning: "ডকুমেন্ট পড়া ও ১০টি ডেটাবেসে Zero-Copy যাচাই চলছে...",
    headingReady: "বাস্তব রিজনিং ও SHA-256 প্রমাণ যাচাই সম্পন্ন",
    step1: "১. নথি থেকে সত্তা শনাক্তকরণ ও গোপনীয় PII মাস্কিং (র-ডেটা গোপন রাখা হচ্ছে)",
    step2: "২. প্রতিটি সরকারি ও গ্লোবাল রেজিস্ট্রিতে Salted SHA-256 PSI টোকেন কুয়েরি",
    step3: "৩. নির্ধারিত গ্রাফ রুলস, বৈধ রিফান্ড (Counter-Evidence) ও QR সিল তৈরি",
    viewResultsBtn: "সম্পূর্ণ ফলাফল দেখুন",
    maskedWord: "মাস্কড (সুরক্ষিত)",
    proofOnly: "কেবল প্রুফ",
    shieldLabel: "বৈধ রিফান্ড / মিথ্যা অভিযোগ ঢাল:",
    meshMeta: (n: number) => `${n}/৬ মূল + ৪ গ্লোবাল রেজিস্ট্রি`,
    entitiesFound: (n: number) => `${n}টি সত্তা শনাক্ত`,
    scanningText: "যাচাই চলছে...",
    pagesWord: "পৃষ্ঠা",
    nidMissingHold: "এনআইডি অনুপস্থিত (হোল্ড)",
    parsingMasking: "নথি থেকে নাম ও এনআইডি আলাদা করে মাস্ক করা হচ্ছে...",
    queriedCount: (n: number) => `${n}/১০টি যাচাইকৃত`,
    hashingTokens: "SHA-256 টোকেন তৈরি হচ্ছে...",
    generatingPsi: "১০টি রেজিস্ট্রির জন্য Salted SHA-256 PSI টোকেন তৈরি হচ্ছে...",
    badgeSkipped: "বাদ রাখা",
    badgeSignal: "সূত্র শনাক্ত",
    badgeHold: "পরিচয় যাচাই",
    badgeClear: "স্বাভাবিক",
  },
  en: {
    kicker: "LIVE FORENSIC & ZERO-COPY REASONING TRACE",
    headingRunning: "Extracting Entities & Executing Zero-Copy Mesh Queries...",
    headingReady: "Cryptographic Verification & Deterministic Reasoning Complete",
    step1: "1. Entity Extraction & Strict Primary-PII Masking (Zero Raw Exposure)",
    step2: "2. Salted SHA-256 PSI Proof Queries Across Core (6) + Global (+4) Mesh",
    step3: "3. Deterministic Rules, Benign Counter-Evidence & HMAC-SHA256 QR Seal",
    viewResultsBtn: "Open Full Verification Dossier",
    maskedWord: "MASKED & SECURED",
    proofOnly: "Proof Only",
    shieldLabel: "Benign Counter-Evidence Check:",
    meshMeta: (n: number) => `${n}/6 Core + 4 Global Registries`,
    entitiesFound: (n: number) => `${n} entities`,
    scanningText: "Scanning...",
    pagesWord: "page(s)",
    nidMissingHold: "NID MISSING (HOLD)",
    parsingMasking: "Parsing OCR & masking identifiers...",
    queriedCount: (n: number) => `${n}/10 Queried`,
    hashingTokens: "Hashing Tokens...",
    generatingPsi: "Generating salted SHA-256 PSI tokens for 10 registries...",
    badgeSkipped: "SKIPPED",
    badgeSignal: "SIGNAL MATCH",
    badgeHold: "ID HOLD",
    badgeClear: "PROOF CLEAR",
  },
};

export function LiveReasoningTrace({
  lang,
  sourceLabel,
  activeDbCount,
  excludedDbs,
  pendingResult,
  pendingUpload,
  onProceedToResults,
}: LiveReasoningTraceProps) {
  const lbl = lang === "bn" ? STREAM_LABELS.bn : STREAM_LABELS.en;
  const [revealStage, setRevealStage] = useState<1 | 2 | 3>(1);
  const excludedSet = new Set(excludedDbs.map((d) => d.toUpperCase()));

  useEffect(() => {
    const t1 = window.setTimeout(() => setRevealStage(1), 0);
    if (!pendingResult) {
      const t2 = window.setTimeout(() => setRevealStage(2), 600);
      return () => {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
      };
    }

    const t2 = window.setTimeout(() => setRevealStage(2), 600);
    const t3 = window.setTimeout(() => setRevealStage(3), 1300);
    const tDone = window.setTimeout(() => {
      onProceedToResults();
    }, pendingResult.demo_reference ? 700 : 2600);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(tDone);
    };
  }, [pendingResult, onProceedToResults]);

  const nodes = (pendingResult?.node_details || []).slice(0, 6);
  const allCards: DatabaseVerificationCard[] = pendingResult
    ? [
        ...(pendingResult.database_verification_matrix || []),
        ...(pendingResult.extended_verification_matrix || []),
      ]
    : [];
  const counterEv = pendingResult?.counter_evidence;
  const passport = pendingResult?.clearance_passport;

  if (!pendingResult || pendingResult.demo_reference) {
    return <section className="processing" role="status">
      <div className="eyebrow"><i />NexusProof</div>
      <h2 className="font-display">{pendingResult
        ? (lang === "bn" ? "ডেমো কেস মিলেছে" : "Reference case matched")
        : (lang === "bn" ? "নথি যাচাই চলছে…" : "Checking evidence…")}</h2>
      <p>{sourceLabel}</p>
      <progress aria-label={lang === "bn" ? "যাচাই" : "Verification"} />
    </section>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-3xl border border-slate-200 bg-white text-slate-900 p-5 sm:p-8 shadow-lg space-y-5"
    >
      {/* Top Formal Sovereign Reasoning Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="space-y-1 min-w-0">
          <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#13245F] font-mono">
            <Cpu className="h-3.5 w-3.5 text-[#1D4ED8] animate-pulse" />
            <span>{lbl.kicker}</span>
          </div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 leading-snug">
            {pendingResult ? lbl.headingReady : lbl.headingRunning}
          </h2>
          {sourceLabel && (
            <p className="text-xs font-mono text-slate-500 truncate">
              {sourceLabel} &bull; {lbl.meshMeta(activeDbCount)}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-mono font-bold text-emerald-700">
            <Lock className="h-3.5 w-3.5" />
            <span>SHA-256 PSI</span>
          </span>
          {pendingResult && (
            <motion.button
              type="button"
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.96 }}
              transition={springSnappy}
              onClick={onProceedToResults}
              className="shimmer-cta inline-flex items-center gap-1.5 rounded-xl bg-[#13245F] px-4 py-2 text-xs font-bold text-white hover:bg-[#1B2F82] cursor-pointer shadow-xs"
            >
              <span>{lbl.viewResultsBtn}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </motion.button>
          )}
        </div>
      </div>

      {/* Stage 1: Real Detected Entities & Masked Identifiers (Zero Raw PII Revealed) */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-900">
            <UserCheck className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>{lbl.step1}</span>
          </div>
          <span className="text-[11px] font-mono font-semibold text-emerald-700">
            {pendingUpload?.pages_count
              ? `${pendingUpload.pages_count} ${lbl.pagesWord} • `
              : ""}
            {pendingResult ? lbl.entitiesFound(nodes.length) : lbl.scanningText}
          </span>
        </div>

        {nodes.length > 0 ? (
          <motion.div
            variants={staggerContainer}
            initial="hidden"
            animate="visible"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5"
          >
            {nodes.map((node) => {
              const name = cleanEntityDisplayName(
                lang === "bn" ? node.label_bn || node.label_en : node.label_en
              );
              const maskedNid =
                node.nid_10_digit && node.nid_10_digit !== "UNVERIFIED_OCR_MISSING"
                  ? maskIdentifier(node.nid_10_digit, true)
                  : node.nid_10_digit === "UNVERIFIED_OCR_MISSING"
                  ? lbl.nidMissingHold
                  : null;
              return (
                <motion.div
                  key={node.node_id}
                  variants={staggerItem}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 space-y-1 min-w-0 shadow-2xs"
                >
                  <div className="flex items-center justify-between gap-2 text-[10.5px] font-mono">
                    <span className="text-[#13245F] font-bold">{node.node_type}</span>
                    <span className="text-emerald-700 font-semibold">{lbl.maskedWord}</span>
                  </div>
                  <p className="text-xs font-bold text-slate-900 truncate">{name}</p>
                  <p className="text-[11px] font-mono text-slate-600 truncate">
                    {maskedNid
                      ? `NID: ${maskedNid}`
                      : node.company_reg_no
                      ? `Reg: ${node.company_reg_no}`
                      : `Ref: ${node.node_id}`}
                  </p>
                </motion.div>
              );
            })}
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs font-mono text-slate-600">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="rounded-xl border border-slate-200 bg-white px-3 py-3 flex items-center gap-2"
              >
                <FileSearch className="h-3.5 w-3.5 text-[#1D4ED8] animate-pulse shrink-0" />
                <span>{lbl.parsingMasking}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Stage 2: Live Zero-Copy SHA-256 Registry Feed (10 Registries) */}
      <AnimatePresence>
        {(revealStage >= 2 || pendingResult) && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-900">
                <Database className="h-4 w-4 text-[#13245F] shrink-0" />
                <span>{lbl.step2}</span>
              </div>
              <span className="text-[11px] font-mono font-semibold text-slate-600">
                {allCards.length > 0 ? lbl.queriedCount(allCards.length) : lbl.hashingTokens}
              </span>
            </div>

            {allCards.length > 0 ? (
              <motion.div
                variants={staggerContainer}
                initial="hidden"
                animate="visible"
                className="grid grid-cols-1 sm:grid-cols-2 gap-2"
              >
                {allCards.map((c) => {
                  const skipped =
                    c.status === "restricted_avoided" ||
                    excludedSet.has(c.db_code.toUpperCase());
                  const flagged = !skipped && c.status === "anomaly_detected";
                  const hold = !skipped && c.status === "identity_hold";
                  const token = c.zero_copy_token || "SHA-256:PSI";
                  const title =
                    lang === "bn"
                      ? c.clean_title_bn || c.db_title
                      : c.clean_title || c.db_title;

                  return (
                    <motion.div
                      key={c.db_code}
                      variants={staggerItem}
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2 flex items-center justify-between gap-2 text-xs min-w-0 shadow-2xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 truncate">{title}</p>
                        <p className="text-[10.5px] font-mono text-slate-500 truncate">
                          {skipped ? "RESTRICTED_SKIPPED" : `${token} • ${lbl.proofOnly}`}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-mono font-bold ${
                          skipped
                            ? "bg-slate-100 text-slate-600 border border-slate-200"
                            : flagged
                            ? "bg-rose-50 text-rose-700 border border-rose-200"
                            : hold
                            ? "bg-amber-50 text-amber-800 border border-amber-200"
                            : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        }`}
                      >
                        {skipped
                          ? lbl.badgeSkipped
                          : flagged
                          ? lbl.badgeSignal
                          : hold
                          ? lbl.badgeHold
                          : lbl.badgeClear}
                      </span>
                    </motion.div>
                  );
                })}
              </motion.div>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs font-mono text-slate-700 flex items-center gap-2">
                <Lock className="h-3.5 w-3.5 text-[#1D4ED8] animate-pulse" />
                <span>{lbl.generatingPsi}</span>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Stage 3: Benign Counter-Evidence Synthesis & Issued QR Code Seal */}
      <AnimatePresence>
        {pendingResult && revealStage >= 3 && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-emerald-900">
                <Sparkles className="h-4 w-4 text-emerald-700 shrink-0" />
                <span>{lbl.step3}</span>
              </div>
              {passport && (
                <span className="rounded-full bg-[#13245F] px-3 py-0.5 text-[11px] font-mono font-bold text-white">
                  {passport.clearance_code} ({passport.traffic_light})
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-800">
              <span className="inline-flex items-center gap-1.5">
                {counterEv?.benign_override_advisory ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                ) : (counterEv?.risk_signals?.length || 0) > 0 ? (
                  <AlertTriangle className="h-4 w-4 text-amber-700" />
                ) : (
                  <ShieldCheck className="h-4 w-4 text-emerald-700" />
                )}
                <strong>{lbl.shieldLabel}</strong>
                <span>
                  {lang === "bn"
                    ? counterEv?.false_positive_shield_note_bn
                    : counterEv?.false_positive_shield_note_en}
                </span>
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
