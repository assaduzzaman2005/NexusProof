import { reportLocale } from "../lib/reportLocale";
import type { Language } from "../lib/i18n";
import { mapRole, mapRelation } from "../lib/mapLocale";
import { ReviewChecks } from "./ReviewChecks";
import { layout, short, sheets, verdict, type Sheet } from "../lib/caseMap";
import type { Screening } from "../lib/screen";

function Diagram({
  data,
  s,
  lang,
  index,
}: {
  data: Screening;
  s: Sheet;
  lang: Language;
  index: number;
}) {
  const t = reportLocale(lang, data);
  const { names, links, coords } = layout(data, s);
  const ink = s.kind && s.kind !== "refund" ? "#9b450e" : "#006957";
  const marker = "pointer-" + index;
  return (
    <svg
      viewBox="0 0 720 314"
      role="img"
      aria-label={t.m.diagram}
      direction="ltr"
    >
      <defs>
        <marker
          id={marker}
          orient="auto"
          refX="8"
          refY="4"
          markerUnits="userSpaceOnUse"
          markerWidth="11"
          markerHeight="10"
        >
          <path d="M0 0 L9 4 L0 8 Z" fill={ink} />
        </marker>
      </defs>
      {links.map((e, i) => {
        const a = names.indexOf(e.from),
          b = names.indexOf(e.to);
        const [x, y] = coords[a],
          [u, v] = coords[b];
        const dx = u - x,
          dy = v - y,
          scale = Math.max(Math.abs(dx) / 99, Math.abs(dy) / 39);
        const parallel = links.filter(
          (l) =>
            [e.from, e.to].includes(l.from) && [e.from, e.to].includes(l.to),
        );
        const offset = (parallel.indexOf(e) - (parallel.length - 1) / 2) * 21;
        const ox = dx ? 0 : offset,
          oy = dx ? offset : 0;
        const mx = (x + u) / 2 + ox,
          my = (y + v) / 2 + oy;
        return (
          <g key={i}>
            <path
              d={`M${x + dx / scale + ox} ${y + dy / scale + oy} L${u - dx / scale + ox} ${v - dy / scale + oy}`}
              strokeWidth="2.6"
              stroke={ink}
              fill="none"
              markerEnd={"url(#" + marker + ")"}
            />
            <rect
              x={mx - 30}
              y={my - 10}
              width="60"
              height="20"
              rx="7"
              fill={ink}
            />
            <text
              x={mx}
              y={my + 6}
              fill="white"
              textAnchor="middle"
              fontSize="16"
              fontWeight="600"
            >
              #{s.ids[i] + 1}
            </text>
          </g>
        );
      })}
      {names.map((name, i) => {
        const [x, y] = coords[i];
        const value = short(name, /[ঀ-৿]/.test(name) ? 7 : 14);
        return (
          <g key={name} transform={`translate(${x},${y})`} textAnchor="middle">
            <rect
              x="-97"
              y="-37"
              width="194"
              height="74"
              rx="12"
              fill="white"
              stroke="#51867a"
              strokeWidth="2"
            />
            <text y="-9" fontSize="15" fill="#006957">
              {mapRole(name, links, t.m)}
            </text>
            <text
              y="19"
              fontSize="16"
              fontWeight="600"
              fill="#142d2b"
              textLength={value.length > 15 ? 168 : undefined}
              lengthAdjust="spacingAndGlyphs"
            >
              {value}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
export function CasePrint({
  data: d,
  bn,
  lang = bn ? "bn" : "en",
  id,
  title,
}: {
  data: Screening;
  bn: boolean;
  lang?: Language;
  id: string;
  title: string;
}) {
  const t = reportLocale(lang, d);
  const maps = sheets(d),
    v = verdict(d, bn);
  return (
    <article
      className="case-paper"
      lang={lang}
      dir={lang === "ar" ? "rtl" : "ltr"}
    >
      <header>
        NexusProof · {t.audit} · {id} · {t.pages} {d.pages} · OCR {d.ocr.length}
      </header>
      <h1 dir="auto">{title}</h1>
      <h2>
        {t.status} · {t.flags} {v.risks} · {t.m.links} {d.links.length}
      </h2>
      <p>{t.method}</p>
      <ReviewChecks data={d} bn={bn} lang={lang} />
      <h2>{t.findings}</h2>
      {(!d.findings.length || d.clearance) && (
        <p>{t.clearance.note || (d.links.length ? t.status : t.request)}</p>
      )}
      {d.findings.map((f, i) => (
        <section key={i}>
          <h3>
            {i + 1}. {t.label(f.kind)}
          </h3>
          <p>{t.explain(f)[0]}</p>
          <p>{t.trace(f)}</p>
          <p>
            <b>{t.verify} · </b>
            {t.explain(f)[1]}
          </p>
          {f.sources
            .filter((src) => src.linkId === undefined)
            .map((src, j) => (
              <blockquote key={j}>
                {t.m.page + " "}
                {src.page} · {src.quote}
              </blockquote>
            ))}
        </section>
      ))}
      {maps.map((s, i) => (
        <section key={i} className="paper-map">
          <div>
            <h3>
              {t.m.map} {i + 1}/{maps.length} ·{" "}
              {s.kind ? t.label(s.kind) : t.m.other}
            </h3>
            <Diagram data={d} s={s} lang={lang} index={i} />
          </div>
          {s.ids.map((id) => {
            const e = d.links[id];
            return (
              <p key={id}>
                <b>
                  #{id + 1} · {e.from} → {e.to}
                </b>{" "}
                · {mapRelation(e, t.m)} · {e.date} {t.m.page + " "}
                {e.page}
              </p>
            );
          })}
        </section>
      ))}
      {!!d.links.length && <h2>{t.excerpts}</h2>}
      {d.links.map((e, i) => (
        <blockquote key={i}>
          <b>
            #{i + 1} · {t.m.page + " "}
            {e.page}
          </b>{" "}
          {e.quote}
        </blockquote>
      ))}
      <footer>SHA-256 · {d.hash}</footer>
    </article>
  );
}
