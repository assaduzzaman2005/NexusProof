"use client";

import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Download,
  Lock,
  Printer,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

import { formatBdt, getExportUrl } from "@/lib/api";
import { getDatabaseDisplayMeta, type Language } from "@/lib/i18n";
import { UI_TRANSLATIONS } from "@/lib/translations";
import {
  cleanEntityDisplayName,
  formatSourceCitation,
  getPlainCaseTitle,
  getPlainEdgeLabel,
  getPlainNodeRole,
  getShortCaseRef,
  maskIdentifier,
} from "@/lib/plainLanguage";
import type { CaseDetail, GraphEdge, GraphNode } from "@/lib/types";
import { AnimatedIcon, springSnappy } from "./MotionPrimitives";

interface OfficialDossierModalProps {
  caseDetail: CaseDetail;
  lang?: Language;
  excludedDbs?: string[];
  maskPii?: boolean;
  onDownloadAudit?: () => void;
}

type PageFilter = "all" | 1 | 2 | 3;

const DB_META: Record<string, { en: string; bn: string; fg: string; bg: string }> = {
  BPPA_EGP: { en: "BPPA e-GP", bn: "BPPA ই-জিপি", fg: "#1E293B", bg: "#F5F4F0" },
  RJSC_FORM12: { en: "RJSC Form-12", bn: "RJSC কোম্পানি", fg: "#6D28D9", bg: "#F5F3FF" },
  EC_NID_BDRIS: { en: "EC NID + Family", bn: "EC NID ও পরিবার", fg: "#059669", bg: "#ECFDF5" },
  NBR_ETIN_DLRMS: { en: "NBR Tax + Land", bn: "NBR কর ও ভূমি", fg: "#C68B1C", bg: "#FDF8EE" },
  BFIU_IBAS_BANK: { en: "BFIU Bank Trail", bn: "BFIU ব্যাংক", fg: "#B91C1C", bg: "#FEF2F2" },
  MOPA_CAG_ACC: { en: "MoPA + Audit", bn: "MoPA অডিট", fg: "#0F766E", bg: "#F0FDFA" },
};

const NODE_STYLE: Record<string, { fg: string; bg: string }> = {
  GovernmentAgency: { fg: "#059669", bg: "#ECFDF5" },
  Contract: { fg: "#1E293B", bg: "#F5F4F0" },
  Official: { fg: "#0F766E", bg: "#F0FDFA" },
  PublicOfficial: { fg: "#0F766E", bg: "#F0FDFA" },
  Person: { fg: "#6D28D9", bg: "#F5F3FF" },
  Company: { fg: "#C68B1C", bg: "#FDF8EE" },
  Address: { fg: "#B91C1C", bg: "#FEF2F2" },
  BankAccount: { fg: "#B91C1C", bg: "#FEF2F2" },
};

function resolveDbMeta(
  dbCode?: string,
  sourceAuthority?: string,
  edgeType?: string,
  lang: Language = "en"
) {
  const t = UI_TRANSLATIONS[lang] || UI_TRANSLATIONS.en;
  const code = String(dbCode || "").toUpperCase();
  if (code in DB_META) {
    const m = DB_META[code];
    const lbl = lang === "bn" ? m.bn : lang === "en" ? m.en : getDatabaseDisplayMeta(code, lang).label;
    return { code, label: lbl, fg: m.fg, bg: m.bg };
  }
  const auth = String(sourceAuthority || "").toUpperCase();
  const et = String(edgeType || "").toUpperCase();
  let mapped = "";
  if (auth.includes("BFIU") || auth.includes("IBAS") || et === "PAID_TO") mapped = "BFIU_IBAS_BANK";
  else if (auth.includes("RJSC") || ["OWNS", "CONTROLS", "DIRECTOR_OF"].includes(et)) mapped = "RJSC_FORM12";
  else if (auth.includes("NID") || auth.includes("BDRIS") || et === "DECLARED_RELATION") mapped = "EC_NID_BDRIS";
  else if (auth.includes("MOPA") || auth.includes("GEMS") || et === "OFFICIAL_PARTICIPATED_IN_DECISION") mapped = "MOPA_CAG_ACC";
  else if (auth.includes("NBR") || auth.includes("DLRMS") || et === "SHARES_ADDRESS_WITH") mapped = "NBR_ETIN_DLRMS";
  else if (auth.includes("BPPA") || auth.includes("EGP") || et === "TENDER_AWARDED_TO") mapped = "BPPA_EGP";
  if (mapped && mapped in DB_META) {
    const m = DB_META[mapped];
    const lbl = lang === "bn" ? m.bn : lang === "en" ? m.en : getDatabaseDisplayMeta(mapped, lang).label;
    return { code: mapped, label: lbl, fg: m.fg, bg: m.bg };
  }
  return {
    code: "DOCUMENT_CLAIM",
    label: t.dossierDocClaim,
    fg: "#64748B",
    bg: "#F8FAFC",
  };
}

function getNodeAttr(node: GraphNode, lang: Language, maskPii: boolean): string {
  const t = UI_TRANSLATIONS[lang] || UI_TRANSLATIONS.en;
  if (node.nid_10_digit && node.nid_10_digit !== "UNVERIFIED_OCR_MISSING") {
    return `NID: ${maskIdentifier(node.nid_10_digit, maskPii)}`;
  }
  if (node.nid_10_digit === "UNVERIFIED_OCR_MISSING") {
    return t.dossierNidMissing;
  }
  if (node.company_reg_no) {
    return `Reg: ${node.company_reg_no}`;
  }
  if ((node.award_amount_bdt || 0) > 0 && node.node_type === "Contract") {
    return formatBdt(node.award_amount_bdt, lang);
  }
  return `ID: ${node.node_id}`;
}

export function OfficialDossierModal({
  caseDetail,
  lang = "en",
  excludedDbs = [],
  maskPii = true,
  onDownloadAudit,
}: OfficialDossierModalProps) {
  const t = UI_TRANSLATIONS[lang] || UI_TRANSLATIONS.en;
  const [pageFilter, setPageFilter] = useState<PageFilter>("all");
  const [zoom, setZoom] = useState<number>(100);

  const refId = getShortCaseRef(caseDetail.case_id);
  const cleanTitle = getPlainCaseTitle(
    caseDetail.case_id,
    caseDetail.title_en,
    lang,
    caseDetail.title_bn
  );
  const banner = caseDetail.decision_banner;
  const dbCards = useMemo(
    () => caseDetail.database_verification_matrix || [],
    [caseDetail.database_verification_matrix]
  );

  const anomalyCount = dbCards.filter((d) => d.status === "anomaly_detected").length;
  const holdCount = dbCards.filter((d) => d.status === "identity_hold").length;
  const flaggedCount = anomalyCount + holdCount;
  const cleanCount = dbCards.filter((d) => d.status === "verified_clean").length;
  const skippedCount = dbCards.filter((d) => d.status === "restricted_avoided").length;

  const urgency = banner?.urgency_level || "audit_recommended";
  const decisionTone =
    urgency === "no_audit_needed"
      ? {
          cardBg: "bg-[#ECFDF5] border-[#059669]/40",
          badgeBg: "bg-[#059669] text-white",
          hex: "#059669",
          badgeLabel:
            (lang === "bn" ? banner?.verdict_badge_bn : banner?.verdict_badge_en) || "CLEAN",
        }
      : urgency === "identity_check_required"
      ? {
          cardBg: "bg-[#FDF8EE] border-[#C68B1C]/45",
          badgeBg: "bg-[#C68B1C] text-white",
          hex: "#C68B1C",
          badgeLabel:
            (lang === "bn" ? banner?.verdict_badge_bn : banner?.verdict_badge_en) || "HOLD",
        }
      : {
          cardBg: "bg-[#FEF2F2] border-[#DC2626]/40",
          badgeBg: "bg-[#B91C1C] text-white",
          hex: "#B91C1C",
          badgeLabel:
            (lang === "bn" ? banner?.verdict_badge_bn : banner?.verdict_badge_en) || "REVIEW",
        };

  // Venn Group States
  const vennGroups = useMemo(() => {
    const byId = new Map(dbCards.map((c) => [c.db_code || c.db_id, c]));
    const check = (ids: string[]) => {
      const items = ids.map((id) => byId.get(id)).filter(Boolean);
      if (items.length === 0) return "skipped";
      if (items.some((x) => x?.status === "anomaly_detected")) return "signal";
      if (items.some((x) => x?.status === "identity_hold")) return "hold";
      if (items.every((x) => x?.status === "restricted_avoided")) return "skipped";
      return "clean";
    };
    return [
      {
        title: t.dossierVennTendersAudit,
        sub: "BPPA + MoPA",
        color: "#0F766E",
        state: check(["BPPA_EGP", "MOPA_CAG_ACC"]),
      },
      {
        title: t.dossierVennOwnersId,
        sub: "RJSC + NID",
        color: "#6D28D9",
        state: check(["RJSC_FORM12", "EC_NID_BDRIS"]),
      },
      {
        title: t.dossierVennMoneyTax,
        sub: "BFIU + NBR",
        color: "#B91C1C",
        state: check(["BFIU_IBAS_BANK", "NBR_ETIN_DLRMS"]),
      },
    ];
  }, [dbCards, t]);

  // ER Nodes & Unique Database-Tagged Connections
  const erData = useMemo(() => {
    const nodeMap = new Map(caseDetail.node_details.map((n) => [n.node_id, n]));
    const rawEdges: GraphEdge[] =
      caseDetail.edges && caseDetail.edges.length > 0
        ? caseDetail.edges
        : (caseDetail.timeline_events || []).map((ev, idx) => ({
            edge_id: ev.edge_id || `ev-${idx}`,
            edge_type: ev.event_type,
            source_node: ev.source_node,
            target_node: ev.target_node,
            effective_date: ev.event_date,
            effective_date_range: ev.event_date,
            source_authority: ev.document_reference,
            document_reference: ev.document_reference,
            source_excerpt: ev.excerpt,
            extraction_method_raw: "direct_source",
            human_reviewer_verified: ev.verification_status === "Verified fact",
            data_classification: "public",
            verification_status:
              ev.verification_status === "Verified fact" ? "Verified fact" : "Unverified link",
            amount_bdt: ev.amount_bdt,
            is_soft_clue: ev.is_soft_clue,
            metadata: {
              source_document: ev.document_reference,
              page_or_record_id: "1",
              effective_date_range: ev.event_date,
              text_excerpt: ev.excerpt,
              extraction_method: "direct_source",
              verification_status: "human_verified",
              formal_status: "Verified fact",
              data_classification: "public",
            },
          }));

    const seenPairs = new Set<string>();
    const dedupEdges = rawEdges.filter((e) => {
      if (!e.source_node || !e.target_node || e.source_node === e.target_node) return false;
      const k = `${e.source_node}->${e.target_node}:${e.edge_type}`;
      if (seenPairs.has(k)) return false;
      seenPairs.add(k);
      return true;
    });

    const selectedNodes: GraphNode[] = [];
    const seenNodes = new Set<string>();
    const addNode = (id: string) => {
      const n = nodeMap.get(id);
      if (n && !seenNodes.has(id) && selectedNodes.length < 6) {
        seenNodes.add(id);
        selectedNodes.push(n);
      }
    };
    for (const al of caseDetail.alerts || []) {
      for (const nid of al.involved_nodes || []) addNode(nid);
    }
    for (const ed of dedupEdges) {
      addNode(ed.source_node);
      addNode(ed.target_node);
    }
    for (const n of caseDetail.node_details || []) {
      addNode(n.node_id);
    }

    const activeEdges = dedupEdges
      .filter((e) => seenNodes.has(e.source_node) && seenNodes.has(e.target_node))
      .slice(0, 7);

    const dbNames: string[] = [];
    for (const ed of activeEdges) {
      const meta = resolveDbMeta(ed.db_code, ed.source_authority, ed.edge_type, lang);
      if (!dbNames.includes(meta.label)) dbNames.push(meta.label);
    }

    return { nodes: selectedNodes, nodeMap, edges: activeEdges, dbNames };
  }, [caseDetail, lang]);

  const payBars = useMemo(() => {
    const palette = [
      { color: "#0F766E", bg: "#F0FDFA" },
      { color: "#C68B1C", bg: "#FDF8EE" },
      { color: "#6D28D9", bg: "#F5F3FF" },
      { color: "#B91C1C", bg: "#FEF2F2" },
    ];
    const items: Array<{ label: string; amount: number; pctLabel: string; color: string; bg: string }> = [];
    const award = caseDetail.award_amount_bdt || 0;
    if (award > 0) {
      items.push({
        label: `${t.finAwardLabel} (${caseDetail.contract_id})`,
        amount: award,
        pctLabel: "100%",
        color: "#1E293B",
        bg: "#EEECE6",
      });
    }
    const payEvents = (caseDetail.timeline_events || []).filter(
      (ev) => ev.event_type === "PAID_TO" && (ev.amount_bdt ?? 0) > 0
    );
    payEvents.slice(0, 4).forEach((ev, idx) => {
      const s = cleanEntityDisplayName(
        lang === "bn" ? ev.source_label_bn || ev.source_label_en : ev.source_label_en
      );
      const t = cleanEntityDisplayName(
        lang === "bn" ? ev.target_label_bn || ev.target_label_en : ev.target_label_en
      );
      const amt = Number(ev.amount_bdt || 0);
      const isLastLoop = caseDetail.is_financial_cycle && idx === Math.min(3, payEvents.length - 1);
      const tone = isLastLoop ? { color: "#DC2626", bg: "#FEF2F2" } : palette[idx % palette.length];
      items.push({
        label: `${s} → ${t} (${ev.event_date})`,
        amount: amt,
        pctLabel: award > 0 ? `${Math.round((amt / award) * 100)}%` : "",
        color: tone.color,
        bg: tone.bg,
      });
    });
    return items;
  }, [caseDetail, lang]);

  const maxPayAmt = Math.max(...payBars.map((p) => p.amount), 1);
  const showPage = (p: 1 | 2 | 3) => pageFilter === "all" || pageFilter === p;
  const pdfDownloadUrl = getExportUrl(caseDetail.case_id, "pdf", {
    lang,
    excludedDbs,
    maskPii,
  });

  // Compute SVG Donut arcs cleanly using circumference offsets
  const donutSegs = useMemo(() => {
    const raw = [
      { label: t.dossierSegSignal, count: anomalyCount, color: "#DC2626" },
      { label: t.dossierSegClean, count: cleanCount, color: "#059669" },
      { label: t.dossierSegHold, count: holdCount, color: "#D97706" },
      { label: t.dossierSegSkipped, count: skippedCount, color: "#94A3B8" },
    ];
    const total = Math.max(1, raw.reduce((s, x) => s + x.count, 0));
    const r = 42;
    const circ = 2 * Math.PI * r;
    const { arcs } = raw.reduce<{
      acc: number;
      arcs: Array<(typeof raw)[number] & { dashArray: string; dashOffset: number }>;
    }>(
      (state, seg) => {
        const len = (seg.count / total) * circ;
        const nextArc = {
          ...seg,
          dashArray: `${len} ${circ - len}`,
          dashOffset: -state.acc,
        };
        return { acc: state.acc + len, arcs: [...state.arcs, nextArc] };
      },
      { acc: 0, arcs: [] }
    );
    return { total, r, circ, arcs };
  }, [anomalyCount, cleanCount, holdCount, skippedCount, lang]);

  // Evidence Mix Counts (Page 3)
  const evList = caseDetail.timeline_events || [];
  const verifiedEvCnt = evList.filter((e) => e.verification_status === "Verified fact" && !e.is_soft_clue).length;
  const softEvCnt = evList.filter((e) => e.is_soft_clue).length;
  const unverifiedEvCnt = Math.max(0, evList.length - verifiedEvCnt - softEvCnt);
  const evTot = Math.max(1, verifiedEvCnt + softEvCnt + unverifiedEvCnt);

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 rounded-2xl border border-[#E4E0D8] bg-white px-3 sm:px-4 py-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[#EEECE6] p-1 w-full sm:w-auto justify-between sm:justify-start">
          {(["all", 1, 2, 3] as PageFilter[]).map((tab) => {
            const active = pageFilter === tab;
            return (
              <motion.button
                key={String(tab)}
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.96 }}
                transition={springSnappy}
                onClick={() => setPageFilter(tab)}
                className="relative rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer"
              >
                {active && (
                  <motion.span
                    layoutId="pdf-page-pill"
                    transition={springSnappy}
                    className="absolute inset-0 rounded-lg bg-[#0B0F12] shadow-xs"
                  />
                )}
                <span className={`relative z-10 ${active ? "text-white" : "text-[#5C564E] hover:text-[#1C1A17]"}`}>
                  {tab === "all"
                    ? t.dossierAllPages
                    : `${t.dossierPageLabel} ${tab}`}
                </span>
              </motion.button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-xl border border-[#E4E0D8] bg-[#FAF9F6] p-1">
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={() => setZoom((z) => Math.max(75, z - 10))}
              className="rounded-lg p-1.5 text-[#5C564E] hover:bg-white hover:text-[#1C1A17] cursor-pointer"
              aria-label="Zoom out"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </motion.button>
            <span className="px-2 text-xs font-semibold text-[#1C1A17] font-mono tabular-nums">{zoom}%</span>
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={() => setZoom((z) => Math.min(125, z + 10))}
              className="rounded-lg p-1.5 text-[#5C564E] hover:bg-white hover:text-[#1C1A17] cursor-pointer"
              aria-label="Zoom in"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </motion.button>
          </div>

          <motion.a
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.98 }}
            href={pdfDownloadUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => onDownloadAudit?.()}
            className="shimmer-cta inline-flex items-center gap-1.5 rounded-xl bg-[#0B0F12] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E293B] transition-colors"
          >
            <AnimatedIcon variant="nudge">
              <Download className="h-3.5 w-3.5 text-[#FBBF24]" />
            </AnimatedIcon>
            <span>{t.dossierDownloadPdf}</span>
          </motion.a>

          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E0D8] bg-white px-3.5 py-2 text-xs font-semibold text-[#1C1A17] hover:bg-[#FAF9F6] cursor-pointer"
          >
            <AnimatedIcon variant="lift">
              <Printer className="h-3.5 w-3.5" />
            </AnimatedIcon>
            <span>{t.dossierPrint}</span>
          </motion.button>
        </div>
      </div>

      {/* Preview Canvas */}
      <div className="rounded-2xl border border-[#E4E0D8] bg-[#EEECE6]/70 p-2.5 sm:p-4 md:p-6 overflow-x-hidden">
        <div
          style={{
            transform: zoom === 100 ? undefined : `scale(${zoom / 100})`,
            transformOrigin: "top center",
          }}
          className="mx-auto max-w-[840px] space-y-6 transition-transform duration-150"
        >
          {/* PAGE 1: Infographic Verdict + Donut + Venn + 6 Tiles + 3-Step Story */}
          {showPage(1) && (
            <motion.article
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="print-page-sheet rounded-2xl border border-[#E4E0D8] bg-white p-4 sm:p-6 md:p-8 shadow-xs space-y-5"
            >
              <PageHeader
                pageNum={1}
                title={t.dossierPage1Title}
                refId={refId}
                contractId={caseDetail.contract_id}
                lang={lang}
              />

              {/* Compact Layman Verdict Banner */}
              <div className={`rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${decisionTone.cardBg}`}>
                <div className="space-y-1.5 flex-1 min-w-0">
                  <span className={`inline-block rounded-full px-3 py-0.5 text-xs font-bold tracking-wide ${decisionTone.badgeBg}`}>
                    {decisionTone.badgeLabel}
                  </span>
                  <h4 className="text-base sm:text-lg font-bold text-[#1C1A17] wrap-anywhere">
                    {lang === "bn" ? banner?.verdict_title_bn || cleanTitle : banner?.verdict_title_en || cleanTitle}
                  </h4>
                  <p className="text-xs sm:text-sm text-[#5C564E] leading-relaxed wrap-anywhere">
                    {lang === "bn"
                      ? banner?.direct_reason_bn || caseDetail.case_summary_bn
                      : banner?.direct_reason_en || caseDetail.case_summary_en}
                  </p>
                </div>
                <div className="rounded-xl border border-[#E4E0D8] bg-white px-4 py-3 text-center shrink-0 w-full sm:w-auto sm:min-w-[155px]">
                  <p className="text-[11px] font-bold uppercase text-[#787166]">
                    {t.kpiReviewedValue}
                  </p>
                  <p className="text-base font-bold text-[#1C1A17] font-mono tabular-nums mt-0.5">
                    {formatBdt(caseDetail.award_amount_bdt, lang)}
                  </p>
                  <p className="text-xs font-bold mt-0.5" style={{ color: decisionTone.hex }}>
                    {flaggedCount > 0
                      ? `${flaggedCount} ${t.dossierSignalsWord}`
                      : t.dossierAllClear}
                  </p>
                </div>
              </div>

              {/* Dual Infographic Charts Row: Donut + Venn */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Left: Donut Chart */}
                <div className="rounded-2xl border border-[#E4E0D8] bg-[#FAF9F6] p-4 space-y-3">
                  <h4 className="text-xs sm:text-sm font-bold text-[#1C1A17]">
                    {t.dossierPieTitle}
                  </h4>
                  <div className="flex items-center justify-center py-1">
                    <div className="relative w-32 h-32">
                      <svg viewBox="0 0 110 110" className="w-full h-full -rotate-90">
                        {donutSegs.arcs.map(
                          (arc) =>
                            arc.count > 0 && (
                              <circle
                                key={arc.label}
                                cx="55"
                                cy="55"
                                r={donutSegs.r}
                                fill="transparent"
                                stroke={arc.color}
                                strokeWidth="18"
                                strokeDasharray={arc.dashArray}
                                strokeDashoffset={arc.dashOffset}
                              />
                            )
                        )}
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                        <span className="text-base font-bold text-[#1C1A17] font-mono">
                          {flaggedCount > 0 ? `${flaggedCount}/${dbCards.length || 6}` : `${cleanCount}/${dbCards.length || 6}`}
                        </span>
                        <span className="text-[10px] font-bold uppercase" style={{ color: decisionTone.hex }}>
                          {flaggedCount > 0
                            ? t.dossierSignalBadge
                            : t.dossierCleanBadge}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {donutSegs.arcs.map((a) => (
                      <div key={a.label} className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: a.color }} />
                        <span className="text-[#1C1A17] font-semibold">
                          {a.label}: <span className="font-mono">{a.count}</span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Right: 3-Circle Venn Diagram */}
                <div className="rounded-2xl border border-[#E4E0D8] bg-[#FAF9F6] p-4 space-y-2">
                  <h4 className="text-xs sm:text-sm font-bold text-[#1C1A17]">
                    {t.dossierVennTitle}
                  </h4>
                  <div className="flex items-center justify-center">
                    <svg viewBox="0 0 280 185" className="w-full max-w-[270px] h-auto">
                      {/* Top Circle */}
                      <circle
                        cx="140"
                        cy="66"
                        r="48"
                        fill={vennGroups[0].state === "skipped" ? "#94A3B8" : vennGroups[0].color}
                        fillOpacity={vennGroups[0].state === "skipped" ? 0.08 : 0.22}
                        stroke={vennGroups[0].state === "skipped" ? "#94A3B8" : vennGroups[0].color}
                        strokeWidth={vennGroups[0].state === "signal" ? 2.5 : 1.6}
                        strokeDasharray={vennGroups[0].state === "skipped" ? "4 3" : undefined}
                      />
                      {/* Bottom-Left Circle */}
                      <circle
                        cx="102"
                        cy="122"
                        r="48"
                        fill={vennGroups[1].state === "skipped" ? "#94A3B8" : vennGroups[1].color}
                        fillOpacity={vennGroups[1].state === "skipped" ? 0.08 : 0.22}
                        stroke={vennGroups[1].state === "skipped" ? "#94A3B8" : vennGroups[1].color}
                        strokeWidth={vennGroups[1].state === "signal" ? 2.5 : 1.6}
                        strokeDasharray={vennGroups[1].state === "skipped" ? "4 3" : undefined}
                      />
                      {/* Bottom-Right Circle */}
                      <circle
                        cx="178"
                        cy="122"
                        r="48"
                        fill={vennGroups[2].state === "skipped" ? "#94A3B8" : vennGroups[2].color}
                        fillOpacity={vennGroups[2].state === "skipped" ? 0.08 : 0.22}
                        stroke={vennGroups[2].state === "skipped" ? "#94A3B8" : vennGroups[2].color}
                        strokeWidth={vennGroups[2].state === "signal" ? 2.5 : 1.6}
                        strokeDasharray={vennGroups[2].state === "skipped" ? "4 3" : undefined}
                      />
                      {/* Labels */}
                      <text x="140" y="42" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#1C1A17">
                        {vennGroups[0].title}
                      </text>
                      <text x="140" y="54" textAnchor="middle" fontSize="8" fontWeight="700" fill={vennGroups[0].color}>
                        {vennGroups[0].sub}
                      </text>
                      <text x="84" y="132" textAnchor="middle" fontSize="9" fontWeight="700" fill="#1C1A17">
                        {vennGroups[1].title}
                      </text>
                      <text x="84" y="144" textAnchor="middle" fontSize="8" fontWeight="700" fill={vennGroups[1].color}>
                        {vennGroups[1].sub}
                      </text>
                      <text x="196" y="132" textAnchor="middle" fontSize="9" fontWeight="700" fill="#1C1A17">
                        {vennGroups[2].title}
                      </text>
                      <text x="196" y="144" textAnchor="middle" fontSize="8" fontWeight="700" fill={vennGroups[2].color}>
                        {vennGroups[2].sub}
                      </text>
                      {/* Center Overlap Badge */}
                      <rect x="97" y="88" width="86" height="22" rx="11" fill={decisionTone.hex} stroke="#FFFFFF" strokeWidth="1.5" />
                      <text x="140" y="102" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#FFFFFF">
                        {urgency === "audit_recommended"
                          ? t.dossierVennLinkCaught
                          : urgency === "identity_check_required"
                          ? t.dossierVennIdHold
                          : t.dossierAllClear}
                      </text>
                    </svg>
                  </div>
                  <p className="text-[11px] text-center text-[#5C564E]">
                    {t.dossierVennCaption}
                  </p>
                </div>
              </div>

              {/* Compact 3x2 Database Visual Tiles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {dbCards.map((card) => {
                  const isSkipped = card.status === "restricted_avoided";
                  const isHold = card.status === "identity_hold";
                  const isFlag = card.status === "anomaly_detected";
                  const dbMeta = resolveDbMeta(card.db_id || card.db_code, card.portal_name, "", lang);
                  const trDb = getDatabaseDisplayMeta(card.db_code || card.db_id, lang);
                  const statusTxt =
                    lang === "bn"
                      ? card.direct_status_bn || card.badge_text
                      : lang === "en"
                      ? card.direct_status_en || card.badge_text
                      : isSkipped
                      ? t.dossierSegSkipped
                      : isHold
                      ? t.dossierSegHold
                      : isFlag
                      ? t.dossierSegSignal
                      : t.dossierSegClean;
                  return (
                    <div
                      key={card.db_id}
                      className={`rounded-xl border overflow-hidden ${
                        isSkipped
                          ? "bg-[#FAF9F6] border-[#E4E0D8] border-dashed"
                          : isHold
                          ? "bg-[#FDF8EE] border-[#EADBC0]"
                          : isFlag
                          ? "bg-[#FEF2F2] border-[#FECACA]"
                          : "bg-[#ECFDF5]/60 border-[#A7F3D0]"
                      }`}
                    >
                      <div
                        style={{ backgroundColor: isSkipped ? "#64748B" : dbMeta.fg }}
                        className="px-3 py-1.5 flex items-center justify-between text-white text-[11px] font-bold"
                      >
                        <span className="truncate">{card.portal_name || card.db_id}</span>
                        <span className="text-[10px] uppercase text-[#FDE68A]">
                          {card.access_tier === "restricted" ? t.tierRestricted : card.access_tier === "authorized" ? t.tierAuthorized : t.tierPublic}
                        </span>
                      </div>
                      <div className="p-3 space-y-1.5">
                        <h4 className="text-xs sm:text-sm font-bold text-[#1C1A17] line-clamp-1">
                          {lang === "bn"
                            ? card.clean_title_bn || card.clean_title
                            : lang === "en"
                            ? card.clean_title || card.db_title
                            : trDb.label}
                        </h4>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            isSkipped
                              ? "bg-[#EEECE6] text-[#5C564E]"
                              : isHold
                              ? "bg-[#FEF3C7] text-[#9A6B12]"
                              : isFlag
                              ? "bg-[#FFE4E6] text-[#B91C1C]"
                              : "bg-[#DCFCE7] text-[#047857]"
                          }`}
                        >
                          {isSkipped ? (
                            <Lock className="h-3 w-3" />
                          ) : isFlag || isHold ? (
                            <AlertCircle className="h-3 w-3" />
                          ) : (
                            <CheckCircle2 className="h-3 w-3" />
                          )}
                          <span>{statusTxt}</span>
                        </span>
                        <p className="text-xs text-[#5C564E] line-clamp-2">
                          {lang === "bn"
                            ? card.simple_finding_bn || card.simple_finding_en
                            : lang === "en"
                            ? card.simple_finding_en || card.finding_summary
                            : trDb.desc}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* In 3 Simple Steps Visual Story Strip */}
              <div className="rounded-2xl border border-[#E4E0D8] bg-[#EEECE6]/60 p-4 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wide text-[#1C1A17]">
                  {t.dossierStepsHeading}
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    {
                      num: "1",
                      bg: "#0B0F12",
                      title: t.dossierStep1Title,
                      desc: `${cleanTitle} (${formatBdt(caseDetail.award_amount_bdt, lang)})`,
                    },
                    {
                      num: "2",
                      bg: "#C68B1C",
                      title: t.dossierStep2Title,
                      desc:
                        erData.dbNames.length > 0
                          ? `${t.dossierCaughtVia} ${erData.dbNames.slice(0, 3).join(", ")}`
                          : t.dossierAllNormal,
                    },
                    {
                      num: "3",
                      bg: decisionTone.hex,
                      title: t.dossierStep3Title,
                      desc:
                        urgency === "audit_recommended"
                          ? t.dossierActionAudit
                          : urgency === "identity_check_required"
                          ? t.dossierActionId
                          : t.dossierActionClean,
                    },
                  ].map((s) => (
                    <div key={s.num} className="rounded-xl border border-[#E4E0D8] bg-white p-3 space-y-1">
                      <div className="flex items-center gap-2">
                        <span
                          style={{ backgroundColor: s.bg }}
                          className="h-5 w-5 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0"
                        >
                          {s.num}
                        </span>
                        <span className="text-xs font-bold" style={{ color: s.bg }}>
                          {s.title}
                        </span>
                      </div>
                      <p className="text-xs text-[#5C564E]">{s.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            </motion.article>
          )}

          {/* PAGE 2: Colorful ER Linkup Diagram + Financial Comparison */}
          {showPage(2) && (
            <motion.article
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="print-page-sheet rounded-2xl border border-[#E4E0D8] bg-white p-6 md:p-8 shadow-xs space-y-5"
            >
              <PageHeader
                pageNum={2}
                title={t.dossierPage2Title}
                refId={refId}
                contractId={caseDetail.contract_id}
                lang={lang}
              />

              {/* ER Diagram Section */}
              <div className="rounded-2xl border border-[#E4E0D8] bg-[#FAF9F6] p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs sm:text-sm font-bold text-[#1C1A17]">
                    {t.dossierErTitle}
                  </h4>
                  <span className="text-[11px] font-medium text-[#5C564E]">
                    {erData.nodes.length} {t.dossierEntitiesWord} &bull; {erData.edges.length}{" "}
                    {t.dossierLinksWord}
                  </span>
                </div>

                {/* Colorful ER Entity Cards Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {erData.nodes.map((node, idx) => {
                    const st = NODE_STYLE[node.node_type] || { fg: "#475569", bg: "#F8FAFC" };
                    return (
                      <div
                        key={node.node_id}
                        style={{ borderColor: st.fg }}
                        className="rounded-xl border bg-white overflow-hidden shadow-2xs"
                      >
                        <div
                          style={{ backgroundColor: st.fg }}
                          className="px-3 py-1 flex items-center justify-between text-white text-[10px] font-bold uppercase"
                        >
                          <span>{getPlainNodeRole(node.node_type, lang)}</span>
                          <span className="text-[#FDE68A]">#{idx + 1}</span>
                        </div>
                        <div className="p-2.5 space-y-1">
                          <p className="text-xs font-bold text-[#1C1A17] line-clamp-2">
                            {cleanEntityDisplayName(
                              lang === "bn" ? node.label_bn || node.label_en : node.label_en
                            )}
                          </p>
                          <p
                            style={{ backgroundColor: st.bg, color: st.fg }}
                            className="inline-block rounded px-1.5 py-0.5 text-[10px] font-mono font-semibold"
                          >
                            {getNodeAttr(node, lang, maskPii)}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* ER Linkup Connections Tagged With Exact Source DB */}
                <div className="space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-[#5C564E]">
                    {t.dossierDetectedLinks}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {erData.edges.map((ed) => {
                      const srcNode = erData.nodeMap.get(ed.source_node);
                      const tgtNode = erData.nodeMap.get(ed.target_node);
                      const srcName = cleanEntityDisplayName(
                        lang === "bn"
                          ? srcNode?.label_bn || srcNode?.label_en || ed.source_node
                          : srcNode?.label_en || ed.source_node
                      );
                      const tgtName = cleanEntityDisplayName(
                        lang === "bn"
                          ? tgtNode?.label_bn || tgtNode?.label_en || ed.target_node
                          : tgtNode?.label_en || ed.target_node
                      );
                      const dbMeta = resolveDbMeta(ed.db_code, ed.source_authority, ed.edge_type, lang);
                      const actionLbl = getPlainEdgeLabel(ed.edge_type, ed.verification_status, lang);
                      const hasAmt = (ed.amount_bdt || 0) > 0;

                      return (
                        <div
                          key={ed.edge_id}
                          style={{ borderColor: dbMeta.fg }}
                          className="rounded-xl border bg-white px-3 py-2 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <p className="font-bold text-[#1C1A17] flex items-center gap-1 flex-wrap">
                              <span className="truncate max-w-[130px]">{srcName}</span>
                              <ArrowRight className="h-3 w-3 shrink-0" style={{ color: dbMeta.fg }} />
                              <span className="truncate max-w-[130px]">{tgtName}</span>
                            </p>
                            <p className="text-[11px] text-[#5C564E]">
                              {actionLbl}
                              {hasAmt ? ` • ${formatBdt(ed.amount_bdt, lang)}` : ""}
                            </p>
                          </div>
                          <span
                            style={{ backgroundColor: dbMeta.bg, color: dbMeta.fg, borderColor: dbMeta.fg }}
                            className="shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold"
                          >
                            {dbMeta.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {caseDetail.is_financial_cycle && (
                  <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 flex items-center gap-3">
                    <RotateCcw className="h-4 w-4 text-[#B91C1C] shrink-0" />
                    <p className="text-xs font-bold text-[#991B1B]">
                      {`${t.dossierCycleRibbon} [${erData.dbNames.join(", ")}]`}
                    </p>
                  </div>
                )}
              </div>

              {/* Financial Bars Chart */}
              <div className="border-t border-[#E4E0D8] pt-4 space-y-3">
                <h4 className="text-sm font-bold text-[#1C1A17]">
                  {t.dossierFinChartTitle}
                </h4>
                {payBars.length === 0 ? (
                  <p className="rounded-xl border border-[#E4E0D8] bg-[#FAF9F6] p-4 text-sm text-[#5C564E]">
                    {t.dossierNonMonetary}
                  </p>
                ) : (
                  <div className="space-y-3">
                    {payBars.map((b, i) => {
                      const pct = Math.max(5, Math.min(100, Math.round((b.amount / maxPayAmt) * 100)));
                      return (
                        <div key={i} className="space-y-1">
                          <div className="flex items-baseline justify-between gap-3">
                            <span className="text-xs sm:text-sm font-semibold text-[#1C1A17]">{b.label}</span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="text-xs sm:text-sm font-bold font-mono tabular-nums" style={{ color: b.color }}>
                                {formatBdt(b.amount, lang)}
                              </span>
                              {b.pctLabel && (
                                <span
                                  style={{ backgroundColor: b.bg, color: b.color }}
                                  className="rounded px-1.5 py-0.5 text-[10px] font-bold font-mono"
                                >
                                  {b.pctLabel}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="h-3 w-full rounded-full overflow-hidden" style={{ backgroundColor: b.bg }}>
                            <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: b.color }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </motion.article>
          )}

          {/* PAGE 3: Evidence Reliability Mix + Color-Tagged Proof Table + 3 Golden Rules */}
          {showPage(3) && (
            <motion.article
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="print-page-sheet rounded-2xl border border-[#E4E0D8] bg-white p-6 md:p-8 shadow-xs space-y-5"
            >
              <PageHeader
                pageNum={3}
                title={t.dossierPage3Title}
                refId={refId}
                contractId={caseDetail.contract_id}
                lang={lang}
              />

              {/* Stacked Evidence Strength Bar */}
              <div className="rounded-2xl border border-[#E4E0D8] bg-[#FAF9F6] p-4 space-y-3">
                <h4 className="text-xs sm:text-sm font-bold text-[#1C1A17]">
                  {t.dossierMixTitle}
                </h4>
                <div className="h-3.5 w-full rounded-full bg-[#E4E0D8] overflow-hidden flex">
                  {verifiedEvCnt > 0 && (
                    <div
                      style={{ width: `${(verifiedEvCnt / evTot) * 100}%` }}
                      className="h-full bg-[#059669]"
                    />
                  )}
                  {softEvCnt > 0 && (
                    <div
                      style={{ width: `${(softEvCnt / evTot) * 100}%` }}
                      className="h-full bg-[#C68B1C]"
                    />
                  )}
                  {unverifiedEvCnt > 0 && (
                    <div
                      style={{ width: `${(unverifiedEvCnt / evTot) * 100}%` }}
                      className="h-full bg-[#64748B]"
                    />
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                  <span className="rounded-full border border-[#059669] bg-[#ECFDF5] text-[#059669] px-2.5 py-0.5">
                    {t.dossierMixVerified}: {verifiedEvCnt}
                  </span>
                  <span className="rounded-full border border-[#C68B1C] bg-[#FDF8EE] text-[#9A6B12] px-2.5 py-0.5">
                    {t.dossierMixSoft}: {softEvCnt}
                  </span>
                  <span className="rounded-full border border-[#64748B] bg-[#F1F5F9] text-[#475569] px-2.5 py-0.5">
                    {t.dossierMixCheck}: {unverifiedEvCnt}
                  </span>
                </div>
              </div>

              {/* Chronological Proof Table */}
              <div className="overflow-x-auto rounded-xl border border-[#E4E0D8]">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-[#0B0F12] text-white">
                    <tr>
                      <th className="px-3.5 py-2.5 font-semibold">{t.dossierColDate}</th>
                      <th className="px-3.5 py-2.5 font-semibold">{t.dossierColAction}</th>
                      <th className="px-3.5 py-2.5 font-semibold">{t.dossierColValue}</th>
                      <th className="px-3.5 py-2.5 font-semibold">{t.dossierColDb}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEECE6]">
                    {evList.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-4 py-4 text-[#5C564E]">
                          {t.dossierEmptyTable}
                        </td>
                      </tr>
                    ) : (
                      evList.map((ev, idx) => {
                        const cit = formatSourceCitation(ev.document_reference, lang);
                        const dbMeta = resolveDbMeta(undefined, ev.document_reference, ev.event_type, lang);
                        return (
                          <tr key={`${ev.edge_id}-${idx}`} className="bg-white">
                            <td className="px-3.5 py-2.5 whitespace-nowrap text-[#5C564E] font-mono text-xs">
                              {ev.event_date || "N/A"}
                            </td>
                            <td className="px-3.5 py-2.5">
                              <p className="font-semibold text-[#1C1A17]">
                                {getPlainEdgeLabel(ev.event_type, ev.verification_status, lang)}
                              </p>
                              <p className="text-[#5C564E] mt-0.5 text-xs">
                                {cleanEntityDisplayName(
                                  lang === "bn" ? ev.source_label_bn || ev.source_label_en : ev.source_label_en
                                )}{" "}
                                &rarr;{" "}
                                {cleanEntityDisplayName(
                                  lang === "bn" ? ev.target_label_bn || ev.target_label_en : ev.target_label_en
                                )}
                              </p>
                            </td>
                            <td className="px-3.5 py-2.5 whitespace-nowrap font-semibold text-[#1C1A17] font-mono tabular-nums">
                              {ev.amount_bdt && ev.amount_bdt > 0
                                ? formatBdt(ev.amount_bdt, lang)
                                : t.dossierRecordWord}
                            </td>
                            <td className="px-3.5 py-2.5 text-xs">
                              <span
                                style={{ backgroundColor: dbMeta.bg, color: dbMeta.fg, borderColor: dbMeta.fg }}
                                className="inline-block rounded-full border px-2 py-0.5 text-[11px] font-bold"
                              >
                                {dbMeta.label}
                              </span>
                              <span className="block text-[11px] text-[#787166] mt-0.5">
                                {cit.documentName}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* 3 Golden Rules Layman Guide */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wide text-[#1C1A17]">
                  {t.dossierRulesHeading}
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    {
                      num: "1",
                      bg: "bg-[#ECFDF5] border-[#A7F3D0]",
                      accent: "#059669",
                      title: t.dossierRule1Title,
                      body: t.dossierRule1Body,
                    },
                    {
                      num: "2",
                      bg: "bg-[#FDF8EE] border-[#EADBC0]",
                      accent: "#C68B1C",
                      title: t.dossierRule2Title,
                      body: t.dossierRule2Body,
                    },
                    {
                      num: "3",
                      bg: "bg-[#F5F4F0] border-[#D5D0C5]",
                      accent: "#1E293B",
                      title: t.dossierRule3Title,
                      body: t.dossierRule3Body,
                    },
                  ].map((r) => (
                    <div key={r.num} className={`rounded-xl border p-3.5 space-y-1.5 ${r.bg}`}>
                      <div className="flex items-center gap-2">
                        <span
                          style={{ backgroundColor: r.accent }}
                          className="h-6 w-6 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0"
                        >
                          {r.num}
                        </span>
                        <h5 className="text-xs sm:text-sm font-bold" style={{ color: r.accent }}>
                          {r.title}
                        </h5>
                      </div>
                      <p className="text-xs text-[#1C1A17] leading-relaxed">{r.body}</p>
                    </div>
                  ))}
                </div>
              </div>
            </motion.article>
          )}
        </div>
      </div>
    </div>
  );
}

function PageHeader({
  pageNum,
  title,
  refId,
  contractId,
  lang,
}: {
  pageNum: number;
  title: string;
  refId: string;
  contractId: string;
  lang: Language;
}) {
  const t = UI_TRANSLATIONS[lang] || UI_TRANSLATIONS.en;
  return (
    <div className="rounded-xl bg-[#0B0F12] text-white overflow-hidden">
      <div className="h-1 bg-[#FBBF24]" />
      <div className="flex flex-wrap items-start justify-between gap-2.5 sm:gap-3 px-3.5 sm:px-4 py-3">
        <div className="min-w-0">
          <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-[#FBBF24]">
            {`${t.dossierBrandHeader} • ${t.dossierPageLabel} ${pageNum} / 3`}
          </p>
          <h3 className="text-sm sm:text-base font-bold text-white mt-0.5 wrap-anywhere">{title}</h3>
        </div>
        <div className="text-left sm:text-right text-[11px] sm:text-xs text-[#D5D0C5] font-mono min-w-0 wrap-anywhere">
          <p>
            <strong className="text-white">Ref:</strong> {refId}
          </p>
          <p>
            <strong className="text-white">ID:</strong> {contractId}
          </p>
        </div>
      </div>
    </div>
  );
}
