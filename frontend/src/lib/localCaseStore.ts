import type { AuditLogEntry, CaseDetail, CaseSummary, GraphResponse } from "./types";

const UPLOADED_CASES_KEY = "nexusproof_uploaded_cases_v1";
const LOCAL_AUDIT_KEY = "nexusproof_local_audit_v1";
const MAX_STORED_CASES = 20;

export interface StoredUploadedCase {
  summary: CaseSummary;
  detail: CaseDetail;
  graph: GraphResponse | null;
  createdAt: string;
}

export function readStoredUploadedCases(): StoredUploadedCase[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(UPLOADED_CASES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveStoredUploadedCase(
  detail: CaseDetail,
  graph: GraphResponse | null,
  sourceLabel?: string
): void {
  if (typeof window === "undefined" || !detail?.case_id) return;
  try {
    const existing = readStoredUploadedCases().filter((x) => x.summary?.case_id !== detail.case_id);
    const summary: CaseSummary = {
      case_id: detail.case_id,
      title_bn: detail.title_bn || sourceLabel || detail.case_id,
      title_en: detail.title_en || sourceLabel || detail.case_id,
      contract_id: detail.contract_id || detail.case_id,
      award_amount_bdt: Number(detail.award_amount_bdt || 0),
      overall_status: detail.overall_status || "Potential concern",
      expected_status: detail.expected_status || detail.overall_status || "Potential concern",
      alerts_count: Array.isArray(detail.alerts) ? detail.alerts.length : detail.alerts_count || 0,
      triggered_rules: Array.isArray(detail.alerts) ? detail.alerts.map((a) => a.rule_code).filter(Boolean) : [],
      case_summary_en: detail.case_summary_en || detail.title_en || "",
      case_summary_bn: detail.case_summary_bn || detail.title_bn || "",
      is_financial_cycle: Boolean(detail.is_financial_cycle),
      investigation_status: "pending",
      investigation_note: "",
      investigation_updated_at: null,
      source_kind: "uploaded",
    };
    const next = [{ summary, detail, graph, createdAt: new Date().toISOString() }, ...existing].slice(
      0,
      MAX_STORED_CASES
    );
    window.localStorage.setItem(UPLOADED_CASES_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

export function removeStoredUploadedCase(caseId: string): void {
  if (typeof window === "undefined") return;
  try {
    const next = readStoredUploadedCases().filter((x) => x.summary?.case_id !== caseId);
    window.localStorage.setItem(UPLOADED_CASES_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

export function findStoredUploadedCase(caseId: string): StoredUploadedCase | null {
  return readStoredUploadedCases().find((x) => x.summary?.case_id === caseId) || null;
}

export function readStoredAuditEntries(): AuditLogEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_AUDIT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function appendStoredAuditEntry(
  actor: string,
  action_type: string,
  target_id: string,
  summary: string
): void {
  if (typeof window === "undefined") return;
  try {
    const existing = readStoredAuditEntries();
    const prevHash = existing[0]?.curr_hash || "0".repeat(64);
    const ts = new Date().toISOString();
    const idSeed = `${ts}-${target_id}-${action_type}-${Math.random().toString(16).slice(2, 8)}`;
    const entry: AuditLogEntry = {
      seq_id: existing.length + 1,
      log_id: `LOG-${idSeed.slice(-8).toUpperCase()}`,
      timestamp: ts,
      actor,
      action_type,
      target_id,
      summary,
      details: {},
      prev_hash: prevHash,
      curr_hash: `${Date.now().toString(16)}${Math.random().toString(16).slice(2)}`.padEnd(64, "0").slice(0, 64),
    };
    window.localStorage.setItem(LOCAL_AUDIT_KEY, JSON.stringify([entry, ...existing].slice(0, 40)));
  } catch {
    // ignore storage errors
  }
}

export function mergeAndPersistAuditEntries(serverEntries: AuditLogEntry[]): AuditLogEntry[] {
  const local = readStoredAuditEntries();
  const byKey = new Map<string, AuditLogEntry>();

  for (const item of [...local, ...serverEntries]) {
    if (!item) continue;
    const key = item.log_id || `${item.timestamp}|${item.action_type}|${item.target_id}`;
    if (!byKey.has(key)) {
      byKey.set(key, item);
    }
  }

  const sorted = Array.from(byKey.values())
    .sort((a, b) => {
      const ta = new Date(a.timestamp || 0).getTime();
      const tb = new Date(b.timestamp || 0).getTime();
      if (tb !== ta) return tb - ta;
      return (b.seq_id || 0) - (a.seq_id || 0);
    })
    .slice(0, 40);

  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(LOCAL_AUDIT_KEY, JSON.stringify(sorted));
    } catch {
      // ignore storage quota errors
    }
  }
  return sorted;
}
