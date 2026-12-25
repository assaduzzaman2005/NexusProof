"""FastAPI application entrypoint for NexusProof Forensic Intelligence Platform."""

from contextlib import asynccontextmanager
import importlib.util
import logging
from pathlib import Path
import time
from typing import List, Optional

from fastapi import FastAPI, File, Form, HTTPException, Query, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response

from backend.config import ALLOWED_ORIGINS, MODELS_DIR
from backend.connectors import connector_hub
from backend.database import (
    append_audit_log,
    delete_uploaded_document,
    get_connection,
    init_db,
    list_audit_logs,
    list_review_queue,
    list_uploaded_documents,
    reset_reviews_to_baseline,
    set_case_investigation_status,
    update_review_decision,
    verify_audit_chain,
)
from backend.engine_service import nexus_service
from backend.ocr_ner_service import (
    get_ocr_ner_pipeline,
    preview_manual_report,
    process_manual_report,
    process_uploaded_document,
)
from backend.schemas import (
    AnalysisRunRequest,
    AuditEventRequest,
    AuditLogEntry,
    CaseDetailResponse,
    CaseInvestigationUpdateRequest,
    CaseSummaryItem,
    DashboardSummaryResponse,
    DemoScenarioItem,
    DocumentUploadResponse,
    FourEyesUnmaskRequest,
    FourEyesUnmaskResponse,
    GraphResponse,
    LiveRegistrySyncRequest,
    LiveRegistrySyncResponse,
    ManualReportPreviewResponse,
    ManualReportRequest,
    ReviewQueueItem,
    ReviewVerifyRequest,
    SystemStatusResponse,
)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("nexusproof.api")

DEMO_SCENARIOS: List[dict] = [
    {
        "scenario_id": "DEMO-1-CLEAN",
        "case_id": "CASE_1_CLEAN_PROCUREMENT",
        "badge_en": "Clean Baseline",
        "badge_bn": "স্বাভাবিক ক্রয়",
        "title_en": "Clean Open Tender Verification",
        "title_bn": "স্বাভাবিক উন্মুক্ত দরপত্র যাচাই",
        "pitch_en": "6/6 registries verified clean — shows how NexusProof avoids false accusations.",
        "pitch_bn": "৬টি ডেটাবেসেই স্বাভাবিক মিল — অযথা False Positive এড়ানোর প্রমাণ।",
        "suggested_excluded_dbs": [],
        "accent": "emerald",
    },
    {
        "scenario_id": "DEMO-2-ONEWAY",
        "case_id": "CASE_2_VERIFIED_CONFLICT_AND_PAYMENT_PATH",
        "badge_en": "One-Way + Soft Clue",
        "badge_bn": "একমুখী প্রবাহ",
        "title_en": "Family Conflict & One-Way Payment Trail",
        "title_bn": "স্বার্থের সংঘাত ও একমুখী অর্থ প্রবাহ",
        "pitch_en": "Detects indirect risk without a cycle plus marks shared address as Soft Clue only.",
        "pitch_bn": "সাইকেল ছাড়াও একমুখী লেনদেনের ঝুঁকি ধরে এবং অভিন্ন ঠিকানাকে Soft Clue দেখায়।",
        "suggested_excluded_dbs": [],
        "accent": "blue",
    },
    {
        "scenario_id": "DEMO-3-HITL",
        "case_id": "CASE_3_AMBIGUOUS_IDENTITY_HUMAN_REVIEW",
        "badge_en": "Human Oversight",
        "badge_bn": "মানব যাচাই",
        "title_en": "87% Fuzzy Name Match Held for Officer",
        "title_bn": "৮৭% নামের মিল — মানব যাচাই বাধ্যতামূলক",
        "pitch_en": "Never auto-merges missing NID scans; lets investigators approve or reject live.",
        "pitch_bn": "NID না থাকলে স্বয়ংক্রিয় লিংক করে না; মানব পর্যালোচকের সিদ্ধান্ত নেয়।",
        "suggested_excluded_dbs": [],
        "accent": "amber",
    },
    {
        "scenario_id": "DEMO-4-CYCLE",
        "case_id": "CASE_4_TRUE_FINANCIAL_CYCLE",
        "badge_en": "Cycle + Restricted",
        "badge_bn": "চক্রাকার প্রবাহ",
        "title_en": "Circular Bank Flow & Restricted DB Toggle",
        "title_bn": "চক্রাকার ব্যাংক লেনদেন ও সীমাবদ্ধ DB পরীক্ষা",
        "pitch_en": "Traces multi-hop loop returning to contractor; toggle BFIU off to show access boundary.",
        "pitch_bn": "টাকা ঘুরে ফেরত আসার লুপ দেখায়; BFIU বন্ধ করলে সীমাবদ্ধতা কীভাবে কাজ করে দেখুন।",
        "suggested_excluded_dbs": [],
        "accent": "rose",
    },
]


def _parse_excluded_dbs(raw: Optional[str]) -> Optional[List[str]]:
    if not raw:
        return None
    items = [item.strip() for item in raw.split(",") if item.strip()]
    return items or None


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="NexusProof Forensic Procurement & Financial Network API",
    version="1.4.0",
    description=(
        "Evidence-led, non-accusatory procurement and financial network analysis API "
        "serving CivicSphere AI, FinSphere AI, and JusticeSphere AI."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_origin_regex=r"^(https://.*\.vercel\.app|http://(localhost|127\.0\.0\.1)(:\d+)?)$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Process-Time-Ms"],
)


@app.middleware("http")
async def add_process_time_header(request: Request, call_next):
    start = time.perf_counter()
    response = await call_next(request)
    elapsed_ms = round((time.perf_counter() - start) * 1000, 2)
    response.headers["X-Process-Time-Ms"] = str(elapsed_ms)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "SAMEORIGIN"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    if request.url.path.startswith(
        ("/api/cases", "/api/reports", "/api/security", "/api/documents", "/api/audit-logs")
    ):
        response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate"
        response.headers["Pragma"] = "no-cache"
    return response


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled API error on %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=500,
        content={
            "detail": "Internal server error while processing request.",
            "path": request.url.path,
        },
    )


@app.get("/health")
@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "nexusproof-api", "version": "1.4.0"}


@app.get("/api/system/status", response_model=SystemStatusResponse)
def get_system_status():
    sqlite_ok = True
    try:
        conn = get_connection()
        conn.execute("SELECT 1").fetchone()
        conn.close()
    except Exception:
        sqlite_ok = False

    hub = connector_hub.get_hub_status()
    summary = nexus_service.get_dashboard_summary()
    chain = verify_audit_chain()
    bert_dir = MODELS_DIR / "bert-base-ner"
    ner_ok = (bert_dir / "config.json").exists()
    ocr_ok = importlib.util.find_spec("rapidocr_onnxruntime") is not None

    return {
        "api_version": "1.4.0",
        "sqlite_ok": sqlite_ok,
        "audit_chain_status": chain,
        "connectors_connected": int(hub.get("connected_count", 6)),
        "records_indexed": int(hub.get("total_records_indexed", 0)),
        "pending_reviews": int(summary.get("pending_human_reviews", 0)),
        "uploaded_documents_count": int(summary.get("uploaded_documents_count", 0)),
        "graph_nodes": int(summary.get("total_nodes", 0)),
        "graph_edges": int(summary.get("total_edges", 0)),
        "ner_model_available": ner_ok,
        "ocr_available": ocr_ok,
    }


@app.get("/api/demo/scenarios", response_model=list[DemoScenarioItem])
def get_demo_scenarios():
    return DEMO_SCENARIOS


@app.get("/api/missions/presets")
def get_mission_presets():
    return nexus_service.get_mission_presets()


@app.get("/api/connectors/status")
def get_connectors_status():
    return connector_hub.get_hub_status()


@app.post("/api/connectors/sync", response_model=LiveRegistrySyncResponse)
def sync_live_connector_records(payload: LiveRegistrySyncRequest):
    try:
        synced = connector_hub.sync_live_records(
            registry_key=payload.registry_key,
            records=payload.records,
            source_system=payload.source_system,
        )
    except KeyError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    nexus_service.reload_live_registries()
    get_ocr_ner_pipeline().reload_registries()
    hub = connector_hub.get_hub_status()
    return {
        "status": "synced",
        "registry_key": payload.registry_key,
        "source_system": payload.source_system,
        "records_synced": synced,
        "total_records_indexed": int(hub.get("total_records_indexed", 0)),
        "total_live_synced": int(hub.get("total_live_synced", 0)),
    }


@app.delete("/api/connectors/sync/{source_system}")
def clear_live_connector_source(source_system: str):
    removed = connector_hub.clear_live_source(source_system=source_system)
    nexus_service.reload_live_registries()
    get_ocr_ner_pipeline().reload_registries()
    hub = connector_hub.get_hub_status()
    return {
        "status": "cleared",
        "source_system": source_system,
        "records_removed": removed,
        "total_records_indexed": int(hub.get("total_records_indexed", 0)),
        "total_live_synced": int(hub.get("total_live_synced", 0)),
    }


@app.get("/api/dashboard/summary", response_model=DashboardSummaryResponse)
def get_dashboard_summary():
    return nexus_service.get_dashboard_summary()


@app.get("/api/graph", response_model=GraphResponse)
def get_graph(
    case_id: Optional[str] = Query(default=None),
    start_date: Optional[str] = Query(default=None),
    end_date: Optional[str] = Query(default=None),
    node_type: Optional[str] = Query(default=None),
    edge_type: Optional[str] = Query(default=None),
    verification_status: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    limit: int = Query(default=120, ge=10, le=500),
    excluded_dbs: Optional[str] = Query(default=None),
):
    try:
        return nexus_service.get_graph(
            case_id=case_id,
            start_date=start_date,
            end_date=end_date,
            node_type=node_type,
            edge_type=edge_type,
            verification_status=verification_status,
            search=search,
            limit=limit,
            excluded_dbs=_parse_excluded_dbs(excluded_dbs),
        )
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.get("/api/cases", response_model=list[CaseSummaryItem])
def get_cases(excluded_dbs: Optional[str] = Query(default=None)):
    return nexus_service.list_cases(excluded_dbs=_parse_excluded_dbs(excluded_dbs))


@app.get("/api/cases/{case_id}", response_model=CaseDetailResponse)
def get_case_detail(
    case_id: str,
    excluded_dbs: Optional[str] = Query(default=None),
):
    try:
        return nexus_service.analyze_case(
            case_id, excluded_dbs=_parse_excluded_dbs(excluded_dbs)
        )
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.post("/api/cases/{case_id}/investigation-status")
def update_case_investigation_status(
    case_id: str,
    payload: CaseInvestigationUpdateRequest,
):
    try:
        nexus_service.analyze_case(case_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    return set_case_investigation_status(
        case_id=case_id,
        status=payload.status,
        officer_note=payload.note,
        updated_by=payload.updated_by,
    )


_ALLOWED_UPLOAD_EXTS = {
    ".pdf", ".png", ".jpg", ".jpeg", ".webp", ".csv", ".xlsx", ".xls", ".json", ".txt",
}
_MAX_UPLOAD_BYTES = 25 * 1024 * 1024


@app.post("/api/documents/upload", response_model=DocumentUploadResponse)
async def upload_document(
    request: Request,
    file: UploadFile = File(...),
    linked_case_id: Optional[str] = Form(default=None),
    uploaded_by: str = Form(default="ANALYST-CONSOLE"),
    excluded_dbs: Optional[str] = Form(default=None),
):
    safe_name = Path(file.filename or "document.pdf").name
    ext = Path(safe_name).suffix.lower()
    if ext not in _ALLOWED_UPLOAD_EXTS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file extension '{ext or 'none'}'.",
        )
    content_len = request.headers.get("content-length")
    if content_len and content_len.isdigit() and int(content_len) > _MAX_UPLOAD_BYTES + 65536:
        raise HTTPException(status_code=413, detail="Uploaded file exceeds 25 MB limit.")
    file.filename = safe_name
    return await process_uploaded_document(
        file=file,
        linked_case_id=linked_case_id,
        uploaded_by=uploaded_by,
        excluded_dbs=_parse_excluded_dbs(excluded_dbs),
    )


@app.get("/api/documents")
def get_documents():
    return list_uploaded_documents()


@app.delete("/api/cases/{case_id}")
@app.delete("/api/documents/{doc_id}")
def remove_document(
    doc_id: Optional[str] = None,
    case_id: Optional[str] = None,
    actor: str = Query(default="ANALYST-CONSOLE"),
):
    target_id = doc_id or case_id or ""
    deleted = delete_uploaded_document(doc_id=target_id, actor=actor)
    if not deleted:
        raise HTTPException(status_code=404, detail=f"Document '{target_id}' not found.")
    return {"status": "deleted", "doc_id": target_id}


@app.post("/api/reports/structure-preview", response_model=ManualReportPreviewResponse)
async def structure_preview_report(payload: ManualReportRequest):
    return await preview_manual_report(
        raw_text=payload.raw_text,
        title=payload.title,
        excluded_dbs=payload.excluded_dbs,
    )


@app.post("/api/reports/analyze-text", response_model=DocumentUploadResponse)
async def analyze_manual_report_text(payload: ManualReportRequest):
    return await process_manual_report(
        raw_text=payload.raw_text,
        title=payload.title,
        uploaded_by=payload.uploaded_by,
        excluded_dbs=payload.excluded_dbs,
    )


@app.get("/api/review/queue", response_model=list[ReviewQueueItem])
def get_review_queue(status: Optional[str] = Query(default=None)):
    return list_review_queue(status=status)


@app.post("/api/review/verify", response_model=ReviewQueueItem)
def verify_review_item(payload: ReviewVerifyRequest):
    updated = update_review_decision(
        review_id=payload.review_id,
        decision=payload.decision,
        reviewer_id=payload.reviewer_id,
        verified_identifier=payload.verified_identifier,
        reviewer_notes=payload.reviewer_notes,
    )
    if not updated:
        raise HTTPException(status_code=404, detail=f"Review item '{payload.review_id}' not found.")
    return updated


@app.post("/api/review/reset", response_model=list[ReviewQueueItem])
def reset_review_queue():
    return reset_reviews_to_baseline(actor="ANALYST-CONSOLE")


@app.post("/api/analysis/run")
def run_analysis(payload: Optional[AnalysisRunRequest] = None):
    req = payload or AnalysisRunRequest()
    return nexus_service.run_analysis(
        case_ids=req.case_ids,
        triggered_by=req.triggered_by,
        excluded_dbs=req.excluded_dbs,
    )


@app.get("/api/reports/{case_id}/export")
def export_report(
    case_id: str,
    format: str = Query(default="pdf", pattern="^(json|pdf)$"),
    lang: str = Query(default="en", pattern="^(en|bn|ar|es|fr|de|hi|zh|ja)$"),
    excluded_dbs: Optional[str] = Query(default=None),
    mask_pii: bool = Query(default=True),
    template: str = Query(default="forensic", pattern="^(forensic|clearance)$"),
):
    parsed_excluded = _parse_excluded_dbs(excluded_dbs)
    try:
        if format == "pdf":
            pdf_bytes = nexus_service.build_visual_pdf_report(
                case_id=case_id,
                lang=lang,
                excluded_dbs=parsed_excluded,
                mask_pii=mask_pii,
                template=template,
            )
            suffix = "Clearance_NOC" if template == "clearance" else "Brief"
            return Response(
                content=pdf_bytes,
                media_type="application/pdf",
                headers={
                    "Content-Disposition": f'attachment; filename="NexusProof_{case_id}_{lang.upper()}_{suffix}.pdf"'
                },
            )
        detail = nexus_service.analyze_case(case_id, excluded_dbs=parsed_excluded)
        return JSONResponse(
            content=detail,
            headers={"Content-Disposition": f'attachment; filename="NexusProof_{case_id}_Report.json"'},
        )
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.post("/api/security/four-eyes-unmask", response_model=FourEyesUnmaskResponse)
def authorize_four_eyes_pii_unmask(payload: FourEyesUnmaskRequest):
    inv = payload.investigator_id.strip()
    sup = payload.supervisor_id.strip()
    if inv.lower() == sup.lower():
        raise HTTPException(
            status_code=400,
            detail="Four-Eyes Governance Violation: Investigator ID and Supervisor ID must be two distinct officers.",
        )
    parsed_excluded = payload.excluded_dbs or None
    try:
        unmasked_detail = nexus_service.analyze_case(
            payload.case_id,
            excluded_dbs=parsed_excluded,
        )
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc

    audit_entry = append_audit_log(
        actor=f"{inv}+SUP:{sup}",
        action_type="FOUR_EYES_PII_UNMASK_AUTHORIZED",
        target_id=payload.case_id,
        summary=(
            f"Four-Eyes PII unmasking authorized under warrant {payload.warrant_reference} "
            f"(Investigator: {inv}, Supervisor: {sup})."
        ),
        details={
            "warrant_reference": payload.warrant_reference,
            "investigator_id": inv,
            "supervisor_id": sup,
            "justification": payload.justification,
        },
    )
    return {
        "authorized": True,
        "case_id": payload.case_id,
        "warrant_reference": payload.warrant_reference,
        "investigator_id": inv,
        "supervisor_id": sup,
        "audit_log_id": audit_entry["log_id"],
        "audit_chain_hash": audit_entry["curr_hash"],
        "unmasked_case_detail": unmasked_detail,
    }


@app.get("/api/security/verify-seal")
def verify_cryptographic_seal(
    case_id: str = Query(..., min_length=2),
    verify: str = Query(..., min_length=4),
    sig: str = Query(..., min_length=8),
):
    """Verify a scanned QR Clearance / Dossier cryptographic HMAC-SHA256 seal."""
    try:
        detail = nexus_service.analyze_case(case_id)
    except KeyError:
        return {
            "valid": False,
            "case_id": case_id,
            "clearance_code": verify,
            "message_en": "Certificate reference not found in active sovereign audit ledger.",
            "message_bn": "সক্রিয় অডিট লেজারে এই সনদের কোনো রেকর্ড পাওয়া যায়নি।",
        }
    passport = detail.get("clearance_passport") or {}
    expected_code = str(passport.get("clearance_code") or "")
    expected_sig = str(passport.get("verification_hash") or "")
    is_valid = bool(
        expected_code
        and expected_code.upper() == verify.strip().upper()
        and expected_sig.lower().startswith(sig.strip().lower()[:16])
    )
    return {
        "valid": is_valid,
        "case_id": case_id,
        "contract_id": detail.get("contract_id"),
        "clearance_code": expected_code or verify,
        "traffic_light": passport.get("traffic_light"),
        "overall_status": detail.get("overall_status"),
        "message_en": (
            f"Authentic Tamper-Evident NexusProof Certificate Verified ({expected_code} • {passport.get('traffic_light')})."
            if is_valid
            else "Signature mismatch or certificate was modified after issuance."
        ),
        "message_bn": (
            f"খাঁটি ও অক্ষত NexusProof ডিজিটাল সনদ যাচাইকৃত ({expected_code} • {passport.get('traffic_light')})।"
            if is_valid
            else "সিগনেচার মেলেনি অথবা ইস্যু হওয়ার পর সনদে পরিবর্তন করা হয়েছে।"
        ),
    }


@app.get("/api/audit-logs", response_model=list[AuditLogEntry])
def get_audit_logs(limit: int = Query(default=100, ge=1, le=500)):
    return list_audit_logs(limit=limit)


@app.post("/api/audit-logs/event", response_model=AuditLogEntry)
def record_audit_event(payload: AuditEventRequest):
    return append_audit_log(
        actor=payload.actor,
        action_type=payload.action_type,
        target_id=payload.target_id,
        summary=payload.summary,
        details=payload.details,
    )


@app.get("/api/registries/search")
def search_registries(
    query: str = Query(default=""),
    registry: str = Query(default="all"),
    limit: int = Query(default=30, ge=1, le=100),
):
    return nexus_service.search_registries(query=query, registry=registry, limit=limit)
