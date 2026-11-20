"use client";

import React from "react";
import { motion } from "framer-motion";
import { ArrowRight, Banknote, CalendarDays, CheckCircle2, Clock } from "lucide-react";

import { formatBdt } from "@/lib/api";
import type { Language } from "@/lib/i18n";
import {
  cleanEntityDisplayName,
  formatSourceCitation,
  getPlainEdgeLabel,
} from "@/lib/plainLanguage";
import type { CaseDetail } from "@/lib/types";
import { AnimatedIcon, staggerContainer, staggerItem } from "./MotionPrimitives";
import { StatusBadge } from "./StatusBadge";

interface FinancialChartsAndTimelineProps {
  caseDetail: CaseDetail;
  lang?: Language;
}

export function FinancialChartsAndTimeline({
  caseDetail,
  lang = "en",
}: FinancialChartsAndTimelineProps) {
  const payEvents = (caseDetail.timeline_events || []).filter(
    (ev) => ev.event_type === "PAID_TO" && (ev.amount_bdt ?? 0) > 0
  );

  const flowBars: Array<{
    id: string;
    label: string;
    sublabel: string;
    amount: number;
    barColor: string;
    trackBg: string;
  }> = [];

  if ((caseDetail.award_amount_bdt || 0) > 0) {
    flowBars.push({
      id: "award",
      label:
        lang === "bn"
          ? `মোট চুক্তি মূল্য (${caseDetail.contract_id})`
          : `Total Contract Award Value (${caseDetail.contract_id})`,
      sublabel: cleanEntityDisplayName(
        lang === "bn"
          ? caseDetail.contract_title_bn || caseDetail.contract_title_en
          : caseDetail.contract_title_en
      ),
      amount: caseDetail.award_amount_bdt,
      barColor: "#0B0F12",
      trackBg: "#EEECE6",
    });
  }

  for (const ev of payEvents) {
    const src = cleanEntityDisplayName(
      lang === "bn" ? ev.source_label_bn || ev.source_label_en : ev.source_label_en
    );
    const tgt = cleanEntityDisplayName(
      lang === "bn" ? ev.target_label_bn || ev.target_label_en : ev.target_label_en
    );
    const isLoop = caseDetail.is_financial_cycle;
    flowBars.push({
      id: ev.edge_id,
      label: `${src} → ${tgt}`,
      sublabel:
        lang === "bn"
          ? `ব্যাংক লেনদেনের তারিখ: ${ev.event_date}`
          : `Bank transfer verified on ${ev.event_date}`,
      amount: Number(ev.amount_bdt || 0),
      barColor: isLoop ? "#B91C1C" : "#C68B1C",
      trackBg: isLoop ? "#FEF2F2" : "#FDF8EE",
    });
  }

  const maxAmount = Math.max(...flowBars.map((b) => b.amount), 1);

  return (
    <div className="space-y-6">
      {/* 1. Spacious Full-Label Money Flow Comparison Bars */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22 }}
        className="rounded-2xl bg-white border border-[#E4E0D8] p-5 sm:p-6 shadow-xs"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-5 pb-4 border-b border-[#EEECE6]">
          <div className="flex items-center gap-3">
            <AnimatedIcon variant="lift" ambient="pulse">
              <div className="w-10 h-10 rounded-xl bg-[#FDF8EE] border border-[#EADBC0] text-[#9A6B12] flex items-center justify-center shrink-0">
                <Banknote className="w-5 h-5" />
              </div>
            </AnimatedIcon>
            <div>
              <h4 className="text-base font-bold text-[#1C1A17]">
                {lang === "bn"
                  ? "চুক্তিমূল্য ও ব্যাংক লেনদেনের পরিমাণ (BDT)"
                  : "Tracked Contract & Bank Transfer Amounts"}
              </h4>
              <p className="text-xs sm:text-sm text-[#5C564E] mt-0.5">
                {lang === "bn"
                  ? "প্রেরক ও প্রাপকের পূর্ণ নাম প্রতিটি বারের ওপরে স্পষ্টভাবে দেখানো হয়েছে"
                  : "Full sender and recipient names shown clearly above every bar"}
              </p>
            </div>
          </div>
          {caseDetail.is_financial_cycle && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FEF2F2] border border-[#FECACA] text-xs font-semibold text-[#B91C1C] self-start sm:self-auto">
              {lang === "bn" ? "চক্রাকার অর্থ প্রবাহ শনাক্ত" : "Circular Money Loop Detected"}
            </span>
          )}
        </div>

        {flowBars.length === 0 ? (
          <div className="rounded-xl bg-[#FAF9F6] border border-[#E4E0D8] p-5 text-sm text-[#5C564E]">
            {lang === "bn"
              ? "এটি একটি অ-আর্থিক কর্পোরেট বা ডকুমেন্ট যাচাই কেস (কোনো ব্যাংক লেনদেন যুক্ত নেই)।"
              : "This record involves non-monetary verification with no bank settlement transfers attached."}
          </div>
        ) : (
          <div className="space-y-5">
            {flowBars.map((bar, idx) => {
              const pct = Math.max(4, Math.min(100, Math.round((bar.amount / maxAmount) * 100)));
              return (
                <div key={bar.id} className="space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
                    <div>
                      <p className="text-sm font-semibold text-[#1C1A17]">{bar.label}</p>
                      <p className="text-xs text-[#5C564E]">{bar.sublabel}</p>
                    </div>
                    <span className="text-sm font-bold text-[#1C1A17] font-mono tabular-nums shrink-0">
                      {formatBdt(bar.amount, lang)}
                    </span>
                  </div>
                  <div
                    className="w-full h-3.5 rounded-full overflow-hidden border border-[#E4E0D8]/70"
                    style={{ backgroundColor: bar.trackBg }}
                  >
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.45, delay: idx * 0.06 }}
                      className="h-full rounded-full"
                      style={{ backgroundColor: bar.barColor }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </motion.div>

      {/* 2. Step-by-Step Chronological Action & Payment Track */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, delay: 0.05 }}
        className="rounded-2xl bg-white border border-[#E4E0D8] p-5 sm:p-6 shadow-xs"
      >
        <div className="flex items-center justify-between gap-2 mb-5 pb-4 border-b border-[#EEECE6]">
          <div className="flex items-center gap-3">
            <AnimatedIcon variant="spin" ambient="pulse">
              <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#059669] flex items-center justify-center shrink-0">
                <Clock className="w-5 h-5" />
              </div>
            </AnimatedIcon>
            <div>
              <h4 className="text-base font-bold text-[#1C1A17]">
                {lang === "bn"
                  ? "তারিখ অনুযায়ী প্রমাণ ও লেনদেনের ক্রম"
                  : "Chronological Sequence of Verified Actions & Transfers"}
              </h4>
              <p className="text-xs sm:text-sm text-[#5C564E] mt-0.5">
                {lang === "bn"
                  ? "প্রতিটি চুক্তি, মালিকানা এবং ব্যাংক স্থানান্তর তারিখের ক্রমানুসারে"
                  : "Every contract award, ownership link, and bank settlement in date order"}
              </p>
            </div>
          </div>
          <span className="text-xs font-semibold text-[#5C564E]">
            {caseDetail.timeline_events.length} {lang === "bn" ? "টি ধাপ" : "step(s)"}
          </span>
        </div>

        {caseDetail.timeline_events.length === 0 ? (
          <div className="rounded-xl bg-[#FAF9F6] border border-[#E4E0D8] p-5 text-sm text-[#5C564E]">
            {lang === "bn"
              ? "কোনো ক্রমানুসারী লেনদেন বা সংযোগ পাওয়া যায়নি।"
              : "No chronological edges or transfers recorded for this case."}
          </div>
        ) : (
          <motion.div
            variants={staggerContainer}
            initial="hidden"
            animate="visible"
            className="space-y-3"
          >
            {caseDetail.timeline_events.map((ev, idx) => {
              const plainAction = getPlainEdgeLabel(ev.event_type, ev.verification_status, lang);
              const cit = formatSourceCitation(ev.document_reference, lang);
              const srcName = cleanEntityDisplayName(
                lang === "bn" ? ev.source_label_bn || ev.source_label_en : ev.source_label_en
              );
              const tgtName = cleanEntityDisplayName(
                lang === "bn" ? ev.target_label_bn || ev.target_label_en : ev.target_label_en
              );
              const hasAmt = Boolean(ev.amount_bdt && ev.amount_bdt > 0);
              const isPayment = ev.event_type === "PAID_TO";

              return (
                <motion.div
                  key={`${ev.edge_id}-${idx}`}
                  variants={staggerItem}
                  whileHover={{ y: -2 }}
                  className="rounded-xl border border-[#E4E0D8] bg-[#FAF9F6] p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-white hover:border-[#D5D0C5] hover:shadow-xs transition-all"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5 border ${
                        isPayment
                          ? "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]"
                          : "bg-[#EEECE6] text-[#1C1A17] border-[#D5D0C5]"
                      }`}
                    >
                      {idx + 1}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C564E]">
                        <span className="inline-flex items-center gap-1 font-medium text-[#1C1A17]">
                          <CalendarDays className="w-3.5 h-3.5 text-[#787166]" />
                          {ev.event_date || (lang === "bn" ? "তারিখ নেই" : "Date N/A")}
                        </span>
                        <span>&bull;</span>
                        <span
                          className={`font-semibold ${
                            isPayment ? "text-[#B91C1C]" : "text-[#9A6B12]"
                          }`}
                        >
                          {plainAction}
                        </span>
                        <span>&bull;</span>
                        <span>
                          {cit.documentName} ({cit.pageOrRecord})
                        </span>
                      </div>

                      <p className="text-sm font-semibold text-[#1C1A17] flex flex-wrap items-center gap-1.5">
                        <span>{srcName}</span>
                        <ArrowRight className="w-4 h-4 text-[#787166] shrink-0" />
                        <span>{tgtName}</span>
                      </p>

                      {ev.excerpt && (
                        <p className="text-xs sm:text-sm text-[#5C564E] leading-relaxed">
                          {ev.excerpt}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center md:flex-col md:items-end justify-between gap-2 shrink-0">
                    {hasAmt ? (
                      <span className="text-sm font-bold text-[#1C1A17] font-mono tabular-nums">
                        {formatBdt(ev.amount_bdt, lang)}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#5C564E]">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#059669]" />
                        {lang === "bn" ? "রেজিস্ট্রি রেকর্ড" : "Registry Record"}
                      </span>
                    )}
                    <StatusBadge status={ev.verification_status} compact lang={lang} />
                  </div>
                </motion.div>
              );
            })}
          </motion.div>
        )}
      </motion.div>
    </div>
  );
}
