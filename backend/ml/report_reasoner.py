"""AI Reasoning & Unstructured Investigative Report Structurer for NexusProof."""

from __future__ import annotations

from datetime import datetime
import re
from typing import Any, Dict, List, Optional, Set, Tuple
import unicodedata

from backend.ml.ocr_ner_pipeline import (
    BANGLA_CHAR_RE,
    BIN_PATTERN,
    ETIN_PATTERN,
    NID_CONTEXT_PATTERN,
    NID_PATTERN,
    PASSPORT_PATTERN,
    REG_PATTERN,
    NexusProofOcrNerPipeline,
    normalize_unicode_text,
    sanitize_unicode_entity,
)

BANGLA_DIGIT_TRANS = str.maketrans("০১২৩৪৫৬৭৮৯", "0123456789")

MONTH_MAP = {
    "jan": 1,
    "january": 1,
    "জানুয়ারি": 1,
    "জানুয়ারি": 1,
    "জানু": 1,
    "feb": 2,
    "february": 2,
    "ফেব্রুয়ারি": 2,
    "ফেব্রুয়ারি": 2,
    "মার": 3,
    "mar": 3,
    "march": 3,
    "মার্চ": 3,
    "apr": 4,
    "april": 4,
    "এপ্রিল": 4,
    "may": 5,
    "মে": 5,
    "jun": 6,
    "june": 6,
    "জুন": 6,
    "jul": 7,
    "july": 7,
    "জুলাই": 7,
    "aug": 8,
    "august": 8,
    "আগস্ট": 8,
    "sep": 9,
    "sept": 9,
    "september": 9,
    "সেপ্টেম্বর": 9,
    "oct": 10,
    "october": 10,
    "অক্টোবর": 10,
    "nov": 11,
    "november": 11,
    "নভেম্বর": 11,
    "dec": 12,
    "december": 12,
    "ডিসেম্বর": 12,
}

# Currency expressions supporting global (USD/EUR/GBP million/billion) & South Asian units
CURRENCY_UNIT_RE = re.compile(
    r"(?:(bdt|tk\.?|taka|usd|eur|gbp|[৳$€£]|টাকা)\s*)?(\d[\d,]*(?:\.\d+)?)\s*(billion|million|mn|bn|crore|cr\.?|lakh|lac|thousand|কোটি|লাখ|লক্ষ|হাজার)(?:\s*(taka|bdt|tk\.?|usd|eur|gbp|টাকা))?(?![A-Za-z0-9])",
    re.IGNORECASE,
)
DIRECT_CURRENCY_RE = re.compile(
    r"(?:(bdt|tk\.?|usd|eur|gbp|[৳$€£])\s*([\d,]+(?:\.\d+)?)|([\d,]+(?:\.\d+)?)\s*(taka|টাকা|bdt|usd|eur|gbp))(?![A-Za-z0-9\u0980-\u09FF])",
    re.IGNORECASE,
)

# Date formats: DD/MM/YYYY, DD-MM-YYYY, DD Mon YYYY, Mon DD, YYYY
SLASH_DATE_RE = re.compile(r"\b(\d{1,2})[/-](\d{1,2})[/-]((?:19|20)\d{2})\b")
TEXT_MONTH_PAT = "|".join(sorted(MONTH_MAP.keys(), key=len, reverse=True))
DAY_MONTH_YEAR_RE = re.compile(
    rf"(?<!\w)(\d{{1,2}})\s+({TEXT_MONTH_PAT})[,\s]+((?:19|20)\d{{2}})(?!\w)",
    re.IGNORECASE,
)
MONTH_DAY_YEAR_RE = re.compile(
    rf"(?<!\w)({TEXT_MONTH_PAT})\s+(\d{{1,2}}),?\s+((?:19|20)\d{{2}})(?!\w)",
    re.IGNORECASE,
)

# Contract / Tender / TX ID normalization
UPPER_ID_RE = re.compile(
    r"\b((?:cnt|egp-tnd|tx|noa)-\d{4}-\d{3,6}|ocds-bd-egp-\d{4}-\d{3,6})\b",
    re.IGNORECASE,
)
INFORMAL_TENDER_RE = re.compile(
    r"(?:tender|contract|noa|দরপত্র|চুক্তি)\s*(?:#|no\.?|id|নং)[:\s-]*([A-Z0-9][A-Z0-9\-/]{3,24})",
    re.IGNORECASE,
)

PHONE_RE = re.compile(r"(?:\+?88[\s-]?)?(01[3-9]\d[\s-]?\d{7})\b")
ADDRESS_CLUE_RE = re.compile(
    r"(?:\b(?:same|shared)\s+(?:address|office|phone|ip)\b|একই\s*(?:ঠিকানা|অফিস|ফোন)|"
    r"\b(?:House|Plot|Road|Lane|Sector|Block)\s*(?:#|No\.?)?\s*\d{1,4}[A-Za-z0-9,\s-]{0,40}(?:Gulshan|Banani|Motijheel|Dhanmondi|Uttara|Mirpur|Dhaka|Chattogram)?)",
    re.IGNORECASE,
)

BN_COMPANY_RE = re.compile(
    r"(?<![\u0980-\u09FF.])([\u0985-\u09B9\u09CE\u09DC-\u09DF][\u0980-\u09FF.]*(?:\s+[\u0985-\u09B9\u09CE\u09DC-\u09DF][\u0980-\u09FF.]*){0,4}\s+(?:লিমিটেড|লিঃ|এন্টারপ্রাইজ|বিল্ডার্স|ট্রেডার্স|সাপ্লাইয়ার্স|সাপ্লায়ার্স|কনস্ট্রাকশন|লজিস্টিকস|ইঞ্জিনিয়ারিং|ইঞ্জিনিয়ারিং|সিন্ডিকেট|কনসালট্যান্সি|হোল্ডিংস))(?![\u0980-\u09FF])"
)
LOWER_COMPANY_RE = re.compile(
    r"(?:^|[\s,:(>\-])((?:(?!(?:back|to|from|via|by|and|or|for|of|in|on|at|with|into|then|later|returned|paid|transferred|sent)\b)[A-Za-z][A-Za-z.&'\-]{1,20}\s+){1,5}(?:Ltd\.?|Limited|PLC|Traders|Construction|Logistics|Engineering|Suppliers|Consultancy|Holdings|Enterprise|Syndicate|Builders|Developers))(?=$|[\s,.;:)<>\-]|$)",
    re.IGNORECASE,
)
CUED_PERSON_RE = re.compile(
    r"(?:(?:Project\s*Director|PD|TEC\s*Chair|Executive\s*Engineer|XEN|Approving\s*Official|Official|Officer|Proprietor|Director|Owner|Spouse|Wife|Husband|Brother|Sister|Father|Son)\s*(?:[:\-]|is|named)?\s+)([A-Za-z][A-Za-z.]{1,18}(?:\s+[A-Za-z][A-Za-z.]{1,18}){1,3})",
    re.IGNORECASE,
)
VERB_SUBJECT_PERSON_RE = re.compile(
    r"(?:^|[.;\n>]\s*)([a-z]{3,16}\s+[a-z]{3,16}(?:\s+[a-z]{3,16})?)(?=\s+(?:approved|awarded|signed|evaluated|owns|owned|controls|paid|transferred))",
    re.IGNORECASE,
)
BN_CUED_PERSON_RE = re.compile(
    r"(?<![\u0980-\u09FF])(?:জনাব|বেগম|ড\.|ইঞ্জিনিয়ার|ইঞ্জিনিয়ার|প্রকৌশলী|চেয়ারম্যান|চেয়ারম্যান|প্রকল্প\s*পরিচালক|কর্মকর্তা|সত্ত্বাধিকারী|ব্যবস্থাপনা\s*পরিচালক|এমডি|পরিচালক|মালিক)(?:\s*\([^)]*\))?(?:\s*[:\-]\s*|\s+)([\u0985-\u09B9\u09CE\u09DC-\u09DF][\u0980-\u09FF.]*(?:\s+[\u0985-\u09B9\u09CE\u09DC-\u09DF][\u0980-\u09FF.]*){1,2})(?![\u0980-\u09FF])"
)
BN_ROLE_FOLLOW_PERSON_RE = re.compile(
    r"(?<![\u0980-\u09FF])(?:তার\s*(?:স্ত্রী|স্বামী|ভাই|বোন|ছেলে)|স্ত্রী|ভাই)\s+([\u0985-\u09B9\u09CE\u09DC-\u09DF][\u0980-\u09FF.]*(?:\s+[\u0985-\u09B9\u09CE\u09DC-\u09DF][\u0980-\u09FF.]*){1,2})(?![\u0980-\u09FF])"
)

BAD_ENTITY_STOPWORDS = {
    "urgent check",
    "please check",
    "same office",
    "same address",
    "public procurement",
    "bank transfer",
    "money flow",
    "check this",
    "his wife",
    "her husband",
    "the contract",
    "this contract",
    "after that",
    "and later",
    "noa contract",
    "tender id",
    "rtgs transfer",
    "beftn transfer",
}

LEADING_NOISE_WORDS = {
    "urgent",
    "urgnt",
    "check",
    "please",
    "pls",
    "btw",
    "fyi",
    "note",
    "maybe",
    "suspected",
    "rumor",
    "reportedly",
    "later",
    "then",
    "and",
    "also",
    "that",
    "to",
    "from",
    "by",
    "with",
    "into",
    "for",
    "of",
    "on",
    "in",
    "at",
    "back",
    "returned",
    "paid",
    "transferred",
    "sent",
    "via",
    "তারপর",
    "এরপর",
    "তারিখে",
    "সালের",
    "পাঠায়",
    "পাঠায়",
    "পাঠিয়েছে",
    "পাঠিয়েছে",
    "পাঠানো",
    "এবং",
    "আর",
    "ও",
    "পরে",
    "আবার",
    "পুনরায়",
    "পুনরায়",
    "হতে",
    "থেকে",
    "দ্বারা",
    "দিয়ে",
    "দিয়ে",
    "মাধ্যমে",
    "টাকা",
    "টাকার",
    "কোটি",
    "লাখ",
    "লক্ষ",
    "চুক্তি",
    "কাজ",
    "কাজের",
    "কার্যাদেশ",
    "অনুমোদন",
    "ফেরত",
    "আসে",
    "দেয়",
    "দেয়",
    "দেন",
    "নেয়",
    "নেয়",
    "একই",
    "অফিস",
    "ঠিকানা",
    "তবে",
    "কিন্তু",
    "যে",
    "বলে",
    "শোনা",
    "যাচ্ছে",
}

RELATION_RULES: List[Tuple[str, Tuple[str, ...]]] = [
    (
        "PAID_TO",
        (
            "paid",
            "transferred",
            "transfer",
            "sent",
            "remitted",
            "returned",
            "back to",
            "rtgs",
            "beftn",
            "ibas",
            "পাঠায়",
            "পাঠায়",
            "পাঠিয়েছে",
            "স্থানান্তর",
            "প্রদান",
            "ফেরত",
            "টাকা দেয়",
            "টাকা দেয়",
        ),
    ),
    (
        "OFFICIAL_PARTICIPATED_IN_DECISION",
        (
            "approved",
            "evaluated",
            "tec",
            "chair",
            "signed award",
            "cleared tender",
            "অনুমোদন",
            "মূল্যায়ন",
            "দায়িত্বে",
            "সাক্ষর",
        ),
    ),
    (
        "TENDER_AWARDED_TO",
        (
            "awarded",
            "winner",
            "won",
            "noa",
            "চুক্তি দেয়",
            "চুক্তি দেয়",
            "কার্যাদেশ",
            "পেয়েছে",
            "পায়",
        ),
    ),
    (
        "DECLARED_RELATION",
        (
            "wife",
            "spouse",
            "husband",
            "brother",
            "sister",
            "father",
            "son",
            "relative",
            "cousin",
            "স্ত্রী",
            "স্বামী",
            "ভাই",
            "বোন",
            "ছেলে",
            "আত্মীয়",
        ),
    ),
    (
        "OWNS",
        (
            "owns",
            "owned by",
            "owner",
            "shareholder",
            "director",
            "proprietor",
            "controls",
            "মালিক",
            "মালিকানা",
            "পরিচালক",
            "শেয়ার",
        ),
    ),
    (
        "SUBCONTRACTED_TO",
        ("subcontract", "sub-contract", "subcontractor", "সাবকন্ট্রাক্ট"),
    ),
    (
        "SHARES_ADDRESS_WITH",
        ("same address", "same office", "shared address", "same phone", "একই ঠিকানা", "একই অফিস", "একই ফোন"),
    ),
]


def _title_clean_company(name: str) -> str:
    cleaned_raw = re.sub(r"\s*\(\d{4}-\d{2}-\d{2}\)\s*$", "", name or "").strip()
    cleaned_raw = re.sub(r"(?:[-–—](?:কে|এর|এ|তে|র))+$", "", cleaned_raw).strip()
    words = [w for w in cleaned_raw.split() if w]
    while words and words[0].lower().strip(":,-") in LEADING_NOISE_WORDS:
        words.pop(0)
    if not words:
        return ""
    # Preserve Bangla text verbatim; capitalize lowercase Latin words cleanly
    out: List[str] = []
    for w in words:
        w_clean = re.sub(r"(?:[-–—](?:কে|এর|এ|তে|র))+$", "", w)
        if not w_clean:
            continue
        if any(ord(ch) > 127 for ch in w_clean):
            out.append(w_clean)
        elif w_clean.lower() in {"ltd", "ltd."}:
            out.append("Ltd.")
        elif w_clean.lower() == "plc":
            out.append("PLC")
        elif w_clean.islower():
            out.append(w_clean.capitalize())
        else:
            out.append(w_clean)
    return " ".join(out).strip(" ,.;:|")


def _company_stem(name: str) -> str:
    s = _title_clean_company(name)
    s = re.sub(r"\s+(?:Ltd\.?|Limited|PLC|লিমিটেড|লিঃ)$", "", s, flags=re.IGNORECASE)
    return s.strip().lower()


def _title_clean_person(name: str) -> str:
    words = [w for w in name.strip().split() if w]
    while words and words[0].lower().strip(":,-") in LEADING_NOISE_WORDS:
        words.pop(0)
    if len(words) < 2 or len(words) > 5:
        return ""
    joined_low = " ".join(words).lower()
    if joined_low in BAD_ENTITY_STOPWORDS:
        return ""
    # Reject accidental trailing verbs
    if words[-1].lower() in {"approved", "awarded", "owns", "paid", "transferred", "from", "and"}:
        words = words[:-1]
    if len(words) < 2:
        return ""
    out: List[str] = []
    for w in words:
        if any(ord(ch) > 127 for ch in w):
            out.append(w)
        elif w.islower():
            out.append(w.capitalize())
        else:
            out.append(w)
    return " ".join(out).strip(" ,.;:|")


class ReportReasoningEngine:
    """Transforms messy, unstructured field notes into normalized structured evidence for NexusProof."""

    def __init__(self, pipeline: NexusProofOcrNerPipeline) -> None:
        self.pipeline = pipeline

    def normalize_messy_text(self, raw_text: str) -> Tuple[str, Dict[str, Any], List[str]]:
        """Normalize Bangla digits, South Asian currency shorthand, informal dates, and messy clauses."""
        stats = {
            "bangla_digits_converted": 0,
            "amounts_normalized": 0,
            "dates_normalized": 0,
            "clauses_reconstructed": 0,
            "soft_clues_flagged": 0,
        }

        # 1. Normalize Unicode NFC + strip doubled combining marks + convert Bangla numerals 0-9
        raw_text = normalize_unicode_text(raw_text or "")
        bn_digits = len(re.findall(r"[০-৯]", raw_text))
        stats["bangla_digits_converted"] = bn_digits
        text = raw_text.translate(BANGLA_DIGIT_TRANS)

        # Normalize chat noise / bullets / arrows (careful not to alter negative signs or hyphenated IDs)
        text = re.sub(r"[•*▪►]+", "\n", text)
        text = re.sub(r"\s*(?:={1,2}>|-{1,2}>|→)\s*", " -> ", text)
        text = re.sub(r"[!?]{2,}", ".", text)
        text = re.sub(r"[ \t]+", " ", text)

        # 2. Normalize standard ID prefixes to uppercase
        text = UPPER_ID_RE.sub(lambda m: m.group(1).upper(), text)

        # 3. Normalize dates to ISO YYYY-MM-DD
        def _slash_date(m: re.Match) -> str:
            d, mo, y = int(m.group(1)), int(m.group(2)), int(m.group(3))
            if 1 <= mo <= 12 and 1 <= d <= 31:
                try:
                    dt = datetime(y, mo, d)
                    stats["dates_normalized"] += 1
                    return dt.strftime("%Y-%m-%d")
                except ValueError:
                    pass
            return m.group(0)

        def _dmy_date(m: re.Match) -> str:
            d, mon_str, y = int(m.group(1)), m.group(2).lower(), int(m.group(3))
            mo = MONTH_MAP.get(mon_str)
            if mo and 1 <= d <= 31:
                try:
                    dt = datetime(y, mo, d)
                    stats["dates_normalized"] += 1
                    return dt.strftime("%Y-%m-%d")
                except ValueError:
                    pass
            return m.group(0)

        def _mdy_date(m: re.Match) -> str:
            mon_str, d, y = m.group(1).lower(), int(m.group(2)), int(m.group(3))
            mo = MONTH_MAP.get(mon_str)
            if mo and 1 <= d <= 31:
                try:
                    dt = datetime(y, mo, d)
                    stats["dates_normalized"] += 1
                    return dt.strftime("%Y-%m-%d")
                except ValueError:
                    pass
            return m.group(0)

        text = SLASH_DATE_RE.sub(_slash_date, text)
        text = DAY_MONTH_YEAR_RE.sub(_dmy_date, text)
        text = MONTH_DAY_YEAR_RE.sub(_mdy_date, text)

        # 4. Normalize global & South Asian monetary shorthand (million/billion/crore/lakh/USD/EUR/GBP/BDT)
        multipliers = {
            "billion": 1_000_000_000,
            "bn": 1_000_000_000,
            "million": 1_000_000,
            "mn": 1_000_000,
            "crore": 10_000_000,
            "cr": 10_000_000,
            "cr.": 10_000_000,
            "কোটি": 10_000_000,
            "lakh": 100_000,
            "lac": 100_000,
            "লাখ": 100_000,
            "লক্ষ": 100_000,
            "thousand": 1_000,
            "হাজার": 1_000,
        }

        def _norm_currency_code(raw_sym: Optional[str], raw_trail: Optional[str] = None) -> str:
            token = (raw_sym or raw_trail or "BDT").strip().lower()
            if token in {"$", "usd"}:
                return "USD"
            if token in {"€", "eur"}:
                return "EUR"
            if token in {"£", "gbp"}:
                return "GBP"
            return "BDT"

        def _unit_amt(m: re.Match) -> str:
            ccy = _norm_currency_code(m.group(1), m.group(4))
            num_raw = m.group(2).replace(",", "")
            unit_raw = m.group(3).lower()
            mult = multipliers.get(unit_raw, 1)
            try:
                val = int(round(float(num_raw) * mult))
                stats["amounts_normalized"] += 1
                return f"{ccy} {val}"
            except ValueError:
                return m.group(0)

        text = CURRENCY_UNIT_RE.sub(_unit_amt, text)

        def _direct_amt(m: re.Match) -> str:
            prefix = m.group(1)
            num_raw = m.group(2) if prefix else m.group(3)
            trail = m.group(4)
            if not num_raw:
                return m.group(0)
            ccy = _norm_currency_code(prefix, trail)
            clean_num = num_raw.replace(",", "")
            try:
                val = int(round(float(clean_num)))
            except ValueError:
                return m.group(0)
            canonical = f"{ccy} {val}"
            if m.group(0).strip() != canonical:
                stats["amounts_normalized"] += 1
            return canonical

        text = DIRECT_CURRENCY_RE.sub(_direct_amt, text)

        # 4b. Collapse inline arrow-wrapped transfer values like "A -> BDT 5000000 -> B"
        text = re.sub(
            r"\s*->\s*(\(?(?:(?:RTGS|BEFTN|via\s+bank|paid|sent|transferred)\s+)?(?:BDT|USD|EUR|GBP)\s*\d+(?:[^->]{0,35})?\)?)\s*->\s*",
            r" paid \1 to ",
            text,
            flags=re.IGNORECASE,
        )

        # 5. Segment messy input into crisp clauses (preserving abbreviations & decimals)
        abbreviations = r"(?<!\bLtd)(?<!\bNo)(?<!\bMr)(?<!\bMs)(?<!\bDr)(?<!\bMd)(?<!\bEngr)(?<!\bSt)"
        raw_chunks = re.split(
            rf"(?:\r?\n+|[।;]+|{abbreviations}\.(?=\s|$)|\s+(?:এবং\s+(?:পরে|এরপর|তারপর)|and\s+(?:then|later))\s+)",
            text,
            flags=re.IGNORECASE,
        )
        verb_clause_re = re.compile(
            r"\b(?:paid|transferred|returned|sent|approved|awarded)\b|পাঠায়|পাঠায়|পাঠিয়েছে|ফেরত|অনুমোদন|স্থানান্তর|প্রদান",
            re.IGNORECASE,
        )
        clauses: List[str] = []
        for chunk in raw_chunks:
            cleaned_line = chunk.strip(" \t\r\n-:,")
            if len(cleaned_line) < 4:
                continue
            # Expand multi-hop arrow sequences while preserving already-complete verb clauses standalone
            if " -> " in cleaned_line:
                parts = [p.strip(" ,;") for p in cleaned_line.split(" -> ") if p.strip(" ,;")]
                if len(parts) >= 2:
                    i = 0
                    while i < len(parts):
                        cur = parts[i]
                        if verb_clause_re.search(cur):
                            clauses.append(cur)
                            i += 1
                        elif i + 1 < len(parts) and not verb_clause_re.search(parts[i + 1]):
                            clauses.append(f"{cur} -> {parts[i + 1]}")
                            i += 1
                        else:
                            clauses.append(cur)
                            i += 1
                    continue
            clauses.append(cleaned_line)

        if not clauses:
            clauses = [text.strip()]
        if len(clauses) > 50:
            clauses = list(dict.fromkeys(clauses))

        stats["clauses_reconstructed"] = len(clauses)
        normalized_text = "\n".join(clauses)
        return normalized_text, stats, clauses

    def _augment_entities(
        self,
        clauses: List[str],
        existing_entities: List[Dict[str, Any]],
        document_name: str,
        excluded_dbs: Optional[Set[str]],
    ) -> List[Dict[str, Any]]:
        """Merge informal/lowercase/Bangla entities missed by strict English NER while keeping strict resolution."""
        merged = list(existing_entities)
        seen = {(e["entity_type"], e["value"].strip().lower()) for e in merged}

        def _try_add(entity_type: str, value: str, excerpt: str, method: str, detected_id: str = "") -> None:
            if entity_type in {"PERSON", "OFFICIAL", "COMPANY"}:
                clean_val = sanitize_unicode_entity(value)
                if not clean_val or clean_val.startswith(("িং ", "িং")) or (clean_val and unicodedata.category(clean_val[0]) in {"Mn", "Mc", "Me", "Cf"}):
                    return
                if entity_type in {"PERSON", "OFFICIAL"} and any(
                    tok in clean_val.lower()
                    for tok in (
                        "লিমিটেড",
                        "লিঃ",
                        "বিল্ডার্স",
                        "ট্রেডার্স",
                        "কনস্ট্রাকশন",
                        "লজিস্টিকস",
                        "ইঞ্জিনিয়ারিং",
                        "ইঞ্জিনিয়ারিং",
                        "কনসালট্যান্সি",
                        "হোল্ডিংস",
                        "এমডি",
                        "টিইসি",
                        "সভাপতি",
                        "সদস্য",
                        "প্রকৌশলী",
                        "কর্মকর্তা",
                        "তত্ত্বাবধায়ক",
                    )
                ):
                    return
                if entity_type in {"PERSON", "OFFICIAL"} and clean_val.startswith(("ও ", "এবং ", "বা ")):
                    return
            else:
                clean_val = re.sub(r"\s+", " ", unicodedata.normalize("NFC", str(value))).strip(" ,.;:|")
                if len(clean_val) < 3:
                    return
            if clean_val.lower() in BAD_ENTITY_STOPWORDS:
                return
            # Avoid duplicates and shorter substring fragments against already extracted entities
            norm_low = clean_val.rstrip(".").lower()
            for etype_k, val_k in seen:
                if etype_k == entity_type and val_k.rstrip(".") == norm_low:
                    return
                if entity_type in {"PERSON", "OFFICIAL", "COMPANY"} and etype_k == entity_type:
                    val_k_clean = val_k.rstrip(".")
                    if norm_low in val_k_clean and len(val_k_clean) >= len(norm_low):
                        return
                if entity_type == "COMPANY" and etype_k == "COMPANY":
                    if _company_stem(clean_val) == _company_stem(val_k) and len(val_k) >= len(clean_val):
                        return
            seen.add((entity_type, clean_val.lower()))

            resolution = self.pipeline.resolve_against_registry(
                entity_type=entity_type,
                value=clean_val,
                detected_id=detected_id,
                context_text=excerpt,
                excluded_dbs=excluded_dbs,
            )
            merged.append(
                {
                    "entity_type": entity_type,
                    "item_kind": "matching_identifier" if entity_type in {"NID", "REG_NO", "BIN", "ETIN", "PASSPORT", "TENDER_CONTRACT_ID", "PAYEE_ACCOUNT"} else "entity",
                    "value": clean_val,
                    "page": 1,
                    "document_reference": f"{document_name}#page=1",
                    "text_excerpt": excerpt[:240],
                    "confidence": 0.90,
                    "extraction_method": method,
                    "detected_identifier": detected_id or resolution.get("matched_identifier", ""),
                    "matched_node_id": resolution.get("matched_node_id"),
                    "matched_label": resolution.get("matched_label"),
                    "verification_status": resolution["verification_status"],
                    "evidence_tier": resolution.get("evidence_tier", "extracted_unverified"),
                    "verified_source_registry": resolution.get("verified_source_registry", ""),
                    "verified_record_id": resolution.get("verified_record_id", ""),
                    "match_confidence": resolution["match_confidence"],
                    "requires_human_review": resolution["requires_human_review"],
                    "resolution_reason": resolution["reason"],
                }
            )

        for clause in clauses:
            nids = NID_CONTEXT_PATTERN.findall(clause) or NID_PATTERN.findall(clause)
            regs = REG_PATTERN.findall(clause) or BIN_PATTERN.findall(clause)
            cid = regs[0] if regs else ""
            pid = nids[0] if nids else ""

            for m in LOWER_COMPANY_RE.findall(clause):
                clean_c = _title_clean_company(m)
                if clean_c:
                    _try_add("COMPANY", clean_c, clause, "ai_reasoner_domain_normalizer", cid)

            for m in BN_COMPANY_RE.findall(clause):
                clean_bn_c = _title_clean_company(m)
                if clean_bn_c:
                    _try_add("COMPANY", clean_bn_c, clause, "ai_reasoner_bangla_company", cid)

            for m in CUED_PERSON_RE.findall(clause):
                clean_p = _title_clean_person(m)
                if clean_p and not any(
                    suf in clean_p.lower()
                    for suf in ("ltd", "limited", "construction", "builders", "traders", "enterprise", "logistics", "engineering")
                ):
                    is_off = any(
                        kw in clause.lower()
                        for kw in ("project director", "pd ", "tec", "chair", "xen", "executive engineer", "official", "approv")
                    )
                    _try_add("OFFICIAL" if is_off else "PERSON", clean_p, clause, "ai_reasoner_role_cue", pid)

            for m in VERB_SUBJECT_PERSON_RE.findall(clause):
                clean_p = _title_clean_person(m)
                if clean_p and not any(
                    suf in clean_p.lower()
                    for suf in ("ltd", "limited", "construction", "builders", "traders", "enterprise", "logistics", "engineering")
                ):
                    is_off = any(kw in clause.lower() for kw in ("approved", "awarded", "tec", "chair", "official", "director"))
                    _try_add("OFFICIAL" if is_off else "PERSON", clean_p, clause, "ai_reasoner_subject_clause", pid)

            for pat in (BN_CUED_PERSON_RE, BN_ROLE_FOLLOW_PERSON_RE):
                for m in pat.findall(clause):
                    clean_bn_p = m.strip()
                    if clean_bn_p:
                        is_off = any(kw in clause for kw in ("প্রকল্প পরিচালক", "কর্মকর্তা", "অনুমোদন", "চেয়ারম্যান"))
                        _try_add("OFFICIAL" if is_off else "PERSON", clean_bn_p, clause, "ai_reasoner_bangla_person", pid)

            for inf_m in INFORMAL_TENDER_RE.findall(clause):
                candidate_tid = inf_m.strip().upper()
                if len(candidate_tid) >= 4 and not any(e["value"].upper() == candidate_tid for e in merged):
                    _try_add("TENDER_CONTRACT_ID", candidate_tid, clause, "ai_reasoner_informal_id", candidate_tid)

            # Explicit NID / e-TIN / Passport with context after digit normalization
            for nid_v in NID_CONTEXT_PATTERN.findall(clause):
                _try_add("NID", nid_v, clause, "ai_reasoner_identifier", nid_v)
            for etin_v in ETIN_PATTERN.findall(clause):
                _try_add("ETIN", etin_v, clause, "ai_reasoner_identifier", etin_v)
            for pass_v in PASSPORT_PATTERN.findall(clause):
                _try_add("PASSPORT", pass_v, clause, "ai_reasoner_identifier", pass_v)

        return merged

    def _extract_semantic_relationships(
        self,
        clauses: List[str],
        entities: List[Dict[str, Any]],
        base_relationships: List[Dict[str, Any]],
        excluded_dbs: Optional[Set[str]],
    ) -> Tuple[List[Dict[str, Any]], int]:
        """Reconstruct multi-hop / arrow / Bangla / soft-clue edges while honoring registry corroboration."""
        excluded = excluded_dbs or set()
        self.pipeline._ensure_registries()

        edge_lookup: Dict[Tuple[str, str], Dict[str, Any]] = {}
        for ed in self.pipeline._kg_edges:
            if ed.get("verification_status") == "Verified fact":
                edge_lookup[(ed.get("source_node", ""), ed.get("target_node", ""))] = ed

        actor_entities = [
            e
            for e in entities
            if e.get("entity_type") in {"PERSON", "OFFICIAL", "COMPANY", "TENDER_CONTRACT_ID"}
        ]
        # Prefer longer matches first to avoid partial substring hits
        actor_entities_sorted = sorted(actor_entities, key=lambda e: len(e["value"]), reverse=True)

        merged_rels = list(base_relationships)
        seen_rel_sigs = {
            (
                r.get("source_value", "").rstrip(".").lower(),
                r.get("target_value", "").rstrip(".").lower(),
                r.get("relation_type", ""),
            )
            for r in merged_rels
        }

        soft_clues_count = 0
        last_person_actor: Optional[Dict[str, Any]] = None
        last_company_actor: Optional[Dict[str, Any]] = None

        for clause in clauses:
            low = clause.lower()
            hits: List[Tuple[int, int, Dict[str, Any]]] = []
            for ent in actor_entities_sorted:
                val_low = ent["value"].rstrip(".").lower()
                search_terms = [val_low]
                if ent.get("entity_type") == "COMPANY":
                    stem = _company_stem(ent["value"])
                    if len(stem) >= 4 and stem not in search_terms:
                        search_terms.append(stem)

                for term in search_terms:
                    if not term:
                        continue
                    start_at = 0
                    found_any = False
                    while True:
                        pos = low.find(term, start_at)
                        if pos < 0:
                            break
                        end_pos = pos + len(term)
                        if not any(not (end_pos <= h_start or pos >= h_end) for h_start, h_end, _ in hits):
                            hits.append((pos, end_pos, ent))
                            found_any = True
                        start_at = end_pos
                    if found_any:
                        break
            hits.sort(key=lambda x: x[0])
            present = [h[2] for h in hits]

            # Maintain subject context for pronoun carry-over ("his wife Fatima", "তার স্ত্রী ফাতেমা")
            for p_ent in present:
                if p_ent["entity_type"] in {"PERSON", "OFFICIAL"}:
                    last_person_actor = p_ent
                elif p_ent["entity_type"] == "COMPANY":
                    last_company_actor = p_ent

            # Pronoun carry-over when a clause connects previous person/company with a new actor
            if len(present) == 1:
                only = present[0]
                if any(kw in low for kw in ("his ", "her ", "তার ")) and last_person_actor and last_person_actor["value"] != only["value"]:
                    present = [last_person_actor, only]
                elif any(kw in low for kw in ("then ", "later ", "same day", "এরপর", "সেখান থেকে")) and last_company_actor and last_company_actor["value"] != only["value"]:
                    present = [last_company_actor, only]

            if len(present) < 2:
                # Check explicit soft clues (phone/shared address even if 2 companies were introduced earlier)
                if ADDRESS_CLUE_RE.search(clause) or PHONE_RE.search(clause):
                    comps = [e for e in actor_entities if e["entity_type"] == "COMPANY"]
                    if len(comps) >= 2:
                        present = comps[:2]
                    else:
                        continue
                else:
                    continue

            # Detect multiple sequential entities within one clause using directional verb/arrow cues
            detected_rel = "ASSOCIATED_IN_DOCUMENT"
            if ADDRESS_CLUE_RE.search(clause) or any(kw in low for kw in ("same address", "same office", "same phone", "একই ঠিকানা", "একই অফিস")):
                detected_rel = "SHARES_ADDRESS_WITH"
            else:
                for rtype, kws in RELATION_RULES:
                    if any(kw in low for kw in kws):
                        detected_rel = rtype
                        break
                if detected_rel == "ASSOCIATED_IN_DOCUMENT" and " -> " in clause and re.search(r"\b(?:BDT|USD|EUR|GBP)\s*\d+", clause, re.IGNORECASE):
                    detected_rel = "PAID_TO"

            # Generate directed hop pairs when a clause strings multiple actors sequentially
            pairs: List[Tuple[Dict[str, Any], Dict[str, Any]]] = []
            if len(present) >= 2:
                for i in range(len(present) - 1):
                    pairs.append((present[i], present[i + 1]))

            amt_m = re.search(r"\b(?:BDT|USD|EUR|GBP)\s*(\d[\d,]*(?:\.\d+)?)\b", clause, re.IGNORECASE)
            date_m = re.search(r"\b((?:19|20)\d{2}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01]))\b", clause)
            parsed_amt = self.pipeline._parse_bdt_amount(amt_m.group(1)) if amt_m else None

            for src_ent, tgt_ent in pairs:
                if src_ent["value"].rstrip(".").lower() == tgt_ent["value"].rstrip(".").lower():
                    continue

                src_nid = src_ent.get("matched_node_id")
                tgt_nid = tgt_ent.get("matched_node_id")
                matched_edge = None
                if src_nid and tgt_nid:
                    matched_edge = edge_lookup.get((src_nid, tgt_nid)) or edge_lookup.get((tgt_nid, src_nid))

                final_rel_type = matched_edge.get("edge_type", detected_rel) if matched_edge else detected_rel
                sig = (
                    src_ent["value"].rstrip(".").lower(),
                    tgt_ent["value"].rstrip(".").lower(),
                    final_rel_type,
                )
                if sig in seen_rel_sigs:
                    continue
                seen_rel_sigs.add(sig)

                if final_rel_type == "SHARES_ADDRESS_WITH":
                    soft_clues_count += 1

                db_code = ""
                if matched_edge:
                    auth = str(matched_edge.get("source_authority", "")).upper()
                    etype = str(matched_edge.get("edge_type", "")).upper()
                    if "BFIU" in auth or "IBAS" in auth or etype == "PAID_TO":
                        db_code = "BFIU_IBAS_BANK"
                    elif "RJSC" in auth or etype in {"OWNS", "CONTROLS", "DIRECTOR_OF"}:
                        db_code = "RJSC_FORM12"
                    elif "NID" in auth or "BDRIS" in auth or etype == "DECLARED_RELATION":
                        db_code = "EC_NID_BDRIS"
                    elif "MOPA" in auth or "GEMS" in auth or etype == "OFFICIAL_PARTICIPATED_IN_DECISION":
                        db_code = "MOPA_CAG_ACC"
                    elif "NBR" in auth or "DLRMS" in auth or etype == "SHARES_ADDRESS_WITH":
                        db_code = "NBR_ETIN_DLRMS"
                    else:
                        db_code = "BPPA_EGP"

                if matched_edge and db_code in excluded:
                    verif_status = "Unverified link"
                    ev_tier = "restricted_db_skipped"
                    matched_reg = ""
                elif matched_edge:
                    verif_status = "Verified fact"
                    ev_tier = "registry_verified"
                    matched_reg = db_code
                else:
                    verif_status = "Unverified link"
                    ev_tier = "extracted_unverified"
                    matched_reg = ""

                merged_rels.append(
                    {
                        "rel_id": f"REL-AI-{len(merged_rels) + 1}",
                        "source_value": src_ent["value"],
                        "source_node_id": src_nid,
                        "target_value": tgt_ent["value"],
                        "target_node_id": tgt_nid,
                        "relation_type": final_rel_type,
                        "page": 1,
                        "excerpt": clause[:240],
                        "extraction_method": "ai_reasoner_semantic_clause",
                        "verification_status": verif_status,
                        "evidence_tier": ev_tier,
                        "matched_registry": matched_reg,
                        "amount_bdt": parsed_amt if final_rel_type in {"PAID_TO", "TENDER_AWARDED_TO"} else None,
                        "event_date": date_m.group(1) if date_m else None,
                    }
                )

        return merged_rels, soft_clues_count

    def reason_and_structure(
        self,
        raw_text: str,
        title: Optional[str] = None,
        document_name: str = "Manual_Investigative_Report.txt",
        excluded_dbs: Optional[Set[str]] = None,
    ) -> Tuple[
        List[Dict[str, Any]],
        List[Dict[str, Any]],
        List[Dict[str, Any]],
        Dict[str, Any],
        Dict[str, Any],
    ]:
        """Normalize unstructured text, run local NER + semantic graph structuring, and build an organized intake."""
        self.pipeline.reset_run_telemetry()
        self.pipeline._last_ocr_engine_used = "not_applicable_manual_text"

        normalized_text, norm_stats, clauses = self.normalize_messy_text(raw_text)

        # Detect script mix on raw_text
        raw_non_space = re.sub(r"\s+", "", raw_text)
        bn_chars = len(BANGLA_CHAR_RE.findall(raw_non_space))
        latin_chars = len(re.findall(r"[A-Za-z]", raw_non_space))
        if bn_chars >= 5 and latin_chars >= 5:
            detected_lang = "mixed_bn_en"
        elif bn_chars >= 5:
            detected_lang = "bn"
        else:
            detected_lang = "en"

        pages = [
            {
                "page": 1,
                "text": normalized_text,
                "ocr_text": "",
                "ocr_applied": False,
                "ocr_confidence": None,
                "text_extraction_confidence": 1.0,
                "confidence_type": "ai_normalized_manual_text",
                "extraction_method": "ai_reasoning_text_intake",
                "ocr_lines_appended": 0,
                "line_count": len(clauses),
            }
        ]

        base_entities = self.pipeline.extract_entities_from_pages(
            pages, document_name=document_name, excluded_dbs=excluded_dbs
        )
        entities = self._augment_entities(clauses, base_entities, document_name, excluded_dbs)

        base_rels = self.pipeline.extract_relationships_from_pages(
            pages, entities, excluded_dbs=excluded_dbs
        )
        relationships, soft_clues_count = self._extract_semantic_relationships(
            clauses, entities, base_rels, excluded_dbs
        )
        norm_stats["soft_clues_flagged"] = soft_clues_count

        telemetry = self.pipeline.get_run_telemetry(pages)

        # Build organized sections & AI-structured investigative brief
        parties = [
            f"{e['value']} ({e['entity_type']} • {e['evidence_tier']})"
            for e in entities
            if e["entity_type"] in {"PERSON", "OFFICIAL", "COMPANY"}
        ]
        identifiers = [
            f"{e['entity_type']}: {e['value']} [{e['evidence_tier']}]"
            for e in entities
            if e.get("item_kind") == "matching_identifier" or e["entity_type"] in {"CONTRACT_AMOUNT", "DATE"}
        ]
        financial_flows = [
            f"{r['source_value']} -> {r['target_value']}"
            + (f" | BDT {int(r['amount_bdt']):,}" if r.get("amount_bdt") else "")
            + (f" ({r['event_date']})" if r.get("event_date") else "")
            + f" [{r['evidence_tier']}]"
            for r in relationships
            if r.get("relation_type") in {"PAID_TO", "TENDER_AWARDED_TO"}
        ]
        rel_claims = [
            f"{r['source_value']} --[{r['relation_type']}]--> {r['target_value']} [{r['evidence_tier']}]"
            for r in relationships
        ]
        verif_gaps = [
            f"{e['entity_type']} '{e['value']}' uncorroborated (pending registry/ID check)"
            for e in entities
            if e.get("evidence_tier") == "extracted_unverified"
        ][:8]

        # Infer crisp bilingual title if caller omitted it
        cids = [e["value"] for e in entities if e["entity_type"] == "TENDER_CONTRACT_ID"]
        comps = [e["value"] for e in entities if e["entity_type"] == "COMPANY"]
        inferred_subject = cids[0] if cids else (comps[0] if comps else "Field Report")
        clean_user_title = (title or "").strip()
        inferred_title_en = clean_user_title or f"AI-Structured Intake: {inferred_subject}"
        inferred_title_bn = clean_user_title or f"AI-বিন্যস্ত তদন্ত প্রতিবেদন: {inferred_subject}"

        verified_cnt = sum(1 for e in entities if e.get("evidence_tier") == "registry_verified")
        unverified_cnt = sum(1 for e in entities if e.get("evidence_tier") == "extracted_unverified")

        lines_out = [
            f"TITLE: {inferred_title_en}",
            f"PARTIES IDENTIFIED ({len(parties)}):",
            *(f"  - {p}" for p in (parties[:8] or ["None detected"])),
            f"KEY IDENTIFIERS, CONTRACTS & FIGURES ({len(identifiers)}):",
            *(f"  - {i}" for i in (identifiers[:10] or ["None detected"])),
            f"RECONSTRUCTED RELATIONSHIPS & FLOWS ({len(rel_claims)}):",
            *(f"  - {rc}" for rc in (rel_claims[:10] or ["No direct multi-entity clause detected"])),
            f"VERIFICATION BOUNDARY: {verified_cnt} registry-verified, {unverified_cnt} unverified claims awaiting corroboration.",
        ]
        structured_report_text = "\n".join(lines_out)

        # Input completeness score (0-100) for investigator transparency
        quality_score = min(
            100,
            20
            + min(30, len(parties) * 8)
            + min(25, len(identifiers) * 6)
            + min(25, len(relationships) * 8),
        )

        reasoning_steps = [
            {
                "step": 1,
                "title_en": "Script, Date & South Asian Currency Normalization",
                "title_bn": "সংখ্যা, তারিখ ও টাকা/লাখ/কোটি প্রমিতকরণ",
                "detail_en": (
                    f"Converted {norm_stats['bangla_digits_converted']} Bangla digit(s), "
                    f"{norm_stats['amounts_normalized']} currency figure(s), and "
                    f"{norm_stats['dates_normalized']} date expression(s) into canonical format."
                ),
                "detail_bn": (
                    f"{norm_stats['bangla_digits_converted']}টি বাংলা অঙ্ক, "
                    f"{norm_stats['amounts_normalized']}টি টাকার অঙ্ক এবং "
                    f"{norm_stats['dates_normalized']}টি তারিখ প্রমিত ফরম্যাটে রূপান্তর করা হয়েছে।"
                ),
            },
            {
                "step": 2,
                "title_en": "Clause Segmentation & Entity Recognition (NER + Domain)",
                "title_bn": "বাক্যাংশ বিভাজন ও এনটিটি শনাক্তকরণ (NER)",
                "detail_en": (
                    f"Segmented messy prose into {norm_stats['clauses_reconstructed']} structured clause(s); "
                    f"extracted {len(parties)} actor(s) and {len(identifiers)} identifier/amount item(s) via "
                    f"{telemetry.get('ner_model_used', 'NER')}."
                ),
                "detail_bn": (
                    f"অগোছালো লেখা থেকে {norm_stats['clauses_reconstructed']}টি সুবিন্যস্ত ধাপ, "
                    f"{len(parties)}টি পক্ষ ও {len(identifiers)}টি আইডি/অঙ্ক শনাক্ত হয়েছে।"
                ),
            },
            {
                "step": 3,
                "title_en": "Semantic Relationship & Flow Graph Reconstruction",
                "title_bn": "সম্পর্ক ও অর্থ প্রবাহের ডিরেক্টেড গ্রাফ গঠন",
                "detail_en": (
                    f"Reconstructed {len(relationships)} directed relationship(s) "
                    f"(flagged {soft_clues_count} shared-address/phone soft clue(s) with high false-positive caution)."
                ),
                "detail_bn": (
                    f"{len(relationships)}টি নির্দেশিত সম্পর্ক ও অর্থ প্রবাহ পুনর্গঠন করা হয়েছে "
                    f"(যার মধ্যে {soft_clues_count}টি প্রাথমিক ঠিকানা/ফোন সূত্র সতর্কতা হিসেবে চিহ্নিত)।"
                ),
            },
            {
                "step": 4,
                "title_en": "6-Registry Corroboration & Evidence Separation",
                "title_bn": "৬-ডেটাবেস যাচাই ও সংগৃহীত-বনাম-যাচাইকৃত পৃথকীকরণ",
                "detail_en": (
                    f"Cross-checked extracted items against authorized registries: {verified_cnt} corroborated, "
                    f"{unverified_cnt} held strictly as Extracted (Unverified) claims."
                ),
                "detail_bn": (
                    f"সক্রিয় রেজিস্ট্রির সাথে মিলিয়ে {verified_cnt}টি তথ্য যাচাইকৃত ও "
                    f"{unverified_cnt}টি অযাচাইকৃত দাবি হিসেবে আলাদা রাখা হয়েছে।"
                ),
            },
        ]

        structured_intake = {
            "inferred_title_en": inferred_title_en,
            "inferred_title_bn": inferred_title_bn,
            "detected_language": detected_lang,
            "input_quality_score": quality_score,
            "reasoning_engine_used": "NexusProof Hybrid AI Reasoner (Local BERT-NER + Semantic Graph)",
            "raw_text": raw_text,
            "normalized_text": normalized_text,
            "structured_report_text": structured_report_text,
            "normalized_summary_en": (
                f"AI organized {norm_stats['clauses_reconstructed']} messy clause(s) into {len(parties)} parties, "
                f"{len(identifiers)} identifiers/amounts, and {len(relationships)} directed links "
                f"({verified_cnt} registry-verified, {unverified_cnt} unverified)."
            ),
            "normalized_summary_bn": (
                f"অগোছালো প্রতিবেদনটি বিন্যস্ত করে {len(parties)}টি পক্ষ, {len(identifiers)}টি আইডি/অঙ্ক "
                f"এবং {len(relationships)}টি সম্পর্ক পাওয়া গেছে ({verified_cnt}টি যাচাইকৃত, {unverified_cnt}টি অযাচাইকৃত)।"
            ),
            "normalization_stats": norm_stats,
            "reasoning_steps": reasoning_steps,
            "organized_sections": {
                "parties": parties[:12],
                "identifiers": identifiers[:12],
                "financial_flows": financial_flows[:10],
                "relationship_claims": rel_claims[:12],
                "verification_gaps": verif_gaps,
            },
        }

        return pages, entities, relationships, telemetry, structured_intake
