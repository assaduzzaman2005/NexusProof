import type { Gap, Screening } from "../lib/screen";
import { verdict } from "../lib/caseMap";

import { reportLocale } from "../lib/reportLocale";
import type { Language } from "../lib/i18n";
export function ReviewChecks({
  data: d,
  bn,
  lang = bn ? "bn" : "en",
}: {
  data: Screening;
  bn: boolean;
  lang?: Language;
}) {
  const t = reportLocale(lang, d),
    c = d.checks;
  if (!verdict(d, bn).incomplete && !c?.rows) return null;
  return (
    <div className="review-checks" data-hold={verdict(d, bn).incomplete}>
      <strong>{t.coverage}</strong>
      {!c && <p>{t.older}</p>}
      {!!c?.rows && (
        <p>
          {t.rows} {c.rows} · {t.processed} {c.accepted} · {t.excluded}{" "}
          {c.excluded} · {t.unresolved} {c.rows - c.accepted - c.excluded}
        </p>
      )}
      {(d.clipped || !!d.unread.length) && (
        <p>
          {t.partial} {d.unread.join(", ")}
        </p>
      )}
      {!d.links.length && !d.clearance && <p>{t.none}</p>}
      {c && (
        <ul>
          {t.clearance.items.map((item, i) => (
            <li key={item}>
              {t.clearance.pages(i) &&
                t.m.page + " " + t.clearance.pages(i) + " · "}
              {item}
            </li>
          ))}
          {Object.entries(c.issues)
            .filter(([k]) => !d.clearance || k !== "missing")
            .map(([key, pages]) => (
              <li key={key}>
                {t.issue(key as Gap)}{" "}
                <b>
                  {t.m.page} {pages.join(", ")}
                </b>
              </li>
            ))}
        </ul>
      )}
    </div>
  );
}
