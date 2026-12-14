import { useState } from "react";
import type { Screening } from "@/lib/screen";
import { mapTip, mapText, mapRelation, findingText } from "@/lib/mapLocale";
import type { Language } from "@/lib/i18n";
import { ArrowRight } from "lucide-react";

export function CaseLedger({
  data: d,
  lang,
  timeline,
}: {
  data: Screening;
  lang: Language;
  timeline: boolean;
}) {
  const t = mapText[lang];
  const [query, search] = useState(""),
    [type, filter] = useState("all");
  const q = query.trim().toLowerCase();
  const list = d.links.map((e, i) => ({
    id: "#" + (i + 1),
    date: e.date,
    type: String(e.type),
    from: e.from,
    to: e.to,
    value: mapRelation(e, t),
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
            from: findingText(f.kind, t),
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
          aria-label={t.search}
          placeholder={t.search}
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <select
          aria-label={t.filter}
          value={type}
          onChange={(e) => filter(e.target.value)}
        >
          {["all", "payment", "bid", "pledge"].map((v, i) => (
            <option key={v} value={v}>
              {[t.all, t.payment, t.bid, t.pledge][i]}
            </option>
          ))}
        </select>
      </div>
      {timeline && <p>{mapTip("order", lang)}</p>}
      {!rows.length && (
        <p role="status">
          {mapTip("empty", lang)}{" "}
          {list.length > 0 && (
            <button
              onClick={() => {
                search("");
                filter("all");
              }}
            >
              {t.clear}
            </button>
          )}
        </p>
      )}
      <ol className={timeline ? "audit-line" : "audit-rows"}>
        {rows.map((e) => (
          <li key={e.id}>
            <time>{e.date || t.undated}</time>
            <div>
              <strong>
                <bdi>{e.from}</bdi> {e.to && <ArrowRight size={15} />}{" "}
                <bdi>{e.to}</bdi>
              </strong>
              <small>
                {e.id} · {e.value} · {t.page + " "}
                {e.page}
              </small>
              {timeline && <blockquote dir="auto">{e.quote}</blockquote>}
            </div>
          </li>
        ))}
      </ol>
    </>
  );
}
