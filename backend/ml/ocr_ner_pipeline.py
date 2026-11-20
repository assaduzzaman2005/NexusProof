"""Shared OCR, NER, Entity-Resolution, and Relationship Extraction pipeline for NexusProof."""

from difflib import SequenceMatcher
import logging
from pathlib import Path
import csv
import json
import re
from typing import Any, Dict, List, Optional, Set, Tuple
import unicodedata

import pymupdf as fitz
import joblib
import numpy as np

from backend.config import DATASET_DIR, MODELS_DIR

logger = logging.getLogger("nexusproof.ocr_ner")

ENTITY_CATEGORIES = [
    "PERSON",
    "COMPANY",
    "OFFICIAL",
    "TENDER_CONTRACT_ID",
    "CONTRACT_AMOUNT",
    "DATE",
    "PAYEE_ACCOUNT",
    "NID",
    "REG_NO",
    "BIN",
    "ETIN",
    "PASSPORT",
]

IDENTIFIER_TYPES = {
    "NID",
    "REG_NO",
    "BIN",
    "ETIN",
    "PASSPORT",
    "TENDER_CONTRACT_ID",
    "PAYEE_ACCOUNT",
}

# Deterministic high-precision forensic patterns for procurement & banking records
REGEX_PATTERNS: List[Tuple[str, re.Pattern]] = [
    (
        "TENDER_CONTRACT_ID",
        re.compile(r"\b(?:EGP-TND-\d{4}-\d{4}|CNT-\d{4}-\d{4}|ocds-bd-egp-\d{4}-\d{4}|TX-\d{4}-\d{5})\b"),
    ),
    (
        "CONTRACT_AMOUNT",
        re.compile(
            r"(?:\b(?:BDT|Tk\.?|USD|EUR|GBP)|[৳$€£])\s*[\d,০-৯]+(?:\.\d+)?(?:\s*(?:billion|million|mn|bn|crore|cr\.?|lakh|lac|thousand|কোটি|লাখ|লক্ষ|হাজার))?|\b[\d,০-৯]+(?:\.\d+)?\s*(?:(?:billion|million|mn|bn|crore|cr\.?|lakh|lac|কোটি|লাখ|লক্ষ)\s*)?(?:BDT\b|USD\b|EUR\b|GBP\b|Taka\b|টাকা)",
            re.IGNORECASE,
        ),
    ),
    (
        "DATE",
        re.compile(r"\b(?:20\d{2}|19\d{2})-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])\b"),
    ),
    (
        "PAYEE_ACCOUNT",
        re.compile(
            r"\b(?:[A-Z]{2,5}-(?:CORP|SME|TRD|GOV|DNCC|HED|BWDB|AC)-[A-Z0-9-]+|SBL-[A-Z0-9-]+|CBL-[A-Z0-9-]+|BBL-[A-Z0-9-]+|EBL-[A-Z0-9-]+|DBBL-[A-Z0-9-]+|IBBL-[A-Z0-9-]+|PBL-[A-Z0-9-]+)\b"
        ),
    ),
]

NID_CONTEXT_PATTERN = re.compile(
    r"(?:NID|National\s*ID|এনআইডি|জাতীয়\s*পরিচয়পত্র)[:#\s-]*((?:19|20)\d{8}(?:\d{7})?|\d{10}|\d{13}|\d{17})\b",
    re.IGNORECASE,
)
NID_PATTERN = re.compile(r"(?<!-)\b(?:19|20)\d{8}(?:\d{7})?\b(?!-)")
REG_PATTERN = re.compile(r"\b(?:C-\d{5,6}/\d{4}|TRAD/[A-Z]+/\d+/\d{4})\b")
BIN_PATTERN = re.compile(r"\b\d{9}-\d{4}\b")
ETIN_PATTERN = re.compile(
    r"(?:e-?TIN|TIN|করদাতা\s*শনাক্তকরণ\s*নম্বর|টিন)[:#\s-]*(\d{12})\b",
    re.IGNORECASE,
)
PASSPORT_PATTERN = re.compile(
    r"(?:Passport(?:\s*No\.?)?|পাসপোর্ট(?:\s*নং)?)[:#\s-]*([A-Z]{1,2}\d{7,8})\b",
    re.IGNORECASE,
)
COMPANY_SUFFIX_PATTERN = re.compile(
    r"\b([A-Z][A-Za-z.&'\-]*(?:\s+[A-Za-z.&'\-]+){0,5}\s+(?:Ltd\.?|Limited|PLC|Traders|Construction|Logistics|Engineering|Suppliers|Consultancy|Holdings|Enterprise|Sub-Contracting))"
)
OFFICIAL_TITLE_PATTERN = re.compile(
    r"\b((?:Engr\.|Dr\.|Md\.|Mr\.|Ms\.)(?:\s+(?:Md\.|[A-Z][A-Za-z\-]+)){1,5})"
)
BANGLA_CHAR_RE = re.compile(r"[\u0980-\u09FF]")

PUBLIC_AGENCY_KEYWORDS = (
    "local government engineering",
    "health engineering",
    "public works department",
    "water development board",
    "roads and highways",
    "city corporation",
    "ministry of",
    "directorate",
    "অধিদপ্তর",
    "মন্ত্রণালয়",
    "সিটি কর্পোরেশন",
)
CORP_SUFFIX_HINTS = (
    "ltd",
    "limited",
    "plc",
    "traders",
    "builders",
    "consultancy",
    "enterprise",
    "logistics",
    "লিঃ",
    "লিমিটেড",
)

NOISE_ENTITY_PHRASES = {
    "nid on scan",
    "proprietor nid",
    "proprietor nid on scan",
    "ocr extracted",
    "ocr confidence",
    "extracted text",
    "procurement method",
    "builders ltd",
    "construction ltd",
    "engineering ltd",
    "equipment & traders",
    "consultancy ltd",
    "traders ltd",
    "ও টিইসি",
    "টিইসি",
    "ও",
    "এবং",
    "সভাপতি",
    "তত্ত্বাবধায়ক প্রকৌশলী",
    "সি কনস্ট্রাকশন লিমিটেড",
}


def normalize_unicode_text(raw: str) -> str:
    """Normalize text (NFC), strip invisible/spurious CJK OCR noise, and collapse doubled combining marks across scripts."""
    if not raw:
        return ""
    s = unicodedata.normalize("NFC", str(raw))
    s = s.replace("\u200b", "").replace("\ufeff", "").replace("\u00ad", "")
    s = s.replace("（", "(").replace("）", ")").replace("：", ":")
    # Strip spurious CJK OCR hallucinations on noisy low-res table scans
    s = re.sub(r"[\u3000-\u303F\u4E00-\u9FFF]+", " ", s)
    # Collapse consecutive identical Unicode marks (e.g. 'াা' -> 'া', 'ঃঃ' -> 'ঃ', 'িি' -> 'ি')
    out: List[str] = []
    prev_ch = ""
    prev_is_mark = False
    for ch in s:
        cat = unicodedata.category(ch)
        is_mark = bool(cat and cat[0] == "M")
        if is_mark and prev_is_mark and ch == prev_ch:
            continue
        out.append(ch)
        prev_ch = ch
        prev_is_mark = is_mark
    return "".join(out)


def sanitize_unicode_entity(raw: str) -> str:
    """Normalize text (NFC) and reject broken leading/token combining-mark fragments or truncated parens across any script."""
    if not raw:
        return ""
    s = normalize_unicode_text(raw)
    s = re.sub(r"\s+", " ", s).strip(" ,;:|()[]{}<>\"'—–-")
    # Strip trailing unmatched opening parenthetical tags such as 'ABC Construction Ltd. (CBL-2002'
    if s.count("(") > s.count(")"):
        s = re.sub(r"\s*\([^)]*$", "", s).strip(" ,;:|()[]{}<>\"'—–-")
    s = re.sub(r"\s*[\(\[]+$", "", s).strip(" ,;:|()[]{}<>\"'—–-")
    low_s = s.lower()
    if len(s) < 3 or low_s in NOISE_ENTITY_PHRASES or low_s.startswith(("rtgs to ", "beftn to ", "via ")):
        return ""
    # Reject ASCII-only entity fragments starting with a lowercase slice like 'fiqul Islam' or 'hbubur Rahman'
    if s[0].isascii() and s[0].islower() and not BANGLA_CHAR_RE.search(s):
        return ""
    # Reject any string starting with a non-spacing/spacing combining mark (e.g. 'িং ...', Devanagari matra, Arabic harakat)
    if unicodedata.category(s[0]) in {"Mn", "Mc", "Me", "Cf"}:
        return ""
    for tok in s.split():
        clean_tok = tok.strip("()[]{}.,;:-'\"")
        if clean_tok and unicodedata.category(clean_tok[0]) in {"Mn", "Mc", "Me", "Cf"}:
            return ""
    letter_count = sum(1 for ch in s if unicodedata.category(ch).startswith("L"))
    if letter_count < 3:
        return ""
    return s


def snap_excerpt_to_word_boundaries(text: str, start: int, end: int, max_len: int = 220) -> str:
    """Slice an excerpt window aligned cleanly to whitespace boundaries so words/combining marks are never cut in half."""
    if not text:
        return ""
    s = max(0, min(start, len(text)))
    e = max(s, min(end, len(text)))
    # Advance start past any partial mid-word slice (except if already at word start)
    while s > 0 and not text[s - 1].isspace() and s < e:
        s += 1
    # Extend end to the end of the current word, or trim cleanly if needed
    while e < len(text) and not text[e].isspace() and (e - s) < max_len + 24:
        e += 1
    snippet = re.sub(r"\s+", " ", text[s:e]).strip(" ,.;:|")
    if len(snippet) > max_len:
        cut = snippet[:max_len].rsplit(" ", 1)[0]
        snippet = cut.strip(" ,.;:|") if len(cut) >= 40 else snippet[:max_len].strip(" ,.;:|")
    # Strip any stray leading combining mark if line started malformed
    while snippet and unicodedata.category(snippet[0]) in {"Mn", "Mc", "Me", "Cf"}:
        snippet = snippet[1:].lstrip()
    return snippet


def snap_span_to_unicode_words(text: str, start: int, end: int) -> str:
    """Expand character offsets outward so NER spans never slice inside words or combining clusters."""
    if not text or start < 0 or end <= start or end > len(text):
        return text[max(0, start) : min(len(text), end)]

    def _is_word_ch(ch: str) -> bool:
        cat = unicodedata.category(ch)
        return bool(cat and cat[0] in {"L", "M", "N"}) or ch in {"'", "-", "\u200d", "\u200c"}

    while start > 0 and (
        _is_word_ch(text[start - 1])
        or (text[start - 1] == "." and start >= 2 and _is_word_ch(text[start - 2]))
    ):
        start -= 1
    while end < len(text) and _is_word_ch(text[end]):
        end += 1
    return text[start:end]

RELATION_KEYWORDS: List[Tuple[str, Tuple[str, ...]]] = [
    ("PAID_TO", ("paid", "transferred", "transfer", "rtgs", "beftn", "ibas", "remitted", "টাকা", "স্থানান্তর", "প্রদান")),
    ("OFFICIAL_PARTICIPATED_IN_DECISION", ("approved", "evaluated", "tec", "chair", "committee", "signed", "অনুমোদন", "মূল্যায়ন")),
    ("TENDER_AWARDED_TO", ("awarded", "winner", "tender", "noa", "contract", "কার্যাদেশ", "দরপত্র", "চুক্তি")),
    ("OWNS", ("owns", "owner", "shareholder", "director", "proprietor", "controls", "মালিক", "পরিচালক", "শেয়ার")),
    ("DECLARED_RELATION", ("spouse", "wife", "husband", "brother", "sister", "father", "son", "relative", "স্ত্রী", "ভাই", "আত্মীয়")),
    ("SUBCONTRACTED_TO", ("subcontract", "sub-contract", "subcontractor", "সাবকন্ট্রাক্ট")),
]


def compute_char_ngram_cosine(a: str, b: str, n: int = 3) -> float:
    """Compute character n-gram cosine similarity without external vectorizers."""
    sa = re.sub(r"\s+", " ", a.lower().strip())
    sb = re.sub(r"\s+", " ", b.lower().strip())
    if not sa or not sb:
        return 0.0
    if len(sa) < n or len(sb) < n:
        return round(SequenceMatcher(None, sa, sb).ratio(), 4)

    def _grams(s: str) -> Dict[str, int]:
        counts: Dict[str, int] = {}
        padded = f" {s} "
        for i in range(len(padded) - n + 1):
            g = padded[i : i + n]
            counts[g] = counts.get(g, 0) + 1
        return counts

    ga, gb = _grams(sa), _grams(sb)
    dot = sum(ga[k] * gb.get(k, 0) for k in ga)
    norm_a = sum(v * v for v in ga.values()) ** 0.5
    norm_b = sum(v * v for v in gb.values()) ** 0.5
    if norm_a == 0 or norm_b == 0:
        return 0.0
    return round(dot / (norm_a * norm_b), 4)


def compute_token_jaccard(a: str, b: str) -> float:
    """Compute normalized token Jaccard overlap for addresses and affiliations."""
    ta = set(re.findall(r"[a-z0-9]+", a.lower()))
    tb = set(re.findall(r"[a-z0-9]+", b.lower()))
    if not ta or not tb:
        return 0.0
    return round(len(ta & tb) / len(ta | tb), 4)


def build_pair_features(
    name_a: str,
    name_b: str,
    id_a: str = "",
    id_b: str = "",
    addr_a: str = "",
    addr_b: str = "",
    aux_a: str = "",
    aux_b: str = "",
) -> List[float]:
    """Compute deterministic pairwise feature vector for entity-resolution scoring."""
    clean_id_a = re.sub(r"[^A-Za-z0-9]", "", id_a or "").upper()
    clean_id_b = re.sub(r"[^A-Za-z0-9]", "", id_b or "").upper()
    invalid_ids = {"", "UNVERIFIEDOCRMISSING", "UNVERIFIED", "NONE", "NA"}
    has_valid_id = 1.0 if (clean_id_a not in invalid_ids and clean_id_b not in invalid_ids) else 0.0
    exact_id_match = 1.0 if (has_valid_id and clean_id_a == clean_id_b) else 0.0

    seq_sim = round(SequenceMatcher(None, (name_a or "").lower().strip(), (name_b or "").lower().strip()).ratio(), 4)
    ngram_cos = compute_char_ngram_cosine(name_a or "", name_b or "")
    addr_jaccard = compute_token_jaccard(addr_a or "", addr_b or "")
    aux_sim = round(SequenceMatcher(None, (aux_a or "").lower().strip(), (aux_b or "").lower().strip()).ratio(), 4)
    return [exact_id_match, has_valid_id, seq_sim, ngram_cos, addr_jaccard, aux_sim]


class NexusProofOcrNerPipeline:
    """Unified OCR (RapidOCR + PyMuPDF), NER (dslim/bert-base-NER + sklearn), and Relationship Extractor."""

    ENTITY_RESOLUTION_THRESHOLD = 0.72

    def __init__(self, models_dir: Path = MODELS_DIR, dataset_dir: Path = DATASET_DIR):
        self.models_dir = Path(models_dir)
        self.dataset_dir = Path(dataset_dir)
        self._rapidocr = None
        self._ocr_init_failed = False
        self._ner_pipe = None
        self._ner_initialized = False
        self._ner_backend_name = "uninitialized"
        self._ner_fallback_occurred = False
        self._ner_fallback_reason = ""
        self._domain_extractor = None
        self._entity_matcher = None
        self._registries_loaded = False

        # Full 6-registry verification indices
        self._registry_persons: List[Dict[str, str]] = []
        self._registry_companies: List[Dict[str, str]] = []
        self._registry_officials: Dict[str, Dict[str, str]] = {}
        self._registry_bppa: List[Dict[str, str]] = []
        self._registry_nbr: List[Dict[str, str]] = []
        self._registry_bfiu: List[Dict[str, str]] = []
        self._kg_nodes: List[Dict[str, Any]] = []
        self._kg_edges: List[Dict[str, Any]] = []

        # Per-run telemetry state
        self._last_run_warnings: List[Dict[str, str]] = []
        self._last_ocr_engine_used: str = "not_needed_digital_text"

    def reset_run_telemetry(self) -> None:
        self._last_run_warnings = []
        self._last_ocr_engine_used = "not_needed_digital_text"

    def _record_warning(self, stage: str, error: Exception | str, fallback: str) -> None:
        msg = str(error)
        logger.warning("[NexusProof Pipeline] stage=%s fallback=%s error=%s", stage, fallback, msg)
        self._last_run_warnings.append(
            {
                "stage": stage,
                "error": msg[:240],
                "fallback": fallback,
            }
        )

    def _ensure_ocr(self) -> bool:
        if self._rapidocr is not None:
            return True
        if self._ocr_init_failed:
            return False
        try:
            from rapidocr_onnxruntime import RapidOCR

            self._rapidocr = RapidOCR()
            return True
        except Exception as exc:
            self._ocr_init_failed = True
            self._record_warning("ocr_init", exc, "pymupdf_embedded_text_only")
            return False

    def _ensure_ner(self) -> None:
        if self._ner_initialized:
            return
        self._ner_initialized = True
        local_bert_dir = self.models_dir / "bert-base-ner"
        if local_bert_dir.exists() and (local_bert_dir / "config.json").exists():
            try:
                from transformers import AutoModelForTokenClassification, AutoTokenizer, pipeline

                tok = AutoTokenizer.from_pretrained(str(local_bert_dir))
                mdl = AutoModelForTokenClassification.from_pretrained(str(local_bert_dir))
                self._ner_pipe = pipeline(
                    "ner",
                    model=mdl,
                    tokenizer=tok,
                    aggregation_strategy="simple",
                    device=-1,
                )
                self._ner_backend_name = "dslim/bert-base-NER (local)"
                self._ner_fallback_occurred = False
                self._ner_fallback_reason = ""
                return
            except Exception as exc:
                self._ner_fallback_reason = f"Local BERT load failed: {exc}"
                self._record_warning("ner_load_bert", exc, "spacy_or_regex_fallback")
        else:
            self._ner_fallback_reason = "Local bert-base-ner weights directory not found."

        try:
            import spacy

            self._ner_pipe = spacy.load("en_core_web_sm")
            self._ner_backend_name = "spacy:en_core_web_sm (fallback)"
            self._ner_fallback_occurred = True
            if not self._ner_fallback_reason:
                self._ner_fallback_reason = "Fell back to spaCy en_core_web_sm."
        except Exception as exc:
            self._ner_pipe = None
            self._ner_backend_name = "regex_and_domain_classifier (fallback)"
            self._ner_fallback_occurred = True
            self._ner_fallback_reason = f"BERT and spaCy unavailable ({exc}); using regex & trained classifier."
            self._record_warning("ner_load_spacy", exc, "regex_and_domain_classifier")

    def _ensure_trained_models(self) -> None:
        ext_path = self.models_dir / "entity_extractor.joblib"
        if self._domain_extractor is None and ext_path.exists():
            try:
                self._domain_extractor = joblib.load(ext_path)
            except Exception as exc:
                self._record_warning("load_domain_extractor", exc, "heuristic_only")
        mat_path = self.models_dir / "entity_matcher.joblib"
        if self._entity_matcher is None and mat_path.exists():
            try:
                self._entity_matcher = joblib.load(mat_path)
            except Exception as exc:
                self._record_warning("load_entity_matcher", exc, "sequence_matcher_only")

    def reload_registries(self) -> None:
        """Hot-reload merged mirror + live API registry indices after incremental sync."""
        self._registries_loaded = False
        self._registry_officials = {}
        self._ensure_registries()

    def _ensure_registries(self) -> None:
        if self._registries_loaded:
            return
        self._registries_loaded = True

        def _load_source(db_key: str, csv_name: str) -> List[Dict[str, str]]:
            try:
                from backend.connectors import connector_hub

                conn = connector_hub.get_connector(db_key)
                if conn is not None:
                    return list(conn.load_mirror_rows())
            except Exception as exc:
                self._record_warning(f"load_connector_{db_key}", exc, "csv_mirror_fallback")

            p = self.dataset_dir / csv_name
            if not p.exists():
                return []
            try:
                with open(p, "r", encoding="utf-8-sig", newline="") as f:
                    return list(csv.DictReader(f))
            except Exception as exc:
                self._record_warning(f"load_registry_{csv_name}", exc, "empty_registry_slice")
                return []

        self._registry_bppa = _load_source("bppa_tenders", "01_bppa_egp_tenders_contracts.csv")
        self._registry_companies = _load_source("rjsc_corporate", "02_rjsc_corporate_registry_form12.csv")
        self._registry_persons = _load_source("ec_nid_bdris", "03_ec_nid_dip_passport_bdris_registry.csv")
        self._registry_nbr = _load_source("nbr_dlrms", "04_nbr_etin_bin_land_dlrms_records.csv")
        self._registry_bfiu = _load_source("bfiu_transactions", "05_bfiu_ibas_bank_nominee_transactions.csv")
        for row in _load_source("mopa_oversight", "06_mopa_gems_cag_acc_oversight.csv"):
            oid = row.get("official_person_id")
            if oid:
                self._registry_officials[oid] = row

        kg_path = self.dataset_dir / "nexusproof_knowledge_graph.json"
        if kg_path.exists():
            try:
                kg = json.loads(kg_path.read_text(encoding="utf-8"))
                self._kg_nodes = list(kg.get("nodes", []))
                self._kg_edges = list(kg.get("edges", []))
            except Exception as exc:
                self._record_warning("load_kg_edges", exc, "no_kg_edge_corroboration")

    @staticmethod
    def _merge_embedded_and_ocr(embedded_text: str, ocr_lines: List[str]) -> Tuple[str, int]:
        """Keep embedded Unicode text primary (preserving Bangla conjuncts) and append missing OCR lines."""
        if not embedded_text and not ocr_lines:
            return "", 0
        if not embedded_text:
            return "\n".join(ocr_lines), len(ocr_lines)
        if not ocr_lines:
            return embedded_text, 0

        norm_embedded_full = re.sub(r"\s+", " ", embedded_text.lower()).strip()
        embedded_lines = [
            re.sub(r"\s+", " ", ln.lower()).strip()
            for ln in embedded_text.splitlines()
            if ln.strip()
        ]

        missing_lines: List[str] = []
        for raw_line in ocr_lines:
            clean_ln = raw_line.strip()
            if len(clean_ln) < 4:
                continue
            norm_ln = re.sub(r"\s+", " ", clean_ln.lower()).strip()
            if norm_ln in norm_embedded_full:
                continue
            if any(SequenceMatcher(None, norm_ln, eln).ratio() >= 0.78 for eln in embedded_lines):
                continue
            missing_lines.append(clean_ln)

        if not missing_lines:
            return embedded_text, 0
        combined = f"{embedded_text}\n\n[OCR-Appended Image Text]\n" + "\n".join(missing_lines)
        return combined, len(missing_lines)

    def extract_text_from_pdf(
        self,
        pdf_path: Path,
        page_numbers: Optional[List[int]] = None,
        force_ocr: bool = False,
    ) -> List[Dict[str, Any]]:
        """Run lazy RapidOCR PP-OCRv4 + PyMuPDF text-layer extraction with separated confidence fields."""
        doc = fitz.open(str(pdf_path))
        pages_out: List[Dict[str, Any]] = []
        target_indices = (
            [p - 1 for p in page_numbers if 1 <= p <= len(doc)]
            if page_numbers
            else list(range(len(doc)))
        )

        any_ocr_ran = False
        try:
            for idx in target_indices:
                page = doc[idx]
                embedded_text = normalize_unicode_text(page.get_text("text") or "").strip()
                has_images = len(page.get_images(full=True)) > 0

                # Lazy OCR: only initialize and invoke RapidOCR when text layer is sparse, page has embedded images, or forced
                needs_ocr = (len(embedded_text) < 250) or has_images or force_ocr

                ocr_lines: List[str] = []
                confs: List[float] = []
                ocr_applied = False

                if needs_ocr and self._ensure_ocr():
                    ocr_applied = True
                    any_ocr_ran = True
                    try:
                        pix = page.get_pixmap(dpi=160)
                        img_bytes = pix.tobytes("png")
                        ocr_res, _ = self._rapidocr(img_bytes)
                        if ocr_res:
                            for item in ocr_res:
                                txt = normalize_unicode_text(item[1]).strip()
                                score = float(item[2])
                                if txt:
                                    ocr_lines.append(txt)
                                    confs.append(score)
                    except Exception as exc:
                        self._record_warning(f"pdf_ocr_page_{idx + 1}", exc, "embedded_text_only")

                ocr_text = "\n".join(ocr_lines)
                combined_text, appended_count = self._merge_embedded_and_ocr(embedded_text, ocr_lines)

                true_ocr_conf: Optional[float] = (
                    round(float(np.mean(confs)), 4)
                    if (ocr_applied and confs)
                    else (0.0 if ocr_applied else None)
                )
                text_layer_conf: Optional[float] = 1.0 if embedded_text else None

                if embedded_text and ocr_applied and ocr_lines:
                    extraction_method = "hybrid_pymupdf_and_rapidocr"
                    confidence_type = "hybrid_digital_and_ocr"
                elif ocr_applied and ocr_lines:
                    extraction_method = "rapidocr_ppocr_onnx"
                    confidence_type = "true_ocr"
                elif embedded_text:
                    extraction_method = "pymupdf_text_layer"
                    confidence_type = "embedded_digital_text"
                else:
                    extraction_method = "rapidocr_ppocr_onnx" if ocr_applied else "pymupdf_text_layer"
                    confidence_type = "true_ocr" if ocr_applied else "embedded_digital_text"

                pages_out.append(
                    {
                        "page": idx + 1,
                        "text": combined_text,
                        "ocr_text": ocr_text,
                        "ocr_applied": ocr_applied,
                        "ocr_confidence": true_ocr_conf,
                        "text_extraction_confidence": text_layer_conf,
                        "confidence_type": confidence_type,
                        "extraction_method": extraction_method,
                        "embedded_chars": len(embedded_text),
                        "ocr_chars": len(ocr_text),
                        "ocr_lines_appended": appended_count,
                        "line_count": len(combined_text.splitlines()),
                    }
                )
        finally:
            doc.close()

        self._last_ocr_engine_used = (
            "rapidocr_ppocr_onnx" if any_ocr_ran else "not_needed_digital_text"
        )
        return pages_out

    def extract_text_from_image(self, image_path: Path) -> List[Dict[str, Any]]:
        """Run RapidOCR on a single uploaded image file (PNG/JPG)."""
        lines: List[str] = []
        confs: List[float] = []
        ocr_applied = False
        if self._ensure_ocr():
            ocr_applied = True
            try:
                ocr_res, _ = self._rapidocr(str(image_path))
                if ocr_res:
                    for item in ocr_res:
                        txt = normalize_unicode_text(item[1]).strip()
                        score = float(item[2])
                        if txt:
                            lines.append(txt)
                            confs.append(score)
                self._last_ocr_engine_used = "rapidocr_ppocr_onnx"
            except Exception as exc:
                self._record_warning("image_ocr", exc, "empty_ocr_text")
                self._last_ocr_engine_used = "ocr_error"
        else:
            self._last_ocr_engine_used = "unavailable"

        return [
            {
                "page": 1,
                "text": "\n".join(lines),
                "ocr_text": "\n".join(lines),
                "ocr_applied": ocr_applied,
                "ocr_confidence": round(float(np.mean(confs)), 4) if confs else 0.0,
                "text_extraction_confidence": None,
                "confidence_type": "true_ocr",
                "extraction_method": "rapidocr_ppocr_onnx",
                "embedded_chars": 0,
                "ocr_chars": sum(len(x) for x in lines),
                "ocr_lines_appended": len(lines),
                "line_count": len(lines),
            }
        ]

    def extract_entities_from_pages(
        self,
        pages: List[Dict[str, Any]],
        document_name: str,
        excluded_dbs: Optional[Set[str]] = None,
    ) -> List[Dict[str, Any]]:
        """Extract structured forensic entities & matching identifiers with strict evidence-tier separation."""
        self._ensure_ner()
        self._ensure_trained_models()
        self._ensure_registries()

        excluded = {d.strip().upper() for d in (excluded_dbs or set()) if d.strip()}
        extracted: List[Dict[str, Any]] = []
        seen_keys = set()
        current_doc_context = ""

        def _add_entity(
            entity_type: str,
            value: str,
            page_num: int,
            excerpt: str,
            confidence: float,
            method: str,
            detected_id: str = "",
        ) -> None:
            raw_clean_ex = normalize_unicode_text(excerpt)
            clean_excerpt = snap_excerpt_to_word_boundaries(raw_clean_ex, 0, len(raw_clean_ex), max_len=220)
            if entity_type in {"PERSON", "OFFICIAL", "COMPANY", "GOVERNMENT_AGENCY"}:
                clean_val = sanitize_unicode_entity(value)
                if not clean_val:
                    return
                if entity_type == "COMPANY":
                    val_low_c = clean_val.lower()
                    if any(kw in val_low_c for kw in PUBLIC_AGENCY_KEYWORDS) and not any(
                        val_low_c.endswith(suf) or f" {suf}" in val_low_c for suf in CORP_SUFFIX_HINTS
                    ):
                        entity_type = "GOVERNMENT_AGENCY"
                if entity_type in {"PERSON", "OFFICIAL"} and any(
                    tok in clean_val.lower()
                    for tok in (
                        "লিঃ",
                        "লিমিটেড",
                        "বিল্ডার্স",
                        "কনস্ট্রাকশন",
                        "ইঞ্জিনিয়ারিং",
                        "ইঞ্জিনিয়ারিং",
                        "কনসালট্যান্সি",
                        "ট্রেডার্স",
                        "হোল্ডিংস",
                        "টিইসি",
                        "প্রকৌশলী",
                        "সভাপতি",
                        "কর্মকর্তা",
                    )
                ):
                    return
                if entity_type in {"PERSON", "OFFICIAL"} and (
                    clean_val.startswith(("ও ", "এবং ", "বা "))
                    or (len(clean_val.split()) < 2 and len(clean_val) < 10)
                ):
                    return
            else:
                clean_val = re.sub(r"\s+", " ", normalize_unicode_text(value)).strip(" ,.;:|")
                if len(clean_val) < 3:
                    return

            if (
                method == "dslim/bert-base-NER"
                and entity_type in {"PERSON", "OFFICIAL", "COMPANY"}
                and len(clean_val.split()) == 1
            ):
                tok = clean_val.lower()
                if any(
                    ex.get("page") == page_num
                    and ex.get("entity_type") in {"PERSON", "OFFICIAL", "COMPANY"}
                    and len(ex["value"].split()) >= 2
                    and tok in {w.strip(".,").lower() for w in ex["value"].split()}
                    for ex in extracted
                ):
                    return

            if entity_type in {"PERSON", "OFFICIAL", "COMPANY", "GOVERNMENT_AGENCY"}:
                compat_types = (
                    {"PERSON", "OFFICIAL"}
                    if entity_type in {"PERSON", "OFFICIAL"}
                    else {"COMPANY", "GOVERNMENT_AGENCY"}
                )
                norm_low = clean_val.rstrip(".").lower()
                for ex in list(extracted):
                    if ex.get("page") == page_num and ex.get("entity_type") in compat_types:
                        ex_low = ex["value"].rstrip(".").lower()
                        if norm_low in ex_low and len(ex_low) > len(norm_low):
                            return
                        if (
                            ex_low in norm_low
                            and len(norm_low) > len(ex_low)
                            and ex.get("evidence_tier") != "registry_verified"
                        ):
                            extracted.remove(ex)

            dedup_key = (entity_type, clean_val.lower())
            if dedup_key in seen_keys:
                return
            seen_keys.add(dedup_key)

            resolution = self.resolve_against_registry(
                entity_type=entity_type,
                value=clean_val,
                detected_id=detected_id,
                context_text=clean_excerpt,
                excluded_dbs=excluded,
                doc_context=current_doc_context,
            )
            extracted.append(
                {
                    "entity_type": entity_type,
                    "item_kind": "matching_identifier" if entity_type in IDENTIFIER_TYPES else "entity",
                    "value": clean_val,
                    "page": page_num,
                    "document_reference": f"{document_name}#page={page_num}",
                    "text_excerpt": clean_excerpt,
                    "confidence": round(float(confidence), 4),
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

        seen_ner_chunks: Set[str] = set()
        bert_chunks_executed = 0
        MAX_BERT_CHUNKS_PER_DOC = 24
        seen_lines: Set[str] = set()
        seen_page_hashes: Set[int] = set()

        for pinfo in pages:
            page_num = pinfo["page"]
            text = normalize_unicode_text(pinfo.get("text", ""))
            ph = hash(text)
            if ph in seen_page_hashes:
                continue
            seen_page_hashes.add(ph)

            current_doc_context = text[:4000]
            lines = [ln.strip() for ln in text.splitlines() if ln.strip()]

            # 0. Multi-line wrapped company & official entities across cell boundaries (PDF/OCR only)
            if pinfo.get("confidence_type") != "structured_parse":
                soft_text = re.sub(r"\s*\n\s*", " ", text)
                for comp_match in COMPANY_SUFFIX_PATTERN.findall(soft_text):
                    idx_pos = soft_text.find(comp_match)
                    local_win = snap_excerpt_to_word_boundaries(
                        soft_text, idx_pos - 60, idx_pos + len(comp_match) + 120, max_len=220
                    )
                    local_regs = REG_PATTERN.findall(local_win) or BIN_PATTERN.findall(local_win)
                    _add_entity(
                        entity_type="COMPANY",
                        value=comp_match,
                        page_num=page_num,
                        excerpt=local_win,
                        confidence=0.93,
                        method="domain_pattern_ner",
                        detected_id=local_regs[0] if local_regs else "",
                    )

                for off_match in OFFICIAL_TITLE_PATTERN.findall(soft_text):
                    if len(off_match.split()) < 3 and off_match.endswith(("Md.", "Dr.", "Engr.")):
                        continue
                    idx_pos = soft_text.find(off_match)
                    local_win = snap_excerpt_to_word_boundaries(
                        soft_text, idx_pos - 80, idx_pos + len(off_match) + 140, max_len=220
                    )
                    local_nids = NID_CONTEXT_PATTERN.findall(local_win) or NID_PATTERN.findall(local_win)
                    is_official_ctx = any(
                        kw in local_win.lower()
                        for kw in ("tec", "chair", "official", "gems", "approv", "procuring")
                    )
                    _add_entity(
                        entity_type="OFFICIAL" if is_official_ctx else "PERSON",
                        value=off_match,
                        page_num=page_num,
                        excerpt=local_win,
                        confidence=0.93,
                        method="domain_pattern_ner",
                        detected_id=local_nids[0] if local_nids else "",
                    )

            # 1. Deterministic forensic regex patterns & explicit Matching Identifiers across unique lines
            for line_idx, line in enumerate(lines):
                if len(pages) > 5 and line in seen_lines:
                    continue
                seen_lines.add(line)
                context_window = " | ".join(lines[max(0, line_idx - 1) : min(len(lines), line_idx + 2)])
                line_nids = NID_CONTEXT_PATTERN.findall(line) or NID_PATTERN.findall(line) or NID_PATTERN.findall(context_window)
                line_nid = line_nids[0] if line_nids else ""
                line_regs = REG_PATTERN.findall(line) or REG_PATTERN.findall(context_window)
                line_reg = line_regs[0] if line_regs else ""

                for etype, pat in REGEX_PATTERNS:
                    for match in pat.findall(line):
                        _add_entity(
                            entity_type=etype,
                            value=match,
                            page_num=page_num,
                            excerpt=line,
                            confidence=0.97,
                            method="regex_pattern_extractor",
                        )

                # Explicit matching identifiers (NID, REG_NO, BIN, ETIN, PASSPORT)
                for nid_val in (NID_CONTEXT_PATTERN.findall(line) or NID_PATTERN.findall(line)):
                    _add_entity(
                        entity_type="NID",
                        value=nid_val,
                        page_num=page_num,
                        excerpt=line,
                        confidence=0.96,
                        method="identifier_pattern_extractor",
                        detected_id=nid_val,
                    )
                for reg_val in REG_PATTERN.findall(line):
                    _add_entity(
                        entity_type="REG_NO",
                        value=reg_val,
                        page_num=page_num,
                        excerpt=line,
                        confidence=0.96,
                        method="identifier_pattern_extractor",
                        detected_id=reg_val,
                    )
                for bin_val in BIN_PATTERN.findall(line):
                    _add_entity(
                        entity_type="BIN",
                        value=bin_val,
                        page_num=page_num,
                        excerpt=line,
                        confidence=0.96,
                        method="identifier_pattern_extractor",
                        detected_id=bin_val,
                    )
                for etin_val in ETIN_PATTERN.findall(line):
                    _add_entity(
                        entity_type="ETIN",
                        value=etin_val,
                        page_num=page_num,
                        excerpt=line,
                        confidence=0.95,
                        method="identifier_pattern_extractor",
                        detected_id=etin_val,
                    )
                for pass_val in PASSPORT_PATTERN.findall(line):
                    _add_entity(
                        entity_type="PASSPORT",
                        value=pass_val,
                        page_num=page_num,
                        excerpt=line,
                        confidence=0.95,
                        method="identifier_pattern_extractor",
                        detected_id=pass_val,
                    )

                for comp_match in COMPANY_SUFFIX_PATTERN.findall(line):
                    _add_entity(
                        entity_type="COMPANY",
                        value=comp_match,
                        page_num=page_num,
                        excerpt=line,
                        confidence=0.92,
                        method="domain_pattern_ner",
                        detected_id=line_reg,
                    )

                for off_match in OFFICIAL_TITLE_PATTERN.findall(line):
                    if len(off_match.split()) < 3 and off_match.endswith(("Md.", "Dr.", "Engr.")):
                        continue
                    is_official_ctx = any(
                        kw in context_window.lower()
                        for kw in ("tec", "chair", "official", "gems", "approv", "procuring")
                    )
                    etype = "OFFICIAL" if is_official_ctx else "PERSON"
                    _add_entity(
                        entity_type=etype,
                        value=off_match,
                        page_num=page_num,
                        excerpt=line,
                        confidence=0.91,
                        method="domain_pattern_ner",
                        detected_id=line_nid,
                    )

            # 2. HuggingFace dslim/bert-base-NER (or SpaCy fallback) token classification on unique narrative chunks
            is_tabular_chunk = pinfo.get("confidence_type") == "structured_parse" and len(pages) > 8
            if self._ner_pipe is not None and not is_tabular_chunk and bert_chunks_executed < MAX_BERT_CHUNKS_PER_DOC:
                try:
                    if hasattr(self._ner_pipe, "task") and self._ner_pipe.task == "ner":
                        for start in range(0, len(text), 1400):
                            if bert_chunks_executed >= MAX_BERT_CHUNKS_PER_DOC:
                                break
                            chunk = text[start : start + 1400]
                            if chunk in seen_ner_chunks:
                                continue
                            seen_ner_chunks.add(chunk)
                            bert_chunks_executed += 1
                            preds = self._ner_pipe(chunk)
                            for ent in preds:
                                group = ent.get("entity_group", "")
                                s_idx = ent.get("start")
                                e_idx = ent.get("end")
                                raw_word = (
                                    snap_span_to_unicode_words(chunk, int(s_idx), int(e_idx))
                                    if isinstance(s_idx, (int, float)) and isinstance(e_idx, (int, float))
                                    else str(ent.get("word", "")).replace("##", "").strip()
                                )
                                word = sanitize_unicode_entity(raw_word)
                                score = float(ent.get("score", 0.75))
                                if not word or len(word) < 4 or score < 0.55:
                                    continue
                                line_match = next((ln for ln in lines if word in ln), chunk[:160])
                                line_nids = NID_CONTEXT_PATTERN.findall(line_match) or NID_PATTERN.findall(line_match)
                                line_regs = REG_PATTERN.findall(line_match)
                                if group == "PER":
                                    if len(word.split()) < 2:
                                        continue
                                    is_off = any(
                                        kw in line_match.lower()
                                        for kw in ("tec", "chair", "official", "engr", "dr.", "gems")
                                    )
                                    _add_entity(
                                        entity_type="OFFICIAL" if is_off else "PERSON",
                                        value=word,
                                        page_num=page_num,
                                        excerpt=line_match,
                                        confidence=score,
                                        method="dslim/bert-base-NER",
                                        detected_id=line_nids[0] if line_nids else "",
                                    )
                                elif group == "ORG":
                                    if any(
                                        tok in word.lower()
                                        for tok in (
                                            "ltd",
                                            "limited",
                                            "plc",
                                            "traders",
                                            "construction",
                                            "logistics",
                                            "engineering",
                                            "consultancy",
                                            "suppliers",
                                            "enterprise",
                                        )
                                    ):
                                        _add_entity(
                                            entity_type="COMPANY",
                                            value=word,
                                            page_num=page_num,
                                            excerpt=line_match,
                                            confidence=score,
                                            method="dslim/bert-base-NER",
                                            detected_id=line_regs[0] if line_regs else "",
                                        )
                    else:
                        doc = self._ner_pipe(text[:6000])
                        for ent in doc.ents:
                            line_match = next((ln for ln in lines if ent.text in ln), ent.text)
                            if ent.label_ == "PERSON":
                                _add_entity(
                                    entity_type="PERSON",
                                    value=ent.text,
                                    page_num=page_num,
                                    excerpt=line_match,
                                    confidence=0.82,
                                    method="spacy_en_core_web_sm",
                                )
                            elif ent.label_ == "ORG":
                                _add_entity(
                                    entity_type="COMPANY",
                                    value=ent.text,
                                    page_num=page_num,
                                    excerpt=line_match,
                                    confidence=0.80,
                                    method="spacy_en_core_web_sm",
                                )
                except Exception as exc:
                    self._record_warning(f"ner_inference_page_{page_num}", exc, "regex_and_domain_only")

        return extracted

    @staticmethod
    def _parse_bdt_amount(val: str) -> Optional[float]:
        raw = (val or "").translate(str.maketrans("০১২৩৪৫৬৭৮৯", "0123456789"))
        low = raw.lower()
        mult = 1.0
        if any(u in low for u in ("crore", "কোটি")) or re.search(r"\bcr\.?\b", low):
            mult = 10_000_000.0
        elif "billion" in low or re.search(r"\bbn\.?\b", low):
            mult = 1_000_000_000.0
        elif "million" in low or re.search(r"\bmn\.?\b", low):
            mult = 1_000_000.0
        elif any(u in low for u in ("lakh", "lac", "লাখ", "লক্ষ")):
            mult = 100_000.0
        elif any(u in low for u in ("thousand", "হাজার")):
            mult = 1_000.0
        digits = re.sub(r"[^0-9.]", "", raw)
        if not digits:
            return None
        try:
            return float(digits) * mult
        except ValueError:
            return None

    @staticmethod
    def _norm_company_key(name: str) -> str:
        s = re.sub(r"[.,;:]+", " ", (name or "").lower()).strip()
        s = re.sub(r"\blimited\b", "ltd", s)
        s = re.sub(r"\bprivate\b", "pvt", s)
        return re.sub(r"\s+", " ", s).strip()

    def resolve_against_registry(
        self,
        entity_type: str,
        value: str,
        detected_id: str = "",
        context_text: str = "",
        excluded_dbs: Optional[Set[str]] = None,
        doc_context: str = "",
    ) -> Dict[str, Any]:
        """Strictly separate document extraction from cross-registry verification (respecting excluded_dbs)."""
        self._ensure_registries()
        self._ensure_trained_models()
        excluded = excluded_dbs or set()
        anchor_haystack = f"{context_text} {doc_context}".upper()

        def _has_anchor(row: Dict[str, Any], keys: Tuple[str, ...]) -> bool:
            for key in keys:
                candidate = str(row.get(key) or "").strip()
                if len(candidate) >= 5 and candidate.upper() in anchor_haystack:
                    return True
            return False

        # 1. Structured identifiers & monetary/date values: NEVER auto-verify from regex alone!
        if entity_type == "TENDER_CONTRACT_ID":
            if value.startswith("TX-"):
                if "BFIU_IBAS_BANK" in excluded:
                    return {
                        "matched_node_id": None,
                        "matched_label": value,
                        "matched_identifier": value,
                        "verification_status": "Unverified link",
                        "evidence_tier": "restricted_db_skipped",
                        "verified_source_registry": "",
                        "verified_record_id": "",
                        "match_confidence": 0.0,
                        "requires_human_review": False,
                        "reason": "Transaction ID extracted from text, but BFIU Bank registry is excluded (restricted scope).",
                    }
                for row in self._registry_bfiu:
                    if row.get("tx_id", "").upper() == value.upper():
                        return {
                            "matched_node_id": None,
                            "matched_label": value,
                            "matched_identifier": row["tx_id"],
                            "verification_status": "Verified fact",
                            "evidence_tier": "registry_verified",
                            "verified_source_registry": "BFIU_IBAS_BANK",
                            "verified_record_id": row["tx_id"],
                            "match_confidence": 1.0,
                            "requires_human_review": False,
                            "reason": f"Corroborated against BFIU settlement ledger ({row['tx_id']}).",
                        }
            else:
                if "BPPA_EGP" not in excluded:
                    for row in self._registry_bppa:
                        if value.upper() in {
                            row.get("contract_id", "").upper(),
                            row.get("tender_id", "").upper(),
                            row.get("ocid", "").upper(),
                        }:
                            return {
                                "matched_node_id": row.get("contract_id"),
                                "matched_label": row.get("project_title_en") or value,
                                "matched_identifier": row.get("contract_id") or value,
                                "verification_status": "Verified fact",
                                "evidence_tier": "registry_verified",
                                "verified_source_registry": "BPPA_EGP",
                                "verified_record_id": row.get("tender_id") or row.get("contract_id", ""),
                                "match_confidence": 1.0,
                                "requires_human_review": False,
                                "reason": f"Corroborated in BPPA e-GP tender registry ({row.get('tender_id')}).",
                            }
            return {
                "matched_node_id": None,
                "matched_label": value,
                "matched_identifier": value,
                "verification_status": "Unverified link",
                "evidence_tier": "extracted_unverified",
                "verified_source_registry": "",
                "verified_record_id": "",
                "match_confidence": 0.50,
                "requires_human_review": False,
                "reason": "Extracted from document text via pattern match; no matching record found in authorized registries.",
            }

        if entity_type == "CONTRACT_AMOUNT":
            amt = self._parse_bdt_amount(value)
            if amt is not None:
                if "BPPA_EGP" not in excluded:
                    for row in self._registry_bppa:
                        try:
                            row_amt = float(row.get("award_amount_bdt") or 0)
                        except ValueError:
                            row_amt = 0.0
                        if (
                            row_amt > 0
                            and abs(row_amt - amt) < 1.0
                            and _has_anchor(
                                row,
                                ("contract_id", "tender_id", "ocid", "awarded_company_reg_no", "noa_memo_no"),
                            )
                        ):
                            return {
                                "matched_node_id": row.get("contract_id"),
                                "matched_label": value,
                                "matched_identifier": row.get("contract_id", ""),
                                "verification_status": "Verified fact",
                                "evidence_tier": "registry_verified",
                                "verified_source_registry": "BPPA_EGP",
                                "verified_record_id": row.get("contract_id", ""),
                                "match_confidence": 0.98,
                                "requires_human_review": False,
                                "reason": f"Amount matches BPPA e-GP award value for {row.get('contract_id')}.",
                            }
                if "BFIU_IBAS_BANK" not in excluded:
                    for row in self._registry_bfiu:
                        try:
                            tx_amt = float(row.get("amount_bdt") or 0)
                        except ValueError:
                            tx_amt = 0.0
                        if (
                            tx_amt > 0
                            and abs(tx_amt - amt) < 1.0
                            and _has_anchor(
                                row,
                                ("tx_id", "linked_contract_id", "sender_bank_ac", "receiver_bank_ac"),
                            )
                        ):
                            return {
                                "matched_node_id": None,
                                "matched_label": value,
                                "matched_identifier": row.get("tx_id", ""),
                                "verification_status": "Verified fact",
                                "evidence_tier": "registry_verified",
                                "verified_source_registry": "BFIU_IBAS_BANK",
                                "verified_record_id": row.get("tx_id", ""),
                                "match_confidence": 0.98,
                                "requires_human_review": False,
                                "reason": f"Amount matches BFIU ledger entry {row.get('tx_id')}.",
                            }
            return {
                "matched_node_id": None,
                "matched_label": value,
                "matched_identifier": value,
                "verification_status": "Unverified link",
                "evidence_tier": "extracted_unverified",
                "verified_source_registry": "",
                "verified_record_id": "",
                "match_confidence": 0.50,
                "requires_human_review": False,
                "reason": "Monetary figure extracted from document text; not corroborated in authorized contract or bank ledgers.",
            }

        if entity_type == "DATE":
            if "BPPA_EGP" not in excluded:
                for row in self._registry_bppa:
                    if (
                        value in {row.get("award_date", ""), row.get("tender_publish_date", "")}
                        and _has_anchor(
                            row,
                            ("contract_id", "tender_id", "ocid", "awarded_company_reg_no", "noa_memo_no"),
                        )
                    ):
                        return {
                            "matched_node_id": row.get("contract_id"),
                            "matched_label": value,
                            "matched_identifier": row.get("contract_id", ""),
                            "verification_status": "Verified fact",
                            "evidence_tier": "registry_verified",
                            "verified_source_registry": "BPPA_EGP",
                            "verified_record_id": row.get("contract_id", ""),
                            "match_confidence": 0.95,
                            "requires_human_review": False,
                            "reason": f"Date matches BPPA e-GP record ({row.get('contract_id')}).",
                        }
            if "BFIU_IBAS_BANK" not in excluded:
                for row in self._registry_bfiu:
                    if (
                        value == row.get("tx_date", "")
                        and _has_anchor(
                            row,
                            ("tx_id", "linked_contract_id", "sender_bank_ac", "receiver_bank_ac"),
                        )
                    ):
                        return {
                            "matched_node_id": None,
                            "matched_label": value,
                            "matched_identifier": row.get("tx_id", ""),
                            "verification_status": "Verified fact",
                            "evidence_tier": "registry_verified",
                            "verified_source_registry": "BFIU_IBAS_BANK",
                            "verified_record_id": row.get("tx_id", ""),
                            "match_confidence": 0.95,
                            "requires_human_review": False,
                            "reason": f"Date matches BFIU clearing transaction ({row.get('tx_id')}).",
                        }
            return {
                "matched_node_id": None,
                "matched_label": value,
                "matched_identifier": value,
                "verification_status": "Unverified link",
                "evidence_tier": "extracted_unverified",
                "verified_source_registry": "",
                "verified_record_id": "",
                "match_confidence": 0.50,
                "requires_human_review": False,
                "reason": "Date extracted from document text; not corroborated against an authorized registry record.",
            }

        if entity_type == "PAYEE_ACCOUNT":
            if "BFIU_IBAS_BANK" in excluded:
                return {
                    "matched_node_id": None,
                    "matched_label": value,
                    "matched_identifier": value,
                    "verification_status": "Unverified link",
                    "evidence_tier": "restricted_db_skipped",
                    "verified_source_registry": "",
                    "verified_record_id": "",
                    "match_confidence": 0.0,
                    "requires_human_review": False,
                    "reason": "Bank account extracted, but BFIU/iBAS++ registry is skipped in current access scope.",
                }
            for row in self._registry_bfiu:
                if value.upper() in {row.get("sender_bank_ac", "").upper(), row.get("receiver_bank_ac", "").upper()}:
                    return {
                        "matched_node_id": row.get("receiver_entity_id") if value.upper() == row.get("receiver_bank_ac", "").upper() else row.get("sender_entity_id"),
                        "matched_label": value,
                        "matched_identifier": row.get("tx_id", value),
                        "verification_status": "Verified fact",
                        "evidence_tier": "registry_verified",
                        "verified_source_registry": "BFIU_IBAS_BANK",
                        "verified_record_id": row.get("tx_id", ""),
                        "match_confidence": 1.0,
                        "requires_human_review": False,
                        "reason": f"Bank account verified in BFIU clearing ledger ({row.get('tx_id')}).",
                    }
            return {
                "matched_node_id": None,
                "matched_label": value,
                "matched_identifier": value,
                "verification_status": "Unverified link",
                "evidence_tier": "extracted_unverified",
                "verified_source_registry": "",
                "verified_record_id": "",
                "match_confidence": 0.50,
                "requires_human_review": False,
                "reason": "Bank account string extracted from document; not found in authorized BFIU bank records.",
            }

        if entity_type in {"NID", "PASSPORT"}:
            if "EC_NID_BDRIS" in excluded:
                return {
                    "matched_node_id": None,
                    "matched_label": value,
                    "matched_identifier": value,
                    "verification_status": "Unverified link",
                    "evidence_tier": "restricted_db_skipped",
                    "verified_source_registry": "",
                    "verified_record_id": "",
                    "match_confidence": 0.0,
                    "requires_human_review": False,
                    "reason": "Identity identifier extracted, but restricted EC NID/Passport registry was skipped.",
                }
            clean_val = re.sub(r"[^A-Za-z0-9]", "", value).upper()
            for per in self._registry_persons:
                if clean_val in {
                    per.get("nid_10_digit", "").upper(),
                    per.get("nid_17_digit", "").upper(),
                    per.get("passport_no", "").upper(),
                }:
                    return {
                        "matched_node_id": per["person_id"],
                        "matched_label": per["full_name_en"],
                        "matched_identifier": value,
                        "verification_status": "Verified fact",
                        "evidence_tier": "registry_verified",
                        "verified_source_registry": "EC_NID_BDRIS",
                        "verified_record_id": per["person_id"],
                        "match_confidence": 1.0,
                        "requires_human_review": False,
                        "reason": f"Exact match in EC NID / Passport registry ({per['person_id']}).",
                    }
            return {
                "matched_node_id": None,
                "matched_label": value,
                "matched_identifier": value,
                "verification_status": "Unverified link",
                "evidence_tier": "extracted_unverified",
                "verified_source_registry": "",
                "verified_record_id": "",
                "match_confidence": 0.50,
                "requires_human_review": False,
                "reason": "Extracted NID/Passport pattern did not match EC civil registry records.",
            }

        if entity_type in {"REG_NO", "BIN", "ETIN"}:
            if entity_type == "ETIN":
                if "NBR_ETIN_DLRMS" in excluded:
                    return {
                        "matched_node_id": None,
                        "matched_label": value,
                        "matched_identifier": value,
                        "verification_status": "Unverified link",
                        "evidence_tier": "restricted_db_skipped",
                        "verified_source_registry": "",
                        "verified_record_id": "",
                        "match_confidence": 0.0,
                        "requires_human_review": False,
                        "reason": "e-TIN extracted, but restricted NBR tax registry was skipped.",
                    }
                for row in self._registry_nbr:
                    if row.get("etin_12_digit", "") == value:
                        return {
                            "matched_node_id": row.get("entity_or_person_id"),
                            "matched_label": row.get("name_en") or value,
                            "matched_identifier": value,
                            "verification_status": "Verified fact",
                            "evidence_tier": "registry_verified",
                            "verified_source_registry": "NBR_ETIN_DLRMS",
                            "verified_record_id": row.get("record_id", ""),
                            "match_confidence": 1.0,
                            "requires_human_review": False,
                            "reason": f"Matched in NBR taxpayer registry ({row.get('record_id')}).",
                        }
            else:
                if "RJSC_FORM12" not in excluded:
                    for comp in self._registry_companies:
                        if value.upper() in {
                            comp.get("company_reg_no", "").upper(),
                            comp.get("bin_14_digit", "").upper(),
                        }:
                            return {
                                "matched_node_id": comp["company_id"],
                                "matched_label": comp["company_name_en"],
                                "matched_identifier": value,
                                "verification_status": "Verified fact",
                                "evidence_tier": "registry_verified",
                                "verified_source_registry": "RJSC_FORM12",
                                "verified_record_id": comp["company_id"],
                                "match_confidence": 1.0,
                                "requires_human_review": False,
                                "reason": f"Exact match in RJSC corporate registry ({comp['company_id']}).",
                            }
                if "NBR_ETIN_DLRMS" not in excluded:
                    for row in self._registry_nbr:
                        if value.upper() in {
                            row.get("bin_14_digit", "").upper(),
                            row.get("nid_or_reg_no", "").upper(),
                        }:
                            return {
                                "matched_node_id": row.get("entity_or_person_id"),
                                "matched_label": row.get("name_en") or value,
                                "matched_identifier": value,
                                "verification_status": "Verified fact",
                                "evidence_tier": "registry_verified",
                                "verified_source_registry": "NBR_ETIN_DLRMS",
                                "verified_record_id": row.get("record_id", ""),
                                "match_confidence": 1.0,
                                "requires_human_review": False,
                                "reason": f"Matched in NBR BIN/Taxpayer registry ({row.get('record_id')}).",
                            }
            return {
                "matched_node_id": None,
                "matched_label": value,
                "matched_identifier": value,
                "verification_status": "Unverified link",
                "evidence_tier": "extracted_unverified",
                "verified_source_registry": "",
                "verified_record_id": "",
                "match_confidence": 0.50,
                "requires_human_review": False,
                "reason": "Corporate/tax identifier extracted from text; not found in authorized registry records.",
            }

        # 1b. GOVERNMENT_AGENCY recognition without polluting human review queue
        if entity_type == "GOVERNMENT_AGENCY":
            for nd in self._kg_nodes:
                if nd.get("node_type") == "GovernmentAgency":
                    lbl_en = str(nd.get("label_en", "")).lower()
                    if lbl_en and (value.lower() in lbl_en or lbl_en in value.lower()):
                        return {
                            "matched_node_id": nd["node_id"],
                            "matched_label": nd.get("label_en", value),
                            "matched_identifier": nd["node_id"],
                            "verification_status": "Verified fact",
                            "evidence_tier": "registry_verified",
                            "verified_source_registry": "BPPA_EGP",
                            "verified_record_id": nd["node_id"],
                            "match_confidence": 0.96,
                            "requires_human_review": False,
                            "reason": f"Matched procuring public authority ({nd['node_id']}).",
                        }
            return {
                "matched_node_id": None,
                "matched_label": value,
                "matched_identifier": "PUBLIC_AUTHORITY",
                "verification_status": "Unverified link",
                "evidence_tier": "extracted_unverified",
                "verified_source_registry": "",
                "verified_record_id": "",
                "match_confidence": 0.75,
                "requires_human_review": False,
                "reason": "Procuring public authority extracted from document context.",
            }

        # 2. COMPANY strict resolution
        if entity_type == "COMPANY":
            if "RJSC_FORM12" in excluded:
                return {
                    "matched_node_id": None,
                    "matched_label": value,
                    "matched_identifier": detected_id,
                    "verification_status": "Unverified link",
                    "evidence_tier": "restricted_db_skipped",
                    "verified_source_registry": "",
                    "verified_record_id": "",
                    "match_confidence": 0.0,
                    "requires_human_review": False,
                    "reason": "Company entity extracted, but RJSC registry check was excluded.",
                }
            clean_reg = (detected_id or "").strip().upper()
            best_comp = None
            best_sim = 0.0
            for comp in self._registry_companies:
                if clean_reg and (
                    comp["company_reg_no"].upper() == clean_reg or comp["bin_14_digit"].upper() == clean_reg
                ):
                    is_unverified_src = comp.get("verification_status") == "Unverified link"
                    return {
                        "matched_node_id": comp["company_id"],
                        "matched_label": comp["company_name_en"],
                        "matched_identifier": comp["company_reg_no"],
                        "verification_status": "Unverified link" if is_unverified_src else "Verified fact",
                        "evidence_tier": "extracted_unverified" if is_unverified_src else "registry_verified",
                        "verified_source_registry": "RJSC_FORM12",
                        "verified_record_id": comp["company_id"],
                        "match_confidence": 0.99,
                        "requires_human_review": is_unverified_src,
                        "reason": f"Exact RJSC/Trade registration match ({comp['company_reg_no']}).",
                    }
                sim = max(
                    SequenceMatcher(None, value.lower(), comp["company_name_en"].lower()).ratio(),
                    SequenceMatcher(
                        None,
                        self._norm_company_key(value),
                        self._norm_company_key(comp["company_name_en"]),
                    ).ratio(),
                    SequenceMatcher(None, value.lower(), comp["company_name_bn"].lower()).ratio(),
                )
                if sim > best_sim:
                    best_sim = sim
                    best_comp = comp

            if best_comp and best_sim >= self.ENTITY_RESOLUTION_THRESHOLD:
                return {
                    "matched_node_id": best_comp["company_id"],
                    "matched_label": best_comp["company_name_en"],
                    "matched_identifier": "MISSING_REG_NO",
                    "verification_status": "Unverified link",
                    "evidence_tier": "extracted_unverified",
                    "verified_source_registry": "",
                    "verified_record_id": "",
                    "match_confidence": round(best_sim, 4),
                    "requires_human_review": True,
                    "reason": (
                        f"Fuzzy company name match ({round(best_sim * 100, 1)}%) without verified RJSC Reg/BIN. "
                        "Queued as Candidate Match — Pending Human Review."
                    ),
                }
            return {
                "matched_node_id": None,
                "matched_label": value,
                "matched_identifier": "",
                "verification_status": "Unverified link",
                "evidence_tier": "extracted_unverified",
                "verified_source_registry": "",
                "verified_record_id": "",
                "match_confidence": 0.60,
                "requires_human_review": True,
                "reason": "Company mention extracted from document; no matching RJSC registry record found.",
            }

        # 3. PERSON or OFFICIAL strict resolution
        if "EC_NID_BDRIS" in excluded:
            return {
                "matched_node_id": None,
                "matched_label": value,
                "matched_identifier": detected_id or "RESTRICTED_DB_SKIPPED",
                "verification_status": "Unverified link",
                "evidence_tier": "restricted_db_skipped",
                "verified_source_registry": "",
                "verified_record_id": "",
                "match_confidence": 0.0,
                "requires_human_review": False,
                "reason": "Person extracted from document, but restricted EC NID registry was skipped; cannot verify identity.",
            }

        clean_nid = re.sub(r"[^0-9]", "", detected_id or "")
        for per in self._registry_persons:
            if clean_nid and clean_nid in {per.get("nid_10_digit", ""), per.get("nid_17_digit", "")}:
                is_verified_src = per.get("verification_status", "Verified fact") == "Verified fact"
                return {
                    "matched_node_id": per["person_id"],
                    "matched_label": per["full_name_en"],
                    "matched_identifier": per["nid_10_digit"],
                    "verification_status": per.get("verification_status", "Verified fact"),
                    "evidence_tier": "registry_verified" if is_verified_src else "extracted_unverified",
                    "verified_source_registry": "EC_NID_BDRIS" if is_verified_src else "",
                    "verified_record_id": per["person_id"],
                    "match_confidence": 1.0,
                    "requires_human_review": not is_verified_src,
                    "reason": f"Exact verified 10/17-digit NID match ({per['nid_10_digit']}).",
                }

        best_per = None
        best_score = 0.0
        for per in self._registry_persons:
            feats = build_pair_features(
                name_a=value,
                name_b=per["full_name_en"],
                id_a=clean_nid,
                id_b=per.get("nid_10_digit", ""),
                addr_a=context_text,
                addr_b=per.get("present_address_en", ""),
            )
            alias_sim = SequenceMatcher(
                None, value.lower(), per.get("name_alias_or_ocr_variant", "").lower()
            ).ratio()
            bn_sim = SequenceMatcher(
                None, value.lower(), per.get("full_name_bn", "").lower()
            ).ratio()
            seq_sim = max(feats[2], alias_sim, bn_sim)
            if self._entity_matcher is not None:
                try:
                    prob = float(self._entity_matcher.predict_proba([feats])[0][1])
                except Exception as exc:
                    self._record_warning("entity_matcher_predict", exc, "sequence_similarity_only")
                    prob = seq_sim
                combined = max(seq_sim, prob)
            else:
                combined = seq_sim
            if combined > best_score:
                best_score = combined
                best_per = per

        if best_per and best_score >= self.ENTITY_RESOLUTION_THRESHOLD:
            return {
                "matched_node_id": best_per["person_id"],
                "matched_label": best_per["full_name_en"],
                "matched_identifier": "UNVERIFIED_OCR_MISSING",
                "verification_status": "Unverified link",
                "evidence_tier": "extracted_unverified",
                "verified_source_registry": "",
                "verified_record_id": "",
                "match_confidence": round(min(best_score, 0.94), 4),
                "requires_human_review": True,
                "reason": (
                    f"Candidate Match — Pending Human Review: fuzzy similarity {round(best_score * 100, 1)}% "
                    "without verified primary NID. Never auto-merged."
                ),
            }

        return {
            "matched_node_id": None,
            "matched_label": value,
            "matched_identifier": "UNVERIFIED_OCR_MISSING",
            "verification_status": "Unverified link",
            "evidence_tier": "extracted_unverified",
            "verified_source_registry": "",
            "verified_record_id": "",
            "match_confidence": 0.60,
            "requires_human_review": True,
            "reason": "Individual extracted from document without matching NID in registry; queued for human review.",
        }

    def extract_relationships_from_pages(
        self,
        pages: List[Dict[str, Any]],
        entities: List[Dict[str, Any]],
        excluded_dbs: Optional[Set[str]] = None,
    ) -> List[Dict[str, Any]]:
        """Extract document-level relationships between co-occurring entities and verify against KG/registries."""
        self._ensure_registries()
        excluded = {d.strip().upper() for d in (excluded_dbs or set()) if d.strip()}

        # Build fast lookup of verified edges in KG
        edge_lookup: Dict[Tuple[str, str], Dict[str, Any]] = {}
        for ed in self._kg_edges:
            if ed.get("verification_status") == "Verified fact":
                edge_lookup[(ed.get("source_node", ""), ed.get("target_node", ""))] = ed

        def _edge_db_code(ed: Dict[str, Any]) -> str:
            auth = str(ed.get("source_authority", "")).upper()
            etype = str(ed.get("edge_type", "")).upper()
            if "BFIU" in auth or "IBAS" in auth or etype == "PAID_TO":
                return "BFIU_IBAS_BANK"
            if "RJSC" in auth or "DNCC" in auth or etype in {"OWNS", "CONTROLS", "DIRECTOR_OF"}:
                return "RJSC_FORM12"
            if "NID" in auth or "BDRIS" in auth or etype == "DECLARED_RELATION":
                return "EC_NID_BDRIS"
            if "MOPA" in auth or "GEMS" in auth or etype == "OFFICIAL_PARTICIPATED_IN_DECISION":
                return "MOPA_CAG_ACC"
            if "NBR" in auth or "DLRMS" in auth or etype == "SHARES_ADDRESS_WITH":
                return "NBR_ETIN_DLRMS"
            return "BPPA_EGP"

        relationships: List[Dict[str, Any]] = []
        seen_rels = set()

        actor_entities = [
            e
            for e in entities
            if e.get("entity_type")
            in {"PERSON", "OFFICIAL", "COMPANY", "GOVERNMENT_AGENCY", "TENDER_CONTRACT_ID", "PAYEE_ACCOUNT"}
        ]

        seen_page_hashes: Set[int] = set()
        seen_segments: Set[str] = set()

        for pinfo in pages:
            page_num = pinfo.get("page", 1)
            page_text = pinfo.get("text", "")
            ph = hash(page_text)
            if ph in seen_page_hashes:
                continue
            seen_page_hashes.add(ph)

            raw_lines = [ln.strip() for ln in page_text.splitlines() if ln.strip()]
            segments: List[str] = []
            for ln in raw_lines:
                parts = re.split(r"(?<!Ltd)(?<!Dr)(?<!Md)(?<!Mr)(?<!Ms)(?<!No)(?<=[.!?।;])\s+", ln)
                for p in parts:
                    sp = p.strip()
                    if len(sp) >= 4 and sp not in seen_segments:
                        seen_segments.add(sp)
                        segments.append(sp)

            for line in segments:
                low = line.lower()
                present_pairs = []
                for e in actor_entities:
                    pos = low.find(e["value"].rstrip(".").lower())
                    if pos >= 0:
                        present_pairs.append((pos, e))
                present_pairs.sort(key=lambda x: x[0])
                present = [p[1] for p in present_pairs]
                if len(present) < 2:
                    continue

                detected_rel = "ASSOCIATED_IN_DOCUMENT"
                for rtype, kws in RELATION_KEYWORDS:
                    if any(kw in low for kw in kws):
                        detected_rel = rtype
                        break

                src_ent = present[0]
                tgt_ent = present[1]
                if src_ent["value"].lower() == tgt_ent["value"].lower():
                    continue

                rel_key = (
                    src_ent["value"].rstrip(".").lower(),
                    tgt_ent["value"].rstrip(".").lower(),
                    detected_rel,
                )
                if rel_key in seen_rels:
                    continue
                seen_rels.add(rel_key)

                amt_match = REGEX_PATTERNS[1][1].search(line)
                date_match = REGEX_PATTERNS[2][1].search(line)
                parsed_amt = self._parse_bdt_amount(amt_match.group(0)) if amt_match else None

                src_nid = src_ent.get("matched_node_id")
                tgt_nid = tgt_ent.get("matched_node_id")
                matched_edge = None
                if src_nid and tgt_nid:
                    matched_edge = edge_lookup.get((src_nid, tgt_nid)) or edge_lookup.get((tgt_nid, src_nid))

                db_code = _edge_db_code(matched_edge) if matched_edge else ""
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

                relationships.append(
                    {
                        "rel_id": f"REL-P{page_num}-{len(relationships) + 1}",
                        "source_value": src_ent["value"],
                        "source_node_id": src_nid,
                        "target_value": tgt_ent["value"],
                        "target_node_id": tgt_nid,
                        "relation_type": matched_edge.get("edge_type", detected_rel) if matched_edge else detected_rel,
                        "page": page_num,
                        "excerpt": line[:240],
                        "extraction_method": "cooccurrence_and_keyword_extractor",
                        "verification_status": verif_status,
                        "evidence_tier": ev_tier,
                        "matched_registry": matched_reg,
                        "amount_bdt": parsed_amt,
                        "event_date": date_match.group(0) if date_match else None,
                    }
                )

        return relationships

    def get_run_telemetry(self, pages: List[Dict[str, Any]]) -> Dict[str, Any]:
        """Return transparent OCR, NER fallback, threshold, and Bangla script coverage telemetry."""
        self._ensure_ner()
        full_text = "\n".join(p.get("text", "") for p in pages)
        non_space = re.sub(r"\s+", "", full_text)
        bn_chars = len(BANGLA_CHAR_RE.findall(non_space))
        total_chars = len(non_space)
        bn_ratio = round(bn_chars / total_chars, 4) if total_chars > 0 else 0.0
        bn_detected = bn_chars >= 5

        ocr_pages = [p for p in pages if p.get("ocr_applied")]
        digital_pages = [p for p in pages if p.get("text_extraction_confidence") is not None]

        if bn_detected:
            bn_note_en = (
                "Bangla Unicode text detected. Embedded digital Bangla text is preserved directly, "
                "while scanned Bangla OCR and English-trained NER (dslim/bert-base-NER) have limited "
                "Bangla entity recall — human review is required for Bangla-only names."
            )
            bn_note_bn = (
                "বাংলা ইউনিকোড লেখা শনাক্ত হয়েছে। ডিজিটাল PDF-এর বাংলা লেখা সরাসরি সংরক্ষিত হয়, "
                "তবে স্ক্যান করা বাংলা OCR এবং ইংরেজি-ভিত্তিক NER মডেলের নির্ভুলতা সীমিত—তাই বাংলা নাম মানব যাচাই আবশ্যক।"
            )
        else:
            bn_note_en = "Primary English/numeric script detected in document text."
            bn_note_bn = "নথিতে মূলত ইংরেজি ও সংখ্যাভিত্তিক লেখা পাওয়া গেছে।"

        return {
            "ocr_engine_used": self._last_ocr_engine_used,
            "ocr_pages_count": len(ocr_pages),
            "digital_text_pages_count": len(digital_pages),
            "ner_model_used": self._ner_backend_name,
            "ner_fallback_occurred": self._ner_fallback_occurred,
            "ner_fallback_reason": self._ner_fallback_reason,
            "entity_resolution_threshold": self.ENTITY_RESOLUTION_THRESHOLD,
            "bangla_script_detected": bn_detected,
            "bangla_char_ratio": bn_ratio,
            "bangla_accuracy_note_en": bn_note_en,
            "bangla_accuracy_note_bn": bn_note_bn,
            "warnings": list(self._last_run_warnings),
        }
