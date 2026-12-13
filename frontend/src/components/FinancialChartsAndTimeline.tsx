"use client";

import React from "react";
import { motion } from "framer-motion";
import { ArrowRight, Banknote, CalendarDays, CheckCircle2, Clock } from "lucide-react";

import { formatBdt } from "@/lib/api";
import type { Language } from "@/lib/i18n";
import { UI_TRANSLATIONS } from "@/lib/translations";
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
  const t = UI_TRANSLATIONS[lang] || UI_TRANSLATIONS.en;
  const events=[...(caseDetail.timeline_events?.length?caseDetail.timeline_events:caseDetail.edges.map(e=>({
    event_date:e.effective_date,event_type:e.edge_type,edge_id:e.edge_id,source_label_en:e.source_node,target_label_en:e.target_node,source_label_bn:"",target_label_bn:"",document_reference:e.document_reference,amount_bdt:e.amount_bdt,excerpt:e.source_excerpt,verification_status:e.verification_status
  })))].sort((a,b)=>(a.event_date||"z").localeCompare(b.event_date||"z"));
  const payEvents = events.filter(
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
      label: `${t.finAwardLabel} (${caseDetail.contract_id})`,
      sublabel: cleanEntityDisplayName(
        lang === "bn"
          ? caseDetail.contract_title_bn || caseDetail.contract_title_en
          : caseDetail.contract_title_en
      ),
      amount: caseDetail.award_amount_bdt,
      barColor: "#13245F",
      trackBg: "#EEF2F6",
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
      sublabel: `${t.finTransferVerifiedOn} ${ev.event_date}`,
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
        className="rounded-2xl bg-white border border-[#DCE3F1] p-4 sm:p-6 shadow-xs"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-5 pb-4 border-b border-[#E8EDF8]">
          <div className="flex items-center gap-3 min-w-0">
            <AnimatedIcon variant="lift" ambient="pulse">
              <div className="w-10 h-10 rounded-xl bg-[#FDF8EE] border border-[#EADBC0] text-[#9A6B12] flex items-center justify-center shrink-0">
                <Banknote className="w-5 h-5" />
              </div>
            </AnimatedIcon>
            <div className="min-w-0">
              <h4 className="text-base font-bold text-[#0F1A3A]">
                {t.finAmountsTitle}
              </h4>
              <p className="text-xs sm:text-sm text-[#4A5578] mt-0.5">
                {t.finAmountsSub}
              </p>
            </div>
          </div>
          {caseDetail.is_financial_cycle && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FEF2F2] border border-[#FECACA] text-xs font-semibold text-[#B91C1C] self-start sm:self-auto">
              {t.finCycleBadge}
            </span>
          )}
        </div>

        {flowBars.length === 0 ? (
          <div className="rounded-xl bg-[#F5F8FE] border border-[#DCE3F1] p-5 text-sm text-[#4A5578]">
            {t.finNoTransfers}
          </div>
        ) : (
          <div className="space-y-5">
            {flowBars.map((bar, idx) => {
              const pct = Math.max(4, Math.min(100, Math.round((bar.amount / maxAmount) * 100)));
              return (
                <div key={bar.id} className="space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
                    <div>
                      <p className="text-sm font-semibold text-[#0F1A3A]">{bar.label}</p>
                      <p className="text-xs text-[#4A5578]">{bar.sublabel}</p>
                    </div>
                    <span className="text-sm font-bold text-[#0F1A3A] font-mono tabular-nums shrink-0">
                      {formatBdt(bar.amount, lang)}
                    </span>
                  </div>
                  <div
                    className="w-full h-3.5 rounded-full overflow-hidden border border-[#DCE3F1]/70"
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
        className="rounded-2xl bg-white border border-[#DCE3F1] p-4 sm:p-6 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5 pb-4 border-b border-[#E8EDF8]">
          <div className="flex items-center gap-3 min-w-0">
            <AnimatedIcon variant="spin" ambient="pulse">
              <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#059669] flex items-center justify-center shrink-0">
                <Clock className="w-5 h-5" />
              </div>
            </AnimatedIcon>
            <div className="min-w-0">
              <h4 className="text-base font-bold text-[#0F1A3A]">
                {t.finTimelineTitle}
              </h4>
              <p className="text-xs sm:text-sm text-[#4A5578] mt-0.5">
                {t.finTimelineSub}
              </p>
            </div>
          </div>
          <span className="text-xs font-semibold text-[#4A5578] shrink-0">
            {events.length} {t.finStepUnit}
          </span>
        </div>

        {events.length === 0 ? (
          <div className="rounded-xl bg-[#F5F8FE] border border-[#DCE3F1] p-5 text-sm text-[#4A5578]">
            {t.finNoTimeline}
          </div>
        ) : (
          <motion.div
            variants={staggerContainer}
            initial={false}
            animate="visible"
            className="space-y-3"
          >
            {events.map((ev, idx) => {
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
                  className="rounded-xl border border-[#DCE3F1] bg-[#F5F8FE] p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-white hover:border-[#C6D0E6] hover:shadow-xs transition-all"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5 border ${
                        isPayment
                          ? "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]"
                          : "bg-[#E8EDF8] text-[#0F1A3A] border-[#C6D0E6]"
                      }`}
                    >
                      {idx + 1}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#4A5578]">
                        <span className="inline-flex items-center gap-1 font-medium text-[#0F1A3A]">
                          <CalendarDays className="w-3.5 h-3.5 text-[#6A7592]" />
                          {ev.event_date || t.finDateNa}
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

                      <p className="text-sm font-semibold text-[#0F1A3A] flex flex-wrap items-center gap-1.5">
                        <span>{srcName}</span>
                        <ArrowRight className="w-4 h-4 text-[#6A7592] shrink-0" />
                        <span>{tgtName}</span>
                      </p>

                      {ev.excerpt && (
                        <p className="text-xs sm:text-sm text-[#4A5578] leading-relaxed">
                          {ev.excerpt}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center md:flex-col md:items-end justify-between gap-2 shrink-0">
                    {hasAmt ? (
                      <span className="text-sm font-bold text-[#0F1A3A] font-mono tabular-nums">
                        {formatBdt(ev.amount_bdt, lang)}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#4A5578]">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#059669]" />
                        {t.finRegistryRecord}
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
