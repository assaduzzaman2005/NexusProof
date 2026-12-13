import type { Language } from "./i18n";
import type {
  AuditLogEntry,
  CaseDetail,
  CaseSummary,
  ConnectorArchitectureStatus,
  DashboardSummary,
  DocumentUploadResult,
  FourEyesUnmaskResponse,
  GraphResponse,
  ManualReportPreviewResponse,
  MissionPresetItem,
  ReviewQueueItem,
  SystemStatusResponse,
} from "./types";

const SAME_ORIGIN_PROXY_BASE = "/api/proxy";
const VERCEL_SAFE_UPLOAD_BYTES = 4 * 1024 * 1024;
const RETRYABLE_HTTP_STATUSES = new Set([502, 503, 504]);

export function isDeployedOrigin(): boolean {
  if (typeof window === "undefined") return false;
  const host = window.location.hostname.toLowerCase();
  return host !== "localhost" && host !== "127.0.0.1";
}

export function clearStaleTunnelOverride(): void {
  if (!isDeployedOrigin()) return;
  try {
    const local = window.localStorage.getItem("nexusproof_api_url")?.trim() || "";
    if (local && (/\.trycloudflare\.com/i.test(local) || local === SAME_ORIGIN_PROXY_BASE)) {
      window.localStorage.removeItem("nexusproof_api_url");
    }
  } catch {
    // ignore storage errors
  }
}

export function validEndpoint(value:string){
  if (!value || value===SAME_ORIGIN_PROXY_BASE) return true;
  try {
    const u=new URL(value);
    return !u.username&&!u.password&&!u.search&&!u.hash&&(u.protocol==="https:"||(u.protocol==="http:"&&["localhost","127.0.0.1","[::1]"].includes(u.hostname)&&!isDeployedOrigin()));
  } catch {return false}
}
export function getApiBase(): string {
  if (typeof window !== "undefined") {
    clearStaleTunnelOverride();
    const local = window.localStorage.getItem("nexusproof_api_url")?.trim();
    if (local && validEndpoint(local)) return local.replace(/\/+$/, "");
    if (isDeployedOrigin()) {
      return SAME_ORIGIN_PROXY_BASE;
    }
  }
  return (
    process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") || "http://127.0.0.1:8000"
  );
}

export function setCustomApiUrl(url: string) {
  if (typeof window !== "undefined") {
    const cleaned = url.trim().replace(/\/+$/, "");
    if (
      !cleaned || !validEndpoint(cleaned) ||
      cleaned === SAME_ORIGIN_PROXY_BASE ||
      (isDeployedOrigin() && /\.trycloudflare\.com/i.test(cleaned))
    ) {
      window.localStorage.removeItem("nexusproof_api_url");
    } else {
      window.localStorage.setItem("nexusproof_api_url", cleaned);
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

async function requestJsonWithBase<T>(
  base: string,
  path: string,
  init?: RequestInit
): Promise<T> {
  const backoffMs = [1000, 2000];
  let lastError: unknown = null;

  for (let attempt = 0; attempt <= backoffMs.length; attempt += 1) {
    try {
      const res = await fetch(`${base}${path}`, {
        ...init,
        cache: "no-store",
      });
      if (res.ok) {
        return (await res.json()) as Promise<T>;
      }

      let msg = `API error ${res.status}`;
      try {
        const data = await res.json();
        if (data?.detail) msg = String(data.detail);
      } catch {
        // keep default status text
      }

      if (RETRYABLE_HTTP_STATUSES.has(res.status) && attempt < backoffMs.length) {
        await new Promise((r) => setTimeout(r, backoffMs[attempt]));
        continue;
      }

      const err = new Error(msg) as Error & { status?: number };
      err.status = res.status;
      throw err;
    } catch (err) {
      lastError = err;
      const errStatus = typeof (err as { status?: unknown })?.status === "number"
        ? (err as { status: number }).status
        : null;
      const isRetryableHttp = errStatus !== null && RETRYABLE_HTTP_STATUSES.has(errStatus);
      const isNetworkErr = errStatus === null;
      if ((isRetryableHttp || isNetworkErr) && attempt < backoffMs.length) {
        await new Promise((r) => setTimeout(r, backoffMs[attempt]));
        continue;
      }
      throw err;
    }
  }

  throw lastError instanceof Error ? lastError : new Error("API request failed");
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const base = getApiBase();
  try {
    return await requestJsonWithBase<T>(base, path, init);
  } catch (err) {
    // Always-connected resilience: if local/custom backend is unreachable, seamlessly use same-origin mesh proxy
    if (typeof window !== "undefined" && base !== SAME_ORIGIN_PROXY_BASE) {
      const errStatus = typeof (err as { status?: unknown })?.status === "number"
        ? (err as { status: number }).status
        : null;
      if (errStatus === null || RETRYABLE_HTTP_STATUSES.has(errStatus)) {
        return requestJsonWithBase<T>(SAME_ORIGIN_PROXY_BASE, path, init);
      }
    }
    throw err;
  }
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
  const buildForm = () => {
    const form = new FormData();
    form.append("file", file);
    if (linkedCaseId && linkedCaseId !== "ALL") {
      form.append("linked_case_id", linkedCaseId);
    }
    if (excludedDbs && excludedDbs.length > 0) {
      form.append("excluded_dbs", excludedDbs.join(","));
    }
    form.append("uploaded_by", "ANALYST-CONSOLE");
    return form;
  };

  const base = getApiBase();
  if (isDeployedOrigin() && base === SAME_ORIGIN_PROXY_BASE && file.size > VERCEL_SAFE_UPLOAD_BYTES) {
    const probe = await discoverKaggleEndpoint();
    if (probe.ok && probe.live && probe.api_url) {
      return requestJsonWithBase<DocumentUploadResult>(probe.api_url, "/api/documents/upload", {
        method: "POST",
        body: buildForm(),
      });
    }
  }

  try {
    return await requestJsonWithBase<DocumentUploadResult>(base, "/api/documents/upload", {
      method: "POST",
      body: buildForm(),
    });
  } catch (err) {
    const errStatus = typeof (err as { status?: unknown })?.status === "number"
      ? (err as { status: number }).status
      : null;
    if (isDeployedOrigin() && base === SAME_ORIGIN_PROXY_BASE && errStatus === 413) {
      const probe = await discoverKaggleEndpoint();
      if (probe.ok && probe.live && probe.api_url) {
        return requestJsonWithBase<DocumentUploadResult>(probe.api_url, "/api/documents/upload", {
          method: "POST",
          body: buildForm(),
        });
      }
    }
    throw err;
  }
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

export function fetchDashboardSummary(): Promise<DashboardSummary> {
  return requestJson<DashboardSummary>("/api/dashboard/summary");
}

export function fetchSystemStatus(): Promise<SystemStatusResponse> {
  return requestJson<SystemStatusResponse>("/api/system/status");
}

export function fetchCaseList(): Promise<CaseSummary[]> {
  return requestJson<CaseSummary[]>("/api/cases");
}

export function updateCaseInvestigationStatus(
  caseId: string,
  payload: {
    status: "pending" | "completed";
    note?: string;
    updated_by?: string;
  }
): Promise<{
  case_id: string;
  investigation_status: "pending" | "completed";
  officer_note: string;
  updated_by: string;
  updated_at: string;
}> {
  return requestJson(`/api/cases/${encodeURIComponent(caseId)}/investigation-status`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      status: payload.status,
      note: payload.note || "",
      updated_by: payload.updated_by || "INVESTIGATOR-01",
    }),
  });
}

export function fetchAuditLogs(): Promise<AuditLogEntry[]> {
  return requestJson<AuditLogEntry[]>("/api/audit-logs");
}

export function fetchMissionPresets(): Promise<MissionPresetItem[]> {
  return requestJson<MissionPresetItem[]>("/api/missions/presets");
}

export function verifySealQuery(params: {
  caseId: string;
  verify: string;
  sig: string;
  ref?: string;
  tl?: string;
}): Promise<{
  valid: boolean;
  case_id: string;
  clearance_code: string;
  traffic_light?: string;
  message_en: string;
  message_bn: string;
}> {
  const qs = new URLSearchParams({
    case_id: params.caseId,
    verify: params.verify,
    sig: params.sig,
  });
  if (params.ref) qs.set("ref", params.ref);
  if (params.tl) qs.set("tl", params.tl);
  return requestJson(`/api/security/verify-seal?${qs.toString()}`);
}

export function authorizeFourEyesUnmask(payload: {
  case_id: string;
  warrant_reference: string;
  investigator_id: string;
  supervisor_id: string;
  justification: string;
  excluded_dbs?: string[];
}): Promise<FourEyesUnmaskResponse> {
  return requestJson<FourEyesUnmaskResponse>("/api/security/four-eyes-unmask", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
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

export async function deleteUploadedCase(
  caseId: string
): Promise<{ status: string; case_id: string; deleted?: boolean }> {
  return requestJson(`/api/cases/${encodeURIComponent(caseId)}`, {
    method: "DELETE",
  });
}

export function getExportUrl(
  caseId: string,
  format: "json" | "pdf",
  options?: {
    lang?: Language;
    excludedDbs?: string[];
    maskPii?: boolean;
    template?: "forensic" | "clearance";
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
  if (options?.template) {
    qs.set("template", options.template);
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
