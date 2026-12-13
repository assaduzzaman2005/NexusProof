import {
  layout,
  role,
  short,
  sheets,
  relation,
  guidance,
  verdict,
  type Sheet,
} from "../lib/caseMap";
import type { Screening } from "../lib/screen";
import { labels } from "../lib/documentAnalysis";

function Diagram({
  data,
  s,
  bn,
  index,
}: {
  data: Screening;
  s: Sheet;
  bn: boolean;
  index: number;
}) {
  const { names, links, coords } = layout(data, s);
  const ink = s.kind && s.kind !== "refund" ? "#9b450e" : "#006957";
  const marker = "pointer-" + index;
  return (
    <svg
      viewBox="0 0 720 314"
      role="img"
      aria-label={bn ? "সংযোগের চিত্র" : "Relationship diagram"}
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
              {role(name, links, bn)}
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
  id,
  title,
}: {
  data: Screening;
  bn: boolean;
  id: string;
  title: string;
}) {
  const maps = sheets(d),
    v = verdict(d, bn);
  return (
    <article className="case-paper" lang={bn ? "bn" : "en"}>
      <header>
        NexusProof · {id} · {d.pages} {bn ? "পৃষ্ঠা" : "page(s)"} · OCR{" "}
        {d.ocr.length}
      </header>
      <h1>{title}</h1>
      <h2>
        {v.text} · {v.risks} {bn ? "সংকেত" : "flags"} · {d.links.length}{" "}
        {bn ? "সংযোগ" : "links"}
      </h2>
      <p>
        {bn
          ? "নথির তথ্য থেকে পাওয়া ইঙ্গিত। জালিয়াতির প্রমাণ বা ছাড়পত্র নয়।"
          : "Document evidence only. Findings do not establish fraud or clearance."}
      </p>
      {(d.clipped || !!d.unread.length) && (
        <p>
          {bn
            ? "আংশিক বিশ্লেষণ। অপঠিত পৃষ্ঠা"
            : "Partial analysis. Unreadable pages"}{" "}
          {d.unread.join(", ") || "—"}
        </p>
      )}
      {d.findings.map((f, i) => (
        <section key={i}>
          <h3>
            {i + 1}. {labels[f.kind][+bn]}
          </h3>
          <p>{guidance[f.kind][+bn]}</p>
          {f.path.length > 0 && (
            <p>
              {f.kind === "cycle"
                ? [...f.path, f.path[0]].join(" → ")
                : f.path.join(" · ")}
            </p>
          )}
          {f.sources
            .filter((src) => src.linkId === undefined)
            .map((src, j) => (
              <blockquote key={j}>
                {bn ? "পৃষ্ঠা " : "p. "}
                {src.page} · {src.quote}
              </blockquote>
            ))}
        </section>
      ))}
      {maps.map((s, i) => (
        <section key={i} className="paper-map">
          <div>
            <h3>
              {bn ? "মানচিত্র" : "Map"} {i + 1}/{maps.length} ·{" "}
              {s.kind
                ? labels[s.kind][+bn]
                : bn
                  ? "অন্যান্য সংযোগ"
                  : "Other links"}
            </h3>
            <Diagram data={d} s={s} bn={bn} index={i} />
          </div>
          {s.ids.map((id) => {
            const e = d.links[id];
            return (
              <p key={id}>
                <b>
                  #{id + 1} · {e.from} → {e.to}
                </b>{" "}
                · {relation(e, bn)} · {e.date} {bn ? "পৃষ্ঠা " : "p. "}
                {e.page}
              </p>
            );
          })}
        </section>
      ))}
      {!!d.links.length && <h2>{bn ? "উৎসের উদ্ধৃতি" : "Source excerpts"}</h2>}
      {d.links.map((e, i) => (
        <blockquote key={i}>
          <b>
            #{i + 1} · {bn ? "পৃষ্ঠা " : "p. "}
            {e.page}
          </b>{" "}
          {e.quote}
        </blockquote>
      ))}
      <footer>SHA-256 · {d.hash}</footer>
    </article>
  );
}
