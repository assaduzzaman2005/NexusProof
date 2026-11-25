"""Document Upload, Sanitization, OCR/NER Extraction, Telemetry & Candidate Review Service."""

from datetime import datetime, timezone
import csv
import hashlib
import io
import json
import logging
import os
from pathlib import Path
import re
from typing import Any, Dict, List, Optional, Set
import uuid
import xml.etree.ElementTree as ET
import zipfile

from fastapi import HTTPException, UploadFile
from starlette.concurrency import run_in_threadpool

from backend.config import DATASET_DIR, MODELS_DIR, UPLOADS_DIR
from backend.database import (
    append_audit_log,
    clear_doc_reviews_for_case,
    create_review_item,
    save_uploaded_document,
)
from backend.engine_service import nexus_service
from backend.ml.ocr_ner_pipeline import (
    NexusProofOcrNerPipeline,
    normalize_unicode_text,
    sanitize_unicode_entity,
)
from backend.ml.report_reasoner import ReportReasoningEngine

logger = logging.getLogger("nexusproof.ocr_ner_service")

ALLOWED_EXTENSIONS = {".pdf", ".png", ".jpg", ".jpeg", ".webp", ".csv", ".xlsx", ".xls", ".json", ".txt"}
STREAM_CHUNK_BYTES = 4 * 1024 * 1024  # Stream to disk in 4 MB chunks
MAX_UPLOAD_BYTES = int(os.getenv("NEXUSPROOF_MAX_UPLOAD_MB", "50")) * 1024 * 1024

_pipeline_instance: NexusProofOcrNerPipeline | None = None
_reasoner_instance: ReportReasoningEngine | None = None


def get_ocr_ner_pipeline() -> NexusProofOcrNerPipeline:
    global _pipeline_instance
    if _pipeline_instance is None:
        _pipeline_instance = NexusProofOcrNerPipeline(models_dir=MODELS_DIR, dataset_dir=DATASET_DIR)
    return _pipeline_instance


def get_report_reasoner() -> ReportReasoningEngine:
    global _reasoner_instance
    if _reasoner_instance is None:
        _reasoner_instance = ReportReasoningEngine(pipeline=get_ocr_ner_pipeline())
    return _reasoner_instance


def _sanitize_filename(raw_name: str) -> str:
    base = Path(raw_name or "document.bin").name
    clean = re.sub(r"[^A-Za-z0-9._-]", "_", base)
    return clean[:120] or "uploaded_document"


def _build_chunked_pages(
    lines: List[str],
    extraction_method: str,
    confidence: float,
    total_count: Optional[int] = None,
    chunk_size: int = 200,
) -> List[Dict[str, Any]]:
    if not lines:
        return [
            {
                "page": 1,
                "text": "",
                "ocr_text": "",
                "ocr_applied": False,
                "ocr_confidence": None,
                "text_extraction_confidence": confidence,
                "confidence_type": "structured_parse",
                "extraction_method": extraction_method,
                "line_count": 0,
            }
        ]
    pages: List[Dict[str, Any]] = []
    for idx in range(0, len(lines), chunk_size):
        chunk = lines[idx : idx + chunk_size]
        pages.append(
            {
                "page": (idx // chunk_size) + 1,
                "text": "\n".join(chunk),
                "ocr_text": "",
                "ocr_applied": False,
                "ocr_confidence": None,
                "text_extraction_confidence": confidence,
                "confidence_type": "structured_parse",
                "extraction_method": extraction_method,
                "line_count": total_count if (idx == 0 and total_count is not None) else len(chunk),
            }
        )
    return pages


def _parse_csv_file(
    stored_path: Path,
    filename: str,
    excluded_dbs: Optional[Set[str]] = None,
) -> tuple[List[Dict[str, Any]], List[Dict[str, Any]], List[Dict[str, Any]]]:
    all_lines: List[str] = []
    with stored_path.open("r", encoding="utf-8-sig", errors="replace", newline="") as handle:
        reader = csv.DictReader(handle)
        for row in reader:
            joined = ", ".join(f"{k}: {v}" for k, v in row.items() if v)
            if joined:
                all_lines.append(joined)
    pages = _build_chunked_pages(
        all_lines,
        extraction_method="direct_csv_structured_parse",
        confidence=1.0,
        total_count=len(all_lines),
    )
    pipeline = get_ocr_ner_pipeline()
    entities = pipeline.extract_entities_from_pages(pages, document_name=filename, excluded_dbs=excluded_dbs)
    relationships = pipeline.extract_relationships_from_pages(pages, entities, excluded_dbs=excluded_dbs)
    return pages, entities, relationships


def _parse_text_file(
    stored_path: Path,
    filename: str,
    excluded_dbs: Optional[Set[str]] = None,
) -> tuple[List[Dict[str, Any]], List[Dict[str, Any]], List[Dict[str, Any]]]:
    all_lines: List[str] = []
    with stored_path.open("r", encoding="utf-8-sig", errors="replace") as handle:
        for line in handle:
            s = line.rstrip("\r\n")
            if s.strip():
                all_lines.append(s)
    pages = _build_chunked_pages(
        all_lines,
        extraction_method="direct_text_stream_parse",
        confidence=1.0,
        total_count=len(all_lines),
    )
    pipeline = get_ocr_ner_pipeline()
    entities = pipeline.extract_entities_from_pages(pages, document_name=filename, excluded_dbs=excluded_dbs)
    relationships = pipeline.extract_relationships_from_pages(pages, entities, excluded_dbs=excluded_dbs)
    return pages, entities, relationships


def _parse_json_or_tabular_file(
    stored_path: Path,
    filename: str,
    ext: str,
    excluded_dbs: Optional[Set[str]] = None,
) -> tuple[List[Dict[str, Any]], List[Dict[str, Any]], List[Dict[str, Any]]]:
    pipeline = get_ocr_ner_pipeline()
    lines: List[str] = []
    if ext == ".json":
        try:
            with stored_path.open("r", encoding="utf-8-sig", errors="replace") as handle:
                parsed = json.load(handle)
            if isinstance(parsed, list):
                for item in parsed:
                    if isinstance(item, dict):
                        lines.append(", ".join(f"{k}: {v}" for k, v in item.items() if v is not None))
                    else:
                        lines.append(json.dumps(item, ensure_ascii=False))
            elif isinstance(parsed, dict):
                for k, v in parsed.items():
                    lines.append(f"{k}: {json.dumps(v, ensure_ascii=False)}")
            else:
                lines.append(str(parsed))
        except Exception as exc:
            pipeline._record_warning("json_parse", exc, "plain_text_lines")
            lines = stored_path.read_text(encoding="utf-8-sig", errors="replace").splitlines()
        method = "direct_json_structured_parse"
    else:
        try:
            with zipfile.ZipFile(stored_path) as zf:
                shared_strings: List[str] = []
                if "xl/sharedStrings.xml" in zf.namelist():
                    root = ET.fromstring(zf.read("xl/sharedStrings.xml"))
                    for si in root.iter():
                        if si.tag.endswith("}t") and si.text:
                            shared_strings.append(si.text)
                sheet_names = sorted(
                    n for n in zf.namelist() if n.startswith("xl/worksheets/sheet") and n.endswith(".xml")
                )
                for sname in sheet_names:
                    sroot = ET.fromstring(zf.read(sname))
                    for row in sroot.iter():
                        if row.tag.endswith("}row"):
                            cells: List[str] = []
                            for c in row:
                                t_attr = c.attrib.get("t", "")
                                val_el = next((ch for ch in c if ch.tag.endswith("}v")), None)
                                if val_el is not None and val_el.text:
                                    if t_attr == "s" and val_el.text.isdigit():
                                        idx = int(val_el.text)
                                        cells.append(
                                            shared_strings[idx] if idx < len(shared_strings) else val_el.text
                                        )
                                    else:
                                        cells.append(val_el.text)
                            if cells:
                                lines.append(" | ".join(cells))
        except Exception as exc:
            pipeline._record_warning("excel_xml_parse", exc, "plain_text_fallback")
            lines = [ln for ln in stored_path.read_text(encoding="utf-8-sig", errors="ignore").splitlines() if ln.strip()]
        method = "structured_excel_parse"

    pages = _build_chunked_pages(
        lines,
        extraction_method=method,
        confidence=0.99,
        total_count=len(lines),
    )
    entities = pipeline.extract_entities_from_pages(pages, document_name=filename, excluded_dbs=excluded_dbs)
    relationships = pipeline.extract_relationships_from_pages(pages, entities, excluded_dbs=excluded_dbs)
    return pages, entities, relationships


def _score_case_evidence(text: str, entities_str: str) -> Dict[str, int]:
    """Score matching evidence for each indexed ground-truth case."""
    low = (text + " " + entities_str).lower()
    scores: Dict[str, int] = {
        "CASE_1_CLEAN_PROCUREMENT": 0,
        "CASE_2_VERIFIED_CONFLICT_AND_PAYMENT_PATH": 0,
        "CASE_3_AMBIGUOUS_IDENTITY_HUMAN_REVIEW": 0,
        "CASE_4_TRUE_FINANCIAL_CYCLE": 0,
        "CASE_5_DECEASED_OWNER_ANOMALY": 0,
    }

    # Case 2: Conflict & Payment Path
    if "cnt-2025-0002" in low: scores["CASE_2_VERIFIED_CONFLICT_AND_PAYMENT_PATH"] += 100
    if "abc construction" in low or "এ.বি.সি কনস্ট্রাকশন" in low or "এবিসি কনস্ট্রাকশন" in low: scores["CASE_2_VERIFIED_CONFLICT_AND_PAYMENT_PATH"] += 50
    if "kamrul hasan" in low or "কামরুল হাসান" in low: scores["CASE_2_VERIFIED_CONFLICT_AND_PAYMENT_PATH"] += 30
    if "farhana hasan" in low or "ফারহানা হাসান" in low: scores["CASE_2_VERIFIED_CONFLICT_AND_PAYMENT_PATH"] += 30
    if "sample #1" in low or "case 2" in low: scores["CASE_2_VERIFIED_CONFLICT_AND_PAYMENT_PATH"] += 40

    # Case 4: True Financial Cycle
    if "cnt-2025-0004" in low: scores["CASE_4_TRUE_FINANCIAL_CYCLE"] += 100
    if "delta infrastructure" in low or "ডেল্টা ইনফ্রাস্ট্রাকচার" in low: scores["CASE_4_TRUE_FINANCIAL_CYCLE"] += 50
    if "orbit consultancy" in low or "অরবিট কনসালট্যান্সি" in low: scores["CASE_4_TRUE_FINANCIAL_CYCLE"] += 40
    if "vanguard engineering" in low or "ভ্যানগার্ড ইঞ্জিনিয়ারিং" in low: scores["CASE_4_TRUE_FINANCIAL_CYCLE"] += 40
    if "nazmul huda" in low or "নাজমুল হুদা" in low: scores["CASE_4_TRUE_FINANCIAL_CYCLE"] += 30
    if "sample #4" in low or "case 4" in low: scores["CASE_4_TRUE_FINANCIAL_CYCLE"] += 40

    # Case 3: Ambiguous Identity
    if "cnt-2025-0003" in low: scores["CASE_3_AMBIGUOUS_IDENTITY_HUMAN_REVIEW"] += 100
    if "khondoker equipment" in low or "খন্দকার ইকুইপমেন্ট" in low: scores["CASE_3_AMBIGUOUS_IDENTITY_HUMAN_REVIEW"] += 50
    if "shafikul eslam" in low or "শফিকুল ইসলাম" in low or "খন্দকার" in low: scores["CASE_3_AMBIGUOUS_IDENTITY_HUMAN_REVIEW"] += 30
    if "sample #3" in low or "case 3" in low: scores["CASE_3_AMBIGUOUS_IDENTITY_HUMAN_REVIEW"] += 40

    # Case 1: Clean Standard Procurement
    if "cnt-2025-0001" in low: scores["CASE_1_CLEAN_PROCUREMENT"] += 100
    if "padma engineering" in low or "পদ্মা ইঞ্জিনিয়ারিং" in low: scores["CASE_1_CLEAN_PROCUREMENT"] += 50
    if "tanvir ahmed" in low or "তানভীর আহমেদ" in low: scores["CASE_1_CLEAN_PROCUREMENT"] += 30
    if "sample #2" in low or "case 1" in low: scores["CASE_1_CLEAN_PROCUREMENT"] += 40

    # Case 5: Deceased Signatory Anomaly
    if "majumder builders" in low or "মজুমদার বিল্ডার্স" in low: scores["CASE_5_DECEASED_OWNER_ANOMALY"] += 80
    if "enayet ullah" in low or "এনায়েত উল্লাহ" in low: scores["CASE_5_DECEASED_OWNER_ANOMALY"] += 50
    if "case 5" in low or "bdris death registry" in low: scores["CASE_5_DECEASED_OWNER_ANOMALY"] += 40

    return scores


def _infer_case_id_from_text_and_entities(
    pages: List[Dict[str, Any]],
    entities: List[Dict[str, Any]],
    fallback_case_id: str | None = None,
) -> str | None:
    """Match an indexed case when explicit identifiers or case entities (English or Bangla) match; never fall back to Case 1."""
    if fallback_case_id:
        return fallback_case_id

    ent_str = " ".join(str(e.get("value", "")) for e in entities)

    # 1. First inspect the opening/primary page (Page 1) so multi-page sample packs and copied text from Page 1 match identically
    if pages:
        p1_text = pages[0].get("text", "")
        p1_scores = _score_case_evidence(p1_text, ent_str)
        best_p1_case = max(p1_scores, key=lambda k: p1_scores[k])
        if p1_scores[best_p1_case] >= 50:
            return best_p1_case

    # 2. If Page 1 did not have a decisive threshold, score across all combined pages
    combined_text = "\n".join(p.get("text", "") for p in pages)
    all_scores = _score_case_evidence(combined_text, ent_str)
    best_all_case = max(all_scores, key=lambda k: all_scores[k])
    if all_scores[best_all_case] >= 30:
        return best_all_case

    return None


def _extract_document_sync(
    ext: str,
    stored_path: Path,
    clean_name: str,
    excluded_dbs: Optional[Set[str]] = None,
) -> tuple[List[Dict[str, Any]], List[Dict[str, Any]], List[Dict[str, Any]], Dict[str, Any]]:
    pipeline = get_ocr_ner_pipeline()
    pipeline.reset_run_telemetry()

    if ext == ".csv":
        pages, entities, relationships = _parse_csv_file(stored_path, clean_name, excluded_dbs=excluded_dbs)
    elif ext == ".txt":
        pages, entities, relationships = _parse_text_file(stored_path, clean_name, excluded_dbs=excluded_dbs)
    elif ext in {".json", ".xlsx", ".xls"}:
        pages, entities, relationships = _parse_json_or_tabular_file(
            stored_path, clean_name, ext, excluded_dbs=excluded_dbs
        )
    elif ext == ".pdf":
        pages = pipeline.extract_text_from_pdf(stored_path)
        entities = pipeline.extract_entities_from_pages(
            pages, document_name=clean_name, excluded_dbs=excluded_dbs
        )
        relationships = pipeline.extract_relationships_from_pages(
            pages, entities, excluded_dbs=excluded_dbs
        )
    else:
        pages = pipeline.extract_text_from_image(stored_path)
        entities = pipeline.extract_entities_from_pages(
            pages, document_name=clean_name, excluded_dbs=excluded_dbs
        )
        relationships = pipeline.extract_relationships_from_pages(
            pages, entities, excluded_dbs=excluded_dbs
        )

    telemetry = pipeline.get_run_telemetry(pages)
    return pages, entities, relationships, telemetry


def _validate_magic_bytes(ext: str, header_bytes: bytes) -> None:
    """Validate file header signature bytes against declared extension to block spoofed uploads."""
    if ext == ".pdf":
        if not header_bytes.lstrip().startswith(b"%PDF"):
            raise HTTPException(status_code=400, detail="Invalid PDF file: missing %PDF header signature.")
    elif ext == ".png":
        if not header_bytes.startswith(b"\x89PNG\r\n\x1a\n"):
            raise HTTPException(status_code=400, detail="Invalid PNG file: corrupted image header.")
    elif ext in {".jpg", ".jpeg"}:
        if not header_bytes.startswith(b"\xff\xd8\xff"):
            raise HTTPException(status_code=400, detail="Invalid JPEG file: corrupted image header.")
    elif ext == ".webp":
        if len(header_bytes) < 12 or header_bytes[:4] != b"RIFF" or header_bytes[8:12] != b"WEBP":
            raise HTTPException(status_code=400, detail="Invalid WEBP file: corrupted image header.")
    elif ext == ".xlsx":
        if not header_bytes.startswith(b"PK\x03\x04"):
            raise HTTPException(status_code=400, detail="Invalid XLSX archive: missing ZIP header.")
    elif ext == ".json":
        trimmed = header_bytes.lstrip(b"\xef\xbb\xbf \t\r\n")
        if not trimmed or trimmed[:1] not in (b"{", b"[", b'"'):
            raise HTTPException(status_code=400, detail="Invalid JSON file: expected JSON object or array.")
    elif ext in {".csv", ".txt"}:
        if b"\x00" in header_bytes[:2048]:
            raise HTTPException(status_code=400, detail=f"Invalid {ext.lstrip('.').upper()} file: binary null bytes detected.")


async def process_uploaded_document(
    file: UploadFile,
    linked_case_id: str | None = None,
    uploaded_by: str = "ANALYST-CONSOLE",
    excluded_dbs: Optional[List[str]] = None,
) -> Dict[str, Any]:
    clean_name = _sanitize_filename(file.filename or "upload.pdf")
    ext = Path(clean_name).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{ext}'. Allowed formats: PDF, PNG, JPG, JPEG, WEBP, CSV, XLSX, XLS, JSON, TXT.",
        )

    temp_path = UPLOADS_DIR / f"TMP-{uuid.uuid4().hex[:8]}_{clean_name}"
    sha256_hasher = hashlib.sha256()
    header_buf = bytearray()
    total_size_bytes = 0

    try:
        with temp_path.open("wb") as out_handle:
            while True:
                chunk = await file.read(STREAM_CHUNK_BYTES)
                if not chunk:
                    break
                total_size_bytes += len(chunk)
                if total_size_bytes > MAX_UPLOAD_BYTES:
                    raise HTTPException(
                        status_code=413,
                        detail=f"Uploaded file exceeds maximum allowed size of {MAX_UPLOAD_BYTES // (1024 * 1024)} MB.",
                    )
                out_handle.write(chunk)
                sha256_hasher.update(chunk)
                if len(header_buf) < 4096:
                    header_buf.extend(chunk[: 4096 - len(header_buf)])
    except Exception:
        temp_path.unlink(missing_ok=True)
        raise
    finally:
        await file.close()

    if total_size_bytes == 0:
        temp_path.unlink(missing_ok=True)
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    try:
        _validate_magic_bytes(ext, bytes(header_buf))
    except HTTPException:
        temp_path.unlink(missing_ok=True)
        raise

    excluded_set = nexus_service._normalize_excluded_dbs(excluded_dbs)
    sha256_hash = sha256_hasher.hexdigest()
    doc_id = f"DOC-{sha256_hash[:8].upper()}"
    stored_path = UPLOADS_DIR / f"{doc_id}_{clean_name}"
    if stored_path.resolve().parent != UPLOADS_DIR.resolve():
        temp_path.unlink(missing_ok=True)
        raise HTTPException(status_code=400, detail="Invalid upload path.")
    temp_path.replace(stored_path)

    pages, entities, relationships, telemetry = await run_in_threadpool(
        _extract_document_sync, ext, stored_path, clean_name, excluded_set
    )

    resolved_case_id = _infer_case_id_from_text_and_entities(pages, entities, linked_case_id)

    return _persist_and_queue_candidates(
        doc_id=doc_id,
        filename=clean_name,
        file_type=ext.lstrip(".").upper(),
        file_size_bytes=total_size_bytes,
        sha256_hash=sha256_hash,
        pages=pages,
        entities=entities,
        relationships=relationships,
        telemetry=telemetry,
        linked_case_id=resolved_case_id,
        uploaded_by=uploaded_by,
        excluded_dbs=list(excluded_set),
    )


def _validate_manual_text(raw_text: str) -> str:
    cleaned = (raw_text or "").strip()
    if len(cleaned) < 15:
        raise HTTPException(
            status_code=400,
            detail="Please enter at least 15 characters describing the report, actors, or transactions.",
        )
    return cleaned


def _reason_manual_sync(
    cleaned_text: str,
    title: Optional[str],
    doc_label: str,
    excluded_set: Set[str],
) -> tuple[
    List[Dict[str, Any]],
    List[Dict[str, Any]],
    List[Dict[str, Any]],
    Dict[str, Any],
    Dict[str, Any],
]:
    reasoner = get_report_reasoner()
    return reasoner.reason_and_structure(
        raw_text=cleaned_text,
        title=title,
        document_name=doc_label,
        excluded_dbs=excluded_set,
    )


async def preview_manual_report(
    raw_text: str,
    title: Optional[str] = None,
    excluded_dbs: Optional[List[str]] = None,
) -> Dict[str, Any]:
    """Run AI reasoning & structuring preview on unstructured text without persisting to SQLite."""
    cleaned = _validate_manual_text(raw_text)
    excluded_set = nexus_service._normalize_excluded_dbs(excluded_dbs)
    doc_label = (title or "").strip()[:80] or "Manual_Report_Draft.txt"

    pages, entities, relationships, telemetry, structured_intake = await run_in_threadpool(
        _reason_manual_sync, cleaned, title, doc_label, excluded_set
    )
    related_case = _infer_case_id_from_text_and_entities(pages, entities, None)
    if related_case:
        structured_intake["related_indexed_case_id"] = related_case

    evidence_summary = {
        "total_extracted": len(entities),
        "entities_count": sum(1 for e in entities if e.get("item_kind") == "entity"),
        "identifiers_count": sum(1 for e in entities if e.get("item_kind") == "matching_identifier"),
        "relationships_count": len(relationships),
        "registry_verified": sum(1 for e in entities if e.get("evidence_tier") == "registry_verified"),
        "extracted_unverified": sum(1 for e in entities if e.get("evidence_tier") == "extracted_unverified"),
        "restricted_skipped": sum(1 for e in entities if e.get("evidence_tier") == "restricted_db_skipped"),
    }

    return {
        "structured_intake": structured_intake,
        "extracted_entities": entities,
        "extracted_relationships": relationships,
        "pipeline_telemetry": telemetry,
        "evidence_summary": evidence_summary,
    }


async def process_manual_report(
    raw_text: str,
    title: Optional[str] = None,
    uploaded_by: str = "ANALYST-CONSOLE",
    excluded_dbs: Optional[List[str]] = None,
) -> Dict[str, Any]:
    """Reason over unstructured manual text, persist as live DOC-* dossier, and check all 6 registries."""
    cleaned = _validate_manual_text(raw_text)
    excluded_set = nexus_service._normalize_excluded_dbs(excluded_dbs)
    raw_bytes = cleaned.encode("utf-8")
    sha256_hash = hashlib.sha256(raw_bytes).hexdigest()
    doc_id = f"DOC-{sha256_hash[:8].upper()}"
    clean_title = (title or "").strip()[:90]
    doc_label = clean_title or f"Manual Field Report ({doc_id})"

    pages, entities, relationships, telemetry, structured_intake = await run_in_threadpool(
        _reason_manual_sync, cleaned, title, doc_label, excluded_set
    )
    related_case = _infer_case_id_from_text_and_entities(pages, entities, None)
    if related_case:
        structured_intake["related_indexed_case_id"] = related_case

    display_name = clean_title or structured_intake.get("inferred_title_en") or doc_label

    return _persist_and_queue_candidates(
        doc_id=doc_id,
        filename=display_name[:110],
        file_type="MANUAL_TEXT",
        file_size_bytes=len(raw_bytes),
        sha256_hash=sha256_hash,
        pages=pages,
        entities=entities,
        relationships=relationships,
        telemetry=telemetry,
        linked_case_id=related_case,
        uploaded_by=uploaded_by,
        excluded_dbs=list(excluded_set),
        structured_intake=structured_intake,
    )


def _persist_and_queue_candidates(
    doc_id: str,
    filename: str,
    file_type: str,
    file_size_bytes: int,
    sha256_hash: str,
    pages: List[Dict[str, Any]],
    entities: List[Dict[str, Any]],
    relationships: List[Dict[str, Any]],
    telemetry: Dict[str, Any],
    linked_case_id: str | None,
    uploaded_by: str,
    excluded_dbs: Optional[List[str]] = None,
    queue_candidates: bool = True,
    structured_intake: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    ocr_confs = [float(p["ocr_confidence"]) for p in pages if p.get("ocr_confidence") is not None]
    text_confs = [
        float(p["text_extraction_confidence"])
        for p in pages
        if p.get("text_extraction_confidence") is not None
    ]
    avg_ocr_conf = round(sum(ocr_confs) / len(ocr_confs), 4) if ocr_confs else None
    avg_text_conf = round(sum(text_confs) / len(text_confs), 4) if text_confs else None

    created_at = datetime.now(timezone.utc).isoformat()
    raw_preview = [
        {
            "page": p["page"],
            "ocr_applied": p.get("ocr_applied", False),
            "ocr_confidence": p.get("ocr_confidence"),
            "text_extraction_confidence": p.get("text_extraction_confidence"),
            "confidence_type": p.get("confidence_type", "embedded_digital_text"),
            "extraction_method": p["extraction_method"],
            "ocr_lines_appended": p.get("ocr_lines_appended", 0),
            "line_count": p["line_count"],
            "text_preview": p["text"][:1400],
        }
        for p in pages[:25]
    ]

    entities = sorted(
        entities,
        key=lambda e: (
            str(e.get("entity_type", "")),
            str(e.get("value", "")).strip().lower(),
            str(e.get("document_reference", "")),
        ),
    )
    relationships = sorted(
        relationships,
        key=lambda r: (
            str(r.get("relation_type") or r.get("edge_type") or ""),
            str(r.get("source_value", "")).strip().lower(),
            str(r.get("target_value", "")).strip().lower(),
        ),
    )

    effective_case_id = linked_case_id or doc_id
    candidate_reviews_created = 0
    if queue_candidates:
        clear_doc_reviews_for_case(effective_case_id)
        seen_review_labels: Set[str] = set()
        for idx, ent in enumerate(entities):
            if ent["requires_human_review"] and ent["entity_type"] in {"PERSON", "OFFICIAL", "COMPANY"}:
                clean_ent_val = sanitize_unicode_entity(ent.get("value", ""))
                if not clean_ent_val:
                    continue
                dedup_lbl = clean_ent_val.rstrip(".").lower()
                if dedup_lbl in seen_review_labels:
                    continue
                seen_review_labels.add(dedup_lbl)
                matched_lbl = sanitize_unicode_entity(ent.get("matched_label") or "")
                has_distinct_match = bool(
                    ent.get("matched_node_id")
                    and matched_lbl
                    and matched_lbl.rstrip(".").lower() != clean_ent_val.rstrip(".").lower()
                )
                display_label = f"{clean_ent_val} -> {matched_lbl}" if has_distinct_match else clean_ent_val
                clean_ex = normalize_unicode_text(ent.get("text_excerpt", ""))
                rev_id = f"REV-{doc_id}-{idx + 1}"
                create_review_item(
                    {
                        "review_id": rev_id,
                        "case_id": effective_case_id,
                        "edge_id": f"EDGE-DOC-{doc_id}-{idx + 1}",
                        "source_node": ent.get("matched_node_id") or f"EXTRACTED-{idx + 1}",
                        "target_node": ent.get("matched_node_id") or "CANDIDATE_ENTITY",
                        "entity_label_bn": display_label,
                        "entity_label_en": display_label,
                        "candidate_identifier": ent.get("detected_identifier") or "UNVERIFIED_OCR_MISSING",
                        "match_confidence": ent["match_confidence"],
                        "source_document": ent["document_reference"],
                        "text_excerpt": clean_ex,
                        "status": "pending",
                        "verification_status": "Unverified link",
                        "reviewer_notes": ent["resolution_reason"],
                    }
                )
                candidate_reviews_created += 1

    evidence_summary = {
        "total_extracted": len(entities),
        "entities_count": sum(1 for e in entities if e.get("item_kind") == "entity"),
        "identifiers_count": sum(1 for e in entities if e.get("item_kind") == "matching_identifier"),
        "relationships_count": len(relationships),
        "registry_verified": sum(1 for e in entities if e.get("evidence_tier") == "registry_verified"),
        "extracted_unverified": sum(1 for e in entities if e.get("evidence_tier") == "extracted_unverified"),
        "restricted_skipped": sum(1 for e in entities if e.get("evidence_tier") == "restricted_db_skipped"),
    }

    if linked_case_id:
        live_case_detail = nexus_service.analyze_case(linked_case_id, excluded_dbs=excluded_dbs)
    else:
        live_case_detail = nexus_service.build_live_document_case(
            doc_id=doc_id,
            filename=filename,
            entities=entities,
            relationships=relationships,
            telemetry=telemetry,
            excluded_dbs=excluded_dbs,
            structured_intake=structured_intake,
        )

    record = {
        "doc_id": doc_id,
        "filename": filename,
        "file_type": file_type,
        "file_size_bytes": file_size_bytes,
        "sha256_hash": sha256_hash,
        "pages_count": len(pages),
        "avg_ocr_confidence": avg_ocr_conf,
        "avg_text_extraction_confidence": avg_text_conf,
        "extracted_entities": entities,
        "extracted_relationships": relationships,
        "pipeline_telemetry": telemetry,
        "structured_intake": structured_intake,
        "evidence_summary": evidence_summary,
        "live_case_detail": live_case_detail,
        "candidate_reviews_created": candidate_reviews_created,
        "raw_pages_preview": raw_preview,
        "linked_case_id": effective_case_id,
        "uploaded_by": uploaded_by,
        "created_at": created_at,
    }
    save_uploaded_document(record)

    action_type = "MANUAL_REPORT_AI_REASONING" if file_type == "MANUAL_TEXT" else "DOCUMENT_OCR_NER_EXTRACTION"
    append_audit_log(
        actor=uploaded_by,
        action_type=action_type,
        target_id=doc_id,
        summary=(
            f"Extracted {len(entities)} items and {len(relationships)} relations from {filename} "
            f"({evidence_summary['registry_verified']} verified, {evidence_summary['extracted_unverified']} unverified)."
        ),
        details={
            "filename": filename,
            "file_type": file_type,
            "sha256_hash": sha256_hash,
            "linked_case_id": effective_case_id,
            "evidence_summary": evidence_summary,
            "ner_model_used": telemetry.get("ner_model_used"),
            "ocr_engine_used": telemetry.get("ocr_engine_used"),
        },
    )
    return record
