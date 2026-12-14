import { canonicalPage } from "./clearanceFields";
// Only compare statements in one subject's record. Never persist identity numbers.
export type Clearance = {
  scope: "vendor" | "pension";
  evidence: (string | null)[];
  conflict: boolean;
  sources?: number[][];
  unbound?: boolean;
};

export function readClearance(input: string[]): Clearance | undefined {
  if (!input.length) return;
  const pages = input.map(canonicalPage);
  const text = pages.join(" | ");
  const pagesFor = (pattern: RegExp) =>
    pages.flatMap((v, i) => (pattern.test(v) ? [i + 1] : []));
  // Never merge on a name, an address, or a tender shared by multiple bidders.
  const bound = (pattern: RegExp) => {
    const values = pages.map((page) =>
      [...page.matchAll(pattern)].map((m) => m[1].toUpperCase()),
    );
    return (
      values.every((x) => x.length > 0) && new Set(values.flat()).size === 1
    );
  };
  const vendorKey = /\b(?:bin|tax id)\s*[:#]?\s*(\d[\d-]{5,18})\b/gi;
  const regKey =
    /\b(?:reg(?:istration)?|company number)\.?(?: no\.?| id| number)?\s*[:#]?\s*([a-z0-9/-]*\d[a-z0-9/-]*)\b/gi;
  const officerKey =
    /\b(?:officer|employee|service) id\s*:\s*([a-z0-9-]{3,})\b/gi;
  function ambiguous(pattern: RegExp) {
    return (
      new Set([...text.matchAll(pattern)].map((m) => m[1].toUpperCase())).size >
      1
    );
  }
  const vendors = [
    ...text.matchAll(
      /\b(?:vendor|supplier|bidder)(?: name)?\s*:\s*(?=([^|;]{2,160}))/gi,
    ),
  ];
  const officers = [
    ...text.matchAll(
      /\b(?:applicant officer|officer name|applicant|employee name)\s*:\s*(?=([^|;]{2,165}))/gi,
    ),
  ];
  const vendor =
    vendors.length &&
    /\b(?:tender|contract id|procurement|pre-award|bid evaluation)\b/i.test(
      text,
    );
  const pension =
    officers.length && /\b(?:retirement|pension|prl)\b/i.test(text);
  if (!vendor && !pension) return;
  const nid = (s: string) =>
    [...s.matchAll(/\bNID\s*[:#-]?\s*(\d{10}|\d{13}|\d{17})\b/gi)].map(
      (m) => m[1],
    );
  const claim = (re: RegExp) => text.match(re)?.[0] ?? null;
  const claims = text.replace(
    /\b(?:no|zero) conflict of interest\b|\bconflict of interest\s*:\s*none\b/gi,
    "",
  );
  const badQualifier =
    /\b(?:not|non|no|never)\s+(?:alive|clear|performing|verified|eligible)\b|\b(?:alive|clear|performing)\s+(?:not|no|none)\b|\bconflict of interest\b|\bsanctions\s*:\s*(?:[1-9]|hit|active)|\badverse\b/i.test(
      claims,
    );
  const adverse =
    badQualifier ||
    [
      /\b(?:dead|adverse|unresolved|suspended|disputed|rejected|invalid|unpaid|in arrears|positive match|deceased_verified|debarred|blacklisted|sanctioned|defaulted|overdue|deceased|expired|revoked|mismatch|failed|delinquent|ineligible|disqualified|unverified|forged|non[-_ ]performing)\b/i,
      /\b(?:conflict of interest (?:found|detected|exists)|pending audit objections?|[1-9]\d* pending|pending\s*[:=]\s*[1-9]\d*|(?:audit objections?|objections? pending)\s*[:=(]?\s*[1-9]\d*)\b/i,
      /\b(?:credit status|cib|debarment|sanctions?|vital status|conflict of interest)\s*[:=-]?\s*(?:pending|unknown|default|blocked|listed|yes|positive|confirmed|hit)\b/i,
      /\b(?:not|never|unable to confirm)[_ -](?:[\w-]+\s+){0,2}(?:clear|alive_verified|alive|eligible|performing|verified|no conflict)\b/i,
    ].some((re) => re.test(claims));
  if (vendor) {
    const reg = [...text.matchAll(regKey)][0]?.[1];
    const bin = [...text.matchAll(vendorKey)][0]?.[1];

    const unbound = pages.length > 1 && !bound(vendorKey) && !bound(regKey);
    const owner = nid(
      text.match(
        /\b(?:beneficial owner|owner|director)\s*:\s*[^|;:]{1,125}?\bNID\s*[:#-]?\s*\d+/i,
      )?.[0] ?? "",
    )[0];
    const chair = nid(
      text.match(
        /\b(?:evaluation chair|committee chair|chairperson)\s*:\s*[^|;:]{1,125}?\bNID\s*[:#-]?\s*\d+/i,
      )?.[0] ?? "",
    )[0];
    const reference = claim(
      /\b(?:tender|contract)(?: id)?\s*:\s*[a-z0-9-]{4,}/i,
    );
    return {
      scope: "vendor",
      unbound,
      sources: [
        pagesFor(
          /\b(?:vendor|supplier|bidder|bin|tax id|reg|registration|contract|tender)\b/i,
        ),
        pagesFor(/\b(?:owner|director|chair|chairperson)\b/i),
        pagesFor(/\b(?:debarment|sanctions?)\b/i),
        pagesFor(/\b(?:cib|credit status)\b/i),
      ],
      conflict:
        adverse ||
        ambiguous(vendorKey) ||
        ambiguous(regKey) ||
        vendors.length !== 1 ||
        nid(text).length > 2 ||
        !!pension ||
        (!!owner && owner === chair),
      evidence: [
        reg && reg.length >= 4 && bin && reference
          ? "Reg + BIN + " + reference
          : null,
        owner && chair && owner !== chair ? "NID × 2" : null,
        claim(
          /\b(?:debarment|sanctions?(?: screening)?)\s*[:=-]?\s*(?:clear|no match|no hit|none)\b/i,
        ),
        claim(
          /\b(?:cib|credit status)\s*[:=-]?\s*(?:standard[_ -]performing|performing|current)\b/i,
        ),
      ],
    };
  }
  const subject = officers[0][1].split(
    /\b(?:designation|EC NID|registry|service book)\b/i,
  )[0];
  const ids = nid(text),
    own = nid(subject)[0],
    ref = claim(/\b(?:officer|employee|service) id\s*:\s*[a-z0-9-]{3,}/i)
      ?.split(":")
      .pop()
      ?.trim();
  const embedded = subject.match(/\(\s*([a-z0-9-]{3,})\s*[,)]/i)?.[1];
  // Require the same ID on a separate page with the same officer reference,
  // or an explicit registry entry outside the applicant field.
  const repeatedOnPage =
    own &&
    bound(officerKey) &&
    pages.filter((page) => nid(page).includes(own)).length >= 2;
  const repeated =
    repeatedOnPage ||
    (own &&
      [
        ...text.matchAll(
          /\b(?:registry|EC|register|identity register|verification)\s*[:#-]?\s*NID\s*[:#-]?\s*(\d{10}|\d{13}|\d{17})\b/gi,
        ),
      ].some(
        (m) =>
          m[1] === own &&
          m.index !== undefined &&
          (m.index < officers[0].index! ||
            m.index >=
              officers[0].index! + officers[0][0].length + subject.length),
      ));
  const same = ref && embedded && ref.toLowerCase() === embedded.toLowerCase();
  return {
    scope: "pension",
    unbound:
      pages.length > 1 &&
      !bound(officerKey) &&
      !bound(/\bNID\s*[:#-]?\s*(\d{10}|\d{13}|\d{17})\b/gi),
    sources: [
      pagesFor(/\b(?:officer id|employee id|service id|NID|applicant)\b/i),
      pagesFor(/\b(?:alive|alive_verified|vital status|life status)\b/i),
      pagesFor(/\baudit (?:objections?|issues?)\b/i),
      pagesFor(/\bconflict of interest\b/i),
    ],
    conflict:
      adverse ||
      officers.length !== 1 ||
      ambiguous(officerKey) ||
      new Set(ids).size > 1 ||
      !!(ref && embedded && !same),
    evidence: [
      same && repeated && ids.length >= 2 && new Set(ids).size === 1
        ? "ID + NID × 2"
        : null,
      claim(
        /\b(?:alive[_ -]verified|(?:vital status|life status)\s*[:=(]?\s*alive)\b/i,
      ),
      claim(
        /\b(?:audit objections?|audit issues?)\s*[:(=-]?\s*(?:0 pending|none pending|none|0)\b(?![.,]\d)\)?/i,
      ),
      claim(
        /\b(?:(?:zero|no) conflict of interest|conflict of interest\s*:\s*none)\b/i,
      ),
    ],
  };
}
