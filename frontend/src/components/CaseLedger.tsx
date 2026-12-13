import { useState } from "react";
import type { Screening } from "@/lib/screen";
import { relation } from "@/lib/caseMap";
import { labels } from "@/lib/documentAnalysis";
import { ArrowRight } from "lucide-react";

export function CaseLedger({
  data: d,
  bn,
  timeline,
}: {
  data: Screening;
  bn: boolean;
  timeline: boolean;
}) {
  const [query, search] = useState(""),
    [type, filter] = useState("all");
  const q = query.trim().toLowerCase();
  const list = d.links.map((e, i) => ({
    id: "#" + (i + 1),
    date: e.date,
    type: String(e.type),
    from: e.from,
    to: e.to,
    value: relation(e, bn),
    page: e.page,
    quote: e.quote,
  }));
  if (timeline)
    for (const [i, f] of d.findings.entries())
      if (
        !f.sources.some((s) => s.linkId !== undefined) &&
        (!d.links.length || f.kind === "identity" || f.kind === "vital")
      ) {
        const src = f.sources[0];
        if (src)
          list.push({
            id: "F" + (i + 1),
            date: "",
            type: "finding",
            from: labels[f.kind][+bn],
            to: "",
            value: f.path.join(" · "),
            page: src.page,
            quote: src.quote,
          });
      }
  const rows = list.filter(
    (e) =>
      (type === "all" || type === e.type) &&
      Object.values(e).join(" ").toLowerCase().includes(q),
  );
  if (timeline)
    rows.sort(
      (a, b) => (a.date || "z").localeCompare(b.date || "z") || a.page - b.page,
    );
  return (
    <>
      <div className="trace-toolbar">
        <input
          type="search"
          aria-label={bn ? "অনুসন্ধান" : "Search records"}
          placeholder={bn ? "নাম, তারিখ, অঙ্ক" : "Search party, date or amount"}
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
                  : ["All records", "Payments", "Bids", "Collateral"])[i]
              }
            </option>
          ))}
        </select>
      </div>
      {timeline && (
        <p>
          {bn
            ? "তারিখ অনুযায়ী সাজানো। তারিখহীন তথ্য শেষে পৃষ্ঠা অনুযায়ী দেখানো হয়েছে।"
            : "Dated events appear first. Undated records follow in source-page order."}
        </p>
      )}
      {!rows.length && (
        <p role="status">
          {list.length
            ? bn
              ? "মিল পাওয়া যায়নি।"
              : "No matching records."
            : bn
              ? "নথিতে সময়ক্রম তৈরির মতো ঘটনা পাওয়া যায়নি।"
              : "No events could be extracted for a timeline."}{" "}
          {list.length > 0 && (
            <button
              onClick={() => {
                search("");
                filter("all");
              }}
            >
              {bn ? "ফিল্টার মুছুন" : "Clear filters"}
            </button>
          )}
        </p>
      )}
      <ol className={timeline ? "audit-line" : "audit-rows"}>
        {rows.map((e) => (
          <li key={e.id}>
            <time>{e.date || (bn ? "তারিখ নেই" : "Undated")}</time>
            <div>
              <strong>
                {e.from} {e.to && <ArrowRight size={15} />} {e.to}
              </strong>
              <small>
                {e.id} · {e.value} · {bn ? "পৃষ্ঠা " : "Page "}
                {e.page}
              </small>
              {timeline && <blockquote>{e.quote}</blockquote>}
            </div>
          </li>
        ))}
      </ol>
    </>
  );
}
