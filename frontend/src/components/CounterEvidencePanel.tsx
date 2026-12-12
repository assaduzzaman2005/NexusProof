"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Scale,
  ShieldCheck,
} from "lucide-react";

import { logAuditEvent } from "@/lib/api";
import type { Language } from "@/lib/i18n";
import type { CounterEvidenceBundle } from "@/lib/types";
import { getUpgradeText } from "@/lib/upgradeI18n";
import { AnimatedIcon, springSnappy, staggerContainer, staggerItem } from "./MotionPrimitives";

interface CounterEvidencePanelProps {
  caseId: string;
  bundle?: CounterEvidenceBundle;
  lang: Language;
}

export function CounterEvidencePanel({
  caseId,
  bundle,
  lang,
}: CounterEvidencePanelProps) {
  const u = getUpgradeText(lang);
  const [mobileCol, setMobileCol] = useState<"risk" | "benign">("risk");
  const [triageDecision, setTriageDecision] = useState<
    "approved" | "benign_dismissed" | "escalated" | null
  >(null);

  if (!bundle) return null;

  const risks = bundle.risk_signals || [];
  const mitigating = bundle.mitigating_checks || [];

  async function handleTriage(
    choice: "approved" | "benign_dismissed" | "escalated"
  ) {
    setTriageDecision(choice);
    try {
      await logAuditEvent({
        action_type: `COUNTER_EVIDENCE_TRIAGE_${choice.toUpperCase()}`,
        target_id: caseId,
        summary: `Investigator recorded dual-check triage '${choice}' on ${caseId}`,
        details: {
          risk_signals_count: risks.length,
          corroborated_benign_count: bundle?.corroborated_benign_count ?? 0,
        },
      });
    } catch {
      // non-blocking telemetry
    }
  }

  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24 }}
      className="rounded-3xl card-executive p-4 sm:p-6 space-y-4"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E8EDF8] pb-3.5">
        <div className="flex items-start gap-3 min-w-0">
          <AnimatedIcon variant="lift" ambient="pulse">
            <div className="h-10 w-10 rounded-2xl bg-[#13245F] text-[#10B981] flex items-center justify-center shrink-0">
              <Scale className="h-5 w-5" />
            </div>
          </AnimatedIcon>
          <div className="min-w-0">
            <h3 className="text-base sm:text-lg font-bold text-[#0F1A3A] leading-snug">
              {u.counterHeading}
            </h3>
            <p className="text-xs text-[#4A5578] mt-0.5 leading-relaxed">
              {u.counterSub}
            </p>
          </div>
        </div>

        {bundle.benign_override_advisory && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1 text-xs font-bold text-[#047857]">
            <ShieldCheck className="h-4 w-4" />
            <span>{u.corroboratedBadge}</span>
          </span>
        )}
      </div>

      {/* Mobile 2-Tab Switcher (Hidden on lg+ where both columns show side-by-side) */}
      <div className="grid grid-cols-2 lg:hidden gap-1 rounded-xl bg-[#E8EDF8] p-1 border border-[#DCE3F1]">
        {(
          [
            { id: "risk" as const, label: `${u.riskColTitle.split("(")[0].trim()} (${risks.length})` },
            { id: "benign" as const, label: `${u.benignColTitle.split("(")[0].trim()} (${mitigating.length})` },
          ] as const
        ).map((tab) => {
          const active = mobileCol === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMobileCol(tab.id)}
              className={`relative rounded-lg px-2.5 py-2 text-xs font-bold cursor-pointer ${
                active ? "bg-[#13245F] text-white shadow-xs" : "text-[#4A5578]"
              }`}
            >
              <span className="truncate block">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Dual-Column Split View */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Left Column: Risk Signals */}
        <div
          className={`${
            mobileCol === "risk" ? "block" : "hidden lg:block"
          } rounded-2xl border border-[#F3D89B] bg-[#FFFDF7] p-4 space-y-3 min-w-0`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <AlertTriangle className="h-4 w-4 text-[#C68B1C] shrink-0" />
              <h4 className="text-xs sm:text-sm font-bold text-[#0F1A3A] truncate">
                {u.riskColTitle}
              </h4>
            </div>
            <span className="rounded-full bg-[#FDF8EE] border border-[#F3D89B] px-2.5 py-0.5 text-[11px] font-mono font-bold text-[#9A670D]">
              {risks.length}
            </span>
          </div>

          {risks.length === 0 ? (
            <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5]/60 p-4 text-xs font-medium text-[#047857] flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{u.noRiskSignals}</span>
            </div>
          ) : (
            <motion.div
              variants={staggerContainer}
              initial="hidden"
              animate="visible"
              className="space-y-2.5"
            >
              {risks.map((sig) => {
                const isHigh = sig.severity === "high";
                return (
                  <motion.div
                    key={sig.signal_id}
                    variants={staggerItem}
                    whileHover={{ y: -1.5 }}
                    className={`rounded-xl border p-3.5 space-y-1.5 transition-shadow hover:shadow-xs ${
                      isHigh
                        ? "border-[#FECACA] bg-white"
                        : "border-[#EADBC0] bg-white"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold ${
                          isHigh
                            ? "bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]"
                            : "bg-[#FDF8EE] text-[#9A670D] border border-[#F3D89B]"
                        }`}
                      >
                        {sig.source_registry}
                      </span>
                      <span className="text-[11px] font-mono text-[#6A7592]">
                        {sig.event_date}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm font-bold text-[#0F1A3A] wrap-anywhere">
                      {lang === "bn" ? sig.title_bn : sig.title_en}
                    </p>
                    <p className="text-xs text-[#4A5578] leading-relaxed wrap-anywhere">
                      {lang === "bn" ? sig.detail_bn : sig.detail_en}
                    </p>
                  </motion.div>
                );
              })}
            </motion.div>
          )}
        </div>

        {/* Right Column: Mitigating / Benign Counter-Evidence Checked */}
        <div
          className={`${
            mobileCol === "benign" ? "block" : "hidden lg:block"
          } rounded-2xl border border-[#A7F3D0] bg-[#F4FDF9] p-4 space-y-3 min-w-0`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <ShieldCheck className="h-4 w-4 text-[#059669] shrink-0" />
              <h4 className="text-xs sm:text-sm font-bold text-[#0F1A3A] truncate">
                {u.benignColTitle}
              </h4>
            </div>
            <span className="rounded-full bg-white border border-[#A7F3D0] px-2.5 py-0.5 text-[11px] font-mono font-bold text-[#047857]">
              {mitigating.length} Checked
            </span>
          </div>

          <motion.div
            variants={staggerContainer}
            initial="hidden"
            animate="visible"
            className="space-y-2.5"
          >
            {mitigating.map((chk) => {
              const isCorroborated = chk.outcome === "corroborated_benign";
              const isRuledOut = chk.outcome === "no_benign_explanation";
              const badgeCls = isCorroborated
                ? "bg-[#059669] text-white"
                : isRuledOut
                ? "bg-[#FDF8EE] text-[#9A670D] border border-[#F3D89B]"
                : "bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0]";
              const badgeLabel = isCorroborated
                ? u.corroboratedBadge
                : isRuledOut
                ? u.ruledOutBadge
                : u.verifiedClearBadge;

              return (
                <motion.div
                  key={chk.check_id}
                  variants={staggerItem}
                  whileHover={{ y: -1.5 }}
                  className="rounded-xl border border-[#D1FAE5] bg-white p-3.5 space-y-1.5 transition-shadow hover:shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-mono font-semibold text-[#0F766E]">
                      {chk.registry_checked}
                    </span>
                    <span className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${badgeCls}`}>
                      {badgeLabel}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm font-bold text-[#0F1A3A] wrap-anywhere">
                    {lang === "bn" ? chk.title_bn : chk.title_en}
                  </p>
                  <p className="text-xs text-[#4A5578] leading-relaxed wrap-anywhere">
                    {lang === "bn" ? chk.detail_bn : chk.detail_en}
                  </p>
                </motion.div>
              );
            })}
          </motion.div>
        </div>
      </div>

      {/* Shield Summary + Interactive Investigator Action Bar */}
      <div className="rounded-2xl border border-[#DCE3F1] bg-[#F5F8FE] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs text-[#2B3558] leading-relaxed flex-1">
          {lang === "bn"
            ? bundle.false_positive_shield_note_bn
            : bundle.false_positive_shield_note_en}
        </p>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.96 }}
            transition={springSnappy}
            onClick={() => handleTriage("approved")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer ${
              triageDecision === "approved"
                ? "bg-[#13245F] text-white ring-2 ring-[#93C5FD]/60"
                : "bg-[#13245F] text-white hover:bg-[#1B2F82]"
            }`}
          >
            <Check className="h-3.5 w-3.5" />
            <span>{u.triageApproveLead}</span>
          </motion.button>

          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.96 }}
            transition={springSnappy}
            onClick={() => handleTriage("benign_dismissed")}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold cursor-pointer ${
              triageDecision === "benign_dismissed"
                ? "border-[#059669] bg-[#059669] text-white"
                : "border-[#A7F3D0] bg-[#ECFDF5] text-[#047857] hover:bg-[#D1FAE5]"
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>{u.triageDismissBenign}</span>
          </motion.button>

          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.96 }}
            transition={springSnappy}
            onClick={() => handleTriage("escalated")}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold cursor-pointer ${
              triageDecision === "escalated"
                ? "border-[#B91C1C] bg-[#B91C1C] text-white"
                : "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] hover:bg-[#FEE2E2]"
            }`}
          >
            <ArrowUpRight className="h-3.5 w-3.5" />
            <span>{u.triageEscalate}</span>
          </motion.button>
        </div>
      </div>

      {triageDecision && (
        <motion.div
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-3.5 py-2 text-xs font-semibold text-[#047857] font-mono"
        >
          ✓ {u.triageSavedNote} {triageDecision.toUpperCase()}
        </motion.div>
      )}
    </motion.section>
  );
}
