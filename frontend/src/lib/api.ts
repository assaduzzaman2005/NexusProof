import type { Language } from "./i18n";
import type {
  CaseDetail,
  ConnectorArchitectureStatus,
  DocumentUploadResult,
  GraphResponse,
  ManualReportPreviewResponse,
  ReviewQueueItem,
} from "./types";

export function getApiBase(): string {
  if (typeof window !== "undefined") {
    const local = window.localStorage.getItem("nexusproof_api_url")?.trim();
    if (local) return local.replace(/\/+$/, "");
  }
  return (
    process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") || "http://127.0.0.1:8000"
  );
}

export function setCustomApiUrl(url: string) {
  if (typeof window !== "undefined") {
    if (!url.trim()) {
      window.localStorage.removeItem("nexusproof_api_url");
    } else {
      window.localStorage.setItem("nexusproof_api_url", url.trim().replace(/\/+$/, ""));
    }
  }
}

export interface KaggleDiscoveryResult {
  ok: boolean;
  configured: boolean;
  api_url: string | null;
  live: boolean;
  starting?: boolean;
  launched?: boolean;
  kernel_status?: string | null;
  updated_at?: string | null;
  source?: string;
  error?: string;
}

export async function discoverKaggleEndpoint(): Promise<KaggleDiscoveryResult> {
  try {
    const res = await fetch("/api/kaggle-endpoint", { cache: "no-store" });
    if (!res.ok) {
      return {
        ok: false,
        configured: false,
        api_url: null,
        live: false,
        error: `Discovery HTTP ${res.status}`,
      };
    }
    return (await res.json()) as KaggleDiscoveryResult;
  } catch (err) {
    return {
      ok: false,
      configured: false,
      api_url: null,
      live: false,
      error: err instanceof Error ? err.message : "Failed to contact endpoint discovery route",
    };
  }
}

export async function launchKaggleBackend(): Promise<KaggleDiscoveryResult> {
  try {
    const res = await fetch("/api/kaggle-endpoint", {
      method: "POST",
      cache: "no-store",
    });
    return (await res.json()) as KaggleDiscoveryResult;
  } catch (err) {
    return {
      ok: false,
      configured: false,
      api_url: null,
      live: false,
      error: err instanceof Error ? err.message : "Failed to wake Kaggle GPU server",
    };
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const base = getApiBase();
  const res = await fetch(`${base}${path}`, {
    ...init,
    cache: "no-store",
  });
  if (!res.ok) {
    let msg = `API error ${res.status}`;
    try {
      const data = await res.json();
      if (data?.detail) msg = String(data.detail);
    } catch {
      // keep default status text
    }
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

export function fetchCaseDetail(caseId: string, excludedDbs?: string[]): Promise<CaseDetail> {
  const qs = new URLSearchParams();
  if (excludedDbs && excludedDbs.length > 0) {
    qs.set("excluded_dbs", excludedDbs.join(","));
  }
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  return requestJson<CaseDetail>(`/api/cases/${encodeURIComponent(caseId)}${suffix}`);
}

export function fetchGraph(params: {
  caseId?: string;
  startDate?: string;
  endDate?: string;
  nodeType?: string;
  edgeType?: string;
  verificationStatus?: string;
  search?: string;
  limit?: number;
  excludedDbs?: string[];
}): Promise<GraphResponse> {
  const qs = new URLSearchParams();
  if (params.caseId && params.caseId !== "ALL") qs.set("case_id", params.caseId);
  if (params.startDate) qs.set("start_date", params.startDate);
  if (params.endDate) qs.set("end_date", params.endDate);
  if (params.nodeType && params.nodeType !== "ALL") qs.set("node_type", params.nodeType);
  if (params.edgeType && params.edgeType !== "ALL") qs.set("edge_type", params.edgeType);
  if (params.verificationStatus && params.verificationStatus !== "ALL") {
    qs.set("verification_status", params.verificationStatus);
  }
  if (params.search) qs.set("search", params.search);
  if (params.limit) qs.set("limit", String(params.limit));
  if (params.excludedDbs && params.excludedDbs.length > 0) {
    qs.set("excluded_dbs", params.excludedDbs.join(","));
  }
  return requestJson<GraphResponse>(`/api/graph?${qs.toString()}`);
}

export function runAnalysis(
  caseIds?: string[],
  excludedDbs?: string[]
): Promise<{
  executed_at: string;
  cases_evaluated: number;
  results: CaseDetail[];
}> {
  return requestJson("/api/analysis/run", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      case_ids: caseIds ?? null,
      excluded_dbs: excludedDbs && excludedDbs.length > 0 ? excludedDbs : null,
      triggered_by: "ANALYST-CONSOLE",
    }),
  });
}

export async function uploadDocument(
  file: File,
  linkedCaseId?: string,
  excludedDbs?: string[]
): Promise<DocumentUploadResult> {
  const form = new FormData();
  form.append("file", file);
  if (linkedCaseId && linkedCaseId !== "ALL") {
    form.append("linked_case_id", linkedCaseId);
  }
  if (excludedDbs && excludedDbs.length > 0) {
    form.append("excluded_dbs", excludedDbs.join(","));
  }
  form.append("uploaded_by", "ANALYST-CONSOLE");
  return requestJson<DocumentUploadResult>("/api/documents/upload", {
    method: "POST",
    body: form,
  });
}

export function previewManualReport(payload: {
  raw_text: string;
  title?: string;
  excluded_dbs?: string[];
}): Promise<ManualReportPreviewResponse> {
  return requestJson<ManualReportPreviewResponse>("/api/reports/structure-preview", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      raw_text: payload.raw_text,
      title: payload.title || null,
      excluded_dbs: payload.excluded_dbs && payload.excluded_dbs.length > 0 ? payload.excluded_dbs : null,
      uploaded_by: "ANALYST-CONSOLE",
    }),
  });
}

export function analyzeManualReport(payload: {
  raw_text: string;
  title?: string;
  excluded_dbs?: string[];
}): Promise<DocumentUploadResult> {
  return requestJson<DocumentUploadResult>("/api/reports/analyze-text", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      raw_text: payload.raw_text,
      title: payload.title || null,
      excluded_dbs: payload.excluded_dbs && payload.excluded_dbs.length > 0 ? payload.excluded_dbs : null,
      uploaded_by: "ANALYST-CONSOLE",
    }),
  });
}

export function fetchReviewQueue(status?: string): Promise<ReviewQueueItem[]> {
  const qs = status ? `?status=${encodeURIComponent(status)}` : "";
  return requestJson<ReviewQueueItem[]>(`/api/review/queue${qs}`);
}

export function fetchConnectorStatus(): Promise<ConnectorArchitectureStatus> {
  return requestJson<ConnectorArchitectureStatus>("/api/connectors/status");
}

export function verifyReviewItem(payload: {
  review_id: string;
  decision: "approve" | "reject" | "hold" | "pending";
  reviewer_id: string;
  verified_identifier?: string;
  reviewer_notes: string;
}): Promise<ReviewQueueItem> {
  return requestJson<ReviewQueueItem>("/api/review/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function resetReviewQueue(): Promise<ReviewQueueItem[]> {
  return requestJson<ReviewQueueItem[]>("/api/review/reset", {
    method: "POST",
  });
}

export function logAuditEvent(payload: {
  actor?: string;
  action_type: string;
  target_id: string;
  summary: string;
  details?: Record<string, unknown>;
}): Promise<unknown> {
  return requestJson("/api/audit-logs/event", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      actor: payload.actor || "INVESTIGATOR-01",
      action_type: payload.action_type,
      target_id: payload.target_id,
      summary: payload.summary,
      details: payload.details || {},
    }),
  });
}

export function getExportUrl(
  caseId: string,
  format: "json" | "pdf",
  options?: {
    lang?: Language;
    excludedDbs?: string[];
    maskPii?: boolean;
  }
): string {
  const qs = new URLSearchParams({ format });
  if (options?.lang) qs.set("lang", options.lang);
  if (options?.excludedDbs && options.excludedDbs.length > 0) {
    qs.set("excluded_dbs", options.excludedDbs.join(","));
  }
  if (options?.maskPii !== undefined) {
    qs.set("mask_pii", String(options.maskPii));
  }
  return `${getApiBase()}/api/reports/${encodeURIComponent(caseId)}/export?${qs.toString()}`;
}

export function formatBdtExact(amount?: number | null): string {
  if (!amount || Number.isNaN(amount)) return "BDT 0";
  const val = Math.round(amount);
  const s = String(val);
  if (s.length <= 3) return `BDT ${s}`;
  const last3 = s.slice(-3);
  let rest = s.slice(0, -3);
  const parts: string[] = [];
  while (rest.length > 2) {
    parts.unshift(rest.slice(-2));
    rest = rest.slice(0, -2);
  }
  if (rest) parts.unshift(rest);
  return `BDT ${parts.join(",")},${last3}`;
}

const UNIT_LABELS_9L: Record<Language, { crore: string; lakh: string }> = {
  bn: { crore: "কোটি", lakh: "লাখ" },
  en: { crore: "Crore", lakh: "Lakh" },
  hi: { crore: "करोड़", lakh: "लाख" },
  es: { crore: "Cr", lakh: "L" },
  fr: { crore: "Cr", lakh: "L" },
  de: { crore: "Cr", lakh: "L" },
  ar: { crore: "كرور", lakh: "لاك" },
  zh: { crore: "千万", lakh: "十万" },
  ja: { crore: "千万", lakh: "十万" },
};

export function formatBdt(amount?: number | null, lang: Language = "en"): string {
  if (!amount || Number.isNaN(amount)) return "BDT 0";
  const exact = formatBdtExact(amount);
  const units = UNIT_LABELS_9L[lang] || UNIT_LABELS_9L.en;
  if (amount >= 10_000_000) {
    const crore = (amount / 10_000_000).toFixed(2);
    return `${exact} (${crore} ${units.crore})`;
  }
  if (amount >= 100_000) {
    const lakh = (amount / 100_000).toFixed(2);
    return `${exact} (${lakh} ${units.lakh})`;
  }
  return exact;
}
