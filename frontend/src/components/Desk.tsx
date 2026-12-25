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
const KnowledgeGraphView = dynamic(
  () => import("./KnowledgeGraphCanvas").then((m) => m.KnowledgeGraphCanvas),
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
  RotateCcw,
} from "lucide-react";

import type { CaseDetail } from "@/lib/types";
import type { Phase } from "@/lib/readEvidence";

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
  const [hitlDecision, setHitlDecision] = useState<"pending" | "approved" | "rejected">(() => {
    if (typeof window === "undefined") return "pending";
    const saved = window.localStorage.getItem(`nexusproof_hitl_${detail.case_id}`);
    return saved === "approved" || saved === "rejected" ? saved : "pending";
  });
  const setHumanDecision = (next: "pending" | "approved" | "rejected") => {
    setHitlDecision(next);
    if (typeof window !== "undefined") {
      if (next === "pending") {
        window.localStorage.removeItem(`nexusproof_hitl_${detail.case_id}`);
      } else {
        window.localStorage.setItem(`nexusproof_hitl_${detail.case_id}`, next);
      }
    }
  };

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

  const titles = [words.evidence, words.links, words.diagram, words.timeline];
  const icons = [ClipboardList, Layers, Network, CalendarDays];
  const ordered = data.findings;
  const needsHumanVerification = ordered.some((f) => f.kind === "identity") || v.incomplete;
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
      <div className="desk-title no-print">
        <button onClick={reset}>
          <ArrowLeft size={17} />
          {bn ? "নতুন যাচাই" : "New verification"}
        </button>
        <ReportTools
          key={locale}
          onLanguage={(map) => setChangeLanguage({ app: lang, map })}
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
        {needsHumanVerification && (
          <div className="no-print rounded-2xl border border-[#EADBC0] bg-gradient-to-r from-[#FFFDF7] to-white p-4 space-y-3 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-[#9A6B12]" />
                <strong className="text-sm font-bold text-[#0F1A3A]">
                  {bn ? "Human Verification (মানব যাচাই)" : "Human Verification (HITL)"}
                </strong>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  hitlDecision === "approved"
                    ? "bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]"
                    : hitlDecision === "rejected"
                    ? "bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]"
                    : "bg-[#FEF3C7] text-[#9A6B12] border border-[#F3D89B]"
                }`}
              >
                {hitlDecision === "approved"
                  ? bn
                    ? "Approved (লিংক অনুমোদিত)"
                    : "Approved (Link Confirmed)"
                  : hitlDecision === "rejected"
                  ? bn
                    ? "Rejected (আলাদা রাখা হয়েছে)"
                    : "Rejected (Kept Separate)"
                  : bn
                  ? "Pending Human Verification"
                  : "Pending Human Verification"}
              </span>
            </div>
            <p className="text-xs text-[#4A5578] leading-relaxed">
              {bn
                ? "অস্পষ্ট নামের মিল বা NID অনুপস্থিত থাকায় অটো-মার্জ স্থগিত রাখা হয়েছে। Human Verification করে সিদ্ধান্ত দিন:"
                : "Ambiguous identity match or incomplete evidence held from auto-merging. Record your Human Verification decision:"}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setHumanDecision("approved")}
                aria-pressed={hitlDecision === "approved"}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer border transition-colors ${
                  hitlDecision === "approved"
                    ? "bg-[#059669] text-white border-[#059669]"
                    : "bg-white text-[#059669] border-[#A7F3D0] hover:bg-[#ECFDF5]"
                }`}
              >
                <Check className="h-3.5 w-3.5" />
                <span>{bn ? "Approve (অনুমোদন)" : "Approve"}</span>
              </button>
              <button
                type="button"
                onClick={() => setHumanDecision("rejected")}
                aria-pressed={hitlDecision === "rejected"}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer border transition-colors ${
                  hitlDecision === "rejected"
                    ? "bg-[#B91C1C] text-white border-[#B91C1C]"
                    : "bg-white text-[#B91C1C] border-[#FECACA] hover:bg-[#FEF2F2]"
                }`}
              >
                <X className="h-3.5 w-3.5" />
                <span>{bn ? "Reject (বাতিল / আলাদা)" : "Reject (Keep Separate)"}</span>
              </button>
              {hitlDecision !== "pending" && (
                <button
                  type="button"
                  onClick={() => setHumanDecision("pending")}
                  className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer border border-[#DCE3F1] bg-white text-[#4A5578] hover:text-[#0F1A3A]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{bn ? "Reset" : "Reset"}</span>
                </button>
              )}
            </div>
          </div>
        )}
        <p className="no-print">
          {report.locale} ·{" "}
          {SUPPORTED_LANGUAGES.find((x) => x.code === locale)?.nativeName}
        </p>
        <div className="desk-tabs no-print" lang={locale}>
          {[2, 0, 1, 3].map((i) => {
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
        <small className="hash">SHA-256 · {data.hash}</small>
      </div>
      <AuditRecommendations targets={detail.audit_targets} detail={detail} lang={locale} />
    </section>
  );
}
