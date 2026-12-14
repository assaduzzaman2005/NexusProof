// Only compare statements in one subject's record. Never persist identity numbers.
export type Clearance = {
  scope: "vendor" | "pension";
  evidence: (string | null)[];
  conflict: boolean;
};

export function readClearance(input: string[]): Clearance | undefined {
  // No combining claims across pages without a reliable subject binding.
  if (input.length !== 1) return;
  const text = input[0]
    .normalize("NFKC")
    .replace(/[০-৯]/g, (c) => String(c.charCodeAt(0) - 2534))
    .replace(/[\u2010-\u2013]/g, "-")
    .replace(/[\s\u200b]+/g, " ")
    .trim();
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
    /\b(?:tender|procurement|pre-award|bid evaluation)\b/i.test(text);
  const pension =
    officers.length && /\b(?:retirement|pension|prl)\b/i.test(text);
  if (!vendor && !pension) return;
  const nid = (s: string) =>
    [...s.matchAll(/\bNID\s*[:#-]?\s*(\d{10}|\d{13}|\d{17})\b/gi)].map(
      (m) => m[1],
    );
  const claim = (re: RegExp) => text.match(re)?.[0] ?? null;
  const claims = text.replace(/\b(?:no|zero) conflict of interest\b/gi, "");
  const adverse = [
    /\b(?:dead|adverse|unresolved|suspended|disputed|rejected|invalid|unpaid|in arrears|positive match|deceased_verified|debarred|blacklisted|sanctioned|defaulted|overdue|deceased|expired|revoked|mismatch|failed|delinquent|ineligible|disqualified|unverified|forged|non[-_ ]performing)\b/i,
    /\b(?:conflict of interest (?:found|detected|exists)|pending audit objections?|[1-9]\d* pending|pending\s*[:=]\s*[1-9]\d*|(?:audit objections?|objections? pending)\s*[:=(]?\s*[1-9]\d*)\b/i,
    /\b(?:credit status|cib|debarment|sanctions?|vital status|conflict of interest)\s*[:=-]?\s*(?:pending|unknown|default|blocked|listed|yes|positive|confirmed|hit)\b/i,
    /\b(?:not|never|unable to confirm)[_ -](?:[\w-]+\s+){0,2}(?:clear|alive_verified|alive|eligible|performing|verified|no conflict)\b/i,
  ].some((re) => re.test(claims));
  if (vendor) {
    const subject = vendors[0][1].split(
      /\b(?:managing director|owner|evaluation chair)\b/i,
    )[0];
    const reg = subject.match(
      /\b(?:reg(?:istration)?|company number|registration number)\.?(?: no\.?| id| number)?\s*[:#]?\s*([a-z0-9/-]*\d[a-z0-9/-]*)\b/i,
    )?.[1];
    const bin = subject.match(
      /\b(?:bin|tax id)\s*[:#]?\s*(\d[\d-]{5,18})\b/i,
    )?.[1];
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
      conflict:
        adverse ||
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
          /\b(?:debarment|sanctions?(?: screening)?)\s*[:=-]?\s*(?:clear|no match|no hit)\b/i,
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
  const embedded = subject.match(/\(\s*([a-z]+-\d[\w-]*)\s*[,)]/i)?.[1];
  const repeated =
    own &&
    nid(
      text.slice(officers[0].index! + officers[0][0].length + subject.length),
    ).includes(own);
  const same = ref && embedded && ref.toLowerCase() === embedded.toLowerCase();
  return {
    scope: "pension",
    conflict:
      adverse ||
      officers.length !== 1 ||
      [...text.matchAll(/\b(?:officer|employee|service) id\s*:/gi)].length >
        1 ||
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
      claim(/\b(?:zero|no) conflict of interest\b/i),
    ],
  };
}
