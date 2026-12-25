export type FormalStatus =
  | "Verified fact"
  | "Potential concern"
  | "Unverified link"
  | "No matching evidence found";

export interface EdgeMetadata {
  source_document: string;
  page_or_record_id: string;
  effective_date_range: string;
  text_excerpt: string;
  extraction_method: "direct_source" | "model_extracted";
  verification_status: "human_verified" | "candidate_match" | "unverified";
  formal_status: FormalStatus;
  data_classification: "public" | "restricted" | "synthetic";
}

export interface GraphNode {
  node_id: string;
  node_type: string;
  label_bn: string;
  label_en: string;
  verification_status: string;
  data_classification: string;
  source_authority: string;
  case_tag: string;
  nid_10_digit: string;
  vital_status: string;
  death_date_bdris: string;
  award_amount_bdt: number;
  company_reg_no: string;
  bin_14_digit: string;
  attributes: Record<string, unknown>;
}

export interface GraphEdge {
  edge_id: string;
  edge_type: string;
  source_node: string;
  target_node: string;
  effective_date: string;
  effective_date_range: string;
  source_authority: string;
  document_reference: string;
  source_excerpt: string;
  extraction_method_raw: string;
  human_reviewer_verified: boolean;
  data_classification: string;
  verification_status: FormalStatus;
  tx_id?: string | null;
  amount_bdt?: number | null;
  relation_type?: string | null;
  match_confidence?: number | null;
  requires_human_review?: boolean | null;
  database_badge?: string;
  database_badge_bn?: string;
  db_code?: string;
  is_soft_clue?: boolean;
  metadata: EdgeMetadata;
}

export interface GraphResponse {
  total_nodes_in_graph: number;
  total_edges_in_graph: number;
  filtered_nodes_count: number;
  filtered_edges_count: number;
  applied_filters: Record<string, unknown>;
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface RuleAlert {
  alert_id: string;
  case_id: string;
  contract_id: string;
  rule_code: string;
  rule_title_bn: string;
  rule_title_en: string;
  status: FormalStatus;
  is_true_financial_cycle: boolean;
  is_soft_clue?: boolean;
  false_positive_risk?: string;
  involved_nodes: string[];
  provenance_chain: Array<Record<string, unknown>>;
  explanation_bn: string;
  explanation_en: string;
  missing_or_unverified_items: string[];
  investigative_disclaimer_bn: string;
  investigative_disclaimer_en: string;
}

export interface TimelineEvent {
  event_date: string;
  event_type: string;
  edge_id: string;
  source_node: string;
  source_label_en: string;
  source_label_bn?: string;
  target_node: string;
  target_label_en: string;
  target_label_bn?: string;
  amount_bdt?: number | null;
  tx_id?: string | null;
  document_reference: string;
  excerpt: string;
  verification_status: string;
  is_soft_clue?: boolean;
}

export interface CaseSummary {
  case_id: string;
  title_bn: string;
  title_en: string;
  contract_id: string;
  award_amount_bdt: number;
  overall_status: FormalStatus;
  expected_status: string;
  is_financial_cycle: boolean;
  alerts_count: number;
  triggered_rules: string[];
  case_summary_en: string;
  case_summary_bn: string;
  investigation_status?: "pending" | "completed";
  investigation_note?: string;
  investigation_updated_at?: string | null;
  source_kind?: "baseline" | "uploaded";
}

export interface DatabaseVerificationCard {
  db_id: string;
  db_code: string;
  db_title: string;
  layer?: "core" | "extended";
  clean_title?: string;
  clean_title_bn?: string;
  global_title_en?: string;
  global_title_bn?: string;
  portal_name?: string;
  global_portal_name?: string;
  canonical_standard?: string;
  zero_copy_token?: string;
  connector_id?: string;
  ingestion_mode?: string;
  access_tier?: "public" | "authorized" | "restricted";
  api_endpoint?: string;
  csv_file: string;
  domain_color: string;
  scan_ticker: string;
  status: "verified_clean" | "anomaly_detected" | "identity_hold" | "restricted_avoided";
  badge_text: string;
  matched_in_document?: boolean;
  direct_status_en?: string;
  direct_status_bn?: string;
  simple_finding_en?: string;
  simple_finding_bn?: string;
  data_retrieved_en?: string;
  data_retrieved_bn?: string;
  matched_record_ids: string[];
  matched_attributes_count: number;
  match_confidence_pct: number;
  finding_summary: string;
}

export interface DecisionFindingItem {
  database_title: string;
  database_title_bn?: string;
  portal_name: string;
  access_tier?: string;
  status_label_en: string;
  status_label_bn: string;
  detail_en: string;
  detail_bn: string;
  data_retrieved_en?: string;
  data_retrieved_bn?: string;
}

export interface DecisionBanner {
  should_check: boolean;
  urgency_level: "audit_recommended" | "identity_check_required" | "no_audit_needed";
  verdict_badge_en: string;
  verdict_badge_bn: string;
  verdict_title_en: string;
  verdict_title_bn: string;
  direct_reason_en: string;
  direct_reason_bn: string;
  solution_flow_summary_en?: string;
  solution_flow_summary_bn?: string;
  guardrail_note_en?: string;
  guardrail_note_bn?: string;
  pattern_tags?: string[];
  where_found: DecisionFindingItem[];
  where_not_found: DecisionFindingItem[];
  where_skipped?: DecisionFindingItem[];
}

export interface ConnectorItemStatus {
  connector_id: string;
  db_key: string;
  db_code?: string;
  agency_name_en: string;
  agency_name_bn: string;
  portal_name: string;
  api_endpoint: string;
  scraper_target: string;
  auth_type: string;
  ingestion_mode: "live_api" | "automated_scraper" | "local_registry_mirror";
  access_tier?: "public" | "authorized" | "restricted";
  legal_basis_en?: string;
  legal_basis_bn?: string;
  contains_pii?: boolean;
  live_ready: boolean;
  accent_color: string;
  soft_bg: string;
  records_indexed: number;
  mirror_available: boolean;
  status_label_en: string;
  status_label_bn: string;
}

export interface ConnectorArchitectureStatus {
  architecture_mode: string;
  architecture_mode_bn: string;
  active_source: string;
  active_source_bn: string;
  connected_count: number;
  extended_connected_count?: number;
  total_mesh_count?: number;
  zero_copy_psi_active?: boolean;
  total_records_indexed: number;
  checked_at_utc: string;
  connectors: ConnectorItemStatus[];
  extended_connectors?: ConnectorItemStatus[];
}

export interface AnalyticsSummary {
  contract_award_bdt: number;
  treasury_disbursed_bdt: number;
  connected_flow_bdt: number;
  prime_retained_bdt: number;
  databases_flagged_count: number;
  databases_verified_count: number;
  databases_skipped_count?: number;
  risk_signals: {
    conflict_of_interest: number;
    connected_payment_path: number;
    financial_cycle: number;
    shared_or_identity_hold: number;
  };
}

export interface CounterEvidenceRiskSignal {
  signal_id: string;
  severity: "high" | "medium" | "soft_clue";
  rule_code: string;
  source_registry: string;
  event_date: string;
  title_en: string;
  title_bn: string;
  detail_en: string;
  detail_bn: string;
}

export interface CounterEvidenceMitigatingCheck {
  check_id: string;
  outcome: "corroborated_benign" | "no_benign_explanation" | "verified_clear";
  registry_checked: string;
  title_en: string;
  title_bn: string;
  detail_en: string;
  detail_bn: string;
}

export interface CounterEvidenceBundle {
  risk_signals: CounterEvidenceRiskSignal[];
  mitigating_checks: CounterEvidenceMitigatingCheck[];
  corroborated_benign_count: number;
  ruled_out_benign_count: number;
  benign_override_advisory: boolean;
  false_positive_shield_note_en: string;
  false_positive_shield_note_bn: string;
}

export interface MissionChecklistItem {
  item_en: string;
  item_bn: string;
  passed: boolean;
}

export interface ClearancePassport {
  clearance_code: string;
  traffic_light: "GREEN" | "AMBER" | "RED";
  badge_en: string;
  badge_bn: string;
  turnaround_seconds: number;
  sla_target_seconds: number;
  registries_checked: number;
  registries_total: number;
  registries_clean: number;
  zero_copy_psi_enforced: boolean;
  signature_algorithm: string;
  verification_hash: string;
  audit_anchor_prefix: string;
  issued_at_utc: string;
  qr_payload: string;
  qr_matrix?: string[];
  mission_checklists?: Record<string, MissionChecklistItem[]>;
}

export interface MissionPresetItem {
  preset_id: string;
  mission: string;
  badge_en: string;
  badge_bn: string;
  title_en: string;
  title_bn: string;
  raw_text: string;
}

export interface FourEyesUnmaskResponse {
  authorized: boolean;
  case_id: string;
  warrant_reference: string;
  investigator_id: string;
  supervisor_id: string;
  audit_log_id: string;
  audit_chain_hash: string;
  unmasked_case_detail: CaseDetail;
}

export interface AuditTarget {
  id: string;
  name: string;
  kind: "person" | "company";
  positionEn: string;
  positionBn: string;
  priority: "high" | "medium" | "routine";
  nid?: string;
  phone?: string;
  tradeLicense?: string;
  regNo?: string;
  binTin?: string;
  page: number;
  reasonEn: string;
  reasonBn: string;
}

export interface CaseDetail {
  audit_targets?: AuditTarget[];
  screening?: import("./screen").Screening;
  demo_reference?: string;
  case_id: string;
  title_bn: string;
  title_en: string;
  contract_id: string;
  contract_title_bn: string;
  contract_title_en: string;
  award_amount_bdt: number;
  overall_status: FormalStatus;
  expected_status: string;
  case_summary_bn: string;
  case_summary_en: string;
  is_financial_cycle: boolean;
  why_not_a_cycle_bn?: string | null;
  alerts_count: number;
  alerts: RuleAlert[];
  involved_nodes: string[];
  node_details: GraphNode[];
  edges: GraphEdge[];
  timeline_events: TimelineEvent[];
  database_verification_matrix: DatabaseVerificationCard[];
  extended_verification_matrix?: DatabaseVerificationCard[];
  counter_evidence?: CounterEvidenceBundle;
  clearance_passport?: ClearancePassport;
  human_reviews?: ReviewQueueItem[];
  analytics_summary: AnalyticsSummary;
  decision_banner?: DecisionBanner;
  connector_architecture?: ConnectorArchitectureStatus;
  pattern_tags?: string[];
  excluded_dbs?: string[];
  pipeline_telemetry?: PipelineTelemetry;
  structured_intake?: StructuredIntakePayload | null;
  no_match_disclaimer_en: string;
  investigative_disclaimer_en: string;
}

export interface ExtractedEntity {
  entity_type: string;
  item_kind?: "entity" | "matching_identifier";
  value: string;
  page: number;
  document_reference: string;
  text_excerpt: string;
  confidence: number;
  extraction_method: string;
  detected_identifier: string;
  matched_node_id?: string | null;
  matched_label?: string | null;
  verification_status: FormalStatus;
  evidence_tier?: "registry_verified" | "extracted_unverified" | "restricted_db_skipped";
  verified_source_registry?: string;
  verified_record_id?: string;
  match_confidence: number;
  requires_human_review: boolean;
  resolution_reason: string;
}

export interface ExtractedRelationship {
  rel_id: string;
  source_value: string;
  source_node_id?: string | null;
  target_value: string;
  target_node_id?: string | null;
  relation_type: string;
  page: number;
  excerpt: string;
  extraction_method: string;
  verification_status: FormalStatus;
  evidence_tier: "registry_verified" | "extracted_unverified" | "restricted_db_skipped";
  matched_registry?: string;
  amount_bdt?: number | null;
  event_date?: string | null;
}

export interface PipelineTelemetry {
  ocr_engine_used?: string;
  ocr_pages_count?: number;
  digital_text_pages_count?: number;
  ner_model_used?: string;
  ner_fallback_occurred?: boolean;
  ner_fallback_reason?: string;
  entity_resolution_threshold?: number;
  bangla_script_detected?: boolean;
  bangla_char_ratio?: number;
  bangla_accuracy_note_en?: string;
  bangla_accuracy_note_bn?: string;
  warnings?: Array<{ stage: string; error: string; fallback: string }>;
}

export interface EvidenceSummary {
  total_extracted: number;
  entities_count: number;
  identifiers_count: number;
  relationships_count: number;
  registry_verified: number;
  extracted_unverified: number;
  restricted_skipped: number;
}

export interface StructuredIntakePayload {
  inferred_title_en: string;
  inferred_title_bn: string;
  detected_language: "en" | "bn" | "mixed_bn_en" | string;
  input_quality_score: number;
  reasoning_engine_used: string;
  raw_text: string;
  normalized_text: string;
  structured_report_text: string;
  normalized_summary_en: string;
  normalized_summary_bn: string;
  related_indexed_case_id?: string | null;
  normalization_stats: {
    bangla_digits_converted: number;
    amounts_normalized: number;
    dates_normalized: number;
    clauses_reconstructed: number;
    soft_clues_flagged: number;
  };
  reasoning_steps: Array<{
    step: number;
    title_en: string;
    title_bn: string;
    detail_en: string;
    detail_bn: string;
  }>;
  organized_sections: {
    parties: string[];
    identifiers: string[];
    financial_flows: string[];
    relationship_claims: string[];
    verification_gaps: string[];
  };
}

export interface ManualReportPreviewResponse {
  structured_intake: StructuredIntakePayload;
  extracted_entities: ExtractedEntity[];
  extracted_relationships: ExtractedRelationship[];
  pipeline_telemetry: PipelineTelemetry;
  evidence_summary: EvidenceSummary;
}

export interface DocumentUploadResult {
  doc_id: string;
  filename: string;
  file_type: string;
  file_size_bytes: number;
  sha256_hash: string;
  pages_count: number;
  avg_ocr_confidence?: number | null;
  avg_text_extraction_confidence?: number | null;
  extracted_entities: ExtractedEntity[];
  extracted_relationships?: ExtractedRelationship[];
  pipeline_telemetry?: PipelineTelemetry;
  structured_intake?: StructuredIntakePayload | null;
  evidence_summary?: EvidenceSummary;
  live_case_detail?: CaseDetail | null;
  candidate_reviews_created: number;
  raw_pages_preview: Array<{
    page: number;
    ocr_applied?: boolean;
    ocr_confidence?: number | null;
    text_extraction_confidence?: number | null;
    confidence_type?: string;
    extraction_method: string;
    ocr_lines_appended?: number;
    line_count: number;
    text_preview: string;
  }>;
  linked_case_id?: string | null;
  created_at: string;
}

export interface ReviewQueueItem {
  review_id: string;
  case_id: string;
  edge_id: string;
  source_node: string;
  target_node: string;
  entity_label_bn: string;
  entity_label_en: string;
  candidate_identifier: string;
  match_confidence: number;
  source_document: string;
  text_excerpt: string;
  status: string;
  verification_status: FormalStatus;
  reviewer_id?: string | null;
  reviewer_notes?: string | null;
  created_at: string;
  updated_at: string;
}

export interface AuditLogEntry {
  seq_id: number;
  log_id: string;
  timestamp: string;
  actor: string;
  action_type: string;
  target_id: string;
  summary: string;
  details: Record<string, unknown>;
  prev_hash: string;
  curr_hash: string;
}

export interface SystemStatusResponse {
  demo_mode?: boolean;
  api_version: string;
  sqlite_ok: boolean;
  audit_chain_status: {
    valid: boolean;
    total_entries: number;
    broken_seq_id?: number | null;
  };
  connectors_connected: number;
  records_indexed: number;
  pending_reviews: number;
  uploaded_documents_count: number;
  graph_nodes: number;
  graph_edges: number;
  ner_model_available: boolean;
  ocr_available: boolean;
}

export interface DemoScenario {
  scenario_id: string;
  case_id: string;
  badge_en: string;
  badge_bn: string;
  title_en: string;
  title_bn: string;
  pitch_en: string;
  pitch_bn: string;
  suggested_excluded_dbs: string[];
  accent: "emerald" | "blue" | "amber" | "rose";
}

export interface RegistrySearchResponse {
  query: string;
  registry: string;
  count: number;
  results: Array<{
    registry: string;
    record: Record<string, string>;
  }>;
}

export interface DashboardSummary {
  platform_name: string;
  engine_version: string;
  total_nodes: number;
  total_edges: number;
  verified_payment_edges: number;
  csv_records_total: number;
  csv_table_counts: Record<string, number>;
  status_distribution: Record<string, number>;
  pending_human_reviews: number;
  uploaded_documents_count: number;
  audit_log_count: number;
  completed_cases_count?: number;
  pending_cases_count?: number;
}
