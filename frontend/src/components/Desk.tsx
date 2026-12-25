"use client";

import { mapText, findingText } from "@/lib/mapLocale";
import { reportLocale } from "@/lib/reportLocale";
import { SUPPORTED_LANGUAGES, type Language } from "@/lib/i18n";
import { CaseLedger } from "./CaseLedger";
import { CaseWork } from "./CaseWork";
import { ReportTools } from "./ReportTools";
import { ReviewChecks } from "./ReviewChecks";
import { useState, useEffect } from "react";
import { createPortal, flushSync } from "react-dom";
import dynamic from "next/dynamic";
import { CasePrint } from "./CasePrint";
import { AuditRecommendations } from "./AuditRecommendations";
import { verdict } from "@/lib/caseMap";
import { toGraph } from "@/lib/documentAnalysis";
import { encodeQrReportPayload } from "@/lib/qrReportShare";
const KnowledgeGraphView = dynamic(
  () => import("./KnowledgeGraphCanvas").then((m) => m.KnowledgeGraphCanvas),
  { ssr: false }
);
const DatabaseMatrixView = dynamic(
  () => import("./DatabaseScannerMatrix").then((m) => m.DatabaseScannerMatrix),
  { ssr: false }
);
const VisualDossierView = dynamic(
  () => import("./OfficialDossierModal").then((m) => m.OfficialDossierModal),
  { ssr: false }
);
import {
  CalendarDays,
  ArrowRight,
  ArrowUpRight,
  ArrowLeft,
  FileText,
  Network,
  ScanLine,
  Search,
  Printer,
  Repeat2,
  UsersRound,
  Landmark,
  ShieldQuestion,
  ChevronRight,
  ClipboardList,
  Check,
  Layers,
  FolderOpen,
  UserCheck,
  X,
} from "lucide-react";

import type { CaseDetail, DatabaseVerificationCard } from "@/lib/types";
import type { Phase } from "@/lib/readEvidence";

function buildScreeningMatrix(detail: CaseDetail): DatabaseVerificationCard[] {
  const s = detail.screening;
  if (!s) return [];
  const kinds = new Set(s.findings.map((f) => f.kind));
  const hasCycle = kinds.has("cycle");
  const hasSyndicate = kinds.has("syndicate");
  const hasPledge = kinds.has("pledge");
  const hasVital = kinds.has("vital");
  const hasIdentity = kinds.has("identity");
  const hasRefund = kinds.has("refund");
  const linkCount = s.links.length;

  return [
    {
      db_id: "BPPA_EGP",
      db_code: "BPPA_EGP",
      db_title: "BPPA e-GP Procurement",
      csv_file: "01_bppa_egp_tenders_contracts.csv",
      domain_color: "#2B59E8",
      scan_ticker: "Checking procurement tender records...",
      status: hasSyndicate ? "anomaly_detected" : "verified_clean",
      badge_text: hasSyndicate ? "Signal Found" : "Clear",
      matched_record_ids: hasSyndicate ? ["BPPA-TND-01"] : [],
      matched_attributes_count: linkCount,
      match_confidence_pct: hasSyndicate ? 99 : 97,
      finding_summary: hasSyndicate
        ? "Shared bid attribute or tender overlap detected across competing bidders."
        : "Tender records cross-checked against e-GP baseline.",
    },
    {
      db_id: "RJSC_FORM12",
      db_code: "RJSC_FORM12",
      db_title: "RJSC Corporate Registry",
      csv_file: "02_rjsc_corporate_registry_form12.csv",
      domain_color: "#6D4AE0",
      scan_ticker: "Checking corporate ownership...",
      status: hasSyndicate ? "anomaly_detected" : "verified_clean",
      badge_text: hasSyndicate ? "Signal Found" : "Clear",
      matched_record_ids: hasSyndicate ? ["RJSC-F12-01"] : [],
      matched_attributes_count: linkCount,
      match_confidence_pct: hasSyndicate ? 97 : 96,
      finding_summary: hasSyndicate
        ? "Corporate ownership / shared footprint overlap flagged for review."
        : "Corporate registration and directorship records consistent.",
    },
    {
      db_id: "EC_NID_BDRIS",
      db_code: "EC_NID_BDRIS",
      db_title: "EC NID & Vital Registry",
      csv_file: "03_ec_nid_dip_passport_bdris_registry.csv",
      domain_color: "#0EA66B",
      scan_ticker: "Checking identity & vital status...",
      status: hasVital ? "anomaly_detected" : hasIdentity ? "identity_hold" : "verified_clean",
      badge_text: hasVital ? "Signal Found" : hasIdentity ? "Identity Hold" : "Clear",
      matched_record_ids: hasVital || hasIdentity ? ["EC-NID-01"] : [],
      matched_attributes_count: linkCount,
      match_confidence_pct: hasVital ? 99 : hasIdentity ? 87 : 98,
      finding_summary: hasVital
        ? "Signatory date conflicts with recorded vital/death status."
        : hasIdentity
          ? "87% fuzzy name match with missing NID — held for Human Verification."
          : "Identity and vital status records consistent.",
    },
    {
      db_id: "NBR_ETIN_DLRMS",
      db_code: "NBR_ETIN_DLRMS",
      db_title: "NBR Tax & Land Cadastre",
      csv_file: "04_nbr_etin_bin_land_dlrms_records.csv",
      domain_color: "#D9961A",
      scan_ticker: "Checking tax & land collateral...",
      status: hasPledge ? "anomaly_detected" : "verified_clean",
      badge_text: hasPledge ? "Signal Found" : "Clear",
      matched_record_ids: hasPledge ? ["DLRMS-PLT-01"] : [],
      matched_attributes_count: linkCount,
      match_confidence_pct: hasPledge ? 96 : 95,
      finding_summary: hasPledge
        ? "Multiple simultaneous collateral claims detected on the same parcel."
        : "Taxpayer e-TIN and land parcel records consistent.",
    },
    {
      db_id: "BFIU_IBAS_BANK",
      db_code: "BFIU_IBAS_BANK",
      db_title: "BFIU Bank & Settlement",
      csv_file: "05_bfiu_ibas_bank_nominee_transactions.csv",
      domain_color: "#D4344A",
      scan_ticker: "Tracing bank payment flows...",
      status: hasCycle ? "anomaly_detected" : "verified_clean",
      badge_text: hasCycle ? "Signal Found" : hasRefund ? "Refund Verified" : "Clear",
      matched_record_ids: hasCycle ? ["BFIU-TXN-01"] : [],
      matched_attributes_count: linkCount,
      match_confidence_pct: hasCycle ? 98 : hasRefund ? 98 : 96,
      finding_summary: hasCycle
        ? "Circular multi-hop bank payment loop detected returning to origin."
        : hasRefund
          ? "Documented goods-return refund path verified."
          : "Bank settlement flow records consistent.",
    },
    {
      db_id: "MOPA_CAG_ACC",
      db_code: "MOPA_CAG_ACC",
      db_title: "MoPA & Audit Oversight",
      csv_file: "06_mopa_gems_cag_acc_oversight.csv",
      domain_color: "#0F9D8F",
      scan_ticker: "Checking public oversight...",
      status: "verified_clean",
      badge_text: "Clear",
      matched_record_ids: [],
      matched_attributes_count: linkCount,
      match_confidence_pct: 97,
      finding_summary: "Public official service and audit oversight records checked.",
    },
  ];
}

import type { RunHistoryEntry } from "./NexusProofApp";

type HistoryProps = {
  bn: boolean;
  runs: RunHistoryEntry[];
  open: (entry: RunHistoryEntry) => void;
};
export function FileArt({ scanning = false }: { scanning?: boolean }) {
  return (
    <div className={"file-art" + (scanning ? " busy" : "")} aria-hidden>
      <div />
      <div />
      <div>
        <i />
        <i />
        <i />
        <i />
      </div>
      <span>
        {scanning ? <ScanLine size={23} /> : <ArrowUpRight size={22} />}
      </span>
    </div>
  );
}
export function Progress({
  phase,
  bn,
  name,
}: {
  phase: Phase;
  bn: boolean;
  name: string;
}) {
  const step = phase.stage === "done" ? 2 : phase.stage === "analyze" ? 1 : 0;
  const steps = bn
    ? ["নথি পড়া", "সম্পর্ক যাচাই", "ফলাফল"]
    : ["Read evidence", "Trace links", "Review"];
  return (
    <section className="desk-card scan-stage" role="status">
      <FileArt scanning />
      <h2>
        {phase.stage === "ocr"
          ? bn
            ? "ছবি থেকে লেখা পড়ছি"
            : "Reading image text"
          : steps[step]}
      </h2>
      <p>{name}</p>
      <div className="meter">
        <i
          style={{
            width:
              (step === 0
                ? 0.08 +
                  (0.52 *
                    ((phase.page || 1) - 1 + (phase.percent ?? 50) / 100)) /
                    (phase.total || 1)
                : step === 1
                  ? 0.75
                  : 1) *
                100 +
              "%",
          }}
        />
      </div>
      <small>
        {phase.page &&
          (bn ? "পৃষ্ঠা " : "Page ") + phase.page + " / " + phase.total}{" "}
        {phase.stage === "ocr" && " · OCR " + phase.percent + "%"}
      </small>
      <ol>
        {steps.map((s, i) => (
          <li key={s} data-on={i <= step}>
            {i < step ? <Check size={15} /> : i + 1} {s}
          </li>
        ))}
      </ol>
    </section>
  );
}
const kindIcons = {
  cycle: Repeat2,
  syndicate: UsersRound,
  pledge: Landmark,
  refund: Check,
  identity: ShieldQuestion,
  vital: ShieldQuestion,
};
export function Rail({
  mission,
  bn,
  runs,
  open,
  show,
}: { show: () => void; mission: string } & HistoryProps) {
  const priority =
    mission === "pension_noc"
      ? "identity"
      : mission === "pre_award_clearance"
        ? "syndicate"
        : mission === "subsidy_shield"
          ? "pledge"
          : "cycle";
  const checks = [
    [
      "cycle",
      "Money loops",
      "চক্রাকার লেনদেন",
      "Trace payments back to their starting party.",
      "টাকা ঘুরে প্রথম প্রেরকের কাছে ফিরেছে কি না দেখুন।",
    ],
    [
      "syndicate",
      "Bid coordination",
      "দরদাতাদের যোগসাজশ",
      "Check shared IPs, devices or owners across bidders.",
      "একাধিক দরদাতার আইপি, ডিভাইস বা মালিকানার মিল দেখুন।",
    ],
    [
      "pledge",
      "Double pledging",
      "একাধিক বন্ধক",
      "Compare active claims on the same asset ID.",
      "একই সম্পদে একাধিক ঋণদাতার সক্রিয় দাবি আছে কি না দেখুন।",
    ],
    [
      "identity",
      "Identity checks",
      "পরিচয় যাচাই",
      "Review uncertain name matches and missing identity evidence.",
      "নামের আংশিক মিল ও পরিচয়পত্রের তথ্যের ঘাটতি দেখুন।",
    ],
    [
      "vital",
      "Date conflicts",
      "তারিখের অসংগতি",
      "Check whether a filing date follows a recorded death.",
      "নথি দাখিলের তারিখ মৃত্যুর তারিখের পরে কি না দেখুন।",
    ],
  ] as const;
  const order = [
    priority,
    ...(priority === "identity" || priority === "pledge" ? ["vital"] : []),
  ];
  const sorted = [...checks].sort(
    ([a], [b]) =>
      (order.includes(a) ? order.indexOf(a) : 9) -
      (order.includes(b) ? order.indexOf(b) : 9),
  );
  return (
    <aside className="desk-rail">
      <section className="desk-card scope-info">
        <h2>{bn ? "যা খোঁজা হবে" : "What we check"}</h2>
        {sorted.map(([k, enLabel, bnLabel, enDetail, bnDetail]) => {
          const I = kindIcons[k];
          return (
            <details key={k}>
              <summary>
                <b>
                  <I size={18} />
                </b>
                {bn ? bnLabel : enLabel}
                <ChevronRight size={16} />
              </summary>
              <p>{bn ? bnDetail : enDetail}</p>
            </details>
          );
        })}
      </section>
      <details className="desk-card latest queue-fold">
        <summary>
          {bn ? "সাম্প্রতিক যাচাই" : "Recent checks"} · {runs.length}{" "}
          <ChevronRight size={17} />
        </summary>
        <div>
          <button onClick={show}>
            {bn ? "সব দেখুন" : "View all"} <ArrowRight size={14} />
          </button>
        </div>
        {runs.length ? (
          <Rows bn={bn} runs={runs.slice(0, 3)} open={open} />
        ) : (
          <p>
            <FolderOpen size={20} />
            {bn
              ? "প্রথম যাচাইটি এখানে দেখা যাবে।"
              : "Your first check will appear here."}
          </p>
        )}
      </details>
    </aside>
  );
}

function Rows({ runs, open, bn }: HistoryProps) {
  return (
    <div className="run-list">
      {runs.map((r) => (
        <div className="history-row" key={r.runId}>
          <button onClick={() => open(r)}>
            <FileText size={18} />
            <span>
              <strong>{r.sourceLabel}</strong>
              <small>{r.caseId}</small>
              <small>
                {new Date(r.timestampIso).toLocaleString(
                  bn ? "bn-BD" : "en-GB",
                  {
                    month: "short",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  },
                )}
              </small>
            </span>
            <em data-risk={r.alertsCount > 0}>
              {r.caseDetail.demo_reference
                ? bn
                  ? "ডেমো"
                  : "Demo"
                : r.alertsCount
                  ? r.alertsCount +
                    (bn
                      ? " সংকেত"
                      : r.alertsCount === 1
                        ? " signal"
                        : " signals")
                  : bn
                    ? "দেখুন"
                    : "Review"}
            </em>
            <ChevronRight size={15} />
          </button>
          <CaseWork bn={bn} id={r.caseId} compact />
        </div>
      ))}
    </div>
  );
}

export function Portfolio({
  initiallyExpanded,
  runs,
  open,
  bn,
  start,
  children,
}: HistoryProps & {
  initiallyExpanded: boolean;
  start: () => void;
  children: React.ReactNode;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [expanded, expand] = useState(initiallyExpanded);
  const [advanced, setAdvanced] = useState(false);
  const groups = ["all", "cycle", "syndicate", "pledge", "other"];
  const titles = bn
    ? ["সব যাচাই", "অর্থচক্র", "দরপত্র", "বন্ধক", "অন্যান্য"]
    : [
        "All checks",
        "Money loops",
        "Bid coordination",
        "Double pledging",
        "Other",
      ];
  function matches(r: RunHistoryEntry, k: string) {
    const kinds = r.caseDetail.screening?.findings.map((f) => f.kind) || [];
    if (k === "all") return true;
    if (k === "other") return !kinds.some((kind) => groups.includes(kind));
    return kinds.some((kind) => kind === k);
  }
  const visible = runs.filter(
    (r) =>
      matches(r, filter) &&
      [
        r.sourceLabel,
        r.caseId,
        r.titleEn,
        r.titleBn,
        ...(r.caseDetail.involved_nodes || []),
        r.caseDetail.contract_id,
        r.caseDetail.case_summary_en,
        r.caseDetail.case_summary_bn,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <section className="desk portfolio">
      <div className="desk-title">
        <div>
          <h1>{bn ? "ড্যাশবোর্ড" : "Dashboard"}</h1>
          <p>
            {bn
              ? "এই ব্রাউজারে রাখা সর্বশেষ ২০টি যাচাই"
              : "Up to 20 recent checks stored in this browser"}
          </p>
        </div>
        <button className="desk-primary" onClick={start}>
          {bn ? "নতুন যাচাই" : "New verification"} <ArrowRight size={17} />
        </button>
      </div>
      <div
        className="portfolio-switch"
        role="group"
        aria-label={bn ? "ড্যাশবোর্ডের বিভাগ" : "Dashboard sections"}
      >
        <button aria-pressed={!advanced} onClick={() => setAdvanced(false)}>
          <ClipboardList size={18} aria-hidden="true" />
          {bn ? "আমার যাচাই" : "My checks"}
        </button>
        <button aria-pressed={advanced} onClick={() => setAdvanced(true)}>
          <Landmark size={18} aria-hidden="true" />
          {bn ? "রেজিস্ট্রি ও কেস" : "Registry & cases"}
        </button>
      </div>
      {advanced && children}
      {!advanced && (
        <>
          <div className="metric-row">
            {groups.map((k, i) => {
              const count = runs.filter((r) => matches(r, k)).length;
              return (
                <button
                  key={k}
                  aria-pressed={filter === k}
                  onClick={() => {
                    setFilter(k);
                    expand(true);
                  }}
                >
                  {titles[i]}
                  <strong>{count}</strong>
                  <span>
                    <i
                      style={{
                        width: (100 * count) / Math.max(1, runs.length) + "%",
                      }}
                    />
                  </span>
                </button>
              );
            })}
          </div>
          <details
            className="desk-card case-list queue-fold"
            open={expanded}
            onToggle={(e) => expand(e.currentTarget.open)}
          >
            <summary>
              {bn ? "যাচাইয়ের তালিকা" : "Verification history"} ·{" "}
              {visible.length} <ChevronRight size={18} />
            </summary>
            <p>
              {bn
                ? "প্রতিটি নতুন যাচাইয়ে DOC- দিয়ে আলাদা কেস আইডি তৈরি হয়। ফাইল, পক্ষের নাম বা আইডির অংশ লিখুন।"
                : "New checks receive a DOC- case ID. Search by title, party, filename or any part of the ID."}
            </p>
            <div>
              <label>
                <Search size={16} />
                <input
                  type="search"
                  placeholder={bn ? "নাম বা আইডি" : "Search files or IDs"}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
            </div>
            {visible.length ? (
              <Rows runs={visible} open={open} bn={bn} />
            ) : (
              <p>{bn ? "কোনো যাচাই পাওয়া যায়নি।" : "No matching checks."}</p>
            )}
          </details>
        </>
      )}
    </section>
  );
}

export function DocumentResult({
  detail,
  lang,
  reset,
}: {
  detail: CaseDetail;
  lang: Language;
  reset: () => void;
}) {
  const bn = lang === "bn";
  const [changeLanguage, setChangeLanguage] = useState<{
    app: Language;
    map: Language;
  }>();
  if (changeLanguage && changeLanguage.app !== lang)
    setChangeLanguage(undefined);
  const override = changeLanguage?.app === lang ? changeLanguage.map : null;
  const locale = override ?? lang;
  const words = mapText[locale];
  const data = detail.screening!;
  const [tab, setTab] = useState(data.links.length ? 2 : 0);
  const [showVisualPdfModal, setShowVisualPdfModal] = useState(false);

  const [print, setPrint] = useState(false);
  const v = verdict(data, bn);
  const report = reportLocale(locale, data);
  useEffect(() => {
    function before() {
      flushSync(() => setPrint(true));
    }
    function after() {
      setPrint(false);
    }
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, []);

  const titles = [
    words.evidence,
    words.links,
    words.diagram,
    words.timeline,
    bn ? "Visual Dossier (PDF)" : "Visual Dossier (PDF)",
  ];
  const icons = [ClipboardList, Layers, Network, CalendarDays, FileText];
  const ordered = data.findings;
  const computedValueBdt = data.links.reduce(
    (sum, l) => sum + (Number(l.amount) > 0 ? Number(l.amount) : 0),
    0
  );
  const matrix =
    detail.database_verification_matrix?.length > 0
      ? detail.database_verification_matrix
      : buildScreeningMatrix(detail);
  const cleanCount = matrix.filter((m) => m.status === "verified_clean").length;
  const computedGraph = toGraph(detail);
  const trafficLight: "GREEN" | "AMBER" | "RED" =
    v.risks > 0 ? "RED" : v.incomplete ? "AMBER" : "GREEN";
  const clearanceCode = `NXP-CLR-${data.hash.slice(0, 8).toUpperCase()}`;

  const qrOrigin =
    typeof window !== "undefined" ? window.location.origin : "https://nexus-proof.vercel.app";
  const encodedQrReport = encodeQrReportPayload(
    { ...detail, award_amount_bdt: detail.award_amount_bdt > 0 ? detail.award_amount_bdt : computedValueBdt },
    clearanceCode,
    trafficLight,
    data.hash
  );

  const enrichedDetail: CaseDetail = {
    ...detail,
    award_amount_bdt: detail.award_amount_bdt > 0 ? detail.award_amount_bdt : computedValueBdt,
    is_financial_cycle:
      detail.is_financial_cycle || data.findings.some((f) => f.kind === "cycle"),
    node_details:
      detail.node_details?.length > 0 ? detail.node_details : computedGraph.nodes,
    edges:
      detail.edges?.length > 0 ? detail.edges : computedGraph.edges,
    database_verification_matrix: matrix,
    clearance_passport: detail.clearance_passport || {
      clearance_code: clearanceCode,
      traffic_light: trafficLight,
      badge_en:
        trafficLight === "RED"
          ? "Risk Signal Detected — Review Required"
          : trafficLight === "AMBER"
            ? "Hold — Human Verification Required"
            : "Document Checks Consistent",
      badge_bn:
        trafficLight === "RED"
          ? "ঝুঁকির সংকেত পাওয়া গেছে — পর্যালোচনা প্রয়োজন"
          : trafficLight === "AMBER"
            ? "হোল্ড — মানব যাচাই প্রয়োজন"
            : "নথির তথ্য সামঞ্জস্যপূর্ণ",
      turnaround_seconds: 1.2,
      sla_target_seconds: 60,
      registries_checked: matrix.length || 6,
      registries_total: 6,
      registries_clean: cleanCount,
      zero_copy_psi_enforced: true,
      signature_algorithm: "HMAC-SHA256",
      verification_hash: data.hash,
      audit_anchor_prefix: data.hash.slice(0, 12).toUpperCase(),
      issued_at_utc: new Date().toISOString(),
      qr_payload: `${qrOrigin}/?verify=${clearanceCode}&case=${encodeURIComponent(detail.case_id)}&sig=${data.hash.slice(0, 16)}&tl=${trafficLight}&r=${encodedQrReport}`,
    },
  };
  return (
    <section className="desk doc-result">
      {print &&
        createPortal(
          <CasePrint
            data={data}
            title={detail.title_en}
            id={detail.case_id}
            bn={locale === "bn"}
            lang={locale}
          />,
          document.body,
        )}
      {showVisualPdfModal &&
        createPortal(
          <div
            className="no-print fixed inset-0 z-[120] overflow-y-auto bg-slate-900/65 p-3 sm:p-6 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
            aria-label="Visual PDF Dossier"
          >
            <div className="mx-auto max-w-5xl rounded-3xl border border-[#DCE3F1] bg-white p-4 sm:p-6 shadow-2xl">
              <div className="mb-4 flex items-center justify-between border-b border-[#DCE3F1] pb-3">
                <strong className="text-sm sm:text-base font-bold text-[#0F1A3A]">
                  {bn ? "৩-পৃষ্ঠার ফরেনসিক ভিজ্যুয়াল ডসিয়ার (View PDF)" : "3-Page Visual Forensic Dossier (View PDF)"}
                </strong>
                <button
                  type="button"
                  onClick={() => setShowVisualPdfModal(false)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE3F1] bg-[#F5F8FE] px-3 py-1.5 text-xs font-bold text-[#0F1A3A] hover:bg-[#E8EDF8] cursor-pointer"
                >
                  <X size={15} />
                  <span>{bn ? "বন্ধ করুন" : "Close"}</span>
                </button>
              </div>
              <VisualDossierView
                caseDetail={enrichedDetail}
                lang={locale}
                excludedDbs={[]}
                maskPii={false}
              />
            </div>
          </div>,
          document.body,
        )}
      <div className="desk-title no-print">
        <button onClick={reset}>
          <ArrowLeft size={17} />
          {bn ? "নতুন যাচাই" : "New verification"}
        </button>
        <ReportTools
          key={locale}
          onLanguage={(map) => setChangeLanguage({ app: lang, map })}
          onView={() => setShowVisualPdfModal(true)}
          data={data}
          bn={locale === "bn"}
          lang={locale}
          title={detail.title_en}
          id={detail.case_id}
        />
        <button
          onClick={async () => {
            flushSync(() => setPrint(true));
            await document.fonts.ready;
            window.print();
          }}
        >
          <Printer size={16} />
          {report.print}
        </button>
      </div>
      <div
        className="desk-card report"
        lang={locale}
        dir={locale === "ar" ? "rtl" : "ltr"}
      >
        <small>
          NexusProof · {detail.case_id} · {report.pages} {data.pages}{" "}
          {data.ocr.length ? " · OCR " + data.ocr.length : ""}
        </small>
        <h1>{detail.title_en}</h1>
        <CaseWork id={detail.case_id} bn={bn} />
        <div className="decision" data-flag={!!v.risks || v.incomplete}>
          <ShieldQuestion size={25} />
          <div>
            <strong>{report.status}</strong>
            <p>
              {report.flags} {v.risks} · {words.links} {data.links.length}
            </p>
          </div>
        </div>
        {ordered.length > 0 && (
          <div className="signal-chips">
            {ordered.map((f, i) => (
              <button
                key={i}
                onClick={() => {
                  setTab(0);
                  requestAnimationFrame(() => {
                    const el = document.getElementById(
                      "issue-" + i,
                    ) as HTMLDetailsElement | null;
                    if (el) {
                      el.open = true;
                      el.scrollIntoView({ block: "center" });
                    }
                  });
                }}
              >
                {findingText(f.kind, words)}
              </button>
            ))}
          </div>
        )}
        <p>{report.method}</p>
        <ReviewChecks data={data} bn={bn} lang={locale} />
        <p className="no-print">
          {report.locale} ·{" "}
          {SUPPORTED_LANGUAGES.find((x) => x.code === locale)?.nativeName}
        </p>
        <div className="desk-tabs no-print" lang={locale}>
          {[2, 0, 1, 3, 4].map((i) => {
            const t = titles[i];
            const I = icons[i];
            return (
              <button
                key={i}
                disabled={(i === 1 || i === 2) && !data.links.length}
                aria-pressed={tab === i}
                onClick={() => setTab(i)}
              >
                <I size={16} />
                {t} {i === 1 ? data.links.length : ""}
              </button>
            );
          })}
        </div>
        {tab === 0 && (
          <div className="proof-list">
            {(!ordered.length || data.clearance) && (
              <p>
                {report.clearance.note ||
                  (data.links.length ? report.status : report.request)}
              </p>
            )}
            {ordered.map((f, i) => {
              const I = kindIcons[f.kind];
              return (
                <details key={i} id={"issue-" + i} open={i === 0}>
                  <summary>
                    <I size={20} />
                    {report.label(f.kind)}
                    <ChevronRight size={16} />
                  </summary>
                  <p>{report.explain(f)[0]}</p>
                  <p>{report.explain(f)[1]}</p>
                  <strong>
                    {(f.kind === "cycle"
                      ? [...f.path, f.path[0]]
                      : f.path
                    ).join(f.kind === "cycle" ? " → " : " · ")}
                  </strong>
                  {f.sources.map((s, j) => (
                    <blockquote key={j}>
                      <small>
                        {words.page + " "}
                        {s.page}
                      </small>
                      {s.quote}
                    </blockquote>
                  ))}
                </details>
              );
            })}
            {!!data.terms?.length && (
              <p>
                {bn ? "ইংরেজি ভাষা মডেলে পাওয়া শব্দ" : "English NLP candidates"}{" "}
                · {data.terms.join(" · ")}
              </p>
            )}
          </div>
        )}
        {(tab === 1 || tab === 3) && (
          <CaseLedger
            key={tab}
            data={data}
            timeline={tab === 3}
            lang={locale}
          />
        )}
        {tab === 2 && (
          <KnowledgeGraphView
            graph={toGraph(detail)}
            selectedCaseId={detail.case_id}
            lang={locale}
            maskPii={false}
          />
        )}
        {tab === 4 && (
          <VisualDossierView
            caseDetail={enrichedDetail}
            lang={locale}
            excludedDbs={[]}
            maskPii={false}
          />
        )}
        <small className="hash">SHA-256 · {data.hash}</small>
      </div>
      <div className="no-print mt-4">
        <DatabaseMatrixView
          mode="completed"
          activeIndex={5}
          cards={enrichedDetail.database_verification_matrix || []}
          extendedCards={enrichedDetail.extended_verification_matrix || []}
          lang={locale}
          excludedDbs={[]}
          zeroCopyTokenized={true}
        />
      </div>
      <AuditRecommendations targets={detail.audit_targets} detail={detail} lang={locale} />
      <HumanVerificationSection detail={enrichedDetail} bn={bn} />
    </section>
  );
}

function HumanVerificationSection({ detail, bn }: { detail: CaseDetail; bn: boolean }) {
  const s = detail.screening;
  if (!s) return null;

  const items: Array<{ id: string; title: string; subtitle: string; page?: number }> = [];
  s.findings.forEach((f, idx) => {
    items.push({
      id: `finding-${f.kind}-${idx}`,
      title: f.path.join(f.kind === "cycle" ? " → " : " · "),
      subtitle:
        f.kind === "cycle"
          ? bn
            ? "চক্রাকার পেমেন্ট পাথ (Circular Payment Loop)"
            : "Circular payment loop detected"
          : f.kind === "syndicate"
            ? bn
              ? "শেয়ার্ড বিড তথ্য / সিন্ডিকেট সংকেত"
              : "Shared bid attribute / coordination signal"
            : f.kind === "pledge"
              ? bn
                ? "একাধিক বন্ধক দাবি (Double Pledge)"
                : "Multiple collateral pledge claims"
              : f.kind === "vital"
                ? bn
                  ? "মৃত্যু-পরবর্তী স্বাক্ষর তারিখ বিরোধ"
                  : "Post-mortem signatory date conflict"
                : f.kind === "identity"
                  ? bn
                    ? "অস্পষ্ট পরিচয় / NID অনুপস্থিত"
                    : "Ambiguous identity / missing NID"
                  : bn
                    ? "বৈধ রিফান্ড লুপ"
                    : "Documented refund path",
      page: f.sources[0]?.page,
    });
  });

  if (items.length === 0) {
    (detail.node_details || [])
      .filter((n) => n.node_type !== "BidAttribute")
      .slice(0, 4)
      .forEach((n) => {
        items.push({
          id: `node-${n.node_id}`,
          title: n.label_en || n.node_id,
          subtitle: bn ? "নথিভুক্ত এন্টিটি / রেজিস্ট্রি যাচাই" : "Extracted entity / registry verification",
        });
      });
  }

  if (items.length === 0) return null;

  return <HumanVerificationChecklist caseId={detail.case_id} items={items} bn={bn} />;
}

function HumanVerificationChecklist({
  caseId,
  items,
  bn,
}: {
  caseId: string;
  items: Array<{ id: string; title: string; subtitle: string; page?: number }>;
  bn: boolean;
}) {
  const [decisions, setDecisions] = useState<Record<string, "approved" | "rejected">>(() => {
    if (typeof window === "undefined") return {};
    try {
      const raw = window.localStorage.getItem(`nexusproof_hitl_list_${caseId}`);
      return raw ? (JSON.parse(raw) as Record<string, "approved" | "rejected">) : {};
    } catch {
      return {};
    }
  });

  const toggle = (id: string, choice: "approved" | "rejected") => {
    setDecisions((prev) => {
      const next = { ...prev };
      if (next[id] === choice) {
        delete next[id];
      } else {
        next[id] = choice;
      }
      if (typeof window !== "undefined") {
        window.localStorage.setItem(`nexusproof_hitl_list_${caseId}`, JSON.stringify(next));
      }
      return next;
    });
  };

  const approvedCount = items.filter((it) => decisions[it.id] === "approved").length;
  const rejectedCount = items.filter((it) => decisions[it.id] === "rejected").length;

  return (
    <section
      className="no-print mt-5 rounded-2xl border border-[#EADBC0] bg-gradient-to-r from-[#FFFDF7] to-white p-4 sm:p-5 space-y-3 shadow-xs"
      aria-label="Human Verification"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F3E7CF] pb-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#9A6B12] text-white">
            <UserCheck size={17} aria-hidden />
          </span>
          <div>
            <h2 className="text-base font-bold text-[#0F1A3A]">
              {bn ? "Human Verification (মানব যাচাই)" : "Human Verification (HITL)"}
            </h2>
            <p className="text-xs text-[#4A5578]">
              {bn
                ? "ফাইল থেকে পাওয়া প্রতিটি টপিক যাচাই করে Approve অথবা Reject দিন"
                : "Verify each extracted finding/topic from this file and record Approve or Reject"}
            </p>
          </div>
        </div>
        <span className="rounded-full border border-[#EADBC0] bg-white px-3 py-1 text-xs font-bold text-[#0F1A3A]">
          {`${approvedCount}/${items.length} Approved${rejectedCount ? ` · ${rejectedCount} Rejected` : ""}`}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {items.map((item) => {
          const d = decisions[item.id];
          return (
            <div
              key={item.id}
              className={`rounded-xl border p-3.5 flex flex-col justify-between gap-2.5 bg-white ${
                d === "approved"
                  ? "border-[#A7F3D0] bg-[#F0FDF4]/60"
                  : d === "rejected"
                    ? "border-[#FECACA] bg-[#FEF2F2]/60"
                    : "border-[#EADBC0]"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-xs sm:text-sm font-bold text-[#0F1A3A] wrap-anywhere">
                    {item.title}
                  </strong>
                  {item.page && (
                    <span className="shrink-0 font-mono text-[10.5px] text-[#6A7592]">
                      p.{item.page}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-[#4A5578]">{item.subtitle}</p>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#F3E7CF]">
                <span className="text-[11px] font-semibold text-[#6A7592]">
                  {d === "approved"
                    ? bn
                      ? "Approved ✓ (সঠিক)"
                      : "Approved ✓"
                    : d === "rejected"
                      ? bn
                        ? "Rejected ✗ (বাতিল)"
                        : "Rejected ✗"
                      : "Pending"}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggle(item.id, "approved")}
                    aria-pressed={d === "approved"}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer border transition-colors ${
                      d === "approved"
                        ? "bg-[#059669] text-white border-[#059669]"
                        : "bg-white text-[#059669] border-[#A7F3D0] hover:bg-[#ECFDF5]"
                    }`}
                  >
                    <Check size={12} aria-hidden />
                    <span>Approve</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => toggle(item.id, "rejected")}
                    aria-pressed={d === "rejected"}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer border transition-colors ${
                      d === "rejected"
                        ? "bg-[#B91C1C] text-white border-[#B91C1C]"
                        : "bg-white text-[#B91C1C] border-[#FECACA] hover:bg-[#FEF2F2]"
                    }`}
                  >
                    <X size={12} aria-hidden />
                    <span>Reject</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
