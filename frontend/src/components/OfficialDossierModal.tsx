"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";

const DossierErCanvas = dynamic(
  () => import("./KnowledgeGraphCanvas").then((m) => m.KnowledgeGraphCanvas),
  { ssr: false }
);
import {
  AlertCircle,
  ArrowRight,
  Award,
  CheckCircle2,
  Download,
  FileText,
  KeyRound,
  Loader2,
  Lock,
  Printer,
  RotateCcw,
  ShieldCheck,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

import { formatBdt } from "@/lib/api";
import {
  downloadForensicPdfInBrowser,
  exportVisualDossierPdf,
} from "@/lib/forensicPdfGenerator";
import { getDatabaseDisplayMeta, type Language } from "@/lib/i18n";
import { UI_TRANSLATIONS } from "@/lib/translations";
import {
  cleanEntityDisplayName,
  formatSourceCitation,
  getLocalizedDbCardFinding,
  getLocalizedDbCardStatus,
  getLocalizedVerdict,
  getPlainCaseTitle,
  getPlainEdgeLabel,
  getPlainNodeRole,
  getShortCaseRef,
  maskIdentifier,
} from "@/lib/plainLanguage";
import type { CaseDetail, GraphEdge, GraphNode } from "@/lib/types";
import { getUpgradeText, type WorkflowMission } from "@/lib/upgradeI18n";
import { AnimatedIcon, springSnappy } from "./MotionPrimitives";
import { VerifiableQrSeal } from "./VerifiableQrSeal";

interface OfficialDossierModalProps {
  caseDetail: CaseDetail;
  lang?: Language;
  excludedDbs?: string[];
  maskPii?: boolean;
  mission?: WorkflowMission;
  onRequestUnmask?: () => void;
  onReMask?: () => void;
  unmaskAuditReceipt?: { logId: string; hash: string } | null;
  onDownloadAudit?: () => void;
  autoDownloadNonce?: number;
}

type PageFilter = "all" | number;

const DB_META: Record<string, { en: string; bn: string; fg: string; bg: string }> = {
  BPPA_EGP: { en: "BPPA e-GP", bn: "BPPA ই-জিপি", fg: "#1E293B", bg: "#EEF2FA" },
  RJSC_FORM12: { en: "RJSC Form-12", bn: "RJSC কোম্পানি", fg: "#6D28D9", bg: "#F5F3FF" },
  EC_NID_BDRIS: { en: "EC NID + Family", bn: "EC NID ও পরিবার", fg: "#059669", bg: "#ECFDF5" },
  NBR_ETIN_DLRMS: { en: "NBR Tax + Land", bn: "NBR কর ও ভূমি", fg: "#C68B1C", bg: "#FDF8EE" },
  BFIU_IBAS_BANK: { en: "BFIU Bank Trail", bn: "BFIU ব্যাংক", fg: "#B91C1C", bg: "#FEF2F2" },
  MOPA_CAG_ACC: { en: "MoPA + Audit", bn: "MoPA অডিট", fg: "#0F766E", bg: "#F0FDFA" },
};

const NODE_STYLE: Record<string, { fg: string; bg: string }> = {
  GovernmentAgency: { fg: "#059669", bg: "#ECFDF5" },
  Contract: { fg: "#1E293B", bg: "#EEF2FA" },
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
  mission = "forensic_audit",
  onRequestUnmask,
  onReMask,
  unmaskAuditReceipt,
  onDownloadAudit,
  autoDownloadNonce = 0,
}: OfficialDossierModalProps) {
  const t = UI_TRANSLATIONS[lang] || UI_TRANSLATIONS.en;
  const u = getUpgradeText(lang);
  const [outputTemplate, setOutputTemplate] = useState<"forensic" | "clearance">(
    mission === "pre_award_clearance" || mission === "pension_noc"
      ? "clearance"
      : "forensic"
  );
  const templateKey = `${mission}|${caseDetail.case_id}`;
  const [prevTemplateKey, setPrevTemplateKey] = useState(templateKey);
  if (prevTemplateKey !== templateKey) {
    setPrevTemplateKey(templateKey);
    setOutputTemplate(
      mission === "pre_award_clearance" || mission === "pension_noc"
        ? "clearance"
        : "forensic"
    );
  }
  const [pageFilter, setPageFilter] = useState<PageFilter>("all");
  const [zoom, setZoom] = useState<number>(100);
  const [exportingPdf, setExportingPdf] = useState(false);
  const dossierSheetsRef = useRef<HTMLDivElement>(null);
  const lastHandledNonceRef = useRef(0);

  const handleVisualPdfDownload = useCallback(async () => {
    if (exportingPdf) return;
    setExportingPdf(true);
    try {
      if (pageFilter !== "all") {
        setPageFilter("all");
        await new Promise((r) => setTimeout(r, 120));
      }
      const prefix =
        outputTemplate === "clearance"
          ? "NexusProof_Clearance_NOC"
          : "NexusProof_Forensic_Dossier";
      const fname = `${prefix}_${caseDetail.case_id}.pdf`;
      if (dossierSheetsRef.current) {
        await exportVisualDossierPdf(dossierSheetsRef.current, fname);
      } else {
        downloadForensicPdfInBrowser(caseDetail, {
          excludedDbs,
          maskPii,
          template: outputTemplate,
        });
      }
      onDownloadAudit?.();
    } catch {
      downloadForensicPdfInBrowser(caseDetail, {
        excludedDbs,
        maskPii,
        template: outputTemplate,
      });
      onDownloadAudit?.();
    } finally {
      setExportingPdf(false);
    }
  }, [caseDetail, excludedDbs, exportingPdf, maskPii, onDownloadAudit, outputTemplate, pageFilter]);

  useEffect(() => {
    if (autoDownloadNonce > 0 && autoDownloadNonce !== lastHandledNonceRef.current) {
      lastHandledNonceRef.current = autoDownloadNonce;
      const timer = window.setTimeout(() => {
        void handleVisualPdfDownload();
      }, 380);
      return () => window.clearTimeout(timer);
    }
  }, [autoDownloadNonce, handleVisualPdfDownload]);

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

  const localizedVerdict = getLocalizedVerdict(caseDetail, lang);
  const urgency = banner?.urgency_level || "audit_recommended";
  const decisionTone =
    urgency === "no_audit_needed"
      ? {
          cardBg: "bg-[#ECFDF5] border-[#059669]/40",
          badgeBg: "bg-[#059669] text-white",
          hex: "#059669",
          badgeLabel: localizedVerdict.badge,
        }
      : urgency === "identity_check_required"
      ? {
          cardBg: "bg-[#FDF8EE] border-[#C68B1C]/45",
          badgeBg: "bg-[#C68B1C] text-white",
          hex: "#C68B1C",
          badgeLabel: localizedVerdict.badge,
        }
      : {
          cardBg: "bg-[#FEF2F2] border-[#DC2626]/40",
          badgeBg: "bg-[#B91C1C] text-white",
          hex: "#B91C1C",
          badgeLabel: localizedVerdict.badge,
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
      if (n && !seenNodes.has(id)) {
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

    const activeEdges = dedupEdges.filter(
      (e) => seenNodes.has(e.source_node) && seenNodes.has(e.target_node)
    );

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
        color: "#13245F",
        bg: "#EEF2F6",
      });
    }
    const payEvents = (caseDetail.timeline_events || []).filter(
      (ev) => ev.event_type === "PAID_TO" && (ev.amount_bdt ?? 0) > 0
    );
    payEvents.forEach((ev, idx) => {
      const s = cleanEntityDisplayName(
        lang === "bn" ? ev.source_label_bn || ev.source_label_en : ev.source_label_en
      );
      const t = cleanEntityDisplayName(
        lang === "bn" ? ev.target_label_bn || ev.target_label_en : ev.target_label_en
      );
      const amt = Number(ev.amount_bdt || 0);
      const isLastLoop = caseDetail.is_financial_cycle && idx === payEvents.length - 1;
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
  }, [caseDetail, lang, t.finAwardLabel]);

  const maxPayAmt = Math.max(...payBars.map((p) => p.amount), 1);
  const showPage = (p: number) => pageFilter === "all" || pageFilter === p;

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
  }, [anomalyCount, cleanCount, holdCount, skippedCount, t.dossierSegSignal, t.dossierSegClean, t.dossierSegHold, t.dossierSegSkipped]);

  // Dynamic multi-page evidence pagination (never locked to 3 pages)
  const evList = useMemo(() => caseDetail.timeline_events || [], [caseDetail.timeline_events]);
  const verifiedEvCnt = evList.filter((e) => e.verification_status === "Verified fact" && !e.is_soft_clue).length;
  const softEvCnt = evList.filter((e) => e.is_soft_clue).length;
  const unverifiedEvCnt = Math.max(0, evList.length - verifiedEvCnt - softEvCnt);
  const evTot = Math.max(1, verifiedEvCnt + softEvCnt + unverifiedEvCnt);
  const evidenceChunks = useMemo(() => {
    if (evList.length === 0) return [[]] as Array<typeof evList>;
    const chunks: Array<typeof evList> = [];
    for (let i = 0; i < evList.length; i += 8) {
      chunks.push(evList.slice(i, i + 8));
    }
    return chunks;
  }, [evList]);
  const extMatrix = caseDetail.extended_verification_matrix || [];
  const mitChecks = caseDetail.counter_evidence?.mitigating_checks || [];
  const reviewsAnnex = caseDetail.human_reviews || [];
  const hasAnnexPage = extMatrix.length > 0 || mitChecks.length > 0 || reviewsAnnex.length > 0;
  const totalPages = 2 + evidenceChunks.length + (hasAnnexPage ? 1 : 0);
  const pageTabs: PageFilter[] = [
    "all",
    ...Array.from({ length: totalPages }, (_, idx) => idx + 1),
  ];

  return (
    <div className="space-y-4">
      {/* Output Template Switcher + Four-Eyes PII Governance Strip */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#DCE3F1] bg-[#F5F8FE] px-3 sm:px-4 py-2.5">
        <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-[#E8EDF8] p-1 border border-[#DCE3F1]">
          {(
            [
              {
                id: "forensic" as const,
                icon: FileText,
                label: u.templateForensicPdf,
              },
              {
                id: "clearance" as const,
                icon: Award,
                label: u.templateClearanceNoc,
              },
            ] as const
          ).map((tpl) => {
            const Icon = tpl.icon;
            const active = outputTemplate === tpl.id;
            return (
              <motion.button
                key={tpl.id}
                type="button"
                whileTap={{ scale: 0.96 }}
                transition={springSnappy}
                onClick={() => setOutputTemplate(tpl.id)}
                className="relative inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer"
              >
                {active && (
                  <motion.span
                    layoutId="dossier-output-template-pill"
                    transition={springSnappy}
                    className="absolute inset-0 rounded-lg bg-[#13245F] shadow-xs"
                  />
                )}
                <span
                  className={`relative z-10 inline-flex items-center gap-1.5 ${
                    active ? "text-white" : "text-[#4A5578] hover:text-[#0F1A3A]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tpl.label}</span>
                </span>
              </motion.button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {maskPii && onRequestUnmask && (
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.96 }}
              onClick={onRequestUnmask}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#C68B1C]/60 bg-[#FDF8EE] px-3 py-1.5 text-xs font-bold text-[#9A670D] hover:bg-[#FBEFCF] cursor-pointer"
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>{u.fourEyesUnmaskBtn}</span>
            </motion.button>
          )}
          {!maskPii && onReMask && (
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.96 }}
              onClick={onReMask}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#059669] bg-[#ECFDF5] px-3 py-1.5 text-xs font-bold text-[#047857] cursor-pointer"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>{u.fourEyesReMaskBtn}</span>
            </motion.button>
          )}
          {unmaskAuditReceipt && !maskPii && (
            <span className="rounded-lg bg-[#13245F] px-2.5 py-1 text-[10.5px] font-mono text-emerald-300">
              Audit #{unmaskAuditReceipt.logId.slice(-6)}
            </span>
          )}
        </div>
      </div>

      {/* Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 rounded-2xl border border-[#DCE3F1] bg-white px-3 sm:px-4 py-3 shadow-xs">
        {outputTemplate === "forensic" ? (
          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[#EEF2F6] p-1 w-full sm:w-auto justify-between sm:justify-start">
            {pageTabs.map((tab) => {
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
                      className="absolute inset-0 rounded-lg bg-[#13245F] shadow-xs"
                    />
                  )}
                  <span className={`relative z-10 ${active ? "text-white" : "text-[#475569] hover:text-[#0F172A]"}`}>
                    {tab === "all"
                      ? t.dossierAllPages
                      : `${t.dossierPageLabel} ${tab}`}
                  </span>
                </motion.button>
              );
            })}
          </div>
        ) : (
          <div className="inline-flex items-center gap-2 text-xs font-bold text-[#047857]">
            <ShieldCheck className="h-4 w-4" />
            <span>{u.templateClearanceNoc}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-xl border border-[#DCE3F1] bg-[#F5F8FE] p-1">
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={() => setZoom((z) => Math.max(75, z - 10))}
              className="rounded-lg p-1.5 text-[#4A5578] hover:bg-white hover:text-[#0F1A3A] cursor-pointer"
              aria-label="Zoom out"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </motion.button>
            <span className="px-2 text-xs font-semibold text-[#0F1A3A] font-mono tabular-nums">{zoom}%</span>
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={() => setZoom((z) => Math.min(125, z + 10))}
              className="rounded-lg p-1.5 text-[#4A5578] hover:bg-white hover:text-[#0F1A3A] cursor-pointer"
              aria-label="Zoom in"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </motion.button>
          </div>

          <motion.button
            type="button"
            disabled={exportingPdf}
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => void handleVisualPdfDownload()}
            className="shimmer-cta inline-flex items-center gap-1.5 rounded-xl bg-[#13245F] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1B2F82] disabled:opacity-60 transition-colors cursor-pointer"
          >
            <AnimatedIcon variant="nudge">
              {exportingPdf ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#BAE6FD]" />
              ) : (
                <Download className="h-3.5 w-3.5 text-[#BAE6FD]" />
              )}
            </AnimatedIcon>
            <span>
              {exportingPdf
                ? lang === "bn"
                  ? "PDF তৈরি হচ্ছে..."
                  : "Exporting PDF..."
                : outputTemplate === "clearance"
                ? u.downloadClearancePdf
                : t.dossierDownloadPdf}
            </span>
          </motion.button>

          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE3F1] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F1A3A] hover:bg-[#F5F8FE] cursor-pointer"
          >
            <AnimatedIcon variant="lift">
              <Printer className="h-3.5 w-3.5" />
            </AnimatedIcon>
            <span>{t.dossierPrint}</span>
          </motion.button>
        </div>
      </div>

      {/* Preview Canvas */}
      <div className="rounded-2xl border border-[#DCE3F1] bg-[#E8EDF8]/70 p-2.5 sm:p-4 md:p-6 overflow-x-hidden">
        <div
          ref={dossierSheetsRef}
          style={{
            transform: zoom === 100 ? undefined : `scale(${zoom / 100})`,
            transformOrigin: "top center",
          }}
          className="mx-auto max-w-[840px] space-y-6 transition-transform duration-150"
        >
          {/* 1-MINUTE VERIFIABLE QR CLEARANCE / NOC CERTIFICATE TEMPLATE */}
          {outputTemplate === "clearance" && (
            <motion.article
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="print-page-sheet rounded-2xl border border-[#DCE3F1] bg-white p-4 sm:p-6 md:p-8 shadow-xs space-y-5"
            >
              {caseDetail.demo_reference && (
                <p className="border-b border-amber-400 pb-2 text-center text-xs font-bold text-amber-900">
                  {lang === "bn" ? "ডেমো রিপোর্ট · সরকারি ছাড়পত্র হিসেবে ব্যবহারযোগ্য নয়" : "DEMO REPORT · Not valid for official clearance"}
                </p>
              )}
              {(() => {
                const passport = caseDetail.clearance_passport;
                const tl = passport?.traffic_light || (urgency === "no_audit_needed" ? "GREEN" : urgency === "identity_check_required" ? "AMBER" : "RED");
                const tlTone =
                  tl === "GREEN"
                    ? { bg: "bg-[#ECFDF5] border-[#059669]", badge: "bg-[#059669] text-white" }
                    : tl === "AMBER"
                    ? { bg: "bg-[#FDF8EE] border-[#C68B1C]", badge: "bg-[#C68B1C] text-white" }
                    : { bg: "bg-[#FEF2F2] border-[#B91C1C]", badge: "bg-[#B91C1C] text-white" };
                const checklistKey =
                  mission === "pension_noc"
                    ? "pension_noc"
                    : mission === "subsidy_shield"
                    ? "subsidy_shield"
                    : "pre_award_clearance";
                const checklistItems =
                  passport?.mission_checklists?.[checklistKey] || [];
                const allTen = [
                  ...(caseDetail.database_verification_matrix || []),
                  ...(caseDetail.extended_verification_matrix || []),
                ];

                return (
                  <>
                    <div className="rounded-xl bg-[#13245F] text-white p-4 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#BAE6FD]">
                          NEXUSPROOF ZERO-COPY SOVEREIGN MESH &bull; {passport?.clearance_code || refId}
                        </p>
                        <h3 className="text-base sm:text-lg font-bold mt-0.5">
                          {u.templateClearanceNoc}
                        </h3>
                      </div>
                      <span className="font-mono text-xs text-emerald-300">
                        {u.slaTurnaround}
                      </span>
                    </div>

                    <div className={`rounded-2xl border-2 p-4 sm:p-5 space-y-2 ${tlTone.bg}`}>
                      <span className={`inline-block rounded-full px-3 py-1 text-xs font-bold ${tlTone.badge}`}>
                        {lang === "bn"
                          ? passport?.badge_bn || localizedVerdict.badge
                          : passport?.badge_en || localizedVerdict.badge}
                      </span>
                      <h4 className="text-base sm:text-xl font-bold text-[#0F1A3A]">
                        {cleanTitle}
                      </h4>
                      <p className="text-xs sm:text-sm text-[#2B3558] leading-relaxed">
                        {localizedVerdict.reason}
                      </p>
                    </div>

                    {checklistItems.length > 0 && (
                      <div className="rounded-2xl border border-[#DCE3F1] bg-[#F5F8FE] p-4 space-y-2.5">
                        <h4 className="text-xs sm:text-sm font-bold uppercase tracking-wide text-[#0F1A3A]">
                          {u.checklistHeading}
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {checklistItems.map((ci, i) => (
                            <div
                              key={i}
                              className={`rounded-xl border p-3 flex items-start gap-2.5 bg-white ${
                                ci.passed ? "border-[#A7F3D0]" : "border-[#FECACA]"
                              }`}
                            >
                              {ci.passed ? (
                                <CheckCircle2 className="h-4 w-4 text-[#059669] shrink-0 mt-0.5" />
                              ) : (
                                <AlertCircle className="h-4 w-4 text-[#B91C1C] shrink-0 mt-0.5" />
                              )}
                              <span className="text-xs font-semibold text-[#0F1A3A] leading-snug">
                                {lang === "bn" ? ci.item_bn : ci.item_en}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* 10-Registry Zero-Copy Token Proof Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {allTen.map((c) => {
                        const clean = c.status === "verified_clean";
                        const skipped = c.status === "restricted_avoided";
                        return (
                          <div
                            key={c.db_id}
                            className="rounded-xl border border-[#DCE3F1] bg-[#F5F8FE] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-bold text-[#0F1A3A] truncate">
                                {lang === "bn"
                                  ? c.clean_title_bn || c.db_title
                                  : c.clean_title || c.db_title}
                              </p>
                              <p className="text-[10.5px] font-mono text-[#4A5578] truncate">
                                {c.zero_copy_token || "SHA-256:PSI"}
                              </p>
                            </div>
                            <span
                              className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                                skipped
                                  ? "bg-[#E8EDF8] text-[#4A5578]"
                                  : clean
                                  ? "bg-[#ECFDF5] text-[#047857]"
                                  : "bg-[#FEF2F2] text-[#B91C1C]"
                              }`}
                            >
                              {skipped ? "Skipped" : clean ? "Proof OK" : "Review"}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    <VerifiableQrSeal passport={passport} lang={lang} caseId={caseDetail.case_id} />
                  </>
                );
              })()}
            </motion.article>
          )}

          {/* PAGE 1: Infographic Verdict + Donut + Venn + 6 Tiles + 3-Step Story */}
          {outputTemplate === "forensic" && showPage(1) && (
            <motion.article
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="print-page-sheet rounded-2xl border border-[#DCE3F1] bg-white p-4 sm:p-6 md:p-8 shadow-xs space-y-5"
            >
              {caseDetail.demo_reference && (
                <p className="border-b border-amber-400 pb-2 text-center text-xs font-bold text-amber-900">
                  {lang === "bn" ? "ডেমো রিপোর্ট · সরকারি ছাড়পত্র হিসেবে ব্যবহারযোগ্য নয়" : "DEMO REPORT · Not valid for official clearance"}
                </p>
              )}
              <PageHeader
                pageNum={1}
                totalPages={totalPages}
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
                  <h4 className="text-base sm:text-lg font-bold text-[#0F1A3A] wrap-anywhere">
                    {localizedVerdict.title}
                  </h4>
                  <p className="text-xs sm:text-sm text-[#4A5578] leading-relaxed wrap-anywhere">
                    {localizedVerdict.reason}
                  </p>
                </div>
                <div className="rounded-xl border border-[#DCE3F1] bg-white px-4 py-3 text-center shrink-0 w-full sm:w-auto sm:min-w-[155px]">
                  <p className="text-[11px] font-bold uppercase text-[#6A7592]">
                    {t.kpiReviewedValue}
                  </p>
                  <p className="text-base font-bold text-[#0F1A3A] font-mono tabular-nums mt-0.5">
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
                <div className="rounded-2xl border border-[#DCE3F1] bg-[#F5F8FE] p-4 space-y-3">
                  <h4 className="text-xs sm:text-sm font-bold text-[#0F1A3A]">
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
                        <span className="text-base font-bold text-[#0F1A3A] font-mono">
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
                        <span className="text-[#0F1A3A] font-semibold">
                          {a.label}: <span className="font-mono">{a.count}</span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Right: 3-Circle Venn Diagram */}
                <div className="rounded-2xl border border-[#DCE3F1] bg-[#F5F8FE] p-4 space-y-2">
                  <h4 className="text-xs sm:text-sm font-bold text-[#0F1A3A]">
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
                      <text x="140" y="42" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#0F1A3A">
                        {vennGroups[0].title}
                      </text>
                      <text x="140" y="54" textAnchor="middle" fontSize="8" fontWeight="700" fill={vennGroups[0].color}>
                        {vennGroups[0].sub}
                      </text>
                      <text x="84" y="132" textAnchor="middle" fontSize="9" fontWeight="700" fill="#0F1A3A">
                        {vennGroups[1].title}
                      </text>
                      <text x="84" y="144" textAnchor="middle" fontSize="8" fontWeight="700" fill={vennGroups[1].color}>
                        {vennGroups[1].sub}
                      </text>
                      <text x="196" y="132" textAnchor="middle" fontSize="9" fontWeight="700" fill="#0F1A3A">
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
                  <p className="text-[11px] text-center text-[#4A5578]">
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
                  const statusTxt = getLocalizedDbCardStatus(card, lang);
                  return (
                    <div
                      key={card.db_id}
                      className={`rounded-xl border overflow-hidden ${
                        isSkipped
                          ? "bg-[#F5F8FE] border-[#DCE3F1] border-dashed"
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
                        <h4 className="text-xs sm:text-sm font-bold text-[#0F1A3A] line-clamp-1">
                          {lang === "bn"
                            ? card.clean_title_bn || card.clean_title
                            : lang === "en"
                            ? card.clean_title || card.db_title
                            : trDb.label}
                        </h4>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            isSkipped
                              ? "bg-[#E8EDF8] text-[#4A5578]"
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
                        <p className="text-xs text-[#4A5578] line-clamp-2">
                          {getLocalizedDbCardFinding(card, lang)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* In 3 Simple Steps Visual Story Strip */}
              <div className="rounded-2xl border border-[#DCE3F1] bg-[#E8EDF8]/60 p-4 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wide text-[#0F1A3A]">
                  {t.dossierStepsHeading}
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    {
                      num: "1",
                      bg: "#13245F",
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
                    <div key={s.num} className="rounded-xl border border-[#DCE3F1] bg-white p-3 space-y-1">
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
                      <p className="text-xs text-[#4A5578]">{s.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            </motion.article>
          )}

          {/* PAGE 2: Colorful ER Linkup Diagram + Financial Comparison */}
          {outputTemplate === "forensic" && showPage(2) && (
            <motion.article
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="print-page-sheet rounded-2xl border border-[#DCE3F1] bg-white p-6 md:p-8 shadow-xs space-y-5"
            >
              {caseDetail.demo_reference && (
                <p className="border-b border-amber-400 pb-2 text-center text-xs font-bold text-amber-900">
                  {lang === "bn" ? "ডেমো রিপোর্ট · সরকারি ছাড়পত্র হিসেবে ব্যবহারযোগ্য নয়" : "DEMO REPORT · Not valid for official clearance"}
                </p>
              )}
              <PageHeader
                pageNum={2}
                totalPages={totalPages}
                title={t.dossierPage2Title}
                refId={refId}
                contractId={caseDetail.contract_id}
                lang={lang}
              />

              {/* ER Diagram Section */}
              <div className="rounded-2xl border border-[#DCE3F1] bg-[#F5F8FE] p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs sm:text-sm font-bold text-[#0F1A3A]">
                    {t.dossierErTitle}
                  </h4>
                  <span className="text-[11px] font-medium text-[#4A5578]">
                    {erData.nodes.length} {t.dossierEntitiesWord} &bull; {erData.edges.length}{" "}
                    {t.dossierLinksWord}
                  </span>
                </div>

                {/* Live Visual ER Diagram Canvas */}
                {erData.nodes.length > 0 && (
                  <div className="rounded-xl border border-[#DCE3F1] bg-white p-2">
                    <DossierErCanvas
                      graph={{
                        nodes: erData.nodes,
                        edges: erData.edges,
                        total_nodes_in_graph: erData.nodes.length,
                        total_edges_in_graph: erData.edges.length,
                        filtered_nodes_count: erData.nodes.length,
                        filtered_edges_count: erData.edges.length,
                        applied_filters: {},
                      }}
                      selectedCaseId={caseDetail.case_id}
                      lang={lang}
                      maskPii={maskPii}
                    />
                  </div>
                )}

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
                          <p className="text-xs font-bold text-[#0F1A3A] line-clamp-2">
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
                  <p className="text-[11px] font-bold uppercase tracking-wide text-[#4A5578]">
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
                            <p className="font-bold text-[#0F1A3A] flex items-center gap-1 flex-wrap">
                              <span className="truncate max-w-[130px]">{srcName}</span>
                              <ArrowRight className="h-3 w-3 shrink-0" style={{ color: dbMeta.fg }} />
                              <span className="truncate max-w-[130px]">{tgtName}</span>
                            </p>
                            <p className="text-[11px] text-[#4A5578]">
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
              <div className="border-t border-[#DCE3F1] pt-4 space-y-3">
                <h4 className="text-sm font-bold text-[#0F1A3A]">
                  {t.dossierFinChartTitle}
                </h4>
                {payBars.length === 0 ? (
                  <p className="rounded-xl border border-[#DCE3F1] bg-[#F5F8FE] p-4 text-sm text-[#4A5578]">
                    {t.dossierNonMonetary}
                  </p>
                ) : (
                  <div className="space-y-3">
                    {payBars.map((b, i) => {
                      const pct = Math.max(5, Math.min(100, Math.round((b.amount / maxPayAmt) * 100)));
                      return (
                        <div key={i} className="space-y-1">
                          <div className="flex items-baseline justify-between gap-3">
                            <span className="text-xs sm:text-sm font-semibold text-[#0F1A3A]">{b.label}</span>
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

          {/* PAGE 3+: Dynamic Paginated Proof Ledger Pages (Never Capped at 3 Pages) */}
          {outputTemplate === "forensic" &&
            evidenceChunks.map((chunk, cIdx) => {
              const pageNum = 3 + cIdx;
              const isFirstEvidencePage = cIdx === 0;
              const isFinalPageWithoutAnnex =
                !hasAnnexPage && cIdx === evidenceChunks.length - 1;
              if (!showPage(pageNum)) return null;

              return (
                <motion.article
                  key={`ev-page-${pageNum}`}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="print-page-sheet rounded-2xl border border-[#E2E8F0] bg-white p-6 md:p-8 shadow-xs space-y-5"
                >
              {caseDetail.demo_reference && (
                <p className="border-b border-amber-400 pb-2 text-center text-xs font-bold text-amber-900">
                  {lang === "bn" ? "ডেমো রিপোর্ট · সরকারি ছাড়পত্র হিসেবে ব্যবহারযোগ্য নয়" : "DEMO REPORT · Not valid for official clearance"}
                </p>
              )}
                  <PageHeader
                    pageNum={pageNum}
                    totalPages={totalPages}
                    title={t.dossierPage3Title}
                    refId={refId}
                    contractId={caseDetail.contract_id}
                    lang={lang}
                  />

                  {isFirstEvidencePage && (
                    <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
                      <h4 className="text-xs sm:text-sm font-bold text-[#0F172A]">
                        {t.dossierMixTitle}
                      </h4>
                      <div className="h-3.5 w-full rounded-full bg-[#E2E8F0] overflow-hidden flex">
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
                  )}

                  {/* Chronological Proof Table */}
                  <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
                    <table className="w-full text-left text-xs sm:text-sm">
                      <thead className="bg-[#13245F] text-white">
                        <tr>
                          <th className="px-3.5 py-2.5 font-semibold">{t.dossierColDate}</th>
                          <th className="px-3.5 py-2.5 font-semibold">{t.dossierColAction}</th>
                          <th className="px-3.5 py-2.5 font-semibold">{t.dossierColValue}</th>
                          <th className="px-3.5 py-2.5 font-semibold">{t.dossierColDb}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E8F0]">
                        {chunk.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="px-4 py-4 text-[#475569]">
                              {t.dossierEmptyTable}
                            </td>
                          </tr>
                        ) : (
                          chunk.map((ev, idx) => {
                            const cit = formatSourceCitation(ev.document_reference, lang);
                            const dbMeta = resolveDbMeta(undefined, ev.document_reference, ev.event_type, lang);
                            return (
                              <tr key={`${ev.edge_id}-${cIdx}-${idx}`} className="bg-white">
                                <td className="px-3.5 py-2.5 whitespace-nowrap text-[#475569] font-mono text-xs">
                                  {ev.event_date || "N/A"}
                                </td>
                                <td className="px-3.5 py-2.5">
                                  <p className="font-semibold text-[#0F172A]">
                                    {getPlainEdgeLabel(ev.event_type, ev.verification_status, lang)}
                                  </p>
                                  <p className="text-[#475569] mt-0.5 text-xs">
                                    {cleanEntityDisplayName(
                                      lang === "bn" ? ev.source_label_bn || ev.source_label_en : ev.source_label_en
                                    )}{" "}
                                    &rarr;{" "}
                                    {cleanEntityDisplayName(
                                      lang === "bn" ? ev.target_label_bn || ev.target_label_en : ev.target_label_en
                                    )}
                                  </p>
                                </td>
                                <td className="px-3.5 py-2.5 whitespace-nowrap font-semibold text-[#0F172A] font-mono tabular-nums">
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
                                  <span className="block text-[11px] text-[#64748B] mt-0.5">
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

                  {isFinalPageWithoutAnnex && (
                    <>
                      <div className="space-y-2.5">
                        <h4 className="text-xs font-bold uppercase tracking-wide text-[#0F172A]">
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
                              bg: "bg-[#F8FAFC] border-[#CBD5E1]",
                              accent: "#13245F",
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
                              <p className="text-xs text-[#0F172A] leading-relaxed">{r.body}</p>
                            </div>
                          ))}
                        </div>
                      </div>

                      <VerifiableQrSeal
                        passport={caseDetail.clearance_passport}
                        lang={lang}
                        caseId={caseDetail.case_id}
                        compact
                      />
                    </>
                  )}
                </motion.article>
              );
            })}

          {/* FINAL ANNEX PAGE (when extended registries / counter-evidence / human reviews exist) */}
          {outputTemplate === "forensic" && hasAnnexPage && showPage(totalPages) && (
            <motion.article
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="print-page-sheet rounded-2xl border border-[#E2E8F0] bg-white p-6 md:p-8 shadow-xs space-y-5"
            >
              {caseDetail.demo_reference && (
                <p className="border-b border-amber-400 pb-2 text-center text-xs font-bold text-amber-900">
                  {lang === "bn" ? "ডেমো রিপোর্ট · সরকারি ছাড়পত্র হিসেবে ব্যবহারযোগ্য নয়" : "DEMO REPORT · Not valid for official clearance"}
                </p>
              )}
              <PageHeader
                pageNum={totalPages}
                totalPages={totalPages}
                title={
                  lang === "bn"
                    ? "গ্লোবাল রেজিস্ট্রি, কাউন্টার-এভিডেন্স ও অডিট সিল"
                    : "Extended Mesh, Counter-Evidence & Seal Annex"
                }
                refId={refId}
                contractId={caseDetail.contract_id}
                lang={lang}
              />

              {extMatrix.length > 0 && (
                <div className="space-y-2.5">
                  <h4 className="text-xs font-bold uppercase tracking-wide text-[#13245F]">
                    {lang === "bn" ? "গ্লোবাল ও ঝুঁকি লেয়ার (+৪ রেজিস্ট্রি)" : "Extended Global & Risk Mesh (+4)"}
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {extMatrix.map((ec) => (
                      <div key={ec.db_id} className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 truncate">
                            {lang === "bn" ? ec.clean_title_bn || ec.db_title : ec.clean_title || ec.db_title}
                          </p>
                          <p className="text-[10.5px] font-mono text-slate-500 truncate">
                            {ec.zero_copy_token || "SHA-256:PSI"}
                          </p>
                        </div>
                        <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                          ec.status === "verified_clean"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : ec.status === "identity_hold"
                            ? "bg-amber-50 text-amber-800 border border-amber-200"
                            : "bg-rose-50 text-rose-700 border border-rose-200"
                        }`}>
                          {lang === "bn" ? ec.direct_status_bn || ec.badge_text : ec.direct_status_en || ec.badge_text}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {mitChecks.length > 0 && (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wide text-emerald-800">
                    {lang === "bn" ? "বৈধ / নির্দোষ কারণ যাচাই (Counter-Evidence)" : "Benign Counter-Evidence Shield"}
                  </h4>
                  <ul className="space-y-1 text-xs text-slate-800">
                    {mitChecks.map((m, idx) => (
                      <li key={idx}>
                        &bull; <strong>{lang === "bn" ? m.title_bn : m.title_en}</strong> ({m.registry_checked})
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {reviewsAnnex.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wide text-[#13245F]">
                    {t.humanReviewHeading} ({reviewsAnnex.length})
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {reviewsAnnex.map((r) => (
                      <div key={r.review_id} className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs space-y-1">
                        <p className="font-bold text-slate-900">
                          {cleanEntityDisplayName(lang === "bn" ? r.entity_label_bn : r.entity_label_en)}
                        </p>
                        <p className="text-[11px] font-mono text-slate-600">
                          {r.status.toUpperCase()} &bull; {r.reviewer_id || "PENDING"}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wide text-[#0F172A]">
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
                      bg: "bg-[#F8FAFC] border-[#CBD5E1]",
                      accent: "#13245F",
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
                      <p className="text-xs text-[#0F172A] leading-relaxed">{r.body}</p>
                    </div>
                  ))}
                </div>
              </div>

              <VerifiableQrSeal
                passport={caseDetail.clearance_passport}
                lang={lang}
                caseId={caseDetail.case_id}
                compact
              />
            </motion.article>
          )}
        </div>
      </div>
    </div>
  );
}

function PageHeader({
  pageNum,
  totalPages,
  title,
  refId,
  contractId,
  lang,
}: {
  pageNum: number;
  totalPages: number;
  title: string;
  refId: string;
  contractId: string;
  lang: Language;
}) {
  const t = UI_TRANSLATIONS[lang] || UI_TRANSLATIONS.en;
  return (
    <div className="rounded-xl bg-[#13245F] text-white overflow-hidden">
      <div className="h-1 bg-[#2563EB]" />
      <div className="flex flex-wrap items-start justify-between gap-2.5 sm:gap-3 px-3.5 sm:px-4 py-3">
        <div className="min-w-0">
          <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-[#BAE6FD]">
            {`${t.dossierBrandHeader} • ${t.dossierPageLabel} ${pageNum} / ${totalPages}`}
          </p>
          <h3 className="text-sm sm:text-base font-bold text-white mt-0.5 wrap-anywhere">{title}</h3>
        </div>
        <div className="text-left sm:text-right text-[11px] sm:text-xs text-slate-300 font-mono min-w-0 wrap-anywhere">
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
