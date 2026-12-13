export type Kind =
  | "cycle"
  | "syndicate"
  | "pledge"
  | "refund"
  | "identity"
  | "vital";
export type Source = { linkId?: number; page: number; quote: string };
export type Link = Source & {
  released?: boolean;
  from: string;
  to: string;
  type: "payment" | "pledge" | "bid";
  amount: string;
  date: string;
};
export type Finding = { kind: Kind; path: string[]; sources: Source[] };
export type Screening = {
  terms?: string[];
  links: Link[];
  findings: Finding[];
  pages: number;
  clipped: boolean;
  unread: number[];
  ocr: number[];
  hash: string;
};

const normalize = (s: string) =>
  s
    .normalize("NFKC")
    .replace(/[০-৯]/g, (c) => String(c.charCodeAt(0) - 2534))
    .replace(/[\u200b-\u200d]/g, "")
    .replace(/[\u2010-\u2013]/g, "-")
    .replace(/(\bNID\s*[:#-]?\s*|জাতীয় পরিচয়পত্র\s*)\d{8,17}/gi, "$1••••");
const clean = (s: string) =>
  s
    .trim()
    .replace(/^[\s:|,]+|[\s.;,|]+$/g, "")
    .trim();
const amountPattern =
  /(?:BDT|USD|EUR|TK|৳|\$|€)\s*\d[\d,]*(?:\.\d+)?(?:\s*(?:crore|lakh|million|টাকা|কোটি))?/i;
function party(raw: string, sender = false) {
  let s = clean(raw)
    .replace(/^(?:then|and then|finally) /i, "")
    .replace(/^(?:on\s+)?\d{4}-\d\d-\d\d[,: ]*/i, "")
    .replace(/^(?:from|bidder|company|bank transfer sequence)\s*[: ]\s*/i, "");
  if (sender) s = s.split(/[:;]/).pop()!.trim();
  else
    s = s.split(
      /\s+(?:for|under|on|via|using|worth|amount|BDT|USD|TK|EUR|\d[\d,]*\s*(?:taka|tk|টাকা)\b)\s*|\s+[$৳€\d](?=\d)/i,
    )[0];
  return clean(
    s.match(/\b(?:COMP|ACCT|ACC|BIDDER)-[\w-]+/i)?.[0] ||
      s.replace(/\s*\([^)]*\)/g, "").replace(/^pump supplier /i, ""),
  ).slice(0, 85);
}
function evidence(lines: Link[]): Source[] {
  return lines.map(({ page, quote, linkId }) => ({ page, quote, linkId }));
}
const money = (s: string) =>
  Number(s.replace(/,/g, "").match(/\d+(?:\.\d+)?/)?.[0] || 0);
const currency = (s: string) =>
  /USD|\$/i.test(s)
    ? "USD"
    : /EUR|€/.test(s)
      ? "EUR"
      : /BDT|৳|টাকা|TK/i.test(s)
        ? "BDT"
        : "";
function splitRow(line: string) {
  const sep = line.includes("\t") ? "\t" : line.includes("|") ? "|" : ",";
  const row: string[] = [];
  let quoted = false,
    cell = "";
  for (const c of line) {
    if (c === '"') quoted = !quoted;
    else if (!quoted && c === sep) {
      row.push(clean(cell));
      cell = "";
    } else cell += c;
  }
  return [...row, clean(cell)];
}
const dateOf = (s: string) => s.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0] || "";

export function screen(
  input: string[],
  hash = "",
  ocr: number[] = [],
): Screening {
  const links: Link[] = [],
    findings: Finding[] = [],
    unread: number[] = [];
  let clipped = false,
    budget = 60000;
  const names = new Map<string, string>();
  const canonical = (s: string) => {
    const key = clean(s).replace(/\s+/g, " ").toLowerCase();
    if (!names.has(key)) names.set(key, clean(s));
    return names.get(key)!;
  };
  const findingKeys = new Set<string>();
  function add(kind: Kind, path: string[], sources: Source[]) {
    // Rotation does not change a payment cycle, reversing the arrows does.
    const start = path.indexOf([...path].sort()[0]);
    const key = JSON.stringify([
      kind,
      kind === "cycle" ? [...path.slice(start), ...path.slice(0, start)] : path,
    ]);
    if (findingKeys.has(key)) return;
    findingKeys.add(key);
    if (findings.length >= 60) {
      clipped = true;
      return;
    }
    findings.push({ kind, path, sources });
  }
  const reversed = new Set<Link>();
  function link(
    type: Link["type"],
    a: string,
    b: string,
    src: Source,
    amount = "",
    date = "",
  ) {
    if (links.length >= 600) {
      clipped = true;
      return;
    }
    const from = canonical(a),
      to = canonical(b);
    if (!from || !to || from === to || from.length > 90 || to.length > 90)
      return;
    if (type === "payment" && amount.trim() && money(amount) <= 0) return;
    const e = { ...src, from, to, type, amount, date };
    if (
      !links.some(
        (x) =>
          x.type === type &&
          x.from === from &&
          x.to === to &&
          x.date === date &&
          x.amount === amount &&
          x.page === src.page &&
          x.quote === src.quote,
      )
    )
      links.push(Object.assign(e, { linkId: links.length }));
    return e;
  }
  const released = new Map<string, string>();
  let header: string[] = [],
    spaced = false;
  for (const [index, raw] of input.entries()) {
    const page = index + 1;
    if (!raw.trim()) {
      unread.push(page);
      continue;
    }
    const text = normalize(raw);
    if (text.length > 1000000) {
      clipped = true;
      continue;
    }
    // Delimited transaction, bid and loan records, including spreadsheets and JSON rows.
    const lines = text.split(/\r?\n/);
    const prose: string[] = [];
    for (const line of lines) {
      if (!line.trim()) continue;
      const words = line.trim().split(/\s+/);
      const titles =
        words.length >= 2 &&
        words.every((w) =>
          /^(?:date|from|to|sender|source|payer|receiver|payee|recipient|target|amount|status|bidder|vendor|ip|device|owner|tender|auction|asset|parcel|collateral|deed|bank|lender|creditor|তারিখ|প্রেরক|প্রাপক|পরিমাণ|দরদাতা|সম্পদ|ব্যাংক|অবস্থা)(?:_id)?$/i.test(
            w,
          ),
        );
      const cells =
        titles ||
        (spaced && words.length === header.length && !/[|\t]/.test(line))
          ? words
          : splitRow(line);
      if (links.length >= 600) {
        clipped = true;
        break;
      }
      if (
        cells.length >= 2 &&
        cells.some((s) =>
          /^(from|sender|source|payer|vendor|bidder|asset|parcel|deed|collateral|প্রেরক|দরদাতা|সম্পদ)(?:[ _]id)?$/i.test(
            s,
          ),
        )
      ) {
        spaced = titles;
        header = cells.map((s) => s.toLowerCase().replace(/_/g, " "));
        continue;
      }
      if (header.length && cells.length === header.length) {
        const get = (p: RegExp) =>
          cells[header.findIndex((s) => p.test(s))] || "";
        const src = { page, quote: line.slice(0, 300) },
          date = dateOf(get(/date|তারিখ/));
        const status = get(/status|অবস্থা/),
          asset = get(/^(asset|parcel|collateral|deed|সম্পদ)/),
          bank = get(/^(bank|lender|creditor|ব্যাংক)/);
        if (asset && bank) {
          if (/released|closed|discharged|redeemed|মুক্ত/i.test(status))
            released.set(canonical(asset) + "|" + canonical(bank), date);
          else if (
            !/cancel|reject|pending|proposed|inactive|expired|withdrawn|paid off|terminated/i.test(
              status,
            )
          )
            link("pledge", asset, bank, src, "", date);
        }
        const bidder = get(/^bidder|vendor|দরদাতা/),
          ip = get(/^(ip|device|owner)/);
        if (
          bidder &&
          ip &&
          !/^(?:n\/?a|none|unknown|null|-|0\.0\.0\.0)$/i.test(ip)
        )
          link(
            "bid",
            bidder,
            [get(/^tender|auction/), ip].filter(Boolean).join(" / "),
            src,
          );
        if (!/cancel|fail|declin|reject|pending/i.test(status))
          link(
            "payment",
            get(/^(from|sender|payer|source|প্রেরক)/),
            get(/^(to|receiver|payee|recipient|target|প্রাপক)/),
            src,
            get(/^currency/) + " " + get(/^amount|পরিমাণ/),
            date,
          );
        continue;
      }
      if (line.trim()) {
        header = [];
        spaced = false;
        prose.push(line);
      }
    }
    const flat = prose
      .join("\n")
      .replace(/[ \t]+/g, " ")
      .replace(/\b(Ltd|Inc|Corp|Co|Md|Mr|Dr)\./gi, "$1");
    const parts = flat.split(
      /(?<=[।;!?])\s*|(?<=\.)\s+|,\s+(?=(?:then )?[\w-]+ (?:paid|sent|transferred))|\n(?=\s*(?:On \d{4}|.{1,55} (?:paid|sent|transferred|→|->)|(?:parcel|asset|deed|plot|collateral|জমি|দাগ|সম্পদ)\s+\S*\d|.{1,40} থেকে ))/i,
    );
    for (const part of parts) {
      const s = clean(part.replace(/\s+/g, " "));
      if (!s) continue;
      if (s.length > 4000) {
        clipped = true;
        continue;
      }
      const src = { page, quote: s.slice(0, 450) },
        date = dateOf(s);
      const no =
        /\b(?:did not|never|failed to|not|cancelled|rejected|proposed|intends to|will)\s+(?:\w+ ){0,2}(?:pay|transfer|send|pledge|share|bid)|করেনি|হয়নি|পাঠায়নি|পাঠায়নি/i.test(
          s,
        );
      if (!no) {
        const arrow = s.split(/\s*(?:->|→|⇒)\s*/);
        if (
          arrow.length > 1 &&
          !/workflow|org chart|reports to|process steps|hierarchy/i.test(s)
        ) {
          const vals = arrow.map((x) =>
            clean(
              x.replace(/\s+(?:(?:BDT|USD|TK|৳|\$)\s*)?\d[\d,.]*\s*$/i, ""),
            ),
          );
          for (let i = 1; i < vals.length; i++)
            link(
              "payment",
              vals[i - 1],
              vals[i],
              src,
              arrow[i].match(/(?:BDT|USD|৳|\$)\s*[\d,]+/i)?.[0],
              date,
            );
        }
        const tx = s.match(
          /^(.+?)\s+(?:transferred|paid|sent|wired|remitted|pays|sends|transfers)\s+(.+)$/i,
        );
        if (tx) {
          const halves = tx[2].split(/\s*(?:back )?\bto\s+/i);
          const dest = halves.at(-1)!;
          const amount =
            tx[2].match(
              /(?:BDT|USD|TK|EUR|৳|\$|€)\s*[\d,]+(?:\.\d+)?(?:\s*(?:crore|lakh|million))?/i,
            )?.[0] ||
            (halves.length > 1 ? halves[0] : dest).match(
              /(?:^|\s)(\d[\d,]*(?:\.\d+)?)(?:$|\s)/,
            )?.[1] ||
            "";
          if (halves.length > 1 || !/^\d|^(?:BDT|USD|TK|৳|\$)\s*\d/i.test(dest))
            link("payment", party(tx[1], true), party(dest), src, amount, date);
        }
        const from = s.match(/\bfrom\s+(.+?)\s+to\s+(.+)/i);
        if (
          !tx &&
          from &&
          /payment|transfer|wired|sent|paid|BDT|USD|\$/i.test(s)
        )
          link(
            "payment",
            party(from[1]),
            party(from[2]),
            src,
            s.replace(date, "").match(amountPattern)?.[0],
            date,
          );
        const bn = s.match(
          /^(.{1,80}?)\s+(?:থেকে\s+)?(.{1,65}?)(?:কে|[ -]এর কাছে|\s+এ)?\s+(?:৳\s*)?([\d,.]+(?:\s*(?:লাখ|কোটি))?)\s*টাকা/,
        );
        if (
          bn &&
          /পাঠ|দিয়|দেয়|দিল|দেয়|দেও|প্রদান|পরিশোধ|স্থানান্তর|থেকে|ফেরত/.test(s)
        )
          link(
            "payment",
            party(bn[1], true),
            clean(bn[2]),
            src,
            bn[3] + " টাকা",
            date,
          );
        const asset = s.match(
          /(?:\b(?:parcel|asset|collateral|deed|plot)|জমি|দাগ|সম্পদ)\s*(?:no\.?|number|id|নম্বর)?\s*[:#-]?\s*([A-Z0-9][\w/-]*\d[\w/-]*)/i,
        )?.[1];
        if (asset && /pledge|mortgag|lien|released|discharged|বন্ধক/i.test(s)) {
          const bnBanks = s.match(
            /(?:নম্বর\s+)?(?:জমি|সম্পদ|দাগ)?\s*[\w/-]*\d[\w/-]*\s+(.{1,40}?ব্যাংক)(?:ের কাছে|ে)?\s+বন্ধক/,
          );
          if (bnBanks) link("pledge", asset, bnBanks[1], src, "", date);
          const banks = s.split(
            /\b(?:pledged|mortgaged|released|discharged)\s+(?:to|at|with|by|from)\s+/i,
          )[1];
          if (
            banks &&
            !/^(?:\d+|two|three|several|multiple) (?:different )?(?:banks|lenders)/i.test(
              banks,
            )
          )
            for (const b of banks.split(/\s+and\s+|, */)) {
              const bank = clean(
                b.split(
                  /\s+(?:on|in|for|since|until|as|with|was|has|and then)\s+/i,
                )[0],
              );
              if (/released|discharged|redeemed/i.test(s))
                released.set(canonical(asset) + "|" + canonical(bank), date);
              else link("pledge", asset, bank, src, "", date);
            }
          const count = s.match(
            /(?:across|with|to|at)\s+(\d+|two|three|multiple|several)\s+(?:different\s+)?(?:banks|lenders)/i,
          );
          if (
            count &&
            !/released|discharged|previously|not pledged/i.test(s) &&
            (!Number.isFinite(+count[1]) || +count[1] > 1)
          ) {
            add("pledge", [asset, count[0]], [src]);
            link("pledge", asset, count[0], src, "", date);
          }
        }
        const shared =
          /(?:same|shared|identical|common|একই)\s+(?:bid\s+)?(?:IP|device|address|director|owner|phone|ইন্টারনেট|আইপি|ঠিকানা|মালিক)|IP [\d.]+ shared between/i.test(
            s,
          );
        if (shared && !/no shared|not the same|different IP/i.test(s)) {
          const ids = [...new Set(s.match(/\b(?:COMP|BIDDER)-[\w-]+/gi) || [])];
          const pair = s.match(
            /(?:bidders?|vendors?|companies|firms?|দরদাতা)\s+(.{1,55}?)\s+(?:and|&|ও)\s+(.{1,55}?)\s+(?:used|share|submitted|have|bid|uploaded|একই)/i,
          );
          const pair2 = s.match(
            /^(.{1,42}?) (?:and|&) (.{1,42}?) (?:submitted (?:their )?bids|bid|submitted tenders|are bidders)/i,
          );
          const parties = pair || pair2;
          const names =
            ids.length >= 2 ? ids : parties ? [parties[1], parties[2]] : [];
          for (const bidder of names)
            link(
              "bid",
              bidder,
              s.match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/)?.[0] ||
                (/[ঀ-৿]/.test(s) ? "একই তথ্য · " : "Shared attribute · ") +
                  page +
                  "-" +
                  parts.indexOf(part),
              src,
            );
        }
        const bid = s.match(
          /(?:^|: )(?:bidder|vendor)\s+(.{1,60}?)\s+(?:submitted|bid|used|uploaded).*?\bIP(?: address)?[: ]+((?:\d{1,3}\.){3}\d{1,3})/i,
        );
        if (bid) link("bid", bid[1], bid[2], src);
      }
      if (
        /NID\s*:?\s*missing|missing NID|without primary .{0,15}NID|পরিচয়পত্র অনুপস্থিত/i.test(
          s,
        )
      )
        add("identity", [], [src]);
      const filed = s.match(/(?:signatory|director).{0,30}?\b(20\d\d)\b/i),
        died = s.match(/(?:death date|died).{0,18}?\b(20\d\d)/i);
      if (filed && died && +filed[1] > +died[1])
        add("vital", [died[1], filed[1]], [src]);
    }
    const reversal = flat.match(
      /(?:reversal code|reversal ref(?:erence)?)\s*[:#]?\s*([\w-]*\d[\w-]*)/i,
    );
    const credit = flat.match(
      /(?:credit note|refund ref)\s*[:#]?\s*([A-Z-]+\s*[\w-]*\d[\w-]*)/i,
    );
    if (reversal && credit && /refund|return/i.test(flat)) {
      const ret = flat.match(
        /((?:BDT|USD|TK|৳|\$)\s*[\d,]+(?:\.\d+)?)\s+(?:returned|refunded)(?: back)? to ([^;\n]+)/i,
      );
      if (ret) {
        const out = links.filter(
          (x) =>
            x.type === "payment" &&
            x.page === page &&
            x.from === party(ret[2]) &&
            money(x.amount) === money(ret[1]) &&
            currency(x.amount) === currency(ret[1]),
        );
        if (out.length === 1) {
          const back = link(
            "payment",
            out[0].to,
            out[0].from,
            { page, quote: ret[0].slice(0, 250) },
            ret[1],
          );
          if (back) {
            reversed.add(back);
            add("refund", [reversal[1], credit[1]], evidence([out[0], back]));
          }
        }
      }
    }
  }
  // Group each asset or bidding attribute independently.
  for (const type of ["pledge", "bid"] as const) {
    const groups = new Map<string, Link[]>();
    for (const edge of links.filter((e) => e.type === type)) {
      const key = type === "pledge" ? edge.from : edge.to;
      const end = released.get(edge.from + "|" + edge.to);
      if (
        type === "pledge" &&
        end !== undefined &&
        (!end || !edge.date || edge.date <= end)
      ) {
        edge.released = true;
        continue;
      }
      const rows = groups.get(key) || [];
      if (!rows.some((x) => x.from === edge.from && x.to === edge.to))
        rows.push(edge);
      groups.set(key, rows);
    }
    for (const [key, rows] of groups)
      if (rows.length > 1)
        add(
          type === "pledge" ? "pledge" : "syndicate",
          [key, ...rows.map((r) => (type === "bid" ? r.from : r.to))],
          evidence(rows),
        );
  }
  // Start from each possible first transfer. Only traverse dated edges in order.
  const graph = new Map<string, Link[]>();
  for (const edge of links.filter(
    (e) => e.type === "payment" && !reversed.has(e),
  )) {
    if (!graph.has(edge.from)) graph.set(edge.from, []);
    graph.get(edge.from)!.push(edge);
  }
  for (const start of graph.keys()) {
    const walk = (at: string, path: Link[], last: string) => {
      for (const edge of graph.get(at) || []) {
        if (--budget < 0) {
          clipped = true;
          return;
        }
        if (edge.date && edge.date < last) continue;
        if (edge.to === start) {
          const route = [...path, edge];
          add(
            "cycle",
            route.map((e) => e.from),
            evidence(route),
          );
        } else if (!path.some((x) => x.from === edge.to)) {
          if (path.length >= 31) {
            clipped = true;
            continue;
          }
          walk(edge.to, [...path, edge], edge.date || last);
        }
      }
    };
    walk(start, [], "");
    if (budget < 0) break;
  }
  return { links, findings, pages: input.length, hash, clipped, unread, ocr };
}
