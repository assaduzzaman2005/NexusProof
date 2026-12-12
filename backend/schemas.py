"""Strict Pydantic v2 validation schemas for NexusProof FastAPI backend."""

from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field

FormalStatus = Literal[
    "Verified fact",
    "Potential concern",
    "Unverified link",
    "No matching evidence found",
]

MandatoryVerificationStatus = Literal[
    "human_verified",
    "candidate_match",
    "unverified",
]

MandatoryExtractionMethod = Literal[
    "direct_source",
    "model_extracted",
]

MandatoryDataClassification = Literal[
    "public",
    "restricted",
    "synthetic",
]


class EdgeMetadata(BaseModel):
    source_document: str
    page_or_record_id: str
    effective_date_range: str
    text_excerpt: str
    extraction_method: MandatoryExtractionMethod
    verification_status: MandatoryVerificationStatus
    formal_status: FormalStatus
    data_classification: MandatoryDataClassification


class GraphNodeSchema(BaseModel):
    node_id: str
    node_type: str
    label_bn: str = ""
    label_en: str = ""
    verification_status: str = "Verified fact"
    data_classification: str = "synthetic"
    source_authority: str = ""
    case_tag: str = ""
    nid_10_digit: str = ""
    vital_status: str = ""
    death_date_bdris: str = ""
    award_amount_bdt: float = 0.0
    company_reg_no: str = ""
    bin_14_digit: str = ""
    attributes: Dict[str, Any] = Field(default_factory=dict)


class GraphEdgeSchema(BaseModel):
    edge_id: str
    edge_type: str
    source_node: str
    target_node: str
    effective_date: str = ""
    effective_date_range: str = ""
    source_authority: str = ""
    document_reference: str = ""
    source_excerpt: str = ""
    extraction_method_raw: str = "direct_structured_record"
    human_reviewer_verified: bool = True
    data_classification: str = "synthetic"
    verification_status: str = "Verified fact"
    tx_id: Optional[str] = None
    amount_bdt: Optional[float] = None
    relation_type: Optional[str] = None
    match_confidence: Optional[float] = None
    requires_human_review: Optional[bool] = None
    database_badge: str = "Matched in: Official Registry"
    database_badge_bn: str = "ম্যাচ: সরকারি রেজিস্ট্রি"
    db_code: str = "BPPA_EGP"
    is_soft_clue: bool = False
    metadata: EdgeMetadata


class GraphResponse(BaseModel):
    total_nodes_in_graph: int
    total_edges_in_graph: int
    filtered_nodes_count: int
    filtered_edges_count: int
    applied_filters: Dict[str, Any]
    nodes: List[GraphNodeSchema]
    edges: List[GraphEdgeSchema]


class RuleAlertSchema(BaseModel):
    alert_id: str
    case_id: str
    contract_id: str
    rule_code: str
    rule_title_bn: str
    rule_title_en: str
    status: FormalStatus
    is_true_financial_cycle: bool
    involved_nodes: List[str]
    provenance_chain: List[Dict[str, Any]]
    explanation_bn: str
    explanation_en: str
    missing_or_unverified_items: List[str] = Field(default_factory=list)
    is_soft_clue: bool = False
    false_positive_risk: str = "low"
    investigative_disclaimer_bn: str
    investigative_disclaimer_en: str


class TimelineEventSchema(BaseModel):
    event_date: str
    event_type: str
    edge_id: str
    source_node: str
    source_label_en: str
    source_label_bn: str = ""
    target_node: str
    target_label_en: str
    target_label_bn: str = ""
    amount_bdt: Optional[float] = None
    tx_id: Optional[str] = None
    document_reference: str
    excerpt: str
    verification_status: str
    is_soft_clue: bool = False


class CaseDetailResponse(BaseModel):
    case_id: str
    title_bn: str
    title_en: str
    contract_id: str
    contract_title_bn: str
    contract_title_en: str
    award_amount_bdt: float
    overall_status: FormalStatus
    expected_status: str
    case_summary_bn: str
    case_summary_en: str
    is_financial_cycle: bool
    why_not_a_cycle_bn: Optional[str] = None
    alerts_count: int
    alerts: List[RuleAlertSchema]
    involved_nodes: List[str]
    node_details: List[GraphNodeSchema]
    edges: List[GraphEdgeSchema]
    timeline_events: List[TimelineEventSchema]
    database_verification_matrix: List[Dict[str, Any]] = Field(default_factory=list)
    extended_verification_matrix: List[Dict[str, Any]] = Field(default_factory=list)
    counter_evidence: Dict[str, Any] = Field(default_factory=dict)
    clearance_passport: Dict[str, Any] = Field(default_factory=dict)
    analytics_summary: Dict[str, Any] = Field(default_factory=dict)
    decision_banner: Dict[str, Any] = Field(default_factory=dict)
    connector_architecture: Dict[str, Any] = Field(default_factory=dict)
    pattern_tags: List[str] = Field(default_factory=list)
    excluded_dbs: List[str] = Field(default_factory=list)
    structured_intake: Optional[Dict[str, Any]] = None
    no_match_disclaimer_en: str
    investigative_disclaimer_en: str


class CaseSummaryItem(BaseModel):
    case_id: str
    title_bn: str
    title_en: str
    contract_id: str
    award_amount_bdt: float
    overall_status: FormalStatus
    expected_status: str
    is_financial_cycle: bool
    alerts_count: int
    triggered_rules: List[str]
    case_summary_en: str
    case_summary_bn: str
    investigation_status: Literal["pending", "completed"] = "pending"
    investigation_note: str = ""
    investigation_updated_at: Optional[str] = None
    source_kind: Literal["baseline", "uploaded"] = "baseline"


class CaseInvestigationUpdateRequest(BaseModel):
    status: Literal["pending", "completed"]
    note: str = Field(default="", max_length=500)
    updated_by: str = Field(default="INVESTIGATOR-01", min_length=2, max_length=64)


class ExtractedEntityItem(BaseModel):
    entity_type: str
    item_kind: str = "entity"
    value: str
    page: int
    document_reference: str
    text_excerpt: str
    confidence: float
    extraction_method: str
    detected_identifier: str = ""
    matched_node_id: Optional[str] = None
    matched_label: Optional[str] = None
    verification_status: FormalStatus
    evidence_tier: str = "extracted_unverified"
    verified_source_registry: str = ""
    verified_record_id: str = ""
    match_confidence: float
    requires_human_review: bool
    resolution_reason: str


class DocumentUploadResponse(BaseModel):
    doc_id: str
    filename: str
    file_type: str
    file_size_bytes: int
    sha256_hash: str
    pages_count: int
    avg_ocr_confidence: Optional[float] = None
    avg_text_extraction_confidence: Optional[float] = None
    extracted_entities: List[ExtractedEntityItem]
    extracted_relationships: List[Dict[str, Any]] = Field(default_factory=list)
    pipeline_telemetry: Dict[str, Any] = Field(default_factory=dict)
    structured_intake: Optional[Dict[str, Any]] = None
    evidence_summary: Dict[str, Any] = Field(default_factory=dict)
    live_case_detail: Optional[Dict[str, Any]] = None
    candidate_reviews_created: int
    raw_pages_preview: List[Dict[str, Any]]
    linked_case_id: Optional[str] = None
    created_at: str


class ReviewQueueItem(BaseModel):
    review_id: str
    case_id: str
    edge_id: str
    source_node: str
    target_node: str
    entity_label_bn: str
    entity_label_en: str
    candidate_identifier: str
    match_confidence: float
    source_document: str
    text_excerpt: str
    status: str
    verification_status: FormalStatus
    reviewer_id: Optional[str] = None
    reviewer_notes: Optional[str] = None
    created_at: str
    updated_at: str


class ReviewVerifyRequest(BaseModel):
    review_id: str = Field(..., min_length=3, max_length=100)
    decision: Literal["approve", "reject", "hold", "pending"]
    reviewer_id: str = Field(default="INVESTIGATOR-01", min_length=2, max_length=64)
    verified_identifier: Optional[str] = Field(default=None, max_length=64)
    reviewer_notes: str = Field(default="", max_length=500)


class AnalysisRunRequest(BaseModel):
    case_ids: Optional[List[str]] = None
    as_of_date: Optional[str] = None
    excluded_dbs: Optional[List[str]] = None
    triggered_by: str = Field(default="ANALYST-CONSOLE", max_length=64)


class AuditEventRequest(BaseModel):
    actor: str = Field(default="INVESTIGATOR-01", max_length=64)
    action_type: str = Field(..., min_length=2, max_length=64)
    target_id: str = Field(..., min_length=1, max_length=120)
    summary: str = Field(..., min_length=2, max_length=400)
    details: Dict[str, Any] = Field(default_factory=dict)


class AuditLogEntry(BaseModel):
    seq_id: int
    log_id: str
    timestamp: str
    actor: str
    action_type: str
    target_id: str
    summary: str
    details: Dict[str, Any]
    prev_hash: str
    curr_hash: str


class DashboardSummaryResponse(BaseModel):
    platform_name: str
    domains: List[str]
    engine_version: str
    graph_driver: str
    total_nodes: int
    total_edges: int
    verified_payment_edges: int
    csv_records_total: int
    csv_table_counts: Dict[str, int]
    status_distribution: Dict[str, int]
    pending_human_reviews: int
    uploaded_documents_count: int
    audit_log_count: int
    completed_cases_count: int = 0
    pending_cases_count: int = 0
    ground_truth_accuracy_pct: float
    deterministic_reproducibility_100pct: bool
    ml_metrics: Dict[str, Any]
    investigative_disclaimer_en: str
    no_match_disclaimer_en: str


class AuditChainStatus(BaseModel):
    valid: bool
    total_entries: int
    broken_seq_id: Optional[int] = None


class SystemStatusResponse(BaseModel):
    api_version: str
    sqlite_ok: bool
    audit_chain_status: AuditChainStatus
    connectors_connected: int
    records_indexed: int
    pending_reviews: int
    uploaded_documents_count: int
    graph_nodes: int
    graph_edges: int
    ner_model_available: bool
    ocr_available: bool


class DemoScenarioItem(BaseModel):
    scenario_id: str
    case_id: str
    badge_en: str
    badge_bn: str
    title_en: str
    title_bn: str
    pitch_en: str
    pitch_bn: str
    suggested_excluded_dbs: List[str] = Field(default_factory=list)
    accent: str = "blue"


class ManualReportRequest(BaseModel):
    raw_text: str = Field(..., min_length=15)
    title: Optional[str] = None
    uploaded_by: str = Field(default="ANALYST-CONSOLE", max_length=64)
    excluded_dbs: Optional[List[str]] = None


class ManualReportPreviewResponse(BaseModel):
    structured_intake: Dict[str, Any]
    extracted_entities: List[ExtractedEntityItem]
    extracted_relationships: List[Dict[str, Any]] = Field(default_factory=list)
    pipeline_telemetry: Dict[str, Any] = Field(default_factory=dict)
    evidence_summary: Dict[str, Any] = Field(default_factory=dict)


class LiveRegistrySyncRequest(BaseModel):
    registry_key: str = Field(..., min_length=3, max_length=64)
    source_system: str = Field(default="GOV_API_SYNC", min_length=2, max_length=64)
    records: List[Dict[str, Any]] = Field(..., min_length=1)


class LiveRegistrySyncResponse(BaseModel):
    status: str
    registry_key: str
    source_system: str
    records_synced: int
    total_records_indexed: int
    total_live_synced: int


class FourEyesUnmaskRequest(BaseModel):
    case_id: str = Field(..., min_length=2, max_length=120)
    warrant_reference: str = Field(..., min_length=4, max_length=120)
    investigator_id: str = Field(..., min_length=2, max_length=64)
    supervisor_id: str = Field(..., min_length=2, max_length=64)
    justification: str = Field(default="Statutory audit verification", min_length=4, max_length=400)
    excluded_dbs: Optional[List[str]] = None


class FourEyesUnmaskResponse(BaseModel):
    authorized: bool
    case_id: str
    warrant_reference: str
    investigator_id: str
    supervisor_id: str
    audit_log_id: str
    audit_chain_hash: str
    unmasked_case_detail: Dict[str, Any]
