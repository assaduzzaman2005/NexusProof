"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Activity,
  CheckCircle2,
  ChevronRight,
  Cpu,
  Database,
  History,
  Layers,
  Loader2,
  RefreshCw,
  RotateCcw,
  ScanLine,
  Server,
  ShieldCheck,
  Trash2,
  UserCheck,
  WifiOff,
} from "lucide-react";

import {
  deleteUploadedCase,
  fetchAuditLogs,
  fetchCaseList,
  fetchConnectorStatus,
  fetchDashboardSummary,
  fetchSystemStatus,
  formatBdt,
  updateCaseInvestigationStatus,
} from "@/lib/api";
import {
  appendStoredAuditEntry,
  mergeAndPersistAuditEntries,
  readStoredAuditEntries,
  readStoredUploadedCases,
  removeStoredUploadedCase,
} from "@/lib/localCaseStore";
import { getDashboardText } from "@/lib/dashboardI18n";
import { ALL_DATABASE_OPTIONS, getDatabaseDisplayMeta, type Language } from "@/lib/i18n";
import { formatPlainStatus } from "@/lib/plainLanguage";
import type {
  AuditLogEntry,
  CaseSummary,
  ConnectorArchitectureStatus,
  ConnectorItemStatus,
  DashboardSummary,
  SystemStatusResponse,
} from "@/lib/types";
import { CountUp, Reveal } from "./Fx";
import { StatusBadge } from "./StatusBadge";

interface DashboardProps {
  lang: Language;
  openingCaseId: string | null;
  refreshKey?: number;
  onDataChanged?: () => void;
  onOpenCase: (caseId: string) => void;
}

import {CaseWork, readLocalInvestigations,writeLocalInvestigations,type LocalInvMap} from "./CaseWork";
interface DashboardData {
  system: SystemStatusResponse | null;
  summary: DashboardSummary | null;
  cases: CaseSummary[];
  connectors: ConnectorArchitectureStatus | null;
  audit: AuditLogEntry[];
}

const EMPTY: DashboardData = { system: null, summary: null, cases: [], connectors: null, audit: [] };

const STATUS_ORDER: Array<{ key: string; color: string }> = [
  { key: "Verified fact", color: "#0EA66B" },
  { key: "Potential concern", color: "#D4344A" },
  { key: "Unverified link", color: "#D9961A" },
  { key: "No matching evidence found", color: "#6A7592" },
];

const SPECTRUM: Record<string, string> = {
  BPPA_EGP: "#2B59E8",
  RJSC_FORM12: "#6D4AE0",
  MOPA_CAG_ACC: "#0F9D8F",
  EC_NID_BDRIS: "#0EA66B",
  NBR_ETIN_DLRMS: "#D9961A",
  BFIU_IBAS_BANK: "#D4344A",
};

const CORE_CODES = new Set(ALL_DATABASE_OPTIONS.map((d) => d.dbCode));

/* ------------------------------ building blocks ------------------------------ */

function Panel({
  title,
  subtitle,
  icon,
  accent,
  right,
  className = "",
  children,
}: {
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  accent: string;
  right?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={`card-executive flex h-full flex-col rounded-2xl p-5 sm:p-6 ${className}`}>
      <header className="mb-4 flex items-start justify-between gap-3 border-b border-[#E8EDF8] pb-4">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: `${accent}1A`, color: accent }}
          >
            {icon}
          </span>
          <div className="min-w-0">
            <h3 className="truncate text-base font-bold leading-snug text-[#0F1A3A]">{title}</h3>
            {subtitle && <p className="text-xs leading-relaxed text-[#4A5578]">{subtitle}</p>}
          </div>
        </div>
        {right}
      </header>
      <div className="min-h-0 flex-1">{children}</div>
    </section>
  );
}

function KpiTile({
  label,
  value,
  note,
  icon,
  accent,
  loading,
  badge,
}: {
  label: string;
  value: number | null;
  note: string;
  icon: React.ReactNode;
  accent: string;
  loading: boolean;
  badge?: React.ReactNode;
}) {
  return (
    <div className="card-executive flex h-full flex-col justify-between rounded-2xl p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="font-mono text-[11px] font-semibold uppercase leading-snug tracking-[0.12em] text-[#4A5578]">
          {label}
        </p>
        <span
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
          style={{ backgroundColor: `${accent}1A`, color: accent }}
        >
          {icon}
        </span>
      </div>
      <div className="mt-4">
        <p className="font-display text-[2.35rem] font-semibold leading-none tabular-nums text-[#0F1A3A]">
          {loading || value === null ? (
            <span className="inline-block h-9 w-24 animate-pulse rounded-lg bg-[#E8EDF8]" />
          ) : (
            <CountUp value={value} />
          )}
        </p>
        <div className="mt-2 flex min-h-[22px] flex-wrap items-center gap-2">
          {badge}
          <p className="text-xs leading-relaxed text-[#4A5578]">{note}</p>
        </div>
      </div>
      <span
        aria-hidden="true"
        className="mt-4 block h-1 w-full rounded-full"
        style={{ background: `linear-gradient(90deg, ${accent}, ${accent}22)` }}
      />
    </div>
  );
}

function SkeletonRows({ count }: { count: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="h-12 animate-pulse rounded-xl bg-[#EEF2FA]" />
      ))}
    </div>
  );
}

/* ---------------------------------- view ---------------------------------- */

export function Dashboard({
  lang,
  openingCaseId,
  refreshKey = 0,
  onDataChanged,
  onOpenCase,
}: DashboardProps) {
  const d = getDashboardText(lang);
  const [data, setData] = useState<DashboardData>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [failed, setFailed] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [localInvMap, setLocalInvMap] = useState<LocalInvMap>(() => readLocalInvestigations());
  const [lookup,setLookup]=useState("");
  useEffect(()=>{
    const sync=()=>setLocalInvMap(readLocalInvestigations());
    window.addEventListener("nexusproof-case-change",sync);window.addEventListener("storage",sync);
    return ()=>{window.removeEventListener("nexusproof-case-change",sync);window.removeEventListener("storage",sync)};
  },[]);
  const [queueFilter, setQueueFilter] = useState<"pending" | "completed" | "all">("pending");
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [busyCaseId, setBusyCaseId] = useState<string | null>(null);

  const [localUploaded, setLocalUploaded] = useState<CaseSummary[]>(() =>
    readStoredUploadedCases().map((x) => x.summary)
  );
  const [localAudit, setLocalAudit] = useState<AuditLogEntry[]>(() => readStoredAuditEntries());
  const [refreshAnimNonce, setRefreshAnimNonce] = useState(0);
  const hasLoadedOnceRef = useRef(false);

  const load = useCallback(async (silent = false, animateRefresh = false) => {
    if (silent && hasLoadedOnceRef.current) {
      setRefreshing(true);
    }
    setLocalUploaded(readStoredUploadedCases().map((x) => x.summary));
    const [system, summary, cases, connectors, audit] = await Promise.allSettled([
      fetchSystemStatus(),
      fetchDashboardSummary(),
      fetchCaseList(),
      fetchConnectorStatus(),
      fetchAuditLogs(),
    ]);
    const serverAudit = audit.status === "fulfilled" ? audit.value : [];
    const stableAudit = mergeAndPersistAuditEntries(serverAudit);
    setLocalAudit(stableAudit);
    const next: DashboardData = {
      system: system.status === "fulfilled" ? system.value : null,
      summary: summary.status === "fulfilled" ? summary.value : null,
      cases: cases.status === "fulfilled" ? cases.value : [],
      connectors: connectors.status === "fulfilled" ? connectors.value : null,
      audit: stableAudit,
    };
    setData(next);
    setFailed([system, summary, cases, connectors, audit].every((r) => r.status === "rejected"));
    setUpdatedAt(new Date());
    hasLoadedOnceRef.current = true;
    setLoading(false);
    setRefreshing(false);
    if (animateRefresh) {
      setRefreshAnimNonce((n) => n + 1);
    }
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => void load(hasLoadedOnceRef.current), 0);
    return () => window.clearTimeout(id);
  }, [load, refreshKey]);

  useEffect(() => {
    const onFocus = () => void load(true);
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [load]);

  useEffect(() => {
    if (!failed) return;
    const id = window.setInterval(() => void load(true), 4000);
    return () => window.clearInterval(id);
  }, [failed, load]);

  function handleRefresh() {
    void load(hasLoadedOnceRef.current, true);
  }

  async function handleToggleInvestigation(
    caseId: string,
    nextStatus: "pending" | "completed"
  ) {
    const draft = (noteDrafts[caseId] || "").trim();const prior=localInvMap[caseId];const note=draft||prior?.note||data.cases.find(c=>c.case_id===caseId)?.investigation_note||"";
    const nowIso = new Date().toISOString();
    setBusyCaseId(caseId);

    const updatedLocal: LocalInvMap = {
      ...localInvMap,
      [caseId]: { status: nextStatus, note, updatedAt: nowIso,comments:[...(prior?.comments??(prior?.note?[{at:prior.updatedAt,text:prior.note}]:[])),...(draft?[{text:draft,at:nowIso}]:[])] },
    };
    setNoteDrafts(prev=>({...prev,[caseId]:""}));
    setLocalInvMap(updatedLocal);
    writeLocalInvestigations(updatedLocal);
    appendStoredAuditEntry(
      "INVESTIGATOR-WEB",
      "CASE_INVESTIGATION_UPDATED",
      caseId,
      `Marked ${caseId} as ${nextStatus === "completed" ? "Investigation Done" : "Reopened (Pending)"}.`
    );
    setLocalAudit(readStoredAuditEntries());

    try {
      await updateCaseInvestigationStatus(caseId, {
        status: nextStatus,
        note,
        updated_by: "INVESTIGATOR-WEB",
      });
      await load(true);
      onDataChanged?.();
    } catch {
      // local state already updated cleanly
    } finally {
      setBusyCaseId(null);
    }
  }

  async function handleDeleteUploadedCase(caseId: string) {
    setBusyCaseId(caseId);
    removeStoredUploadedCase(caseId);
    setLocalUploaded(readStoredUploadedCases().map((x) => x.summary));
    const nextInv = { ...localInvMap };
    delete nextInv[caseId];
    setLocalInvMap(nextInv);
    writeLocalInvestigations(nextInv);
    appendStoredAuditEntry("INVESTIGATOR-WEB", "UPLOADED_CASE_DELETED", caseId, `Removed uploaded case ${caseId}.`);
    setLocalAudit(readStoredAuditEntries());
    try {
      await deleteUploadedCase(caseId);
      await load(true);
      onDataChanged?.();
    } catch {
      // local removal already applied
    } finally {
      setBusyCaseId(null);
    }
  }

  const { system, summary, cases, connectors, audit } = data;

  const mergedCases = useMemo(() => {
    const serverIds = new Set(cases.map((c) => c.case_id));
    const missingLocal = localUploaded.filter((lc) => !serverIds.has(lc.case_id));
    const combined = [...missingLocal, ...cases];
    return combined.map((c) => {
      const localRec = localInvMap[c.case_id];
      const serverDone = c.investigation_status === "completed";
      const invStatus: "pending" | "completed" =
        localRec?.status ?? (serverDone ? "completed" : "pending");
      return {
        ...c,
        investigation_status: invStatus,
        investigation_note: localRec?.note ?? c.investigation_note ?? "",
        investigation_updated_at: localRec?.updatedAt ?? c.investigation_updated_at ?? null,
      };
    });
  }, [cases, localUploaded, localInvMap]);

  const pendingCases = useMemo(
    () => mergedCases.filter((c) => c.investigation_status !== "completed"),
    [mergedCases]
  );
  const completedCases = useMemo(
    () => mergedCases.filter((c) => c.investigation_status === "completed"),
    [mergedCases]
  );
  const visibleCases = (
    queueFilter === "pending"
      ? pendingCases
      : queueFilter === "completed"
      ? completedCases
      : mergedCases).filter(c=>[c.case_id,c.contract_id,c.title_en,c.title_bn].join(" ").toLowerCase().includes(lookup.trim().toLowerCase()));

  const meshRows = useMemo(() => {
    const rows: Array<{ item: ConnectorItemStatus; core: boolean }> = [];
    (connectors?.connectors || []).forEach((item) => rows.push({ item, core: true }));
    (connectors?.extended_connectors || []).forEach((item) => rows.push({ item, core: false }));
    return rows;
  }, [connectors]);

  const maxRecords = Math.max(1, ...meshRows.map((r) => r.item.records_indexed || 0));

  function meshName(item: ConnectorItemStatus): string {
    if (lang === "bn") return item.agency_name_bn || item.agency_name_en;
    if (lang === "en") return item.agency_name_en;
    if (item.db_code && CORE_CODES.has(item.db_code)) {
      return getDatabaseDisplayMeta(item.db_code, lang).label;
    }
    return item.agency_name_en;
  }

  const statusRows = STATUS_ORDER.map((s) => ({
    ...s,
    count: summary?.status_distribution?.[s.key] ?? 0,
  }));
  const statusTotal = statusRows.reduce((a, r) => a + r.count, 0);

  const dateFmt = useMemo(() => {
    try {
      return new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : lang, {
        dateStyle: "medium",
        timeStyle: "short",
      });
    } catch {
      return new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });
    }
  }, [lang]);

  function fmtTime(iso: string | Date | null): string {
    if (!iso) return "";
    const date = typeof iso === "string" ? new Date(iso) : iso;
    return Number.isNaN(date.getTime()) ? "" : dateFmt.format(date);
  }

  const auditValid = system?.audit_chain_status?.valid ?? true;
  const mergedAudit = localAudit.length > 0 ? localAudit : audit;
  const recentAudit = mergedAudit.slice(0, 6);
  const auditTotalCount = Math.max(
    system?.audit_chain_status?.total_entries ?? summary?.audit_log_count ?? 0,
    mergedAudit.length
  );

  return (
    <section className="overview space-y-6">
      {/* Title row */}
      <Reveal y={12} tilt={0}>
        <div className="overview-title flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0 max-w-2xl">
            <h2 className="font-display text-[1.75rem] font-semibold leading-tight text-[#0F1A3A] sm:text-[2.25rem]">
              {d.title}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#4A5578] sm:text-base">{system?.demo_mode
              ? (lang === "bn" ? "ডেমো ডেটা · নমুনা কেস, রেজিস্ট্রি ও যাচাইয়ের ইতিহাস" : "Demo data · Reference cases, registries and review history")
              : d.subtitle}</p>
          </div>
          <div className="flex items-center gap-3">
            {updatedAt && (
              <span className="hidden font-mono text-[11px] text-[#6A7592] sm:inline">
                {d.updated} {fmtTime(updatedAt)}
              </span>
            )}
            <button
              type="button"
              onClick={handleRefresh}
              disabled={loading || refreshing}
              className="inline-flex items-center gap-2 rounded-xl border border-[#CBD4E8] bg-white px-3.5 py-2 text-xs font-bold text-[#13245F] shadow-xs transition-colors hover:border-[#2B59E8] hover:text-[#2B59E8] disabled:cursor-wait disabled:opacity-70 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading || refreshing ? "animate-spin" : ""}`} />
              {d.refresh}
            </button>
          </div>
        </div>
      </Reveal>

      <motion.div
        key={refreshAnimNonce}
        initial={refreshAnimNonce > 0 ? { opacity: 0.45, y: 10 } : false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: "easeOut" }}
        className="space-y-6"
      >

      {failed && !loading && (
        <div className="card-gradient-amber flex items-start gap-3 rounded-2xl p-4 text-sm font-medium text-[#7A540C]">
          <WifiOff className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="leading-relaxed">{d.offline}</p>
        </div>
      )}

      {/* KPI row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            key: "records",
            node: (
              <KpiTile
                label={d.kpiRecords}
                value={system?.records_indexed ?? summary?.csv_records_total ?? null}
                note={d.kpiRecordsNote}
                icon={<Database className="h-[18px] w-[18px]" />}
                accent="#2B59E8"
                loading={loading}
              />
            ),
          },
          {
            key: "cases",
            node: (
              <KpiTile
                label={d.kpiCases}
                value={loading ? null : mergedCases.length}
                note={`${pendingCases.length} ${d.queueTabPending} · ${completedCases.length} ${d.queueTabDone}`}
                icon={<Layers className="h-[18px] w-[18px]" />}
                accent="#6D4AE0"
                loading={loading}
              />
            ),
          },
          {
            key: "reviews",
            node: (
              <KpiTile
                label={d.kpiReviews}
                value={system?.pending_reviews ?? summary?.pending_human_reviews ?? null}
                note={d.kpiReviewsNote}
                icon={<UserCheck className="h-[18px] w-[18px]" />}
                accent="#D9961A"
                loading={loading}
              />
            ),
          },
          {
            key: "audit",
            node: (
              <KpiTile
                label={d.kpiAudit}
                value={loading ? null : auditTotalCount}
                note={d.entries}
                icon={<ShieldCheck className="h-[18px] w-[18px]" />}
                accent="#0EA66B"
                loading={loading}
                badge={
                  system && (
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-bold ${
                        auditValid
                          ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]"
                          : "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]"
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${auditValid ? "bg-[#0EA66B]" : "bg-[#D4344A]"}`}
                      />
                      {auditValid ? d.auditIntact : d.auditBroken}
                    </span>
                  )
                }
              />
            ),
          },
        ].map((tile, i) => (
          <Reveal key={tile.key} y={22} tilt={4} delay={i * 0.07} className="h-full">
            {tile.node}
          </Reveal>
        ))}
      </div>

      {/* Row: case portfolio + registry mesh */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Reveal y={26} tilt={4} className="lg:col-span-7">
          <details open className="queue-fold"><summary>{d.casesTitle} · {mergedCases.length} <span>⌄</span></summary>
          <input type="search" placeholder={lang==="bn"?"নাম, কেস আইডি বা চুক্তি":"Name, case ID or contract"} value={lookup} onChange={e=>{setLookup(e.target.value);setQueueFilter("all")}}/>
          <Panel
            title={d.casesTitle}
            subtitle={d.casesSub}
            accent="#6D4AE0"
            icon={<Layers className="h-5 w-5" />}
            right={
              <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[#DCE3F1] bg-[#F5F8FE] p-1">
                {(
                  [
                    { id: "pending" as const, label: `${d.queueTabPending} (${pendingCases.length})` },
                    { id: "completed" as const, label: `${d.queueTabDone} (${completedCases.length})` },
                    { id: "all" as const, label: `${d.queueTabAll} (${mergedCases.length})` },
                  ] as const
                ).map((tab) => {
                  const active = queueFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setQueueFilter(tab.id)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                        active
                          ? "bg-[#13245F] text-white shadow-2xs"
                          : "text-[#4A5578] hover:text-[#0F1A3A]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            }
          >
            {loading ? (
              <SkeletonRows count={5} />
            ) : visibleCases.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#6A7592]">
                {queueFilter === "pending"
                  ? d.noPendingQueue
                  : queueFilter === "completed"
                  ? d.noCompletedQueue
                  : d.noData}
              </p>
            ) : (
              <ul className="space-y-2.5">
                {visibleCases.map((c, i) => {
                  const title = lang === "bn" ? c.title_bn || c.title_en : c.title_en;
                  const opening = openingCaseId === c.case_id;
                  const isDone = c.investigation_status === "completed";
                  const busy = busyCaseId === c.case_id;
                  return (
                    <li
                      key={c.case_id}
                      className={`rounded-xl border p-3 sm:px-4 sm:py-3 transition-all ${
                        isDone
                          ? "border-[#A7F3D0] bg-[#ECFDF5]/40"
                          : "border-[#DCE3F1] bg-white/80 hover:border-[#9DB0E6] hover:bg-white"
                      }`}
                    >
                      <div className="flex flex-wrap sm:flex-nowrap items-center gap-3">
                        {/* Serial Number Badge for Pending Queue / Checkmark for Completed */}
                        {isDone ? (
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#059669] text-white">
                            <CheckCircle2 className="h-4 w-4" />
                          </span>
                        ) : (
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#13245F] font-mono text-xs font-bold text-white">
                            #{i + 1}
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => onOpenCase(c.case_id)}
                          disabled={openingCaseId !== null}
                          className="group flex min-w-0 flex-1 items-center gap-3 text-left disabled:cursor-wait cursor-pointer"
                        >
                          <span
                            className={`h-9 w-1 shrink-0 rounded-full ${
                              c.is_financial_cycle
                                ? "bg-[#D4344A]"
                                : c.alerts_count > 0
                                ? "bg-[#D9961A]"
                                : "bg-[#0EA66B]"
                            }`}
                          />
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-2">
                              <span className="block truncate text-sm font-bold text-[#0F1A3A] group-hover:text-[#2B59E8]">
                                {title}
                              </span>
                              {c.source_kind === "uploaded" && (
                                <span className="shrink-0 rounded-full border border-[#BAE6FD] bg-[#F0F9FF] px-2 py-px font-mono text-[9.5px] font-bold text-[#0369A1]">
                                  {d.uploadedTag}
                                </span>
                              )}
                            </span>
                            <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                              <span className="font-mono text-[11px] text-[#6A7592]">{c.case_id}{c.contract_id!==c.case_id?" · "+c.contract_id:""}</span>
                              <span className="font-mono text-[11px] font-semibold tabular-nums text-[#2B3558]">
                                {formatBdt(c.award_amount_bdt, lang)}
                              </span>
                              {isDone && c.investigation_note && (
                                <span className="text-[11px] font-medium text-[#047857]">
                                  · {c.investigation_note}
                                </span>
                              )}
                            </span>
                          </span>
                          <span className="hidden shrink-0 flex-col items-end gap-1 sm:flex">
                            <StatusBadge status={c.overall_status} compact lang={lang} />
                            <span className="font-mono text-[11px] text-[#6A7592]">
                              {c.alerts_count} {d.alertsWord}
                              {c.is_financial_cycle ? ` · ${d.loopRisk}` : ""}
                            </span>
                          </span>
                          <span className="flex shrink-0 items-center gap-1 text-xs font-bold text-[#2B59E8]">
                            {opening ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                            )}
                          </span>
                        </button>
                      </div>

                      {/* Manual Investigation Status Action Bar */}
                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#E8EDF8]/80 pt-2 pl-10">
                        {!isDone ? (
                          <>
                            <input
                              type="text"
                              value={noteDrafts[c.case_id] ?? ""}
                              onChange={(e) =>
                                setNoteDrafts((prev) => ({ ...prev, [c.case_id]: e.target.value }))
                              }
                              placeholder={d.notePlaceholder}
                              className="min-w-0 flex-1 rounded-lg border border-[#DCE3F1] bg-[#F8FAFC] px-2.5 py-1 text-[11px] text-[#0F1A3A] placeholder:text-[#8691AC] focus:border-[#2B59E8] focus:bg-white focus:outline-none"
                            />
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleToggleInvestigation(c.case_id, "completed")}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#059669] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#047857] disabled:opacity-50 cursor-pointer"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>{d.markDoneBtn}</span>
                            </button>
                            {(c.source_kind === "uploaded" || c.case_id.startsWith("DOC-")) && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleDeleteUploadedCase(c.case_id)}
                                title={d.deleteBtn}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-2 py-1 text-[11px] font-semibold text-[#B91C1C] hover:bg-[#FFE4E6] disabled:opacity-50 cursor-pointer"
                              >
                                <Trash2 className="h-3 w-3" />
                                <span>{d.deleteBtn}</span>
                              </button>
                            )}
                          </>
                        ) : (
                          <>
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#047857]">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>{d.doneBadge}</span>
                              {c.investigation_updated_at && (
                                <span className="font-mono font-normal text-[#6A7592]">
                                  ({fmtTime(c.investigation_updated_at)})
                                </span>
                              )}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleToggleInvestigation(c.case_id, "pending")}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#CBD4E8] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#4A5578] hover:border-[#2B59E8] hover:text-[#0F1A3A] disabled:opacity-50 cursor-pointer"
                              >
                                <RotateCcw className="h-3 w-3" />
                                <span>{d.reopenBtn}</span>
                              </button>
                              {(c.source_kind === "uploaded" || c.case_id.startsWith("DOC-")) && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleDeleteUploadedCase(c.case_id)}
                                  title={d.deleteBtn}
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-2 py-1 text-[11px] font-semibold text-[#B91C1C] hover:bg-[#FFE4E6] disabled:opacity-50 cursor-pointer"
                                >
                                  <Trash2 className="h-3 w-3" />
                                  <span>{d.deleteBtn}</span>
                                </button>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    <CaseWork compact id={c.case_id} bn={lang==="bn"} initial={{status:c.investigation_status,note:c.investigation_note||"",updatedAt:c.investigation_updated_at||""}}/>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel></details>
        </Reveal>

        <Reveal y={26} tilt={4} delay={0.08} className="lg:col-span-5">
          <Panel
            title={d.meshTitle}
            subtitle={d.meshSub}
            accent="#0F9D8F"
            icon={<ScanLine className="h-5 w-5" />}
            right={
              connectors && (
                <span className="shrink-0 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-1 font-mono text-[11px] font-bold text-[#047857]">
                  {connectors.connected_count + (connectors.extended_connected_count || 0)}/
                  {connectors.total_mesh_count || meshRows.length}
                </span>
              )
            }
          >
            {loading ? (
              <SkeletonRows count={6} />
            ) : meshRows.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#6A7592]">{d.noData}</p>
            ) : (
              <ul className="space-y-3.5">
                {meshRows.map(({ item, core }, i) => {
                  const color =
                    (item.db_code && SPECTRUM[item.db_code]) || item.accent_color || "#2B59E8";
                  const pct = Math.max(3, Math.round(((item.records_indexed || 0) / maxRecords) * 100));
                  return (
                    <li key={item.connector_id}>
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="flex min-w-0 items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: color }}
                          />
                          <span className="truncate text-[13px] font-semibold text-[#0F1A3A]">
                            {meshName(item)}
                          </span>
                          <span
                            className={`shrink-0 rounded-md px-1.5 py-px font-mono text-[9.5px] font-bold uppercase tracking-wider ${
                              core ? "bg-[#E8EDF8] text-[#13245F]" : "bg-[#FDF8EE] text-[#9A670D]"
                            }`}
                          >
                            {core ? d.coreTag : d.globalTag}
                          </span>
                        </span>
                        <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-[#2B3558]">
                          {(item.records_indexed || 0).toLocaleString()}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E8EDF8]">
                        <motion.div
                          initial={{ width: 0 }}
                          whileInView={{ width: `${pct}%` }}
                          viewport={{ once: true }}
                          transition={{ duration: 0.9, delay: 0.1 + i * 0.05, ease: [0.16, 1, 0.3, 1] }}
                          className="h-full rounded-full"
                          style={{ background: `linear-gradient(90deg, ${color}, ${color}aa)` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        </Reveal>
      </div>

      {/* Row: evidence + system health + audit trail */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="flex flex-col gap-5 lg:col-span-5">
          <Reveal y={26} tilt={4}>
            <Panel
              title={d.evidenceTitle}
              subtitle={d.evidenceSub}
              accent="#0EA66B"
              icon={<Activity className="h-5 w-5" />}
            >
              {loading ? (
                <SkeletonRows count={4} />
              ) : statusTotal === 0 ? (
                <p className="py-6 text-center text-sm text-[#6A7592]">{d.noData}</p>
              ) : (
                <div className="space-y-5">
                  <div className="flex h-3.5 w-full gap-[3px] overflow-hidden rounded-full">
                    {statusRows
                      .filter((r) => r.count > 0)
                      .map((r, i) => (
                        <motion.span
                          key={r.key}
                          initial={{ flexGrow: 0 }}
                          whileInView={{ flexGrow: Math.max(r.count, statusTotal * 0.015) }}
                          viewport={{ once: true }}
                          transition={{ duration: 0.9, delay: i * 0.1, ease: [0.16, 1, 0.3, 1] }}
                          className="h-full basis-0 rounded-full"
                          style={{ backgroundColor: r.color }}
                        />
                      ))}
                  </div>
                  <ul className="space-y-2.5">
                    {statusRows.map((r) => (
                      <li key={r.key} className="flex items-center justify-between gap-3 text-[13px]">
                        <span className="flex min-w-0 items-center gap-2.5">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: r.color }}
                          />
                          <span className="truncate font-medium text-[#2B3558]">
                            {formatPlainStatus(r.key, lang)}
                          </span>
                        </span>
                        <span className="flex shrink-0 items-baseline gap-2 font-mono tabular-nums">
                          <span className="font-bold text-[#0F1A3A]">{r.count.toLocaleString()}</span>
                          <span className="w-12 text-right text-[11px] text-[#6A7592]">
                            {((r.count / statusTotal) * 100).toFixed(1)}%
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p className="font-mono text-[11px] text-[#6A7592]">
                    {statusTotal.toLocaleString()} {d.graphLinks}
                  </p>
                </div>
              )}
            </Panel>
          </Reveal>

          <Reveal y={26} tilt={4} delay={0.08}>
            <Panel
              title={d.sysTitle}
              subtitle={d.sysSub}
              accent="#2B59E8"
              icon={<Server className="h-5 w-5" />}
            >
              {loading ? (
                <SkeletonRows count={4} />
              ) : !system ? (
                <p className="py-6 text-center text-sm text-[#6A7592]">{d.noData}</p>
              ) : (
                <ul className="divide-y divide-[#E8EDF8]">
                  {[
                    { icon: Database, label: d.sysDb, ok: system.sqlite_ok },
                    { icon: ScanLine, label: d.sysOcr, ok: system.ocr_available },
                    { icon: Cpu, label: d.sysNer, ok: system.ner_model_available },
                  ].map((row) => {
                    const Icon = row.icon;
                    return (
                      <li key={row.label} className="flex items-center justify-between gap-3 py-2.5 first:pt-0">
                        <span className="flex items-center gap-2.5 text-[13px] font-medium text-[#2B3558]">
                          <Icon className="h-4 w-4 text-[#6A7592]" />
                          {row.label}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                            row.ok
                              ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]"
                              : "border-[#F3D89B] bg-[#FDF8EE] text-[#9A670D]"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${row.ok ? "bg-[#0EA66B]" : "bg-[#D9961A]"}`}
                          />
                          {row.ok ? d.sysOk : d.sysLimited}
                        </span>
                      </li>
                    );
                  })}
                  <li className="flex items-center justify-between gap-3 pt-2.5">
                    <span className="flex items-center gap-2.5 text-[13px] font-medium text-[#2B3558]">
                      <Server className="h-4 w-4 text-[#6A7592]" />
                      {d.sysApi}
                    </span>
                    <span className="font-mono text-xs font-semibold text-[#13245F]">
                      v{system.api_version}
                    </span>
                  </li>
                </ul>
              )}
            </Panel>
          </Reveal>
        </div>

        <Reveal y={26} tilt={4} delay={0.12} className="lg:col-span-7">
          <Panel
            title={d.auditTitle}
            subtitle={d.auditSub}
            accent="#D9961A"
            icon={<History className="h-5 w-5" />}
          >
            {loading ? (
              <SkeletonRows count={6} />
            ) : recentAudit.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#6A7592]">{d.noData}</p>
            ) : (
              <ol className="relative space-y-1 before:absolute before:bottom-3 before:left-[7px] before:top-3 before:w-px before:bg-[#DCE3F1]">
                {recentAudit.map((e, i) => (
                  <motion.li
                    key={e.log_id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.18, delay: i * 0.03, ease: "easeOut" }}
                    className="relative flex gap-4 py-2.5 pl-0"
                  >
                    <span className="relative z-10 mt-1.5 h-[15px] w-[15px] shrink-0 rounded-full border-[3px] border-white bg-[#2B59E8] shadow-[0_0_0_1px_#C6D0E6]" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                        <span className="rounded-md bg-[#E8EDF8] px-2 py-0.5 font-mono text-[10.5px] font-bold uppercase tracking-wide text-[#13245F]">
                          {e.action_type.replace(/_/g, " ")}
                        </span>
                        <span className="font-mono text-[11px] text-[#6A7592]">{fmtTime(e.timestamp)}</span>
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-[#2B3558]">
                        {e.summary}
                      </p>
                      <p className="mt-0.5 font-mono text-[10.5px] text-[#8691AC]">
                        #{e.seq_id} · {e.actor}
                      </p>
                    </div>
                  </motion.li>
                ))}
              </ol>
            )}
          </Panel>
        </Reveal>
      </div>
      </motion.div>
    </section>
  );
}
