import { verdict } from "./caseMap";
import { extractAuditTargets } from "./auditRecommendations";
import { screen, type Kind } from "./screen";
import type {
  CaseDetail,
  DocumentUploadResult,
  GraphEdge,
  GraphResponse,
  FormalStatus,
  StructuredIntakePayload,
} from "./types";

export const labels: Record<Kind, [string, string]> = {
  cycle: ["Circular payment path", "চক্রাকার লেনদেন"],
  syndicate: ["Possible bidder coordination", "দরদাতাদের সম্ভাব্য যোগসাজশ"],
  pledge: ["Multiple collateral claims", "একাধিক বন্ধকের ইঙ্গিত"],
  identity: ["Missing identity record", "পরিচয়ের তথ্য অসম্পূর্ণ"],
  vital: ["Activity after recorded death", "মৃত্যুর পরে নথিভুক্ত কার্যক্রম"],
  refund: ["Documented reversal", "রিফান্ডের তথ্য মিলেছে"],
};
export function toGraph(c: CaseDetail): GraphResponse {
  return {
    total_nodes_in_graph: c.node_details.length,
    total_edges_in_graph: c.edges.length,
    filtered_edges_count: c.edges.length,
    filtered_nodes_count: c.node_details.length,
    applied_filters: {},
    nodes: c.node_details,
    edges: c.edges,
  };
}

export function analyzePages(
  pages: string[],
  filename: string,
  hash: string,
  size: number,
  ocr: number[] = [],
) {
  if (!pages.some((s) => s.trim()))
    throw Error(
      "No readable text. Try a clearer scan or paste the document text.",
    );
  if (pages.reduce((n, s) => n + s.length, 0) > 1000000)
    throw Error(
      "Split the document into smaller sections (up to 1 million characters).",
    );
  const result = screen(pages, hash, ocr);
  const { links, findings } = result;
  const risks = findings.filter((f) => f.kind !== "refund");
  const serious = risks.some((f) =>
    ["cycle", "pledge", "vital"].includes(f.kind),
  );
  const incomplete = verdict(result, false).incomplete;
  const status: FormalStatus = serious
    ? "Potential concern"
    : risks.length || incomplete
      ? "Unverified link"
      : "No matching evidence found";
  const id = "DOC-" + crypto.randomUUID().replaceAll("-", "").slice(0, 16).toUpperCase();
  const contract = pages.join("\n").match(/\bCNT-[\w-]+\b/i)?.[0] || id;
  const nodes = Array.from(new Set(links.flatMap((e) => [e.from, e.to])));
  const disclaimer =
    "Document evidence only. No registry confirmation or clearance.";
  const edges: GraphEdge[] = links.map((e, i) => ({
    edge_id: "L" + i,
    source_node: e.from,
    target_node: e.to,
    edge_type:
      e.type === "payment"
        ? "PAID_TO"
        : e.type === "bid"
          ? "SHARED_BID_ATTRIBUTE"
          : "PLEDGED_TO",
    effective_date: e.date,
    effective_date_range: e.date,
    source_authority: "Document",
    document_reference: "p. " + e.page,
    source_excerpt: e.quote,
    extraction_method_raw: "document",
    human_reviewer_verified: false,
    data_classification: "restricted",
    verification_status: "Unverified link",
    amount_bdt:
      /BDT|৳|টাকা|TK/i.test(e.amount) &&
      !/(crore|lakh|million|কোটি|লাখ)/i.test(e.amount)
        ? Number(e.amount.replace(/[^\d.]/g, "")) || null
        : null,
    metadata: {
      source_document: filename,
      page_or_record_id: String(e.page),
      effective_date_range: e.date,
      text_excerpt: e.quote,
      extraction_method: "direct_source",
      verification_status: "unverified",
      formal_status: "Unverified link",
      data_classification: "restricted",
    },
  }));
  const flows = links.filter((l) => l.type === "payment");
  const summary = (bn: boolean) =>
    findings.map((f) => labels[f.kind][bn ? 1 : 0]).join(" · ") ||
    verdict(result, bn).text;
  const cycle = risks.some((f) => f.kind === "cycle");
  const structured: StructuredIntakePayload = {
    raw_text: "",
    normalized_text: "",
    reasoning_engine_used: "Document rules",
    detected_language: pages.some((s) => /[ঀ-৿]/.test(s)) ? "bn" : "en",
    inferred_title_bn: filename,
    inferred_title_en: filename,
    input_quality_score: 0,
    normalized_summary_en: summary(false),
    normalized_summary_bn: summary(true),
    structured_report_text: [
      ...links.map(
        (l) => l.from + " → " + l.to + "  " + l.amount + " " + l.date,
      ),
      ...findings
        .filter((f) => f.kind !== "cycle")
        .map((f) => f.path.join(" · ")),
    ]
      .filter(Boolean)
      .join("\n"),
    normalization_stats: {
      bangla_digits_converted: pages.join("").match(/[০-৯]/g)?.length || 0,
      amounts_normalized: flows.length,
      dates_normalized: links.filter((l) => l.date).length,
      clauses_reconstructed: links.length,
      soft_clues_flagged: risks.length,
    },
    reasoning_steps: [],
    organized_sections: {
      parties: nodes,
      identifiers: contract === id ? [] : [contract],
      financial_flows: flows.map((e) => e.quote),
      relationship_claims: links.map((e) => e.quote),
      verification_gaps: [disclaimer],
    },
  };
  const auditTargets = extractAuditTargets(pages, result);
  const detail: CaseDetail = {
    screening: result,
    audit_targets: auditTargets,
    case_id: id,
    title_bn: filename,
    title_en: filename,
    contract_id: contract,
    contract_title_en: filename,
    contract_title_bn: filename,
    overall_status: status,
    expected_status: "",
    case_summary_en: summary(false),
    case_summary_bn: summary(true),
    is_financial_cycle: cycle,
    award_amount_bdt: 0,
    alerts_count: risks.length,
    alerts: risks.map((f, i) => ({
      alert_id: id + "-" + i,
      case_id: id,
      contract_id: contract,
      rule_code: f.kind,
      rule_title_en: labels[f.kind][0],
      rule_title_bn: labels[f.kind][1],
      status,
      is_true_financial_cycle: f.kind === "cycle",
      involved_nodes: f.path,
      provenance_chain: f.sources,
      explanation_en: f.path.join(" → "),
      explanation_bn: f.path.join(" → "),
      missing_or_unverified_items: [],
      investigative_disclaimer_en: disclaimer,
      investigative_disclaimer_bn:
        "শুধু নথির তথ্যের ভিত্তিতে পর্যালোচনার সংকেত।",
    })),
    involved_nodes: nodes,
    node_details: nodes.map((n) => ({
      node_id: n,
      node_type: links.some((l) => l.type === "pledge" && l.from === n)
        ? "Collateral"
        : links.some((l) => l.type === "bid" && l.to === n)
          ? "BidAttribute"
          : links.some((l) => l.type === "pledge" && l.to === n)
            ? "Lender"
            : "Party",
      label_bn: n,
      label_en: n,
      verification_status: "Unverified link",
      data_classification: "restricted",
      source_authority: "Document",
      case_tag: id,
      nid_10_digit: "",
      vital_status: "",
      death_date_bdris: "",
      award_amount_bdt: 0,
      company_reg_no: "",
      bin_14_digit: "",
      attributes: {},
    })),
    edges,
    timeline_events: edges.map((e) => ({
      event_date: e.effective_date,
      event_type: e.edge_type,
      edge_id: e.edge_id,
      source_node: e.source_node,
      source_label_en: e.source_node,
      target_node: e.target_node,
      target_label_en: e.target_node,
      amount_bdt: e.amount_bdt,
      document_reference: e.document_reference,
      excerpt: e.source_excerpt,
      verification_status: e.verification_status,
      is_soft_clue: true,
    })),
    database_verification_matrix: [],
    analytics_summary: {
      contract_award_bdt: 0,
      treasury_disbursed_bdt: 0,
      connected_flow_bdt: 0,
      prime_retained_bdt: 0,
      databases_verified_count: 0,
      databases_flagged_count: 0,
      risk_signals: {
        conflict_of_interest: 0,
        connected_payment_path: flows.length,
        financial_cycle: +cycle,
        shared_or_identity_hold: +risks.some((f) => f.kind === "identity"),
      },
    },
    investigative_disclaimer_en: disclaimer,
    no_match_disclaimer_en: disclaimer,
  };
  const upload: DocumentUploadResult = {
    filename,
    file_type: filename.split(".").pop() || "txt",
    file_size_bytes: size,
    doc_id: id,
    sha256_hash: hash,
    pages_count: pages.length,
    live_case_detail: detail,
    structured_intake: structured,
    linked_case_id: id,
    created_at: new Date().toISOString(),
    candidate_reviews_created: 0,
    extracted_entities: nodes.map((n) => {
      const e = links.find((x) => x.from === n || x.to === n)!;
      return {
        entity_type: "DOCUMENT_PARTY",
        value: n,
        page: e.page,
        document_reference: "p. " + e.page,
        text_excerpt: e.quote,
        confidence: 0,
        extraction_method: "document",
        detected_identifier: n,
        verification_status: "Unverified link",
        match_confidence: 0,
        requires_human_review: true,
        resolution_reason: disclaimer,
      };
    }),
    extracted_relationships: links.map((e, i) => ({
      rel_id: edges[i].edge_id,
      source_value: e.from,
      target_value: e.to,
      relation_type: e.type,
      page: e.page,
      excerpt: e.quote,
      extraction_method: "document",
      verification_status: "Unverified link",
      evidence_tier: "extracted_unverified",
    })),
    raw_pages_preview: [],
    pipeline_telemetry: {
      ocr_pages_count: ocr.length,
      digital_text_pages_count: pages.length - ocr.length,
      ner_model_used: "Document rules",
    },
    evidence_summary: {
      total_extracted: nodes.length,
      entities_count: nodes.length,
      identifiers_count: 0,
      relationships_count: links.length,
      registry_verified: 0,
      extracted_unverified: nodes.length,
      restricted_skipped: 0,
    },
  };
  return upload;
}
