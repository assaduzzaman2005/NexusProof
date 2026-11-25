"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  FileSearch,
  Link2,
  ShieldAlert,
  Sparkles,
} from "lucide-react";

import { formatBdt } from "@/lib/api";
import type { Language } from "@/lib/i18n";
import { UI_TRANSLATIONS } from "@/lib/translations";
import {
  cleanEntityDisplayName,
  cleanExcerptForDisplay,
  maskIdentifier,
} from "@/lib/plainLanguage";
import type { DocumentUploadResult, StructuredIntakePayload } from "@/lib/types";
import { AnimatedIcon, springSnappy, staggerContainer, staggerItem } from "./MotionPrimitives";
import { StatusBadge } from "./StatusBadge";

interface DocumentEvidencePanelProps {
  uploadedDoc: DocumentUploadResult | null;
  structuredIntake?: StructuredIntakePayload | null;
  lang: Language;
  maskPii: boolean;
}

export function DocumentEvidencePanel({
  uploadedDoc,
  structuredIntake,
  lang,
  maskPii,
}: DocumentEvidencePanelProps) {
  const t = UI_TRANSLATIONS[lang] || UI_TRANSLATIONS.en;
  const [subTab, setSubTab] = useState<"entities" | "identifiers" | "relationships">("entities");
  const [intakeView, setIntakeView] = useState<"organized" | "raw">("organized");

  if (!uploadedDoc) {
    return (
      <div className="rounded-2xl border border-[#E4E0D8] bg-white p-6 text-sm text-[#5C564E]">
        {t.docNoUploadHint}
      </div>
    );
  }

  const telemetry = uploadedDoc.pipeline_telemetry || {};
  const structured = uploadedDoc.structured_intake || structuredIntake || null;
  const summary = uploadedDoc.evidence_summary;
  const entities = uploadedDoc.extracted_entities || [];
  const relationships = uploadedDoc.extracted_relationships || [];

  const entityItems = entities.filter((e) => e.item_kind !== "matching_identifier");
  const identifierItems = entities.filter((e) => e.item_kind === "matching_identifier");

  return (
    <div className="space-y-5">
      {/* 0. AI Reasoning & Messy Report Structuring Card (for Manual Text Intake) */}
      {structured && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border border-[#EADBC0] bg-[#FDF8EE] p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EADBC0] pb-4">
            <div className="flex items-start gap-2.5">
              <AnimatedIcon variant="pulse" ambient="pulse">
                <div className="h-9 w-9 rounded-xl bg-[#0B0F12] text-[#FBBF24] flex items-center justify-center shrink-0">
                  <Sparkles className="h-4.5 w-4.5" />
                </div>
              </AnimatedIcon>
              <div>
                <h4 className="text-base font-bold text-[#1C1A17]">
                  {t.docAiReasoningTitle}
                </h4>
                <p className="text-xs sm:text-sm text-[#5C564E]">
                  {lang === "bn"
                    ? structured.normalized_summary_bn
                    : structured.normalized_summary_en}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-[#EADBC0] bg-white px-3 py-1 text-xs font-bold text-[#9A6B12] font-mono tabular-nums">
                {t.docScoreLabel} {structured.input_quality_score}%
              </span>
              <span className="rounded-full border border-[#E4E0D8] bg-white px-3 py-1 text-xs font-semibold text-[#1C1A17] uppercase">
                {structured.detected_language}
              </span>
            </div>
          </div>

          {/* Normalization Metrics Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="rounded-xl border border-[#E4E0D8] bg-white p-3">
              <p className="text-[#787166] font-semibold">
                {t.docMetricAmounts}
              </p>
              <p className="text-base font-bold text-[#1C1A17] mt-0.5 font-mono tabular-nums">
                {structured.normalization_stats.amounts_normalized}
              </p>
            </div>
            <div className="rounded-xl border border-[#E4E0D8] bg-white p-3">
              <p className="text-[#787166] font-semibold">
                {t.docMetricDates}
              </p>
              <p className="text-base font-bold text-[#1C1A17] mt-0.5 font-mono tabular-nums">
                {structured.normalization_stats.dates_normalized}
              </p>
            </div>
            <div className="rounded-xl border border-[#E4E0D8] bg-white p-3">
              <p className="text-[#787166] font-semibold">
                {t.docMetricClauses}
              </p>
              <p className="text-base font-bold text-[#1C1A17] mt-0.5 font-mono tabular-nums">
                {structured.normalization_stats.clauses_reconstructed}
              </p>
            </div>
            <div className="rounded-xl border border-[#E4E0D8] bg-white p-3">
              <p className="text-[#787166] font-semibold">
                {t.docMetricSoftClues}
              </p>
              <p className="text-base font-bold text-[#1C1A17] mt-0.5 font-mono tabular-nums">
                {structured.normalization_stats.soft_clues_flagged}
              </p>
            </div>
          </div>

          {/* Interactive Organized Brief vs Original Messy Input */}
          <div className="rounded-2xl border border-[#E4E0D8] bg-white p-3 sm:p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex flex-wrap rounded-xl bg-[#EEECE6] p-1 text-xs font-semibold">
                {(
                  [
                    {
                      id: "organized" as const,
                      label: t.docOrganizedTab,
                    },
                    {
                      id: "raw" as const,
                      label: t.docRawTab,
                    },
                  ] as const
                ).map((tabOpt) => {
                  const active = intakeView === tabOpt.id;
                  return (
                    <motion.button
                      key={tabOpt.id}
                      type="button"
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.96 }}
                      transition={springSnappy}
                      onClick={() => setIntakeView(tabOpt.id)}
                      className="relative rounded-lg px-3 py-1.5 cursor-pointer"
                    >
                      {active && (
                        <motion.span
                          layoutId="raw-vs-organized-pill"
                          transition={springSnappy}
                          className="absolute inset-0 rounded-lg bg-[#0B0F12] shadow-xs"
                        />
                      )}
                      <span
                        className={`relative z-10 ${
                          active ? "text-white" : "text-[#5C564E] hover:text-[#1C1A17]"
                        }`}
                      >
                        {tabOpt.label}
                      </span>
                    </motion.button>
                  );
                })}
              </div>
              <span className="text-xs font-medium text-[#787166] font-mono">
                {structured.reasoning_engine_used}
              </span>
            </div>

            {intakeView === "organized" ? (
              <pre className="whitespace-pre-wrap rounded-xl border border-[#E4E0D8] bg-[#FAF9F6] p-4 font-mono text-xs text-[#1C1A17] leading-relaxed max-h-64 overflow-y-auto">
                {structured.structured_report_text}
              </pre>
            ) : (
              <div className="rounded-xl border border-[#EADBC0] bg-[#FDF8EE] p-4 text-xs sm:text-sm text-[#1C1A17] whitespace-pre-wrap leading-relaxed max-h-64 overflow-y-auto">
                {structured.raw_text}
              </div>
            )}
          </div>

          {/* AI Reasoning Trace Steps */}
          {structured.reasoning_steps && structured.reasoning_steps.length > 0 && (
            <motion.div
              variants={staggerContainer}
              initial="hidden"
              animate="visible"
              className="grid grid-cols-1 md:grid-cols-2 gap-3"
            >
              {structured.reasoning_steps.map((rs) => (
                <motion.div
                  key={rs.step}
                  variants={staggerItem}
                  className="rounded-xl border border-[#EADBC0] bg-white p-3.5 space-y-1"
                >
                  <div className="flex items-center gap-2">
                    <span className="h-5 w-5 rounded-full bg-[#0B0F12] text-[#FBBF24] text-xs font-bold flex items-center justify-center shrink-0">
                      {rs.step}
                    </span>
                    <p className="text-xs sm:text-sm font-bold text-[#1C1A17]">
                      {lang === "bn" ? rs.title_bn : rs.title_en}
                    </p>
                  </div>
                  <p className="text-xs text-[#5C564E] leading-relaxed pl-7">
                    {lang === "bn" ? rs.detail_bn : rs.detail_en}
                  </p>
                </motion.div>
              ))}
            </motion.div>
          )}
        </motion.div>
      )}
      {/* 1. AI Pipeline Telemetry & Confidence Separation */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-2xl border border-[#E4E0D8] bg-[#FAF9F6] p-4 sm:p-5 space-y-4 min-w-0"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <AnimatedIcon variant="pulse" ambient="pulse">
              <div className="h-8 w-8 rounded-lg bg-[#0B0F12] text-[#10B981] flex items-center justify-center shrink-0">
                <Cpu className="h-4.5 w-4.5" />
              </div>
            </AnimatedIcon>
            <h4 className="text-base font-bold text-[#1C1A17]">
              {t.docTelemetryTitle}
            </h4>
          </div>
          {telemetry.ner_fallback_occurred && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#EADBC0] bg-[#FDF8EE] px-3 py-0.5 text-xs font-semibold text-[#9A6B12]">
              <AlertTriangle className="h-3.5 w-3.5" />
              {t.docNerFallback}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs sm:text-sm">
          <div className="rounded-xl border border-[#E4E0D8] bg-white p-3.5">
            <p className="text-[#787166] font-semibold text-xs">OCR Engine</p>
            <p className="font-bold text-[#1C1A17] mt-0.5 wrap-anywhere text-sm font-mono">
              {telemetry.ocr_engine_used || "not_needed_digital_text"}
            </p>
            <p className="text-xs text-[#5C564E] mt-1">
              {t.docTrueOcr}{" "}
              <strong className="text-[#1C1A17]">
                {uploadedDoc.avg_ocr_confidence !== null && uploadedDoc.avg_ocr_confidence !== undefined
                  ? `${Math.round(uploadedDoc.avg_ocr_confidence * 100)}%`
                  : t.docNotAvailableDigital}
              </strong>
            </p>
          </div>

          <div className="rounded-xl border border-[#E4E0D8] bg-white p-3.5">
            <p className="text-[#787166] font-semibold text-xs">
              {t.docDigitalLayer}
            </p>
            <p className="font-bold text-[#1C1A17] mt-0.5 text-sm font-mono">
              {uploadedDoc.avg_text_extraction_confidence !== null &&
              uploadedDoc.avg_text_extraction_confidence !== undefined
                ? `${Math.round(uploadedDoc.avg_text_extraction_confidence * 100)}%`
                : t.docImageOcrOnly}
            </p>
            <p className="text-xs text-[#5C564E] mt-1">
              {t.docPagesProcessed} {uploadedDoc.pages_count}
            </p>
          </div>

          <div className="rounded-xl border border-[#E4E0D8] bg-white p-3.5">
            <p className="text-[#787166] font-semibold text-xs">NER Model</p>
            <p className="font-bold text-[#1C1A17] mt-0.5 wrap-anywhere text-sm font-mono">
              {telemetry.ner_model_used || "dslim/bert-base-NER"}
            </p>
            <p className="text-xs text-[#5C564E] mt-1">
              Threshold:{" "}
              <strong className="text-[#1C1A17] font-mono">
                {telemetry.entity_resolution_threshold ?? 0.72}
              </strong>
            </p>
          </div>

          <div className="rounded-xl border border-[#E4E0D8] bg-white p-3.5">
            <p className="text-[#787166] font-semibold text-xs">
              {t.docExtractedVsVerified}
            </p>
            <p className="font-bold text-[#1C1A17] mt-0.5 text-sm">
              <span className="text-[#059669]">{summary?.registry_verified ?? 0}</span>{" "}
              {t.docVerifiedWord} /{" "}
              <span className="text-[#9A6B12]">{summary?.extracted_unverified ?? 0}</span>{" "}
              {t.docUnverifiedWord}
            </p>
            <p className="text-xs text-[#5C564E] mt-1">
              {t.docRestrictedSkipped} {summary?.restricted_skipped ?? 0}
            </p>
          </div>
        </div>

        {(telemetry.bangla_accuracy_note_en || telemetry.bangla_accuracy_note_bn) && (
          <div className="rounded-xl border border-[#E4E0D8] bg-white px-4 py-3 text-xs sm:text-sm text-[#5C564E]">
            <strong className="text-[#1C1A17]">
              {t.docLangNoteLabel}
            </strong>{" "}
            {lang === "bn" ? telemetry.bangla_accuracy_note_bn : telemetry.bangla_accuracy_note_en}
          </div>
        )}

        {telemetry.warnings && telemetry.warnings.length > 0 && (
          <div className="rounded-xl border border-[#EADBC0] bg-[#FDF8EE] px-4 py-3 text-xs sm:text-sm text-[#9A6B12] space-y-1">
            <p className="font-bold">
              {t.docWarningsTitle}
            </p>
            {telemetry.warnings.map((w, i) => (
              <p key={i}>
                [{w.stage}] {w.error} &rarr; fallback: {w.fallback}
              </p>
            ))}
          </div>
        )}
      </motion.div>

      {/* 2. Sub-tabs: Entities | Matching Identifiers | Extracted Relationships */}
      <div className="rounded-2xl border border-[#E4E0D8] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEECE6] pb-3">
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-[#EEECE6] p-1">
            {(
              [
                {
                  id: "entities" as const,
                  icon: FileSearch,
                  label: `${t.docTabEntities} (${entityItems.length})`,
                },
                {
                  id: "identifiers" as const,
                  icon: ShieldAlert,
                  label: `${t.docTabIdentifiers} (${identifierItems.length})`,
                },
                {
                  id: "relationships" as const,
                  icon: Link2,
                  label: `${t.docTabRelationships} (${relationships.length})`,
                },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = subTab === tab.id;
              return (
                <motion.button
                  key={tab.id}
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.96 }}
                  transition={springSnappy}
                  onClick={() => setSubTab(tab.id)}
                  className="relative inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  {active && (
                    <motion.span
                      layoutId="evidence-subtab-pill"
                      transition={springSnappy}
                      className="absolute inset-0 rounded-lg bg-[#0B0F12] shadow-xs"
                    />
                  )}
                  <span
                    className={`relative z-10 inline-flex items-center gap-1.5 ${
                      active ? "text-white" : "text-[#5C564E] hover:text-[#1C1A17]"
                    }`}
                  >
                    <AnimatedIcon variant="lift">
                      <Icon className="h-3.5 w-3.5" />
                    </AnimatedIcon>
                    <span>{tab.label}</span>
                  </span>
                </motion.button>
              );
            })}
          </div>
          <span className="text-xs text-[#5C564E]">
            {t.docUnverifiedRuleNote}
          </span>
        </div>

        {subTab !== "relationships" ? (
          <div className="overflow-x-auto rounded-xl border border-[#E4E0D8]">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-[#FAF9F6] text-[#1C1A17] border-b border-[#E4E0D8]">
                <tr>
                  <th className="px-3.5 py-2.5 font-semibold">
                    {t.docColType}
                  </th>
                  <th className="px-3.5 py-2.5 font-semibold">
                    {t.docColValue}
                  </th>
                  <th className="px-3.5 py-2.5 font-semibold">
                    {t.docColTier}
                  </th>
                  <th className="px-3.5 py-2.5 font-semibold">
                    {t.docColDetail}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEECE6]">
                {(subTab === "entities" ? entityItems : identifierItems).length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-4 text-[#5C564E]">
                      {t.docEmptyCategory}
                    </td>
                  </tr>
                ) : (
                  (subTab === "entities" ? entityItems : identifierItems).map((item, idx) => {
                    const shouldMask =
                      maskPii &&
                      ["NID", "PASSPORT", "ETIN", "PAYEE_ACCOUNT"].includes(item.entity_type);
                    const cleanedVal = cleanEntityDisplayName(item.value);
                    const valDisplay = shouldMask
                      ? maskIdentifier(cleanedVal, true)
                      : cleanedVal;
                    return (
                      <tr key={`${item.entity_type}-${idx}`} className="bg-white">
                        <td className="px-3.5 py-2.5 font-mono text-xs font-semibold text-[#5C564E] whitespace-nowrap">
                          {item.entity_type}
                        </td>
                        <td className="px-3.5 py-2.5 font-semibold text-[#1C1A17] wrap-anywhere">
                          {valDisplay}
                        </td>
                        <td className="px-3.5 py-2.5 whitespace-nowrap">
                          <StatusBadge
                            status={item.evidence_tier || item.verification_status}
                            compact
                            lang={lang}
                          />
                        </td>
                        <td className="px-3.5 py-2.5 text-[#5C564E] wrap-anywhere">
                          {item.verified_source_registry ? (
                            <span className="inline-flex items-center gap-1 text-[#059669] font-semibold mr-1.5">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {`${t.docVerifiedWord} (${item.verified_source_registry}):`}
                            </span>
                          ) : null}
                          {item.resolution_reason}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="space-y-2.5">
            {relationships.length === 0 ? (
              <p className="text-sm text-[#5C564E]">
                {t.docEmptyRelationships}
              </p>
            ) : (
              relationships.map((rel) => (
                <motion.div
                  key={rel.rel_id}
                  whileHover={{ y: -2 }}
                  className="rounded-xl border border-[#E4E0D8] bg-[#FAF9F6] p-4 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm"
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <p className="font-bold text-[#1C1A17]">
                      {cleanEntityDisplayName(rel.source_value)} &rarr;{" "}
                      <span className="text-[#9A6B12]">{rel.relation_type}</span> &rarr;{" "}
                      {cleanEntityDisplayName(rel.target_value)}
                      {rel.amount_bdt ? ` (${formatBdt(rel.amount_bdt, lang)})` : ""}
                    </p>
                    <p className="text-[#5C564E] wrap-anywhere">
                      {cleanExcerptForDisplay(rel.excerpt)}
                    </p>
                  </div>
                  <StatusBadge
                    status={rel.evidence_tier || rel.verification_status}
                    compact
                    lang={lang}
                  />
                </motion.div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
