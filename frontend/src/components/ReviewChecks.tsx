import type { Gap, Screening } from "../lib/screen";
import { verdict } from "../lib/caseMap";

import {copy} from "../lib/auditText";
export function ReviewChecks({
  data: d,
  bn,
}: {
  data: Screening;
  bn: boolean;
}) {
  const { incomplete } = verdict(d, bn);
  const c = d.checks;
  const page = bn ? "পৃষ্ঠা " : "p. ";
  return (
    <div className="review-checks" data-hold={incomplete}>
      <strong>
        {incomplete
          ? bn
            ? "মূল নথি মিলিয়ে দেখা প্রয়োজন"
            : "Source review required"
          : bn
            ? "নথির তথ্যের পরিধি"
            : "Evidence coverage"}
      </strong>
      {!!c?.rows && (
        <p>
          {bn ? "টেবিলের সারি" : "Table rows"} {c.rows} ·{" "}
          {bn ? "পড়া হয়েছে" : "Processed"} {c.accepted} ·{" "}
          {bn ? "বাদ" : "Excluded"} {c.excluded} ·{" "}
          {bn ? "অমীমাংসিত" : "Unresolved"} {c.rows - c.accepted - c.excluded}
        </p>
      )}
      {!c && (
        <p>
          {bn
            ? "পুরোনো ফলাফল। আবার যাচাই করুন।"
            : "Older result. Run verification again for coverage checks."}
        </p>
      )}
      {d.clipped && (
        <p>
          {bn
            ? "বিশ্লেষণের সীমা ছাড়িয়েছে। নথি ভাগ করে যাচাই করুন।"
            : "Processing limit reached. Split the input and rerun."}
        </p>
      )}
      {!!d.unread.length && (
        <p>
          {bn ? "অপঠিত পৃষ্ঠা " : "Unreadable pages "}
          {d.unread.join(", ")}
        </p>
      )}
      {!d.links.length && (
        <p>
          {bn
            ? "কোনো নির্ভরযোগ্য সংযোগ পাওয়া যায়নি।"
            : "No usable links were extracted."}
        </p>
      )}
      {c && (
        <ul>
          {Object.entries(c.issues).map(([key, pages]) => (
            <li key={key}>
              {copy[key as Gap][+bn]}{" "}
              <b>
                {page}
                {pages.join(", ")}
              </b>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
