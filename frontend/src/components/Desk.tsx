"use client";
import { useState, useEffect } from "react";
import { createPortal, flushSync } from "react-dom";
import dynamic from "next/dynamic";
import { CasePrint } from "./CasePrint";
import { verdict, guidance } from "@/lib/caseMap";
const MapView = dynamic(() => import("./CaseMap"), { ssr: false });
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
} from "lucide-react";
import { labels } from "@/lib/documentAnalysis";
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
  bn,
  runs,
  open,
  show,
}: { show: () => void } & HistoryProps) {
  return (
    <aside className="desk-rail">
      <section className="desk-card scope-info">
        <h2>{bn ? "যা খোঁজা হবে" : "What we check"}</h2>
        {(["cycle", "syndicate", "pledge"] as const).map((k, i) => {
          const I = kindIcons[k];
          return (
            <details key={k}>
              <summary>
                <b>
                  <I size={18} />
                </b>
                {
                  (bn
                    ? ["চক্রাকার লেনদেন", "দরদাতাদের যোগসাজশ", "একাধিক বন্ধক"]
                    : ["Money loops", "Bid coordination", "Double pledging"])[i]
                }
                <ChevronRight size={15} />
              </summary>
              <p>
                {
                  (bn
                    ? [
                        "অর্থ একাধিক পক্ষ ঘুরে প্রেরকের কাছে ফিরেছে কি না।",
                        "একাধিক দরদাতার আইপি বা মালিকানার মিল।",
                        "একই সম্পদ একাধিক ঋণদাতার কাছে বন্ধক আছে কি না।",
                      ]
                    : [
                        "Trace a series of transfers back to the starting party.",
                        "Check shared IPs, devices or owners across bidders.",
                        "Compare active lender claims against the same asset ID.",
                      ])[i]
                }
              </p>
            </details>
          );
        })}
      </section>
      <section className="desk-card latest">
        <div>
          <h2>{bn ? "সাম্প্রতিক যাচাই" : "Recent checks"}</h2>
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
      </section>
    </aside>
  );
}

function Rows({ runs, open, bn }: HistoryProps) {
  return (
    <div className="run-list">
      {runs.map((r) => (
        <button key={r.runId} onClick={() => open(r)}>
          <FileText size={18} />
          <span>
            <strong>{r.sourceLabel}</strong>
            <small>
              {new Date(r.timestampIso).toLocaleString(bn ? "bn-BD" : "en-GB", {
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </small>
          </span>
          <em data-risk={r.alertsCount > 0}>
            {r.caseDetail.demo_reference
              ? bn
                ? "ডেমো"
                : "Demo"
              : r.alertsCount
                ? r.alertsCount +
                  (bn ? " সংকেত" : r.alertsCount === 1 ? " signal" : " signals")
                : bn
                  ? "দেখুন"
                  : "Review"}
          </em>
          <ChevronRight size={15} />
        </button>
      ))}
    </div>
  );
}

export function Portfolio({
  runs,
  open,
  bn,
  start,
  children,
}: HistoryProps & { start: () => void; children: React.ReactNode }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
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
        r.caseDetail.contract_id,
        r.caseDetail.case_summary_en,
        r.caseDetail.case_summary_bn,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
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
      <div className="desk-tabs">
        <button aria-pressed={!advanced} onClick={() => setAdvanced(false)}>
          {bn ? "আমার যাচাই" : "My checks"}
        </button>
        <button aria-pressed={advanced} onClick={() => setAdvanced(true)}>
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
                  onClick={() => setFilter(k)}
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
          <section className="desk-card case-list">
            <div>
              <h2>{bn ? "যাচাইয়ের তালিকা" : "Verification history"}</h2>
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
          </section>
        </>
      )}
      {!advanced && children}
    </section>
  );
}

export function DocumentResult({
  detail,
  bn,
  reset,
}: {
  detail: CaseDetail;
  bn: boolean;
  reset: () => void;
}) {
  const data = detail.screening!;
  const [tab, setTab] = useState(data.links.length ? 2 : 0);
  const [query, search] = useState("");
  const [type, filter] = useState("all");
  const [print, setPrint] = useState(false);
  const v = verdict(data, bn);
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

  const titles = bn
    ? ["প্রমাণ", "সংযোগ", "ইআর গ্রাফ", "সময়ক্রম"]
    : ["Evidence", "Links", "ER diagram", "Timeline"];
  const icons = [ClipboardList, Layers, Network, CalendarDays];
  const ordered = data.findings;
  return (
    <section className="desk doc-result">
      {print &&
        createPortal(
          <CasePrint
            data={data}
            title={detail.title_en}
            id={detail.case_id}
            bn={bn}
          />,
          document.body,
        )}
      <div className="desk-title no-print">
        <button onClick={reset}>
          <ArrowLeft size={17} />
          {bn ? "নতুন যাচাই" : "New verification"}
        </button>
        <button
          className="desk-primary"
          onClick={async () => {
            flushSync(() => setPrint(true));
            await document.fonts.ready;
            window.print();
          }}
        >
          <Printer size={16} />
          {bn ? "প্রিন্ট / PDF" : "Print / PDF"}
        </button>
      </div>
      <div className="desk-card report">
        <small>
          NexusProof · {detail.case_id} · {data.pages}{" "}
          {bn ? "পৃষ্ঠা" : data.pages === 1 ? "page" : "pages"}{" "}
          {data.ocr.length ? " · OCR " + data.ocr.length : ""}
        </small>
        <h1>{detail.title_en}</h1>
        <div className="decision" data-flag={!!v.risks || v.incomplete}>
          <ShieldQuestion size={25} />
          <div>
            <strong>{v.text}</strong>
            <p>
              {v.risks} {bn ? "সংকেত" : "flags"} · {data.links.length}{" "}
              {bn ? "সংযোগ" : "links"} ·{" "}
              {bn ? "জালিয়াতি প্রমাণিত নয়" : "Fraud is not established"}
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
                {labels[f.kind][+bn]}
              </button>
            ))}
          </div>
        )}
        <p>
          {bn
            ? "শুধু নথির তথ্য। এটি রেজিস্ট্রি যাচাই বা ছাড়পত্র নয়।"
            : "Document screening only. No registry confirmation or clearance."}
        </p>
        {(data.clipped || data.unread.length > 0) && (
          <p role="alert">
            {bn
              ? "আংশিক বিশ্লেষণ। নথিটি ভাগ করে আবার যাচাই করুন।"
              : "Partial analysis. Split the document or check unreadable pages."}{" "}
            {data.unread.join(", ")}
          </p>
        )}
        <div className="desk-tabs no-print">
          {[2, 0, 1, 3].map((i) => {
            const t = titles[i];
            const I = icons[i];
            return (
              <button
                key={i}
                disabled={i > 0 && !data.links.length}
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
            {!ordered.length && (
              <p>
                {!data.links.length
                  ? bn
                    ? "নির্ভরযোগ্য সংযোগ পড়া যায়নি। মূল নথি পরীক্ষা করুন।"
                    : "No usable relationships extracted. Review the source manually."
                  : bn
                    ? "পড়া সংযোগগুলোতে কোনো ঝুঁকির সংকেত মেলেনি।"
                    : "No risk signals found in the extracted links."}
              </p>
            )}
            {ordered.map((f, i) => {
              const I = kindIcons[f.kind];
              return (
                <details key={i} id={"issue-" + i} open={i === 0}>
                  <summary>
                    <I size={20} />
                    {labels[f.kind][bn ? 1 : 0]}
                    <ChevronRight size={16} />
                  </summary>
                  {f.kind !== "syndicate" && <p>{guidance[f.kind][+bn]}</p>}
                  {f.kind === "syndicate" && (
                    <p>
                      {bn
                        ? "একই তথ্য থাকলেই যোগসাজশ প্রমাণ হয় না।"
                        : "Shared attributes need corroboration."}
                    </p>
                  )}
                  <strong>
                    {(f.kind === "cycle"
                      ? [...f.path, f.path[0]]
                      : f.path
                    ).join(f.kind === "cycle" ? " → " : " · ")}
                  </strong>
                  {f.sources.map((s, j) => (
                    <blockquote key={j}>
                      <small>
                        {bn ? "পৃষ্ঠা " : "Page "}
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
          <>
            <div className="trace-toolbar">
              <input
                type="search"
                placeholder={
                  bn ? "নাম, তারিখ, অঙ্ক" : "Search party, date or amount"
                }
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              <select
                aria-label={bn ? "ফিল্টার" : "Filter"}
                value={type}
                onChange={(e) => filter(e.target.value)}
              >
                {["all", "payment", "bid", "pledge"].map((v, i) => (
                  <option key={v} value={v}>
                    {
                      (bn
                        ? ["সব", "লেনদেন", "দরপত্র", "বন্ধক"]
                        : ["All links", "Payments", "Bids", "Collateral"])[i]
                    }
                  </option>
                ))}
              </select>
            </div>
            <div className="links-list">
              {data.links
                .filter(
                  (e) =>
                    (type === "all" || type === e.type) &&
                    [e.from, e.to, e.date, e.amount]
                      .join(" ")
                      .toLowerCase()
                      .includes(query.trim().toLowerCase()),
                )
                .sort((a, b) =>
                  tab === 3 ? (a.date || "z").localeCompare(b.date || "z") : 0,
                )
                .map((e, i) => (
                  <div key={i}>
                    <b>{e.from}</b>
                    <ArrowRight size={15} />
                    <b>{e.to}</b>
                    <span>
                      {e.released
                        ? bn
                          ? "মুক্ত"
                          : "Released"
                        : e.amount.trim() ||
                          (bn
                            ? {
                                bid: "দরপত্র",
                                payment: "লেনদেন",
                                pledge: "বন্ধক",
                              }[e.type]
                            : e.type)}
                    </span>
                    <small>
                      {e.date || (bn ? "তারিখ নেই" : "Undated")} ·{" "}
                      {bn ? "পৃষ্ঠা " : "p. "}
                      {e.page}
                    </small>
                  </div>
                ))}
            </div>
          </>
        )}
        {tab === 2 && <MapView data={data} bn={bn} />}
        <small className="hash">SHA-256 · {data.hash}</small>
      </div>
    </section>
  );
}
