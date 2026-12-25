"""SQLite persistence layer for Human-in-the-Loop reviews, uploaded documents, and SHA-256 audit logs."""

from datetime import datetime, timezone
import hashlib
import json
import re
import sqlite3
import threading
from typing import Any, Dict, List, Optional
import unicodedata

from backend.config import DB_PATH, UPLOADS_DIR


def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(str(DB_PATH), timeout=10.0, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA busy_timeout=5000;")
    return conn


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _compute_log_hash(prev_hash: str, timestamp: str, actor: str, action_type: str, target_id: str, summary: str) -> str:
    payload = f"{prev_hash}|{timestamp}|{actor}|{action_type}|{target_id}|{summary}"
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


_AUDIT_LOCK = threading.Lock()


def append_audit_log(
    actor: str,
    action_type: str,
    target_id: str,
    summary: str,
    details: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    with _AUDIT_LOCK:
        conn = get_connection()
        try:
            conn.execute("BEGIN IMMEDIATE;")
            cur = conn.cursor()
            row = cur.execute("SELECT curr_hash FROM audit_logs ORDER BY seq_id DESC LIMIT 1").fetchone()
            prev_hash = row["curr_hash"] if row else ("0" * 64)
            ts = _utc_now()
            curr_hash = _compute_log_hash(prev_hash, ts, actor, action_type, target_id, summary)
            log_id = f"LOG-{curr_hash[:10].upper()}"
            details_str = json.dumps(details or {}, ensure_ascii=False)
            cur.execute(
                """
                INSERT INTO audit_logs (log_id, timestamp, actor, action_type, target_id, summary, details_json, prev_hash, curr_hash)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (log_id, ts, actor, action_type, target_id, summary, details_str, prev_hash, curr_hash),
            )
            conn.commit()
            return {
                "seq_id": cur.lastrowid,
                "log_id": log_id,
                "timestamp": ts,
                "actor": actor,
                "action_type": action_type,
                "target_id": target_id,
                "summary": summary,
                "details": details or {},
                "prev_hash": prev_hash,
                "curr_hash": curr_hash,
            }
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()


def init_db() -> None:
    conn = get_connection()
    try:
        cur = conn.cursor()
        cur.execute("PRAGMA journal_mode=WAL;")
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS review_queue (
                review_id TEXT PRIMARY KEY,
                case_id TEXT NOT NULL,
                edge_id TEXT NOT NULL,
                source_node TEXT NOT NULL,
                target_node TEXT NOT NULL,
                entity_label_bn TEXT NOT NULL,
                entity_label_en TEXT NOT NULL,
                candidate_identifier TEXT NOT NULL,
                match_confidence REAL NOT NULL,
                source_document TEXT NOT NULL,
                text_excerpt TEXT NOT NULL,
                status TEXT NOT NULL,
                verification_status TEXT NOT NULL,
                reviewer_id TEXT,
                reviewer_notes TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS uploaded_documents (
                doc_id TEXT PRIMARY KEY,
                filename TEXT NOT NULL,
                file_type TEXT NOT NULL,
                file_size_bytes INTEGER NOT NULL,
                sha256_hash TEXT NOT NULL,
                pages_count INTEGER NOT NULL,
                avg_ocr_confidence REAL,
                avg_text_extraction_confidence REAL,
                extracted_entities_json TEXT NOT NULL,
                extracted_relationships_json TEXT DEFAULT '[]',
                pipeline_telemetry_json TEXT DEFAULT '{}',
                structured_intake_json TEXT DEFAULT '{}',
                live_case_payload_json TEXT DEFAULT '{}',
                raw_pages_json TEXT NOT NULL,
                linked_case_id TEXT,
                uploaded_by TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        # Safe additive migrations for existing SQLite databases
        existing_cols = {
            row["name"]
            for row in cur.execute("PRAGMA table_info(uploaded_documents)").fetchall()
        }
        migrations = [
            ("avg_text_extraction_confidence", "REAL"),
            ("extracted_relationships_json", "TEXT DEFAULT '[]'"),
            ("pipeline_telemetry_json", "TEXT DEFAULT '{}'"),
            ("structured_intake_json", "TEXT DEFAULT '{}'"),
            ("live_case_payload_json", "TEXT DEFAULT '{}'"),
        ]
        for col_name, col_def in migrations:
            if col_name not in existing_cols:
                cur.execute(f"ALTER TABLE uploaded_documents ADD COLUMN {col_name} {col_def}")
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS audit_logs (
                seq_id INTEGER PRIMARY KEY AUTOINCREMENT,
                log_id TEXT NOT NULL,
                timestamp TEXT NOT NULL,
                actor TEXT NOT NULL,
                action_type TEXT NOT NULL,
                target_id TEXT NOT NULL,
                summary TEXT NOT NULL,
                details_json TEXT NOT NULL,
                prev_hash TEXT NOT NULL,
                curr_hash TEXT NOT NULL
            )
            """
        )
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS live_registry_updates (
                registry_key TEXT NOT NULL,
                external_record_id TEXT NOT NULL,
                payload_json TEXT NOT NULL,
                source_system TEXT NOT NULL,
                synced_at TEXT NOT NULL,
                PRIMARY KEY (registry_key, external_record_id)
            )
            """
        )
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS case_investigations (
                case_id TEXT PRIMARY KEY,
                investigation_status TEXT NOT NULL,
                officer_note TEXT DEFAULT '',
                updated_by TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )
        conn.commit()
    finally:
        conn.close()

    _cleanup_corrupted_review_rows()
    seed_baseline_reviews()


def _normalize_db_marks(text: str) -> str:
    """Normalize Unicode NFC, strip CJK/zero-width OCR garbage, and collapse doubled combining marks."""
    if not text:
        return ""
    s = unicodedata.normalize("NFC", str(text))
    s = s.replace("\u200b", "").replace("\ufeff", "").replace("\u00ad", "")
    s = s.replace("（", "(").replace("）", ")").replace("：", ":")
    s = re.sub(r"[\u3000-\u303F\u4E00-\u9FFF]+", " ", s)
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
    cleaned = re.sub(r"[ \t]+", " ", "".join(out)).strip()
    while cleaned and unicodedata.category(cleaned[0]) in {"Mn", "Mc", "Me", "Cf"}:
        cleaned = cleaned[1:].lstrip()
    return cleaned


def _has_broken_leading_mark(text: str) -> bool:
    s = _normalize_db_marks(text).strip()
    if not s:
        return True
    if unicodedata.category(s[0]) in {"Mn", "Mc", "Me", "Cf"}:
        return True
    for tok in s.split():
        clean_tok = tok.strip("()[]{}.,;:-'\"")
        if clean_tok and unicodedata.category(clean_tok[0]) in {"Mn", "Mc", "Me", "Cf"}:
            return True
    return False


_LEGACY_BAD_REVIEW_LABELS = {
    "nid on scan",
    "proprietor nid on scan",
    "builders ltd",
    "ও টিইসি",
    "সি কনস্ট্রাকশন লিমিটেড",
    "hbubur rahman",
    "fiqul islam khan",
    "fiqul islam chowdh",
    "tanvir ahmed chowdh",
    "shafikul",
    "eslam",
    "esla",
    "khondo",
    "eft ltd",
    "local government engineering department",
    "local government engineering",
    "health engineering department",
    "health engineering",
    "মোঃ মাহবুবুর",
    "engineering & builders ltd",
    "construction ltd",
    "equipment & traders",
    "dr. shafiqul islam",
    "vanguard engineering or",
    "padma engineering & builders",
    "vanguard engineering orbit consultancy",
    "vanguardengineering orbitconsultancy",
    "vanguardengineering",
    "orbitconsultancy",
    "orbit consultancy",
    "vanguard engineering",
}

_LEGACY_BAD_SUBSTRINGS = (
    "frastructure",
    "rtgs to ",
    "beftn to ",
    "(cbl-2002",
    "(comp-0002",
    "(node a)",
    "(node b)",
    "(reg no:",
)


def clear_doc_reviews_for_case(case_id: str) -> None:
    """Remove prior document-extracted review rows for a case before queuing a fresh upload batch."""
    if not case_id:
        return
    conn = get_connection()
    try:
        cur = conn.cursor()
        cur.execute(
            "DELETE FROM review_queue WHERE review_id LIKE 'REV-DOC-%' AND case_id = ?",
            (case_id,),
        )
        conn.commit()
    finally:
        conn.close()


def _cleanup_corrupted_review_rows() -> None:
    """Remove legacy broken/duplicate review fragments and normalize remaining labels & excerpts."""
    conn = get_connection()
    try:
        cur = conn.cursor()
        rows = cur.execute(
            "SELECT review_id, case_id, entity_label_bn, entity_label_en, text_excerpt FROM review_queue ORDER BY updated_at DESC, created_at DESC"
        ).fetchall()
        seen_doc_pairs = set()
        for row in rows:
            rid = row["review_id"]
            cid = str(row["case_id"] or "")
            raw_bn = str(row["entity_label_bn"] or "")
            raw_en = str(row["entity_label_en"] or "")
            raw_ex = str(row["text_excerpt"] or "")
            bn_lbl = _normalize_db_marks(raw_bn)
            en_lbl = _normalize_db_marks(raw_en)
            excerpt = _normalize_db_marks(raw_ex)
            bn_low = bn_lbl.strip().lower()
            en_low = en_lbl.strip().lower()
            is_bad_fragment = (
                _has_broken_leading_mark(raw_bn)
                or _has_broken_leading_mark(raw_en)
                or bn_low in _LEGACY_BAD_REVIEW_LABELS
                or en_low in _LEGACY_BAD_REVIEW_LABELS
                or any(sub in bn_low or sub in en_low for sub in _LEGACY_BAD_SUBSTRINGS)
                or bn_low.startswith("ও ")
                or bool(re.match(r"^[a-z]", bn_lbl))
                or (raw_bn.count("(") != raw_bn.count(")") and not rid.startswith("REV-CASE"))
                or (len(bn_lbl) <= 6 and not rid.startswith("REV-CASE"))
            )
            if not rid.startswith("REV-CASE") and is_bad_fragment:
                cur.execute("DELETE FROM review_queue WHERE review_id = ?", (rid,))
                continue
            if " -> " in en_lbl:
                parts = [p.strip() for p in en_lbl.split("->", 1)]
                if len(parts) == 2 and parts[0].rstrip(".").lower() == parts[1].rstrip(".").lower():
                    en_lbl = parts[0]
                    if " -> " in bn_lbl:
                        bn_lbl = parts[0]
            if rid.startswith("REV-DOC-"):
                dedup_k = (cid, bn_lbl.rstrip(".").lower())
                if dedup_k in seen_doc_pairs:
                    cur.execute("DELETE FROM review_queue WHERE review_id = ?", (rid,))
                    continue
                seen_doc_pairs.add(dedup_k)
            if bn_lbl != raw_bn or en_lbl != raw_en or excerpt != raw_ex:
                cur.execute(
                    "UPDATE review_queue SET entity_label_bn = ?, entity_label_en = ?, text_excerpt = ? WHERE review_id = ?",
                    (bn_lbl, en_lbl, excerpt, rid),
                )
        conn.commit()
    finally:
        conn.close()


def seed_baseline_reviews() -> None:
    now = _utc_now()
    baseline_items = [
        (
            "REV-CASE3-PER0007",
            "CASE_3_AMBIGUOUS_IDENTITY_HUMAN_REVIEW",
            "EDGE-00019",
            "PER-0006",
            "PER-0007",
            "ড. শফিকুল ইসলাম খন্দকার <-> শফিকুল ইসলাম খন্দকার (সম্ভাব্য ভাই/এজেন্ট)",
            "Dr. Shafiqul Islam Khandaker <-> Shafikul Eslam Khondoker (Fuzzy 87% Candidate Match)",
            "UNVERIFIED_OCR_MISSING",
            0.87,
            "ER-CANDIDATE-MATCH-0003 / nexusproof_sample_ocr_contracts_pack.pdf#page=3",
            "Fuzzy Name Similarity (87%) and partial Gulshan-2 address overlap detected; primary 10/17-digit NID is missing in OCR scan.",
            "pending",
            "Unverified link",
            None,
            "Awaiting certified NID / RJSC / DNCC Trade License cross-check by authorized human reviewer.",
            now,
            now,
        ),
        (
            "REV-CASE3-OWN0005",
            "CASE_3_AMBIGUOUS_IDENTITY_HUMAN_REVIEW",
            "EDGE-00018",
            "PER-0007",
            "COMP-0005",
            "শফিকুল ইসলাম খন্দকার -> খন্দকার ইকুইপমেন্ট অ্যান্ড ট্রেডার্স",
            "Shafikul Eslam Khondoker -> Khondoker Equipment & Traders (TRAD/DNCC/044810/2024)",
            "UNVERIFIED_OCR_MISSING",
            0.72,
            "OCR-SCAN-TL-2024-44810#page=1",
            "OCR extracted proprietor name 'Shafikul Eslam Khondoker' from scanned Trade License; NID field unreadable/blank.",
            "pending",
            "Unverified link",
            None,
            "Pending manual verification of proprietor NID on certified DNCC Trade License copy.",
            now,
            now,
        ),
        (
            "REV-CASE5-VITAL0010",
            "CASE_5_DECEASED_OWNER_ANOMALY",
            "EDGE-00025",
            "PER-0010",
            "COMP-0009",
            "মরহুম এনায়েত উল্লাহ মজুমদার -> মজুমদার বিল্ডার্স অ্যান্ড ড্রেজিং লিমিটেড",
            "Enayet Ullah Majumder (Deceased 2023-11-14) -> Majumder Builders & Dredging Ltd.",
            "1955771010",
            1.0,
            "RJSC-FORM-XII-2025-9009",
            "BDRIS Death Registry records death date 2023-11-14, yet RJSC 2025-01-15 Form XII filing lists active signatory.",
            "pending",
            "Potential concern",
            None,
            "Temporal vital-status mismatch flagged for corporate registry integrity audit.",
            now,
            now,
        ),
    ]

    conn = get_connection()
    added_any = False
    try:
        cur = conn.cursor()
        for item in baseline_items:
            exists = cur.execute(
                "SELECT 1 FROM review_queue WHERE review_id = ?", (item[0],)
            ).fetchone()
            if not exists:
                cur.execute(
                    """
                    INSERT INTO review_queue (
                        review_id, case_id, edge_id, source_node, target_node,
                        entity_label_bn, entity_label_en, candidate_identifier,
                        match_confidence, source_document, text_excerpt,
                        status, verification_status, reviewer_id, reviewer_notes,
                        created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    item,
                )
                added_any = True
        conn.commit()
    finally:
        conn.close()

    if added_any:
        append_audit_log(
            actor="SYSTEM_BOOTSTRAP",
            action_type="DATABASE_INITIALIZED",
            target_id="nexusproof.db",
            summary="Initialized NexusProof SQLite database and seeded Human-in-the-Loop candidate verification queue.",
            details={"seeded_items": [b[0] for b in baseline_items]},
        )


def list_review_queue(status: Optional[str] = None) -> List[Dict[str, Any]]:
    conn = get_connection()
    try:
        cur = conn.cursor()
        if status:
            rows = cur.execute(
                "SELECT * FROM review_queue WHERE status = ? ORDER BY updated_at DESC", (status,)
            ).fetchall()
        else:
            rows = cur.execute("SELECT * FROM review_queue ORDER BY created_at ASC").fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


def get_review_item(review_id: str) -> Optional[Dict[str, Any]]:
    conn = get_connection()
    try:
        cur = conn.cursor()
        row = cur.execute("SELECT * FROM review_queue WHERE review_id = ?", (review_id,)).fetchone()
        return dict(row) if row else None
    finally:
        conn.close()


def create_review_item(item: Dict[str, Any]) -> Dict[str, Any]:
    now = _utc_now()
    conn = get_connection()
    try:
        cur = conn.cursor()
        cur.execute(
            """
            INSERT OR REPLACE INTO review_queue (
                review_id, case_id, edge_id, source_node, target_node,
                entity_label_bn, entity_label_en, candidate_identifier,
                match_confidence, source_document, text_excerpt,
                status, verification_status, reviewer_id, reviewer_notes,
                created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                item["review_id"],
                item.get("case_id", "DOCUMENT_INTAKE_CANDIDATE"),
                item.get("edge_id", "CANDIDATE-EDGE"),
                item.get("source_node", "OCR-ENTITY"),
                item.get("target_node", "UNKNOWN"),
                item.get("entity_label_bn", item.get("entity_label_en", "")),
                item.get("entity_label_en", ""),
                item.get("candidate_identifier", "UNVERIFIED_OCR_MISSING"),
                float(item.get("match_confidence", 0.75)),
                item.get("source_document", "uploaded_document"),
                item.get("text_excerpt", ""),
                item.get("status", "pending"),
                item.get("verification_status", "Unverified link"),
                item.get("reviewer_id"),
                item.get("reviewer_notes", ""),
                now,
                now,
            ),
        )
        conn.commit()
    finally:
        conn.close()
    return get_review_item(item["review_id"])  # type: ignore


def update_review_decision(
    review_id: str,
    decision: str,
    reviewer_id: str,
    verified_identifier: Optional[str],
    reviewer_notes: str,
) -> Optional[Dict[str, Any]]:
    now = _utc_now()
    if decision == "approve":
        new_status = "approved"
        new_verif = "Verified fact"
    elif decision == "reject":
        new_status = "rejected"
        new_verif = "No matching evidence found"
    elif decision == "pending":
        new_status = "pending"
        new_verif = "Unverified link"
    else:
        new_status = "on_hold"
        new_verif = "Unverified link"

    conn = get_connection()
    try:
        cur = conn.cursor()
        existing = cur.execute("SELECT * FROM review_queue WHERE review_id = ?", (review_id,)).fetchone()
        if not existing:
            return None
        ident = verified_identifier.strip() if verified_identifier else existing["candidate_identifier"]
        cur.execute(
            """
            UPDATE review_queue
            SET status = ?, verification_status = ?, reviewer_id = ?, candidate_identifier = ?,
                reviewer_notes = ?, updated_at = ?
            WHERE review_id = ?
            """,
            (new_status, new_verif, reviewer_id, ident, reviewer_notes, now, review_id),
        )
        conn.commit()
    finally:
        conn.close()

    updated = get_review_item(review_id)
    append_audit_log(
        actor=reviewer_id,
        action_type=f"HUMAN_REVIEW_{decision.upper()}",
        target_id=review_id,
        summary=f"Reviewer {reviewer_id} marked {review_id} ({existing['edge_id']}) as {new_status} -> {new_verif}.",
        details={
            "edge_id": existing["edge_id"],
            "case_id": existing["case_id"],
            "decision": decision,
            "new_verification_status": new_verif,
            "verified_identifier": ident,
            "notes": reviewer_notes,
        },
    )
    return updated


def reset_reviews_to_baseline(actor: str = "ANALYST-CONSOLE") -> List[Dict[str, Any]]:
    now = _utc_now()
    conn = get_connection()
    try:
        cur = conn.cursor()
        cur.execute(
            """
            DELETE FROM review_queue
            WHERE review_id NOT IN ('REV-CASE3-PER0007', 'REV-CASE3-OWN0005', 'REV-CASE5-VITAL0010')
              AND case_id NOT IN (SELECT doc_id FROM uploaded_documents)
            """
        )
        cur.execute("DELETE FROM uploaded_documents WHERE filename = 'test_ledger.csv'")
        cur.execute(
            """
            UPDATE review_queue
            SET status = 'pending',
                verification_status = CASE
                    WHEN review_id = 'REV-CASE5-VITAL0010' THEN 'Potential concern'
                    ELSE 'Unverified link'
                END,
                candidate_identifier = CASE
                    WHEN review_id IN ('REV-CASE3-PER0007', 'REV-CASE3-OWN0005') THEN 'UNVERIFIED_OCR_MISSING'
                    ELSE candidate_identifier
                END,
                reviewer_id = NULL,
                updated_at = ?
            WHERE review_id IN ('REV-CASE3-PER0007', 'REV-CASE3-OWN0005', 'REV-CASE5-VITAL0010')
            """,
            (now,),
        )
        conn.commit()
    finally:
        conn.close()

    append_audit_log(
        actor=actor,
        action_type="REVIEW_QUEUE_RESET",
        target_id="review_queue",
        summary="Reset baseline candidate matches to initial unverified state for reproducible evaluation.",
        details={},
    )
    return list_review_queue()


def save_uploaded_document(record: Dict[str, Any]) -> None:
    conn = get_connection()
    try:
        cur = conn.cursor()
        # Use -1.0 sentinel if avg_ocr_confidence is None to stay compatible with legacy NOT NULL column
        raw_ocr_conf = record.get("avg_ocr_confidence")
        db_ocr_conf = float(raw_ocr_conf) if raw_ocr_conf is not None else -1.0
        raw_text_conf = record.get("avg_text_extraction_confidence")
        db_text_conf = float(raw_text_conf) if raw_text_conf is not None else None
        cur.execute(
            """
            INSERT OR REPLACE INTO uploaded_documents (
                doc_id, filename, file_type, file_size_bytes, sha256_hash,
                pages_count, avg_ocr_confidence, avg_text_extraction_confidence,
                extracted_entities_json, extracted_relationships_json,
                pipeline_telemetry_json, structured_intake_json, live_case_payload_json,
                raw_pages_json, linked_case_id, uploaded_by, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                record["doc_id"],
                record["filename"],
                record["file_type"],
                int(record["file_size_bytes"]),
                record["sha256_hash"],
                int(record["pages_count"]),
                db_ocr_conf,
                db_text_conf,
                json.dumps(record.get("extracted_entities", []), ensure_ascii=False),
                json.dumps(record.get("extracted_relationships", []), ensure_ascii=False),
                json.dumps(record.get("pipeline_telemetry", {}), ensure_ascii=False),
                json.dumps(record.get("structured_intake") or {}, ensure_ascii=False),
                json.dumps(record.get("live_case_detail") or {}, ensure_ascii=False),
                json.dumps(record.get("raw_pages_preview", []), ensure_ascii=False),
                record.get("linked_case_id"),
                record.get("uploaded_by", "ANALYST-CONSOLE"),
                record["created_at"],
            ),
        )
        conn.commit()
    finally:
        conn.close()


def _hydrate_uploaded_doc_row(row: sqlite3.Row) -> Dict[str, Any]:
    d = dict(row)
    ocr_val = d.get("avg_ocr_confidence")
    if ocr_val is not None and float(ocr_val) < 0:
        d["avg_ocr_confidence"] = None
    entities = json.loads(d.pop("extracted_entities_json") or "[]")
    relationships = json.loads(d.pop("extracted_relationships_json", "[]") or "[]")
    d["extracted_entities"] = entities
    d["extracted_relationships"] = relationships
    d["pipeline_telemetry"] = json.loads(d.pop("pipeline_telemetry_json", "{}") or "{}")
    structured_raw = json.loads(d.pop("structured_intake_json", "{}") or "{}")
    d["structured_intake"] = structured_raw if structured_raw else None
    live_case_raw = json.loads(d.pop("live_case_payload_json", "{}") or "{}")
    d["live_case_detail"] = live_case_raw if live_case_raw else None
    d["raw_pages_preview"] = json.loads(d.pop("raw_pages_json") or "[]")
    d["evidence_summary"] = {
        "total_extracted": len(entities),
        "entities_count": sum(1 for e in entities if e.get("item_kind") == "entity"),
        "identifiers_count": sum(1 for e in entities if e.get("item_kind") == "matching_identifier"),
        "relationships_count": len(relationships),
        "registry_verified": sum(1 for e in entities if e.get("evidence_tier") == "registry_verified"),
        "extracted_unverified": sum(1 for e in entities if e.get("evidence_tier") == "extracted_unverified"),
        "restricted_skipped": sum(1 for e in entities if e.get("evidence_tier") == "restricted_db_skipped"),
    }
    d["candidate_reviews_created"] = sum(
        1
        for e in entities
        if e.get("requires_human_review") and e.get("entity_type") in {"PERSON", "OFFICIAL", "COMPANY"}
    )
    return d


def list_uploaded_documents() -> List[Dict[str, Any]]:
    conn = get_connection()
    try:
        cur = conn.cursor()
        rows = cur.execute("SELECT * FROM uploaded_documents ORDER BY created_at DESC").fetchall()
        return [_hydrate_uploaded_doc_row(r) for r in rows]
    finally:
        conn.close()


def get_uploaded_document(doc_id: str) -> Optional[Dict[str, Any]]:
    conn = get_connection()
    try:
        cur = conn.cursor()
        row = cur.execute("SELECT * FROM uploaded_documents WHERE doc_id = ?", (doc_id,)).fetchone()
        return _hydrate_uploaded_doc_row(row) if row else None
    finally:
        conn.close()


def delete_uploaded_document(doc_id: str, actor: str = "ANALYST-CONSOLE") -> bool:
    """Delete a persisted uploaded document, its disk artifact, and orphan pending reviews."""
    conn = get_connection()
    deleted_filename = ""
    try:
        cur = conn.cursor()
        row = cur.execute(
            "SELECT filename FROM uploaded_documents WHERE doc_id = ?", (doc_id,)
        ).fetchone()
        if not row:
            return False
        deleted_filename = str(row["filename"])
        cur.execute("DELETE FROM uploaded_documents WHERE doc_id = ?", (doc_id,))
        cur.execute(
            "DELETE FROM review_queue WHERE review_id LIKE ? AND status = 'pending'",
            (f"REV-{doc_id}-%",),
        )
        conn.commit()
    finally:
        conn.close()

    for fpath in UPLOADS_DIR.glob(f"{doc_id}_*"):
        try:
            fpath.unlink(missing_ok=True)
        except OSError:
            pass

    append_audit_log(
        actor=actor,
        action_type="DOCUMENT_DELETED",
        target_id=doc_id,
        summary=f"Deleted uploaded document {doc_id} ({deleted_filename}) and its stored upload artifact.",
        details={"filename": deleted_filename},
    )
    return True


def verify_audit_chain() -> Dict[str, Any]:
    """Verify full SHA-256 hash chain integrity across all audit_logs rows."""
    conn = get_connection()
    try:
        cur = conn.cursor()
        rows = cur.execute("SELECT * FROM audit_logs ORDER BY seq_id ASC").fetchall()
    finally:
        conn.close()

    expected_prev = "0" * 64
    for r in rows:
        expected_curr = _compute_log_hash(
            expected_prev,
            r["timestamp"],
            r["actor"],
            r["action_type"],
            r["target_id"],
            r["summary"],
        )
        if r["prev_hash"] != expected_prev or r["curr_hash"] != expected_curr:
            return {
                "valid": False,
                "total_entries": len(rows),
                "broken_seq_id": int(r["seq_id"]),
            }
        expected_prev = r["curr_hash"]

    return {
        "valid": True,
        "total_entries": len(rows),
        "broken_seq_id": None,
    }


def list_audit_logs(limit: int = 100) -> List[Dict[str, Any]]:
    conn = get_connection()
    try:
        cur = conn.cursor()
        rows = cur.execute(
            "SELECT * FROM audit_logs ORDER BY seq_id DESC LIMIT ?", (limit,)
        ).fetchall()
        out = []
        for r in rows:
            d = dict(r)
            d["details"] = json.loads(d.pop("details_json"))
            out.append(d)
        return out
    finally:
        conn.close()


def _extract_live_record_id(row: Dict[str, Any]) -> str:
    for key in (
        "contract_id",
        "tender_id",
        "company_id",
        "person_id",
        "record_id",
        "tx_id",
        "oversight_record_id",
        "id",
    ):
        val = str(row.get(key) or "").strip()
        if val:
            return val
    payload = json.dumps(row, sort_keys=True, ensure_ascii=False)
    return hashlib.md5(payload.encode("utf-8")).hexdigest()[:16].upper()


def upsert_live_registry_records(
    registry_key: str,
    records: List[Dict[str, Any]],
    source_system: str,
    actor: str = "GOV_API_SYNC",
) -> int:
    """Bulk-upsert daily/live external registry API rows into SQLite inside a single transaction."""
    if not records:
        return 0
    now = _utc_now()
    conn = get_connection()
    count = 0
    try:
        cur = conn.cursor()
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS live_registry_updates (
                registry_key TEXT NOT NULL,
                external_record_id TEXT NOT NULL,
                payload_json TEXT NOT NULL,
                source_system TEXT NOT NULL,
                synced_at TEXT NOT NULL,
                PRIMARY KEY (registry_key, external_record_id)
            )
            """
        )
        batch = []
        for raw_row in records:
            clean_row = {str(k): ("" if v is None else str(v)) for k, v in raw_row.items()}
            ext_id = _extract_live_record_id(clean_row)
            batch.append(
                (
                    registry_key,
                    ext_id,
                    json.dumps(clean_row, ensure_ascii=False),
                    source_system,
                    now,
                )
            )
            count += 1
        cur.executemany(
            """
            INSERT OR REPLACE INTO live_registry_updates (
                registry_key, external_record_id, payload_json, source_system, synced_at
            ) VALUES (?, ?, ?, ?, ?)
            """,
            batch,
        )
        conn.commit()
    finally:
        conn.close()

    append_audit_log(
        actor=actor,
        action_type="LIVE_REGISTRY_API_SYNC",
        target_id=registry_key,
        summary=f"Synced {count} live record(s) into {registry_key} from {source_system}.",
        details={"registry_key": registry_key, "source_system": source_system, "records_synced": count},
    )
    return count


def list_live_registry_records(registry_key: Optional[str] = None) -> List[Dict[str, Any]]:
    """Retrieve live-synced registry rows (safe if table does not exist yet)."""
    conn = get_connection()
    try:
        cur = conn.cursor()
        exists = cur.execute(
            "SELECT 1 FROM sqlite_master WHERE type='table' AND name='live_registry_updates'"
        ).fetchone()
        if not exists:
            return []
        if registry_key:
            rows = cur.execute(
                "SELECT payload_json FROM live_registry_updates WHERE registry_key = ? ORDER BY synced_at ASC",
                (registry_key,),
            ).fetchall()
        else:
            rows = cur.execute(
                "SELECT payload_json FROM live_registry_updates ORDER BY synced_at ASC"
            ).fetchall()
        return [json.loads(r["payload_json"]) for r in rows if r["payload_json"]]
    finally:
        conn.close()


def delete_live_registry_source(source_system: str, actor: str = "ADMIN_CLEANUP") -> int:
    """Remove synced rows belonging to a specific external source_system tag."""
    conn = get_connection()
    removed = 0
    try:
        cur = conn.cursor()
        exists = cur.execute(
            "SELECT 1 FROM sqlite_master WHERE type='table' AND name='live_registry_updates'"
        ).fetchone()
        if exists:
            cur.execute("DELETE FROM live_registry_updates WHERE source_system = ?", (source_system,))
            removed = cur.rowcount or 0
            conn.commit()
    finally:
        conn.close()

    append_audit_log(
        actor=actor,
        action_type="LIVE_REGISTRY_SOURCE_CLEARED",
        target_id=source_system,
        summary=f"Cleared {removed} live-synced record(s) for source '{source_system}'.",
        details={"source_system": source_system, "removed_count": removed},
    )
    return removed


def list_case_investigations() -> Dict[str, Dict[str, Any]]:
    """Return manual investigation completion state keyed by case_id."""
    conn = get_connection()
    try:
        cur = conn.cursor()
        exists = cur.execute(
            "SELECT 1 FROM sqlite_master WHERE type='table' AND name='case_investigations'"
        ).fetchone()
        if not exists:
            return {}
        rows = cur.execute(
            "SELECT case_id, investigation_status, officer_note, updated_by, updated_at FROM case_investigations"
        ).fetchall()
        return {
            r["case_id"]: {
                "case_id": r["case_id"],
                "investigation_status": r["investigation_status"],
                "officer_note": r["officer_note"] or "",
                "updated_by": r["updated_by"],
                "updated_at": r["updated_at"],
            }
            for r in rows
        }
    finally:
        conn.close()


def set_case_investigation_status(
    case_id: str,
    status: str,
    officer_note: str = "",
    updated_by: str = "INVESTIGATOR-01",
) -> Dict[str, Any]:
    """Persist manual completion state ('completed' or 'pending') for a case and append to audit chain."""
    clean_status = "completed" if str(status).lower() == "completed" else "pending"
    clean_note = _normalize_db_marks(officer_note or "")[:500]
    now = _utc_now()
    conn = get_connection()
    try:
        cur = conn.cursor()
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS case_investigations (
                case_id TEXT PRIMARY KEY,
                investigation_status TEXT NOT NULL,
                officer_note TEXT DEFAULT '',
                updated_by TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )
        cur.execute(
            """
            INSERT OR REPLACE INTO case_investigations (
                case_id, investigation_status, officer_note, updated_by, updated_at
            ) VALUES (?, ?, ?, ?, ?)
            """,
            (case_id, clean_status, clean_note, updated_by, now),
        )
        conn.commit()
    finally:
        conn.close()

    append_audit_log(
        actor=updated_by,
        action_type="CASE_INVESTIGATION_UPDATED",
        target_id=case_id,
        summary=(
            f"Marked case {case_id} investigation as {clean_status.upper()}"
            + (f" ({clean_note})" if clean_note else ".")
        ),
        details={"case_id": case_id, "status": clean_status, "note": clean_note},
    )
    return {
        "case_id": case_id,
        "investigation_status": clean_status,
        "officer_note": clean_note,
        "updated_by": updated_by,
        "updated_at": now,
    }
