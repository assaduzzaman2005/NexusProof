import type { Gap, Screening } from "../lib/screen";
import { verdict } from "../lib/caseMap";

const copy: Record<Gap, [string, string]> = {
  ocr: [
    "Compare OCR text with the original scan.",
    "স্ক্যানের সঙ্গে OCR-এর লেখা মিলিয়ে নিন।",
  ],
  prose: [
    "Check free text against the extracted links. Some statements may be missed.",
    "নথির বর্ণনার সঙ্গে পাওয়া সংযোগ মিলিয়ে নিন। সব বক্তব্য শনাক্ত না-ও হতে পারে।",
  ],
  skipped: [
    "Unrecognized row format or status. Recheck the columns.",
    "সারি বা অবস্থার তথ্য বোঝা যায়নি। কলামগুলো মিলিয়ে নিন।",
  ],
  date: [
    "Invalid or ambiguous date. Use YYYY-MM-DD.",
    "তারিখ অস্পষ্ট বা ভুল। YYYY-MM-DD ব্যবহার করুন।",
  ],
  amount: [
    "Payment amount missing or invalid. Verify against the ledger.",
    "টাকার অঙ্ক নেই বা ভুল। খতিয়ান মিলিয়ে নিন।",
  ],
  conflict: [
    "Conflicting records for a transaction ID were held out of the map.",
    "একই লেনদেন আইডির তথ্য পরস্পরবিরোধী। এগুলো ম্যাপে রাখা হয়নি।",
  ],
  attribute: [
    "Bidder attribute missing or unsupported. Check the identifier.",
    "দরদাতার শনাক্তকারী অনুপস্থিত বা অগ্রহণযোগ্য।",
  ],
  release: [
    "Verify claim status and release dates before assessing overlap.",
    "বন্ধক ও অবমুক্তির সময়কাল মিলিয়ে নিন।",
  ],
  currency: [
    "Currency is missing, inconsistent or unsupported.",
    "মুদ্রার তথ্য অনুপস্থিত, অসামঞ্জস্যপূর্ণ বা অজানা।",
  ],
  chronology: [
    "Payment sequence cannot be confirmed without dates.",
    "তারিখ ছাড়া লেনদেনের ক্রম নিশ্চিত করা যায় না।",
  ],
  scope: [
    "Tender ID missing. Confirm these bidders competed together.",
    "দরপত্রের আইডি নেই। একই দরপত্রে অংশ নেওয়া নিশ্চিত করুন।",
  ],
  missing: [
    "No usable relationship or missing identifier.",
    "সংযোগ পাওয়া যায়নি অথবা শনাক্তকারী অসম্পূর্ণ।",
  ],
  duplicate: [
    "Repeated record counted once. Confirm the original.",
    "একই রেকর্ডের পুনরাবৃত্তি একবার গণনা হয়েছে। মূল রেকর্ড মিলিয়ে নিন।",
  ],
};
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
