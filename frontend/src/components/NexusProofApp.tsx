"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Banknote,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  ChevronDown,
  Database,
  Download,
  ExternalLink,
  Eye,
  FileSearch,
  FileText,
  Globe,
  History,
  Landmark,
  Lock,
  PenLine,
  Plus,
  Redo2,
  RotateCcw,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Undo2,
  UploadCloud,
  UserCheck,
  Users,
  Server,
} from "lucide-react";

import {
  analyzeManualReport,
  discoverKaggleEndpoint,
  fetchCaseDetail,
  fetchConnectorStatus,
  fetchGraph,
  fetchReviewQueue,
  formatBdt,
  getApiBase,
  getExportUrl,
  launchKaggleBackend,
  logAuditEvent,
  previewManualReport,
  runAnalysis,
  setCustomApiUrl,
  uploadDocument,
  verifyReviewItem,
} from "@/lib/api";
import {
  ALL_DATABASE_OPTIONS,
  type DatabaseOption,
  getDatabaseDisplayMeta,
  getPatternLabelText,
  LOCALE_BY_LANG,
  type Language,
  PATTERN_LABELS,
  SUPPORTED_LANGUAGES,
} from "@/lib/i18n";
import { UI_TRANSLATIONS } from "@/lib/translations";
import {
  cleanEntityDisplayName,
  cleanExcerptForDisplay,
  formatSourceCitation,
  getLocalizedVerdict,
  getPlainCaseTitle,
  getShortCaseRef,
} from "@/lib/plainLanguage";
import type {
  CaseDetail,
  ConnectorArchitectureStatus,
  ConnectorItemStatus,
  DatabaseVerificationCard,
  DocumentUploadResult,
  GraphResponse,
  ReviewQueueItem,
  StructuredIntakePayload,
} from "@/lib/types";
import { DatabaseScannerMatrix } from "./DatabaseScannerMatrix";
import { DocumentEvidencePanel } from "./DocumentEvidencePanel";
import { FinancialChartsAndTimeline } from "./FinancialChartsAndTimeline";
import { KnowledgeGraphCanvas } from "./KnowledgeGraphCanvas";
import {
  AnimatedIcon,
  CloseIconButton,
  springElastic,
  springSnappy,
  staggerContainer,
  staggerItem,
} from "./MotionPrimitives";
import { NexusLogo } from "./NexusLogo";
import { CountryFlag } from "./CountryFlag";
import { OfficialDossierModal } from "./OfficialDossierModal";
import { ThanosSnapOverlay, type SnapPhase } from "./ThanosSnapOverlay";

type WorkflowStep = "intake" | "scanning" | "result";
type IntakeMode = "file" | "manual";
type ResultTab = "financial" | "evidence" | "dossier";
type ReviewDecision = "approve" | "reject" | "pending";

interface ReviewUndoAction {
  reviewId: string;
  entityLabel: string;
  prevDecision: ReviewDecision;
  nextDecision: ReviewDecision;
}

interface RunHistoryEntry {
  runId: string;
  runNumber: number;
  timestampIso: string;
  sourceKind: "file" | "manual";
  sourceLabel: string;
  caseId: string;
  titleEn: string;
  titleBn: string;
  alertsCount: number;
  overallStatus: string;
  activeDbCount: number;
  excludedDbs: string[];
  caseDetail: CaseDetail;
  graphData: GraphResponse | null;
  uploadedDoc: DocumentUploadResult | null;
}

const HISTORY_STORAGE_KEY = "nexusproof_run_history_v1";
const TOTAL_RUNS_STORAGE_KEY = "nexusproof_total_runs_v1";
const LANG_STORAGE_KEY = "nexusproof_lang_v1";

const DB_KEY_TO_CODE: Record<string, string> = {
  bppa_tenders: "BPPA_EGP",
  rjsc_corporate: "RJSC_FORM12",
  mopa_oversight: "MOPA_CAG_ACC",
  ec_nid_bdris: "EC_NID_BDRIS",
  nbr_dlrms: "NBR_ETIN_DLRMS",
  bfiu_transactions: "BFIU_IBAS_BANK",
};

function statusToDecision(status: string): ReviewDecision {
  if (status === "approved") return "approve";
  if (status === "rejected") return "reject";
  return "pending";
}

function compactUploadedDoc(doc: DocumentUploadResult | null): DocumentUploadResult | null {
  if (!doc) return null;
  const compactPages = (doc.raw_pages_preview || []).slice(0, 6).map((p) => ({
    ...p,
    text_preview:
      p.text_preview && p.text_preview.length > 600
        ? `${p.text_preview.slice(0, 600)}...`
        : p.text_preview,
  }));
  return {
    ...doc,
    raw_pages_preview: compactPages,
    live_case_detail: null,
  };
}

function formatRunTimestamp(iso: string, lang: Language): string {
  try {
    const dt = new Date(iso);
    return dt.toLocaleString(LOCALE_BY_LANG[lang] || "en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

const PUBLIC_AUDIT_THREE_IDS = ["BPPA_EGP", "RJSC_FORM12", "MOPA_CAG_ACC"];
const FINANCIAL_TWO_IDS = ["BPPA_EGP", "BFIU_IBAS_BANK"];

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(2)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

function DbOptionIcon({ dbId }: { dbId: string }) {
  switch (dbId) {
    case "BPPA_EGP":
      return <FileText className="h-4 w-4" />;
    case "RJSC_FORM12":
      return <Building2 className="h-4 w-4" />;
    case "MOPA_CAG_ACC":
      return <Scale className="h-4 w-4" />;
    case "EC_NID_BDRIS":
      return <Users className="h-4 w-4" />;
    case "NBR_ETIN_DLRMS":
      return <Landmark className="h-4 w-4" />;
    case "BFIU_IBAS_BANK":
      return <Banknote className="h-4 w-4" />;
    default:
      return <Database className="h-4 w-4" />;
  }
}

export function NexusProofApp() {
  const [lang, setLang] = useState<Language>("en");
  const t = UI_TRANSLATIONS[lang] || UI_TRANSLATIONS.en;
  const [snapState, setSnapState] = useState<{ phase: SnapPhase; seq: number } | null>(null);
  const snapVanishTimerRef = useRef<number | null>(null);
  const snapClearTimerRef = useRef<number | null>(null);
  const snapSeqRef = useRef(0);
  const [step, setStep] = useState<WorkflowStep>("intake");
  const [intakeMode, setIntakeMode] = useState<IntakeMode>("file");

  // Run history & telemetry state
  const [runHistory, setRunHistory] = useState<RunHistoryEntry[]>([]);
  const [totalRuns, setTotalRuns] = useState<number>(0);
  const [activeRunNumber, setActiveRunNumber] = useState<number | null>(null);
  const [historyOpen, setHistoryOpen] = useState<boolean>(false);
  const [connectorStatus, setConnectorStatus] = useState<ConnectorArchitectureStatus | null>(
    null
  );

  // File intake state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Manual field report intake state
  const [manualTitle, setManualTitle] = useState("");
  const [manualText, setManualText] = useState("");
  const [previewLoading, setPreviewLoading] = useState(false);
  const [structuredPreview, setStructuredPreview] = useState<StructuredIntakePayload | null>(null);
  const [previewStats, setPreviewStats] = useState<{
    entities: number;
    relationships: number;
  } | null>(null);

  // Custom 1-6 Database selection (empty excludedDbs = all 6 active)
  const [excludedDbs, setExcludedDbs] = useState<string[]>([]);
  const [guardMessage, setGuardMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [apiModalOpen, setApiModalOpen] = useState(false);
  const [apiEndpoint, setApiEndpoint] = useState(() => (typeof window !== "undefined" ? getApiBase() : ""));
  const [apiPingStatus, setApiPingStatus] = useState<"idle" | "testing" | "ok" | "error">("idle");
  const [apiPingMsg, setApiPingMsg] = useState("");

  // Execution & result state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [scanIndex, setScanIndex] = useState(0);
  const [caseDetail, setCaseDetail] = useState<CaseDetail | null>(null);
  const [graphData, setGraphData] = useState<GraphResponse | null>(null);
  const [uploadedDoc, setUploadedDoc] = useState<DocumentUploadResult | null>(null);
  const [activeTab, setActiveTab] = useState<ResultTab>("financial");

  // Track last input source so live 1-6 DB toggles re-run seamlessly
  const [lastSourceKind, setLastSourceKind] = useState<"file" | "manual">("file");
  const [lastManualSnapshot, setLastManualSnapshot] = useState<{
    text: string;
    title: string;
  } | null>(null);
  const [isRefreshingDbs, setIsRefreshingDbs] = useState(false);

  // Contextual inline Human Review items + Undo / Redo decision history
  const [caseReviews, setCaseReviews] = useState<ReviewQueueItem[]>([]);
  const [busyReviewId, setBusyReviewId] = useState<string | null>(null);
  const [reviewUndoStack, setReviewUndoStack] = useState<ReviewUndoAction[]>([]);
  const [reviewRedoStack, setReviewRedoStack] = useState<ReviewUndoAction[]>([]);

  const activeDbCount = ALL_DATABASE_OPTIONS.length - excludedDbs.length;

  const connectorByDbCode = useMemo(() => {
    const map: Record<string, ConnectorItemStatus> = {};
    for (const c of connectorStatus?.connectors || []) {
      const dbCode = DB_KEY_TO_CODE[c.db_key] || c.db_key.toUpperCase();
      map[dbCode] = c;
    }
    return map;
  }, [connectorStatus]);

  // Hydrate Run History + Language + Live Registry Status on mount
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      try {
        const savedLang = window.localStorage.getItem(LANG_STORAGE_KEY) as Language | null;
        if (savedLang && SUPPORTED_LANGUAGES.some((item) => item.code === savedLang)) {
          setLang(savedLang);
        }
        const rawHist = window.localStorage.getItem(HISTORY_STORAGE_KEY);
        const parsedHist = rawHist ? (JSON.parse(rawHist) as RunHistoryEntry[]) : [];
        const rawCount = window.localStorage.getItem(TOTAL_RUNS_STORAGE_KEY);
        const parsedCount = rawCount ? Number.parseInt(rawCount, 10) : parsedHist.length;
        if (Array.isArray(parsedHist)) {
          setRunHistory(parsedHist);
        }
        setTotalRuns(Number.isFinite(parsedCount) && parsedCount > 0 ? parsedCount : parsedHist.length);
      } catch {
        setRunHistory([]);
        setTotalRuns(0);
      }
    });

    const onStorage = (e: StorageEvent) => {
      if (e.key === LANG_STORAGE_KEY && e.newValue) {
        const next = e.newValue as Language;
        if (SUPPORTED_LANGUAGES.some((item) => item.code === next)) {
          setLang(next);
        }
      }
    };
    window.addEventListener("storage", onStorage);

    let pollId: number | null = null;
    fetchConnectorStatus()
      .then((res) => {
        if (active) setConnectorStatus(res);
      })
      .catch(async () => {
        const probe = await discoverKaggleEndpoint();
        if (!active) return;
        if (probe.ok && probe.live && probe.api_url) {
          setCustomApiUrl(probe.api_url);
          setApiEndpoint(probe.api_url);
          fetchConnectorStatus()
            .then((res) => {
              if (active) setConnectorStatus(res);
            })
            .catch(() => {});
          return;
        }
        if (probe.configured) {
          // Remotely boot the private Kaggle GPU server with zero user action
          await launchKaggleBackend();
          if (!active) return;
          let attempts = 0;
          pollId = window.setInterval(async () => {
            attempts += 1;
            if (!active || attempts > 30) {
              if (pollId !== null) window.clearInterval(pollId);
              return;
            }
            const nextProbe = await discoverKaggleEndpoint();
            if (active && nextProbe.ok && nextProbe.live && nextProbe.api_url) {
              if (pollId !== null) window.clearInterval(pollId);
              setCustomApiUrl(nextProbe.api_url);
              setApiEndpoint(nextProbe.api_url);
              fetchConnectorStatus()
                .then((res) => {
                  if (active) setConnectorStatus(res);
                })
                .catch(() => {});
            }
          }, 6000);
        }
      });

    return () => {
      active = false;
      if (pollId !== null) window.clearInterval(pollId);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);

  useEffect(() => {
    if (!caseDetail?.case_id) {
      return;
    }
    let active = true;
    fetchReviewQueue()
      .then((items) => {
        if (!active) return;
        const matching = items.filter((r) => r.case_id === caseDetail.case_id);
        setCaseReviews(matching);
        setReviewUndoStack([]);
        setReviewRedoStack([]);
      })
      .catch(() => {
        if (!active) return;
        setCaseReviews([]);
      });
    return () => {
      active = false;
    };
  }, [caseDetail?.case_id]);

  // Step 2 scanning ticker
  useEffect(() => {
    if (step !== "scanning") return;
    const timer = window.setInterval(() => {
      setScanIndex((prev) => (prev < 5 ? prev + 1 : prev));
    }, 340);
    return () => window.clearInterval(timer);
  }, [step]);

  useEffect(() => {
    return () => {
      if (snapVanishTimerRef.current !== null) {
        window.clearTimeout(snapVanishTimerRef.current);
      }
      if (snapClearTimerRef.current !== null) {
        window.clearTimeout(snapClearTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!historyOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setHistoryOpen(false);
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [historyOpen]);

  function handleLanguageSwitch(nextLang: Language) {
    if (nextLang === lang) return;
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, nextLang);
    } catch {
      // ignore storage errors
    }
    const dir: "ltr" | "rtl" = nextLang === "ar" ? "rtl" : "ltr";

    if (snapVanishTimerRef.current !== null) {
      window.clearTimeout(snapVanishTimerRef.current);
      snapVanishTimerRef.current = null;
    }
    if (snapClearTimerRef.current !== null) {
      window.clearTimeout(snapClearTimerRef.current);
      snapClearTimerRef.current = null;
    }

    const seq = ++snapSeqRef.current;
    // Phase 1: Thanos Snap dust disintegration on current text (0 -> 240ms)
    setSnapState({ phase: dir === "ltr" ? "vanish-ltr" : "vanish-rtl", seq });

    snapVanishTimerRef.current = window.setTimeout(() => {
      // Phase 2: Switch language mid-snap and reform new text from settling dust
      setLang(nextLang);
      setSnapState({ phase: dir === "ltr" ? "reform-ltr" : "reform-rtl", seq });
      snapVanishTimerRef.current = null;

      snapClearTimerRef.current = window.setTimeout(() => {
        setSnapState(null);
        snapClearTimerRef.current = null;
      }, 420);
    }, 240);
  }

  function recordVerificationRun(params: {
    sourceKind: "file" | "manual";
    sourceLabel: string;
    detail: CaseDetail;
    graph: GraphResponse | null;
    uploaded: DocumentUploadResult | null;
    usedExcludedDbs: string[];
  }) {
    const nextRunNumber = totalRuns + 1;
    const entry: RunHistoryEntry = {
      runId: `run-${Date.now()}-${nextRunNumber}`,
      runNumber: nextRunNumber,
      timestampIso: new Date().toISOString(),
      sourceKind: params.sourceKind,
      sourceLabel: params.sourceLabel,
      caseId: params.detail.case_id,
      titleEn: params.detail.title_en,
      titleBn: params.detail.title_bn,
      alertsCount: params.detail.alerts_count,
      overallStatus: params.detail.overall_status,
      activeDbCount: ALL_DATABASE_OPTIONS.length - params.usedExcludedDbs.length,
      excludedDbs: [...params.usedExcludedDbs],
      caseDetail: params.detail,
      graphData: params.graph,
      uploadedDoc: compactUploadedDoc(params.uploaded),
    };
    const nextHistory = [entry, ...runHistory].slice(0, 20);
    setTotalRuns(nextRunNumber);
    setActiveRunNumber(nextRunNumber);
    setRunHistory(nextHistory);
    try {
      window.localStorage.setItem(TOTAL_RUNS_STORAGE_KEY, String(nextRunNumber));
      window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(nextHistory));
    } catch {
      // Ignore storage quota issues gracefully
    }
  }

  function handleOpenHistoryRun(entry: RunHistoryEntry) {
    setErrorMessage(null);
    setGuardMessage(null);
    setExcludedDbs(entry.excludedDbs);
    setLastSourceKind(entry.sourceKind);
    setCaseDetail(entry.caseDetail);
    setGraphData(entry.graphData);
    setUploadedDoc(entry.uploadedDoc);
    setActiveRunNumber(entry.runNumber);
    setActiveTab("financial");
    setStep("result");
    setHistoryOpen(false);
  }

  function handleDeleteHistoryItem(runId: string) {
    const next = runHistory.filter((item) => item.runId !== runId);
    setRunHistory(next);
    try {
      window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  }

  function handleClearHistory() {
    setRunHistory([]);
    setTotalRuns(0);
    try {
      window.localStorage.removeItem(HISTORY_STORAGE_KEY);
      window.localStorage.setItem(TOTAL_RUNS_STORAGE_KEY, "0");
    } catch {
      // Ignore
    }
  }

  function toggleDatabaseSelection(dbId: string) {
    setGuardMessage(null);
    const isExcluded = excludedDbs.includes(dbId);
    if (!isExcluded && activeDbCount <= 1) {
      setGuardMessage(t.atLeastOneDb);
      return null;
    }
    const next = isExcluded
      ? excludedDbs.filter((id) => id !== dbId)
      : [...excludedDbs, dbId];
    setExcludedDbs(next);
    return next;
  }

  function applyPreset(selectedIds: string[]) {
    setGuardMessage(null);
    const next = ALL_DATABASE_OPTIONS.map((d) => d.dbCode).filter(
      (id) => !selectedIds.includes(id)
    );
    setExcludedDbs(next);
    return next;
  }

  async function handlePreviewManualReport() {
    if (!manualText.trim()) {
      setErrorMessage(t.errMissingReportPreview);
      return;
    }
    setErrorMessage(null);
    setPreviewLoading(true);
    try {
      const res = await previewManualReport({
        raw_text: manualText.trim(),
        title: manualTitle.trim() || undefined,
        excluded_dbs: excludedDbs,
      });
      setStructuredPreview(res.structured_intake);
      setPreviewStats({
        entities: res.evidence_summary?.total_extracted ?? res.extracted_entities.length,
        relationships: res.extracted_relationships.length,
      });
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to organize report via AI Reasoning."
      );
    } finally {
      setPreviewLoading(false);
    }
  }

  async function handleRunVerification() {
    setErrorMessage(null);
    setGuardMessage(null);

    if (intakeMode === "file" && !selectedFile) {
      setErrorMessage(t.errMissingFileOrManual);
      return;
    }
    if (intakeMode === "manual" && !manualText.trim()) {
      setErrorMessage(t.errMissingManualText);
      return;
    }

    setIsSubmitting(true);
    setScanIndex(0);
    setStep("scanning");

    try {
      const minWait = new Promise((resolve) => setTimeout(resolve, 1650));

      if (intakeMode === "file" && selectedFile) {
        setLastSourceKind("file");
        const [uploadRes] = await Promise.all([
          uploadDocument(selectedFile, undefined, excludedDbs),
          minWait,
        ]);
        setUploadedDoc(uploadRes);
        const resolvedCaseId =
          uploadRes.linked_case_id || uploadRes.live_case_detail?.case_id || "";
        let detail = uploadRes.live_case_detail || null;
        if (!detail && resolvedCaseId) {
          const analysis = await runAnalysis([resolvedCaseId], excludedDbs);
          detail = analysis.results[0] || (await fetchCaseDetail(resolvedCaseId, excludedDbs));
        } else if (uploadRes.linked_case_id && !detail) {
          detail = await fetchCaseDetail(uploadRes.linked_case_id, excludedDbs);
        }
        if (!detail) {
          throw new Error("Could not produce verification result for the uploaded document.");
        }
        setCaseDetail(detail);
        let resolvedGraph: GraphResponse | null = null;
        try {
          resolvedGraph = await fetchGraph({
            caseId: detail.case_id,
            excludedDbs,
          });
          setGraphData(resolvedGraph);
        } catch {
          resolvedGraph = {
            total_nodes_in_graph: detail.node_details.length,
            total_edges_in_graph: detail.edges.length,
            filtered_nodes_count: detail.node_details.length,
            filtered_edges_count: detail.edges.length,
            applied_filters: {},
            nodes: detail.node_details,
            edges: detail.edges,
          };
          setGraphData(resolvedGraph);
        }
        recordVerificationRun({
          sourceKind: "file",
          sourceLabel: selectedFile.name,
          detail,
          graph: resolvedGraph,
          uploaded: uploadRes,
          usedExcludedDbs: excludedDbs,
        });
        fetchConnectorStatus()
          .then((res) => setConnectorStatus(res))
          .catch(() => {});
        logAuditEvent({
          action_type: "DOCUMENT_VERIFIED",
          target_id: detail.case_id,
          summary: `Verified file ${selectedFile.name} across ${activeDbCount}/6 registries`,
          details: { filename: selectedFile.name, active_dbs: activeDbCount },
        }).catch(() => {});
      } else {
        setLastSourceKind("manual");
        const snapshot = { text: manualText.trim(), title: manualTitle.trim() };
        setLastManualSnapshot(snapshot);
        const [manualRes] = await Promise.all([
          analyzeManualReport({
            raw_text: snapshot.text,
            title: snapshot.title || undefined,
            excluded_dbs: excludedDbs,
          }),
          minWait,
        ]);
        setUploadedDoc(manualRes);
        if (manualRes.structured_intake) {
          setStructuredPreview(manualRes.structured_intake);
        }
        let detail = manualRes.live_case_detail || null;
        if (!detail && manualRes.linked_case_id) {
          const analysis = await runAnalysis([manualRes.linked_case_id], excludedDbs);
          detail =
            analysis.results[0] ||
            (await fetchCaseDetail(manualRes.linked_case_id, excludedDbs));
        }
        if (!detail) {
          throw new Error("AI Reasoning completed, but no structured verification dossier returned.");
        }
        setCaseDetail(detail);
        let resolvedGraph: GraphResponse | null = null;
        try {
          resolvedGraph = await fetchGraph({
            caseId: detail.case_id,
            excludedDbs,
          });
          setGraphData(resolvedGraph);
        } catch {
          resolvedGraph = {
            total_nodes_in_graph: detail.node_details.length,
            total_edges_in_graph: detail.edges.length,
            filtered_nodes_count: detail.node_details.length,
            filtered_edges_count: detail.edges.length,
            applied_filters: {},
            nodes: detail.node_details,
            edges: detail.edges,
          };
          setGraphData(resolvedGraph);
        }
        recordVerificationRun({
          sourceKind: "manual",
          sourceLabel:
            snapshot.title ||
            (snapshot.text.length > 44 ? `${snapshot.text.slice(0, 44)}...` : snapshot.text),
          detail,
          graph: resolvedGraph,
          uploaded: manualRes,
          usedExcludedDbs: excludedDbs,
        });
        fetchConnectorStatus()
          .then((res) => setConnectorStatus(res))
          .catch(() => {});
        logAuditEvent({
          action_type: "MANUAL_REPORT_VERIFIED",
          target_id: detail.case_id,
          summary: `AI-organized & verified manual report across ${activeDbCount}/6 registries`,
          details: { active_dbs: activeDbCount },
        }).catch(() => {});
      }

      setActiveTab("financial");
      setStep("result");
    } catch (err) {
      setStep("intake");
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Verification failed. Please verify the input and try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleLiveDbToggle(dbId: string) {
    if (!caseDetail || isRefreshingDbs) return;
    const nextExcluded = toggleDatabaseSelection(dbId);
    if (!nextExcluded) return;

    setIsRefreshingDbs(true);
    try {
      let nextDetail: CaseDetail | null = null;
      if (lastSourceKind === "manual" && lastManualSnapshot) {
        const res = await analyzeManualReport({
          raw_text: lastManualSnapshot.text,
          title: lastManualSnapshot.title || undefined,
          excluded_dbs: nextExcluded,
        });
        setUploadedDoc(res);
        nextDetail = res.live_case_detail || null;
      } else {
        try {
          nextDetail = await fetchCaseDetail(caseDetail.case_id, nextExcluded);
        } catch {
          if (selectedFile) {
            const res = await uploadDocument(selectedFile, undefined, nextExcluded);
            setUploadedDoc(res);
            nextDetail = res.live_case_detail || null;
          }
        }
      }
      if (nextDetail) {
        setCaseDetail(nextDetail);
        try {
          const g = await fetchGraph({
            caseId: nextDetail.case_id,
            excludedDbs: nextExcluded,
          });
          setGraphData(g);
        } catch {
          setGraphData({
            total_nodes_in_graph: nextDetail.node_details.length,
            total_edges_in_graph: nextDetail.edges.length,
            filtered_nodes_count: nextDetail.node_details.length,
            filtered_edges_count: nextDetail.edges.length,
            applied_filters: {},
            nodes: nextDetail.node_details,
            edges: nextDetail.edges,
          });
        }
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Could not recompute verification for toggled registry."
      );
    } finally {
      setIsRefreshingDbs(false);
    }
  }

  async function handleInlineReview(
    reviewId: string,
    decision: ReviewDecision,
    historyMode: "new" | "undo" | "redo" = "new",
    overrideUndoItem?: ReviewUndoAction
  ) {
    if (!caseDetail) return;
    const targetItem = caseReviews.find((r) => r.review_id === reviewId);
    const prevDecision = targetItem ? statusToDecision(targetItem.status) : "pending";
    const entityLabel = targetItem
      ? cleanEntityDisplayName(
          lang === "bn" ? targetItem.entity_label_bn : targetItem.entity_label_en
        )
      : reviewId;

    setBusyReviewId(reviewId);
    try {
      await verifyReviewItem({
        review_id: reviewId,
        decision,
        reviewer_id: "INVESTIGATOR-WEB",
        reviewer_notes: `Inline investigator ${decision} decision (${historyMode})`,
      });
      const [updatedItems, updatedCase] = await Promise.all([
        fetchReviewQueue(),
        fetchCaseDetail(caseDetail.case_id, excludedDbs).catch(() => caseDetail),
      ]);
      setCaseReviews(updatedItems.filter((r) => r.case_id === caseDetail.case_id));
      if (updatedCase) {
        setCaseDetail(updatedCase);
      }

      if (historyMode === "new" && prevDecision !== decision) {
        setReviewUndoStack((prev) => [
          ...prev,
          { reviewId, entityLabel, prevDecision, nextDecision: decision },
        ]);
        setReviewRedoStack([]);
      } else if (historyMode === "undo" && overrideUndoItem) {
        setReviewUndoStack((prev) => prev.slice(0, -1));
        setReviewRedoStack((prev) => [...prev, overrideUndoItem]);
      } else if (historyMode === "redo" && overrideUndoItem) {
        setReviewRedoStack((prev) => prev.slice(0, -1));
        setReviewUndoStack((prev) => [...prev, overrideUndoItem]);
      }

      logAuditEvent({
        action_type:
          decision === "approve"
            ? "IDENTITY_CONFIRMED"
            : decision === "reject"
            ? "IDENTITY_REJECTED"
            : "IDENTITY_CANCELLED_TO_PENDING",
        target_id: reviewId,
        summary: `Investigator set ${reviewId} to ${decision} (${historyMode}) in ${caseDetail.case_id}`,
      }).catch(() => {});
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to update identity review.");
    } finally {
      setBusyReviewId(null);
    }
  }

  async function handleUndoReview() {
    if (reviewUndoStack.length === 0 || busyReviewId !== null) return;
    const lastAction = reviewUndoStack[reviewUndoStack.length - 1];
    await handleInlineReview(lastAction.reviewId, lastAction.prevDecision, "undo", lastAction);
  }

  async function handleRedoReview() {
    if (reviewRedoStack.length === 0 || busyReviewId !== null) return;
    const nextAction = reviewRedoStack[reviewRedoStack.length - 1];
    await handleInlineReview(nextAction.reviewId, nextAction.nextDecision, "redo", nextAction);
  }

  function handleResetToIntake() {
    setStep("intake");
    setErrorMessage(null);
    setGuardMessage(null);
    setCaseReviews([]);
    setReviewUndoStack([]);
    setReviewRedoStack([]);
  }

  // Build preview cards during Step 2 scan animation
  const scanningCards: DatabaseVerificationCard[] = ALL_DATABASE_OPTIONS.map((opt) => {
    const dbMeta = getDatabaseDisplayMeta(opt.dbCode, lang);
    return {
      db_id: opt.dbCode,
      db_code: opt.dbCode,
      db_title: dbMeta.label,
      clean_title: dbMeta.label,
      clean_title_bn: opt.labelBn,
      portal_name: dbMeta.shortCode,
      access_tier: opt.tier,
      csv_file: `${opt.dbCode.toLowerCase()}.csv`,
      domain_color: opt.accentHex,
      scan_ticker: dbMeta.desc,
      status: excludedDbs.includes(opt.dbCode) ? "restricted_avoided" : "verified_clean",
      badge_text: excludedDbs.includes(opt.dbCode) ? t.dbExcludedStatus : t.scanningNow,
      matched_record_ids: [],
      matched_attributes_count: 0,
      match_confidence_pct: 100,
      simple_finding_en: opt.descEn,
      simple_finding_bn: opt.descBn,
      finding_summary: dbMeta.desc,
    };
  });

  const banner = caseDetail?.decision_banner;
  const urgency = banner?.urgency_level || "audit_recommended";
  const verdictStyle =
    urgency === "no_audit_needed"
      ? {
          wrap: "card-gradient-emerald shadow-sm",
          badge: "bg-[#059669] text-white shadow-xs",
          icon: <CheckCircle2 className="h-5 w-5 text-[#059669]" />,
        }
      : urgency === "identity_check_required"
      ? {
          wrap: "card-gradient-amber shadow-sm",
          badge: "bg-[#C68B1C] text-white shadow-xs",
          icon: <UserCheck className="h-5 w-5 text-[#9A6B12]" />,
        }
      : {
          wrap: "card-gradient-crimson shadow-sm",
          badge: "bg-[#B91C1C] text-white shadow-xs",
          icon: <ShieldAlert className="h-5 w-5 text-[#B91C1C]" />,
        };

  return (
    <MotionConfig reducedMotion="user">
      <div
        dir={lang === "ar" ? "rtl" : "ltr"}
        className="min-h-screen flex flex-col text-[#1C1A17] bg-gradient-to-b from-[#FAFBFD] via-[#F3F5F9] to-[#E9EDF4]"
      >
        {/* Fixed-Position Full-Width Header — Never Moves on Scroll */}
        <header className="fixed top-0 left-0 right-0 z-40 w-full border-b border-slate-200/90 bg-white/95 backdrop-blur-md shadow-xs">
          <div className="w-full px-3 sm:px-8 lg:px-12 h-[64px] sm:h-[78px] flex items-center justify-between flex-nowrap gap-2 sm:gap-6">
            <motion.button
              type="button"
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.985 }}
              transition={springSnappy}
              onClick={handleResetToIntake}
              className="text-left cursor-pointer focus:outline-none min-w-0"
            >
              <NexusLogo lang={lang} snapPhase={snapState?.phase ?? null} />
            </motion.button>

            <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
              {/* API Backend Switcher Button */}
              <motion.button
                type="button"
                whileHover={{ y: -1.5, scale: 1.02 }}
                whileTap={{ scale: 0.96 }}
                transition={springSnappy}
                onClick={() => {
                  setApiEndpoint(getApiBase());
                  setApiPingStatus("idle");
                  setApiPingMsg("");
                  setApiModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2 sm:px-3 py-1.5 sm:py-2 text-xs font-bold text-slate-700 hover:border-emerald-500 shadow-xs cursor-pointer select-none"
                title="API Server Settings (Kaggle GPU / Render / Local)"
              >
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                <Server className="h-3.5 w-3.5 text-emerald-600" />
                <span className="hidden md:inline font-mono text-[11px]">API</span>
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ y: -1.5, scale: 1.02 }}
                whileTap={{ scale: 0.96 }}
                transition={springSnappy}
                onClick={() => setHistoryOpen(true)}
                className="inline-flex items-center gap-1 sm:gap-1.5 rounded-xl border border-slate-200 bg-white px-2 sm:px-3.5 py-1.5 sm:py-2 text-xs font-bold text-[#1C1A17] hover:border-[#D99B26] shadow-xs cursor-pointer"
                title={`${runHistory.length} verification runs`}
              >
                <History className="h-3.5 w-3.5 text-[#C68B1C]" />
                <span className="hidden sm:inline">
                  {t.runHistory}
                </span>
                <span className="rounded-md bg-[#0B0F12] px-1.5 py-0.5 text-[11px] font-mono tabular-nums text-[#F5C451] leading-none">
                  {runHistory.length}
                </span>
              </motion.button>

              {/* Global Language Selector with Country Flags */}
              <div className="relative shrink-0">
                {(() => {
                  const currentLangObj =
                    SUPPORTED_LANGUAGES.find((l) => l.code === lang) || SUPPORTED_LANGUAGES[0];
                  return (
                    <>
                      <motion.button
                        type="button"
                        whileHover={{ y: -1 }}
                        whileTap={{ scale: 0.96 }}
                        transition={springSnappy}
                        onClick={() => setLangMenuOpen(!langMenuOpen)}
                        className="inline-flex h-[34px] sm:h-[38px] items-center gap-1.5 sm:gap-2 rounded-xl border border-[#E4E0D8] bg-white px-2 sm:px-3 py-1.5 text-xs font-bold text-[#1C1A17] hover:border-[#D99B26] shadow-xs cursor-pointer select-none"
                      >
                        <CountryFlag code={currentLangObj.code} className="h-3.5 w-5 rounded-xs shadow-xs shrink-0" />
                        <span className="sm:hidden font-semibold">{currentLangObj.code.toUpperCase()}</span>
                        <span className="hidden sm:inline font-semibold">{currentLangObj.nativeName}</span>
                        <ChevronDown
                          className={`h-3.5 w-3.5 text-[#5C564E] transition-transform duration-200 ${
                            langMenuOpen ? "rotate-180" : ""
                          }`}
                        />
                      </motion.button>

                      <AnimatePresence>
                        {langMenuOpen && (
                          <>
                            <div
                              className="fixed inset-0 z-40"
                              onClick={() => setLangMenuOpen(false)}
                            />
                            <motion.div
                              initial={{ opacity: 0, y: 6, scale: 0.96 }}
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              exit={{ opacity: 0, y: 4, scale: 0.96 }}
                              transition={springSnappy}
                              className="absolute ltr:right-0 rtl:left-0 top-[42px] sm:top-[44px] z-50 w-52 max-w-[calc(100vw-1.5rem)] max-h-[75vh] overflow-y-auto rounded-2xl border border-[#E4E0D8] bg-white p-1.5 shadow-xl space-y-0.5"
                            >
                              {SUPPORTED_LANGUAGES.map((opt) => {
                                const active = lang === opt.code;
                                return (
                                  <button
                                    key={opt.code}
                                    type="button"
                                    onClick={() => {
                                      handleLanguageSwitch(opt.code);
                                      setLangMenuOpen(false);
                                    }}
                                    className={`w-full flex items-center justify-between px-3 py-2 text-xs font-bold rounded-xl cursor-pointer transition-colors ${
                                      active
                                        ? "bg-[#0B0F12] text-white"
                                        : "text-[#1C1A17] hover:bg-[#F5F4F0]"
                                    }`}
                                  >
                                    <span className="flex items-center gap-2.5">
                                      <CountryFlag code={opt.code} className="h-3.5 w-5 rounded-xs shadow-xs shrink-0" />
                                      <span>{opt.nativeName}</span>
                                    </span>
                                    <span
                                      className={`text-[10px] font-mono ${
                                        active ? "text-[#F5C451]" : "text-[#787166]"
                                      }`}
                                    >
                                      {opt.name}
                                    </span>
                                  </button>
                                );
                              })}
                            </motion.div>
                          </>
                        )}
                      </AnimatePresence>
                    </>
                  );
                })()}
              </div>
            </div>
          </div>
        </header>

        {/* Spacer to offset fixed header height */}
        <div className="h-[64px] sm:h-[78px] shrink-0" />

        <ThanosSnapOverlay phase={snapState?.phase ?? null} seq={snapState?.seq ?? 0} />

        {/* Slide-Over Verification Run History Drawer */}
        <AnimatePresence>
          {historyOpen && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setHistoryOpen(false)}
                className="fixed inset-0 z-50 bg-[#0B0F12]/40 backdrop-blur-xs"
              />
              <motion.aside
                initial={{ x: "100%" }}
                animate={{ x: 0 }}
                exit={{ x: "100%" }}
                transition={{ type: "spring", stiffness: 360, damping: 32 }}
                className="fixed right-0 top-0 bottom-0 z-50 w-full max-w-[min(100vw,28rem)] border-l border-[#E4E0D8] bg-[#FAF9F6] shadow-2xl flex flex-col"
              >
                <div className="flex items-center justify-between border-b border-[#E4E0D8] bg-white px-4 sm:px-5 py-3.5 sm:py-4">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <History className="h-4 w-4 text-[#C68B1C]" />
                      <h3 className="text-base font-bold text-[#1C1A17]">
                        {t.historyHeading}
                      </h3>
                    </div>
                    <p className="text-xs text-[#5C564E] font-mono tabular-nums">
                      {`${t.totalRunsLabel}: ${totalRuns} • ${t.savedLabel}: ${runHistory.length}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {runHistory.length > 0 && (
                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.04 }}
                        whileTap={{ scale: 0.94 }}
                        transition={springSnappy}
                        onClick={handleClearHistory}
                        className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1.5 text-xs font-semibold text-[#B91C1C] hover:bg-[#FEE2E2] cursor-pointer"
                      >
                        {t.clearList}
                      </motion.button>
                    )}
                    <CloseIconButton
                      ariaLabel="Close run history"
                      onClick={() => setHistoryOpen(false)}
                    />
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  {runHistory.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-[#D9D4CA] bg-white p-6 text-center space-y-2">
                      <Clock className="mx-auto h-7 w-7 text-[#8C857B]" />
                      <p className="text-sm font-semibold text-[#1C1A17]">
                        {t.noHistory}
                      </p>
                      <p className="text-xs text-[#5C564E]">
                        {t.noHistorySub}
                      </p>
                    </div>
                  ) : (
                    runHistory.map((entry) => {
                      const isCurrent = activeRunNumber === entry.runNumber && step === "result";
                      return (
                        <motion.div
                          key={entry.runId}
                          layout
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          className={`rounded-2xl border p-4 bg-white space-y-2.5 shadow-xs ${
                            isCurrent ? "border-[#059669] ring-2 ring-[#A7F3D0]/50" : "border-[#E4E0D8]"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="rounded-md bg-[#0B0F12] px-2 py-0.5 text-[11px] font-bold font-mono text-[#F5C451]">
                                Run #{entry.runNumber}
                              </span>
                              <span className="rounded-full border border-[#E4E0D8] bg-[#FAF9F6] px-2 py-0.5 text-[11px] font-semibold text-[#5C564E]">
                                {entry.sourceKind === "file" ? t.fileOcrBadge : t.aiTextBadge}
                              </span>
                              <span className="text-[11px] font-mono text-[#787166]">
                                {entry.activeDbCount}/6 DBs
                              </span>
                            </div>
                            <span className="text-[11px] text-[#787166]">
                              {formatRunTimestamp(entry.timestampIso, lang)}
                            </span>
                          </div>

                          <div className="space-y-0.5">
                            <p className="text-xs font-mono text-[#047857] truncate">
                              {entry.sourceLabel}
                            </p>
                            <p className="text-sm font-bold text-[#1C1A17] line-clamp-2">
                              {lang === "bn" ? entry.titleBn || entry.titleEn : entry.titleEn}
                            </p>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-1">
                            <span className="rounded-full border border-[#EADBC0] bg-[#FDF8EE] px-2.5 py-0.5 text-[11px] font-bold text-[#9A670D] tabular-nums">
                              {`${t.alertsLabel}: ${entry.alertsCount}`}
                            </span>

                            <div className="flex items-center gap-1.5">
                              <motion.button
                                type="button"
                                whileHover={{ scale: 1.03 }}
                                whileTap={{ scale: 0.95 }}
                                transition={springSnappy}
                                onClick={() => handleOpenHistoryRun(entry)}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#059669] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#047857] cursor-pointer"
                              >
                                <ExternalLink className="h-3 w-3" />
                                <span>{t.openResult}</span>
                              </motion.button>
                              <motion.button
                                type="button"
                                whileHover={{ scale: 1.08 }}
                                whileTap={{ scale: 0.9 }}
                                transition={springSnappy}
                                onClick={() => handleDeleteHistoryItem(entry.runId)}
                                className="rounded-lg border border-[#E4E0D8] p-1.5 text-[#787166] hover:border-[#FECACA] hover:bg-[#FEF2F2] hover:text-[#B91C1C] cursor-pointer"
                                aria-label="Delete history item"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </motion.button>
                            </div>
                          </div>
                        </motion.div>
                      );
                    })
                  )}
                </div>
              </motion.aside>
            </>
          )}
        </AnimatePresence>

        {/* Main Workspace */}
        <main
          className={`mx-auto w-full max-w-[1440px] flex-1 min-w-0 px-3 sm:px-8 lg:px-12 py-5 sm:py-10 ${
            snapState?.phase ? `thanos-${snapState.phase}` : ""
          }`}
        >
          <AnimatePresence mode="wait">
            {step === "intake" && (
              <motion.section
                key="step-intake"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
                className="space-y-5 sm:space-y-6"
              >
                {/* Concise Hero Title */}
                <div className="max-w-3xl space-y-1.5 sm:min-h-[96px]">
                  <h2 className="text-xl sm:text-3xl font-bold tracking-tight text-[#1C1A17] leading-snug">
                    {t.heroTitle}
                  </h2>
                  <p className="text-xs sm:text-base text-[#5C564E] leading-relaxed">
                    {t.heroDesc}
                  </p>
                </div>

                {/* Main Intake Card */}
                <div className="rounded-2xl sm:rounded-3xl card-executive p-4 sm:p-8 space-y-5 sm:space-y-6">
                  {/* Intake Mode Switcher */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="grid grid-cols-2 w-full sm:w-auto sm:inline-flex min-h-[44px] items-stretch sm:items-center rounded-2xl bg-[#EEECE6] p-1 border border-[#E4E0D8]">
                      {(
                        [
                          {
                            id: "file" as const,
                            icon: UploadCloud,
                            ambient: undefined,
                            label: t.uploadTab,
                          },
                          {
                            id: "manual" as const,
                            icon: Sparkles,
                            ambient: "orbit" as const,
                            label: t.manualTab,
                          },
                        ] as const
                      ).map((tab) => {
                        const Icon = tab.icon;
                        const active = intakeMode === tab.id;
                        return (
                          <motion.button
                            key={tab.id}
                            type="button"
                            whileHover={{ y: -1 }}
                            whileTap={{ scale: 0.96 }}
                            transition={springSnappy}
                            onClick={() => {
                              setIntakeMode(tab.id);
                              setErrorMessage(null);
                            }}
                            className="relative min-h-[36px] inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-xl px-2.5 sm:px-4 py-1.5 text-xs sm:text-sm font-semibold cursor-pointer"
                          >
                            {active && (
                              <motion.span
                                layoutId="intake-mode-pill"
                                transition={springSnappy}
                                className="absolute inset-0 rounded-xl bg-[#0B0F12] shadow-xs"
                              />
                            )}
                            <span
                              className={`relative z-10 inline-flex items-center justify-center gap-1.5 sm:gap-2 text-center leading-tight whitespace-normal sm:whitespace-nowrap ${
                                active ? "text-white" : "text-[#5C564E] hover:text-[#1C1A17]"
                              }`}
                            >
                              <AnimatedIcon variant="lift" ambient={tab.ambient}>
                                <Icon
                                  className={`h-4 w-4 ${
                                    active && tab.id === "manual" ? "text-[#FBBF24]" : ""
                                  }`}
                                />
                              </AnimatedIcon>
                              <span>{tab.label}</span>
                            </span>
                          </motion.button>
                        );
                      })}
                    </div>

                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5C564E]">
                      <Lock className="h-3.5 w-3.5 text-[#059669]" />
                      {t.piiAutoMasked}
                    </span>
                  </div>

                  {/* File Upload Panel OR Manual Messy Report Panel */}
                  <AnimatePresence mode="wait">
                    {intakeMode === "file" ? (
                      <motion.div
                        key="mode-file"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.16 }}
                      >
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept=".pdf,.png,.jpg,.jpeg,.webp,.csv,.xlsx,.xls,.json,.txt"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0] || null;
                            setSelectedFile(f);
                            setErrorMessage(null);
                          }}
                        />

                        <div
                          onDragOver={(e) => {
                            e.preventDefault();
                            setIsDragging(true);
                          }}
                          onDragLeave={() => setIsDragging(false)}
                          onDrop={(e) => {
                            e.preventDefault();
                            setIsDragging(false);
                            const f = e.dataTransfer.files?.[0] || null;
                            if (f) {
                              setSelectedFile(f);
                              setErrorMessage(null);
                            }
                          }}
                          onClick={() => !selectedFile && fileInputRef.current?.click()}
                          className={`rounded-2xl border-2 border-dashed p-6 sm:p-9 transition-all ${
                            selectedFile
                              ? "border-[#059669]/50 bg-[#ECFDF5]/40"
                              : isDragging
                              ? "border-[#C68B1C] bg-[#FDF8EE]"
                              : "border-[#D5D0C5] bg-[#FAF9F6] hover:border-[#0B0F12] hover:bg-[#FDF8EE]/40 cursor-pointer"
                          }`}
                        >
                          {selectedFile ? (
                            <div className="flex flex-wrap items-center justify-between gap-4">
                              <div className="flex items-center gap-3.5 min-w-0">
                                <div className="h-12 w-12 rounded-2xl bg-[#059669] text-white flex items-center justify-center shrink-0">
                                  <FileText className="h-6 w-6" />
                                </div>
                                <div className="min-w-0">
                                  <p className="text-sm sm:text-base font-bold text-[#1C1A17] truncate">
                                    {selectedFile.name}
                                  </p>
                                  <p className="text-xs text-[#5C564E] font-mono">
                                    {formatFileSize(selectedFile.size)} &bull; {t.fileReadySub}
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-2">
                                <motion.button
                                  type="button"
                                  whileHover={{ y: -1 }}
                                  whileTap={{ scale: 0.96 }}
                                  transition={springSnappy}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    fileInputRef.current?.click();
                                  }}
                                  className="rounded-xl border border-[#E4E0D8] bg-white px-3.5 py-2 text-xs font-semibold text-[#1C1A17] hover:bg-[#FAF9F6] cursor-pointer"
                                >
                                  {t.changeFile}
                                </motion.button>
                                <CloseIconButton
                                  ariaLabel="Remove file"
                                  onClick={() => {
                                    setSelectedFile(null);
                                    if (fileInputRef.current) fileInputRef.current.value = "";
                                  }}
                                />
                              </div>
                            </div>
                          ) : (
                            <div className="flex flex-col items-center text-center gap-3">
                              <AnimatedIcon variant="lift" ambient="float">
                                <div className="h-14 w-14 rounded-2xl bg-[#0B0F12] text-[#FBBF24] flex items-center justify-center shadow-sm">
                                  <UploadCloud className="h-7 w-7" />
                                </div>
                              </AnimatedIcon>
                              <div className="space-y-1">
                                <p className="text-sm sm:text-base font-bold text-[#1C1A17]">
                                  {t.dropFile}
                                </p>
                                <p className="text-xs sm:text-sm text-[#5C564E]">
                                  {t.dropSub}
                                </p>
                              </div>
                            </div>
                          )}
                        </div>
                      </motion.div>
                    ) : (
                      <motion.div
                        key="mode-manual"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.16 }}
                        className="rounded-2xl border border-[#E4E0D8] bg-[#FAF9F6] p-5 space-y-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <PenLine className="h-4 w-4 text-[#9A6B12]" />
                            <h3 className="text-sm font-bold text-[#1C1A17]">
                              {t.fieldReportTitle}
                            </h3>
                          </div>
                          {manualText.trim().length > 0 && (
                            <CloseIconButton
                              ariaLabel="Clear manual report"
                              label={t.clear}
                              onClick={() => {
                                setManualText("");
                                setManualTitle("");
                                setStructuredPreview(null);
                                setPreviewStats(null);
                              }}
                            />
                          )}
                        </div>

                        <input
                          type="text"
                          value={manualTitle}
                          onChange={(e) => setManualTitle(e.target.value)}
                          placeholder={t.manualTitlePlaceholder}
                          className="w-full rounded-xl border border-[#E4E0D8] bg-white px-4 py-2.5 text-sm text-[#1C1A17] placeholder:text-[#787166] focus:border-[#0B0F12] focus:outline-none"
                        />

                        <textarea
                          rows={5}
                          value={manualText}
                          onChange={(e) => {
                            setManualText(e.target.value);
                            setStructuredPreview(null);
                          }}
                          placeholder={t.manualPlaceholder}
                          className="w-full rounded-xl border border-[#E4E0D8] bg-white p-4 text-sm text-[#1C1A17] placeholder:text-[#787166] focus:border-[#0B0F12] focus:outline-none leading-relaxed"
                        />

                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <motion.button
                            type="button"
                            whileHover={{ y: -1 }}
                            whileTap={{ scale: 0.97 }}
                            disabled={previewLoading}
                            onClick={handlePreviewManualReport}
                            className="inline-flex items-center gap-2 rounded-xl border border-[#EADBC0] bg-[#FDF8EE] px-4 py-2 text-xs sm:text-sm font-semibold text-[#9A6B12] hover:bg-[#FAF0D7] disabled:opacity-50 cursor-pointer"
                          >
                            <AnimatedIcon variant="pulse" ambient="pulse">
                              <Sparkles className="h-4 w-4" />
                            </AnimatedIcon>
                            <span>
                              {previewLoading ? t.previewing : t.previewBtn}
                            </span>
                          </motion.button>
                          <span className="text-xs text-[#787166]">
                            {t.previewSub}
                          </span>
                        </div>

                        {structuredPreview && (
                          <motion.div
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="rounded-2xl border border-[#EADBC0] bg-[#FDF8EE] p-4 space-y-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-bold uppercase tracking-wide text-[#9A6B12]">
                                {t.aiPreviewTitle}
                              </span>
                              <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                                <span className="rounded-full bg-white border border-[#EADBC0] px-2.5 py-0.5 font-bold text-[#1C1A17]">
                                  Score: {structuredPreview.input_quality_score}%
                                </span>
                                {previewStats && (
                                  <span className="rounded-full bg-white border border-[#E4E0D8] px-2.5 py-0.5 text-[#5C564E]">
                                    {previewStats.entities} entities &bull; {previewStats.relationships}{" "}
                                    links
                                  </span>
                                )}
                              </div>
                            </div>
                            <p className="text-xs sm:text-sm text-[#1C1A17]">
                              {lang === "bn"
                                ? structuredPreview.normalized_summary_bn
                                : structuredPreview.normalized_summary_en}
                            </p>
                            <pre className="whitespace-pre-wrap rounded-xl border border-[#EADBC0] bg-white p-3 font-mono text-xs text-[#1C1A17] max-h-44 overflow-y-auto">
                              {structuredPreview.structured_report_text}
                            </pre>
                          </motion.div>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Custom 1–6 Database Selector & Live Registry Telemetry */}
                  <div className="space-y-3 pt-2 border-t border-[#EEECE6]">
                    {/* Clear Mode + Output Destination + Registry Status Strip */}
                    <div className="rounded-2xl border border-[#E4E0D8] bg-[#FAF9F6] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0B0F12] px-2.5 py-1 font-bold text-[#F5C451]">
                          <Activity className="h-3.5 w-3.5 text-[#10B981]" />
                          {intakeMode === "file" ? t.modeFileBadge : t.modeAiBadge}
                        </span>
                        <span className="text-[#5C564E] font-medium">
                          {t.outputSummaryStrip}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 font-mono text-[11px]">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-0.5 font-bold text-[#047857]">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#10B981] animate-pulse" />
                          {connectorStatus
                            ? `${connectorStatus.connected_count}/6 ${t.registriesOnline}`
                            : t.checkingRegistryLinks}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-sm sm:text-base font-bold text-[#1C1A17]">
                          {t.dbScopeHeading}
                        </h3>
                        <p className="text-xs text-[#5C564E] mt-0.5">
                          {t.dbScopeSub}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <motion.button
                          type="button"
                          whileHover={{ y: -1 }}
                          whileTap={{ scale: 0.95 }}
                          transition={springSnappy}
                          onClick={() => applyPreset(ALL_DATABASE_OPTIONS.map((d) => d.dbCode))}
                          className="rounded-lg border border-[#E4E0D8] bg-[#FAF9F6] px-2.5 py-1 text-xs font-semibold text-[#1C1A17] hover:bg-[#EEECE6] cursor-pointer"
                        >
                          {t.all6}
                        </motion.button>
                        <motion.button
                          type="button"
                          whileHover={{ y: -1 }}
                          whileTap={{ scale: 0.95 }}
                          transition={springSnappy}
                          onClick={() => applyPreset(PUBLIC_AUDIT_THREE_IDS)}
                          className="rounded-lg border border-[#E4E0D8] bg-[#FAF9F6] px-2.5 py-1 text-xs font-semibold text-[#1C1A17] hover:bg-[#EEECE6] cursor-pointer"
                        >
                          {t.publicAudit3}
                        </motion.button>
                        <motion.button
                          type="button"
                          whileHover={{ y: -1 }}
                          whileTap={{ scale: 0.95 }}
                          transition={springSnappy}
                          onClick={() => applyPreset(FINANCIAL_TWO_IDS)}
                          className="rounded-lg border border-[#E4E0D8] bg-[#FAF9F6] px-2.5 py-1 text-xs font-semibold text-[#1C1A17] hover:bg-[#EEECE6] cursor-pointer"
                        >
                          {t.financial2}
                        </motion.button>
                        <span className="rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1 text-xs font-bold text-[#059669] font-mono tabular-nums">
                          {activeDbCount} / 6 {t.selected}
                        </span>
                      </div>
                    </div>

                    {guardMessage && (
                      <div className="rounded-xl border border-[#EADBC0] bg-[#FDF8EE] px-4 py-2.5 text-xs font-semibold text-[#9A6B12] flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4 shrink-0" />
                        <span>{guardMessage}</span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {ALL_DATABASE_OPTIONS.map((db: DatabaseOption) => {
                        const included = !excludedDbs.includes(db.dbCode);
                        const liveConn = connectorByDbCode[db.dbCode];
                        const isOnline = liveConn?.live_ready ?? true;
                        return (
                          <motion.button
                            key={db.dbCode}
                            type="button"
                            whileHover={{ y: -2 }}
                            whileTap={{ scale: 0.985 }}
                            onClick={() => toggleDatabaseSelection(db.dbCode)}
                            className={`rounded-2xl border p-4 text-left transition-all cursor-pointer flex items-start justify-between gap-3 ${
                              included
                                ? "border-[#059669]/45 bg-[#ECFDF5]/45 hover:border-[#059669] shadow-xs"
                                : "border-[#E4E0D8] bg-[#FAF9F6] opacity-75 hover:opacity-100"
                            }`}
                          >
                            <div className="space-y-1.5 min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <AnimatedIcon variant="lift" ambient={included ? "pulse" : undefined}>
                                  <span
                                    style={{
                                      backgroundColor: included ? `${db.accentHex}18` : "#EEECE6",
                                      color: included ? db.accentHex : "#787166",
                                    }}
                                    className="h-7 w-7 rounded-lg flex items-center justify-center shrink-0"
                                  >
                                    <DbOptionIcon dbId={db.dbCode} />
                                  </span>
                                </AnimatedIcon>
                                <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-white border border-[#E4E0D8] text-[#5C564E]">
                                  {db.tier === "public"
                                    ? t.tierPublic
                                    : db.tier === "authorized"
                                    ? t.tierAuthorized
                                    : t.tierRestricted}
                                </span>
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                    !included
                                      ? "bg-[#EEECE6] text-[#787166]"
                                      : isOnline
                                      ? "bg-[#ECFDF5] text-[#047857]"
                                      : "bg-[#FDF8EE] text-[#9A6B12]"
                                  }`}
                                >
                                  <span
                                    className={`h-1.5 w-1.5 rounded-full ${
                                      !included
                                        ? "bg-[#8C857B]"
                                        : isOnline
                                        ? "bg-[#10B981]"
                                        : "bg-[#C68B1C]"
                                    }`}
                                  />
                                  {!included
                                    ? t.dbExcludedStatus
                                    : liveConn
                                    ? isOnline
                                      ? t.dbOnlineStatus
                                      : t.dbOfflineStatus
                                    : t.dbActiveStatus}
                                </span>
                              </div>
                              <p className="text-sm font-bold text-[#1C1A17] leading-snug">
                                {getDatabaseDisplayMeta(db.dbCode, lang).label}
                              </p>
                              <p className="text-xs text-[#5C564E] leading-relaxed">
                                {getDatabaseDisplayMeta(db.dbCode, lang).desc}
                              </p>
                            </div>

                            <motion.span
                              key={included ? "checked" : "unchecked"}
                              initial={{ scale: 0.7, rotate: -20 }}
                              animate={{ scale: 1, rotate: 0 }}
                              transition={springElastic}
                              className={`h-7 w-7 rounded-full flex items-center justify-center shrink-0 ${
                                included
                                  ? "bg-[#059669] text-white"
                                  : "bg-[#EEECE6] text-[#5C564E]"
                              }`}
                            >
                              {included ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                            </motion.span>
                          </motion.button>
                        );
                      })}
                    </div>
                  </div>

                  {errorMessage && (
                    <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs sm:text-sm font-semibold text-[#B91C1C] flex items-center gap-2">
                      <ShieldAlert className="h-4 w-4 shrink-0" />
                      <span>{errorMessage}</span>
                    </div>
                  )}

                  {/* Primary Verify CTA */}
                  <motion.button
                    type="button"
                    whileHover={{ y: -1.5 }}
                    whileTap={{ scale: 0.97 }}
                    disabled={isSubmitting}
                    onClick={handleRunVerification}
                    className="shimmer-cta group w-full rounded-2xl bg-[#0B0F12] px-6 py-4 text-sm sm:text-base font-bold text-white shadow-md hover:bg-[#1E293B] disabled:opacity-50 flex items-center justify-center gap-2.5 cursor-pointer"
                  >
                    <ShieldCheck className="h-5 w-5 text-[#FBBF24]" />
                    <span>
                      {`${t.verifyAcrossPrefix} ${activeDbCount} ${t.verifyAcrossSuffix}`}
                    </span>
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </motion.button>
                </div>
              </motion.section>
            )}

            {step === "scanning" && (
              <motion.section
                key="step-scanning"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-5"
              >
                <div className="rounded-3xl border border-[#E4E0D8] bg-white p-6 sm:p-8 shadow-sm space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-[#9A6B12]">
                        {t.scanningKicker}
                      </p>
                      <h2 className="text-xl font-bold text-[#1C1A17] mt-0.5">
                        {t.scanningHeading}
                      </h2>
                    </div>
                    <span className="rounded-full bg-[#0B0F12] text-[#FBBF24] px-3.5 py-1.5 text-xs font-bold font-mono tabular-nums">
                      {activeDbCount} / 6 Active
                    </span>
                  </div>

                  <DatabaseScannerMatrix
                    mode="scanning"
                    activeIndex={scanIndex}
                    cards={scanningCards}
                    lang={lang}
                    excludedDbs={excludedDbs}
                  />
                </div>
              </motion.section>
            )}

            {step === "result" && caseDetail && (
              <motion.section
                key="step-result"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-6"
              >
                {/* Top Action Bar */}
                <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2.5 sm:gap-3">
                  <motion.button
                    type="button"
                    whileHover={{ x: -2 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={handleResetToIntake}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-[#E4E0D8] bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-[#1C1A17] hover:bg-[#FAF9F6] cursor-pointer"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    <span>{t.resetIntake}</span>
                  </motion.button>

                  <motion.button
                    type="button"
                    whileHover={{ y: -1.5 }}
                    whileTap={{ scale: 0.97 }}
                    transition={springSnappy}
                    onClick={() => {
                      setActiveTab("dossier");
                      const el = document.getElementById("results-tabs-anchor");
                      if (el) el.scrollIntoView({ behavior: "smooth" });
                    }}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-[#D99B26] bg-[#FDF8EE] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#9A670D] hover:bg-[#FBEFCF] shadow-xs cursor-pointer"
                  >
                    <Eye className="h-4 w-4 text-[#D99B26]" />
                    <span>{t.viewPdf}</span>
                  </motion.button>

                  <motion.a
                    whileHover={{ y: -1.5 }}
                    whileTap={{ scale: 0.97 }}
                    href={getExportUrl(caseDetail.case_id, "pdf", {
                      lang,
                      excludedDbs,
                      maskPii: true,
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      logAuditEvent({
                        action_type: "PDF_EXPORTED",
                        target_id: caseDetail.case_id,
                        summary: `Exported 3-page bilingual brief for ${caseDetail.case_id}`,
                      }).catch(() => {});
                    }}
                    className="shimmer-cta w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B0F12] px-4 py-2.5 text-xs sm:text-sm font-bold text-white hover:bg-[#1E293B] shadow-xs"
                  >
                    <Download className="h-4 w-4 text-[#FBBF24]" />
                    <span>
                      {t.downloadPdf}
                    </span>
                  </motion.a>
                </div>

                {/* Live Interactive 1–6 DB Toggle & Mode Telemetry Bar */}
                <div className="rounded-2xl card-executive p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#EEECE6] text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      {activeRunNumber !== null && (
                        <span className="rounded-md bg-[#0B0F12] px-2 py-0.5 font-mono font-bold text-[#F5C451]">
                          Run #{activeRunNumber}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] px-2.5 py-0.5 font-bold text-[#047857]">
                        <Activity className="h-3 w-3" />
                        {lastSourceKind === "file" ? t.liveModeFile : t.liveModeAi}
                      </span>
                      <span className="text-[#5C564E]">
                        {t.liveDisplayedIn} ({activeDbCount}/6 {t.liveCheckedWord})
                      </span>
                    </div>

                    {isRefreshingDbs && (
                      <span className="text-xs font-semibold text-[#9A6B12] font-mono">
                        {t.liveReverifying}
                      </span>
                    )}
                  </div>

                  <p className="text-[11px] font-bold uppercase tracking-wide text-[#5C564E]">
                    {t.liveDbControlsHint}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    {ALL_DATABASE_OPTIONS.map((db) => {
                      const included = !excludedDbs.includes(db.dbCode);
                      const liveConn = connectorByDbCode[db.dbCode];
                      const isOnline = liveConn?.live_ready ?? true;
                      return (
                        <motion.button
                          key={db.dbCode}
                          type="button"
                          whileHover={{ y: -1, scale: 1.02 }}
                          whileTap={{ scale: 0.95 }}
                          transition={springSnappy}
                          disabled={isRefreshingDbs}
                          onClick={() => handleLiveDbToggle(db.dbCode)}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-all cursor-pointer disabled:opacity-60 ${
                            included
                              ? "border-[#059669]/45 bg-[#ECFDF5] text-[#047857]"
                              : "border-[#E4E0D8] bg-[#FAF9F6] text-[#787166]"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              !included
                                ? "bg-[#8C857B]"
                                : isOnline
                                ? "bg-[#10B981]"
                                : "bg-[#C68B1C]"
                            }`}
                          />
                          {included ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : (
                            <Plus className="h-3.5 w-3.5" />
                          )}
                          <span>{getDatabaseDisplayMeta(db.dbCode, lang).shortCode}</span>
                        </motion.button>
                      );
                    })}
                  </div>
                  {guardMessage && (
                    <p className="text-xs font-semibold text-[#9A6B12]">{guardMessage}</p>
                  )}
                </div>

                {/* Editorial Verdict Card */}
                {(() => {
                  const localizedVerdict = getLocalizedVerdict(caseDetail, lang);
                  return (
                    <div className={`rounded-3xl border p-6 sm:p-7 space-y-4 ${verdictStyle.wrap}`}>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          {verdictStyle.icon}
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-bold tracking-wide ${verdictStyle.badge}`}
                          >
                            {localizedVerdict.badge}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#5C564E]">
                          <span>Ref: {getShortCaseRef(caseDetail.case_id)}</span>
                          <span>&bull;</span>
                          <span>
                            {caseDetail.award_amount_bdt > 0
                              ? formatBdt(caseDetail.award_amount_bdt, lang)
                              : t.nonMonetary}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <h2 className="text-xl sm:text-2xl font-bold text-[#1C1A17]">
                          {localizedVerdict.title}
                        </h2>
                        <p className="text-sm sm:text-base text-[#1C1A17]/90 leading-relaxed">
                          {localizedVerdict.reason}
                        </p>
                      </div>

                      {caseDetail.pattern_tags && caseDetail.pattern_tags.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {caseDetail.pattern_tags.map((tag) => {
                            const info = PATTERN_LABELS[tag];
                            if (!info) return null;
                            return (
                              <span
                                key={tag}
                                className={`rounded-full border px-3 py-1 text-xs font-bold ${info.tone}`}
                              >
                                {getPatternLabelText(tag, lang)}
                              </span>
                            );
                          })}
                        </div>
                      )}

                      {localizedVerdict.guardrail && (
                        <div className="rounded-xl border border-[#EADBC0] bg-white/80 px-4 py-3 text-xs sm:text-sm text-[#5C564E]">
                          <strong className="text-[#1C1A17]">
                            {t.guardrailLabel}
                          </strong>{" "}
                          {localizedVerdict.guardrail}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Contextual Inline Human Confirmation + Cancel / Undo / Redo Bar */}
                {caseReviews.length > 0 && (
                  <motion.div
                    variants={staggerContainer}
                    initial="hidden"
                    animate="visible"
                    className="rounded-2xl card-gradient-amber p-5 space-y-3 shadow-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <UserCheck className="h-5 w-5 text-[#9A6B12]" />
                        <h3 className="text-sm sm:text-base font-bold text-[#1C1A17]">
                          {t.humanReviewHeading}
                        </h3>
                      </div>

                      <div className="flex items-center gap-2">
                        <motion.button
                          type="button"
                          whileHover={reviewUndoStack.length > 0 ? { y: -1 } : undefined}
                          whileTap={reviewUndoStack.length > 0 ? { scale: 0.94 } : undefined}
                          transition={springSnappy}
                          disabled={reviewUndoStack.length === 0 || busyReviewId !== null}
                          onClick={handleUndoReview}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#EADBC0] bg-white px-3 py-1.5 text-xs font-bold text-[#1C1A17] hover:border-[#D99B26] disabled:opacity-45 cursor-pointer"
                        >
                          <Undo2 className="h-3.5 w-3.5 text-[#9A6B12]" />
                          <span>{t.undoBtn}</span>
                          {reviewUndoStack.length > 0 && (
                            <span className="font-mono text-[10px] text-[#9A6B12]">
                              ({reviewUndoStack.length})
                            </span>
                          )}
                        </motion.button>

                        <motion.button
                          type="button"
                          whileHover={reviewRedoStack.length > 0 ? { y: -1 } : undefined}
                          whileTap={reviewRedoStack.length > 0 ? { scale: 0.94 } : undefined}
                          transition={springSnappy}
                          disabled={reviewRedoStack.length === 0 || busyReviewId !== null}
                          onClick={handleRedoReview}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#EADBC0] bg-white px-3 py-1.5 text-xs font-bold text-[#1C1A17] hover:border-[#D99B26] disabled:opacity-45 cursor-pointer"
                        >
                          <Redo2 className="h-3.5 w-3.5 text-[#9A6B12]" />
                          <span>{t.redoBtn}</span>
                          {reviewRedoStack.length > 0 && (
                            <span className="font-mono text-[10px] text-[#9A6B12]">
                              ({reviewRedoStack.length})
                            </span>
                          )}
                        </motion.button>
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      {caseReviews.map((item) => {
                        const isApproved = item.status === "approved";
                        const isRejected = item.status === "rejected";
                        const isPending = item.status === "pending";
                        const cleanedTitle = cleanEntityDisplayName(
                          lang === "bn" ? item.entity_label_bn : item.entity_label_en
                        );
                        const cleanedExcerpt = cleanExcerptForDisplay(item.text_excerpt);
                        const citation = item.source_document
                          ? formatSourceCitation(item.source_document, lang)
                          : null;
                        return (
                          <motion.div
                            key={item.review_id}
                            variants={staggerItem}
                            className={`rounded-xl border p-4 flex flex-wrap items-center justify-between gap-4 shadow-xs transition-all duration-200 hover:shadow-md hover:-translate-y-0.5 ${
                              isApproved
                                ? "border-[#A7F3D0] bg-gradient-to-r from-white to-[#F0FDF4]"
                                : isRejected
                                ? "border-[#FECACA] bg-gradient-to-r from-white to-[#FEF2F2]"
                                : "border-[#EADBC0] bg-gradient-to-r from-white to-[#FFFDF7]"
                            }`}
                          >
                            <div className="space-y-1.5 min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="text-sm sm:text-[15px] font-bold text-[#1C1A17] wrap-anywhere">
                                  {cleanedTitle}{" "}
                                  <span className="font-mono text-xs font-bold text-[#9A6B12]">
                                    ({Math.round(item.match_confidence * 100)}%{" "}
                                    {t.matchPctWord})
                                  </span>
                                </p>
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                    isApproved
                                      ? "bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0]"
                                      : isRejected
                                      ? "bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]"
                                      : "bg-[#FDF8EE] text-[#9A6B12] border border-[#EADBC0]"
                                  }`}
                                >
                                  {isApproved
                                    ? t.approvedBadge
                                    : isRejected
                                    ? t.rejectedBadge
                                    : t.pendingBadge}
                                </span>
                              </div>
                              {cleanedExcerpt && (
                                <p className="text-[13px] font-medium text-[#2E2A25] leading-relaxed wrap-anywhere">
                                  {cleanedExcerpt}
                                </p>
                              )}
                              {citation && (
                                <p className="text-[11px] font-mono text-[#5C564E] wrap-anywhere">
                                  {t.sourcePrefix}{" "}
                                  {citation.documentName} ({citation.pageOrRecord})
                                </p>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <motion.button
                                type="button"
                                whileHover={!isApproved ? { y: -1, scale: 1.02 } : undefined}
                                whileTap={!isApproved ? { scale: 0.95 } : undefined}
                                transition={springSnappy}
                                disabled={busyReviewId === item.review_id || isApproved}
                                onClick={() => handleInlineReview(item.review_id, "approve")}
                                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold cursor-pointer disabled:opacity-85 ${
                                  isApproved
                                    ? "bg-[#047857] text-white ring-2 ring-[#A7F3D0]"
                                    : "bg-[#059669] text-white hover:bg-[#047857]"
                                }`}
                              >
                                <Check className="h-3.5 w-3.5" />
                                <span>{t.approveBtn}</span>
                              </motion.button>

                              <motion.button
                                type="button"
                                whileHover={!isRejected ? { y: -1, scale: 1.02 } : undefined}
                                whileTap={!isRejected ? { scale: 0.95 } : undefined}
                                transition={springSnappy}
                                disabled={busyReviewId === item.review_id || isRejected}
                                onClick={() => handleInlineReview(item.review_id, "reject")}
                                className={`rounded-xl border px-3.5 py-1.5 text-xs font-bold cursor-pointer disabled:opacity-85 ${
                                  isRejected
                                    ? "border-[#B91C1C] bg-[#FEE2E2] text-[#991B1B]"
                                    : "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] hover:bg-[#FEE2E2]"
                                }`}
                              >
                                {t.rejectBtn}
                              </motion.button>

                              {!isPending && (
                                <motion.button
                                  type="button"
                                  initial={{ opacity: 0, scale: 0.9 }}
                                  animate={{ opacity: 1, scale: 1 }}
                                  whileHover={{ y: -1, scale: 1.02 }}
                                  whileTap={{ scale: 0.95 }}
                                  transition={springSnappy}
                                  disabled={busyReviewId === item.review_id}
                                  onClick={() => handleInlineReview(item.review_id, "pending")}
                                  className="inline-flex items-center gap-1 rounded-xl border border-[#D9D4CA] bg-[#FAF9F6] px-3 py-1.5 text-xs font-bold text-[#1C1A17] hover:border-[#0B0F12] cursor-pointer disabled:opacity-60"
                                >
                                  <RotateCcw className="h-3 w-3" />
                                  <span>{t.cancelBtn}</span>
                                </motion.button>
                              )}
                            </div>
                          </motion.div>
                        );
                      })}
                    </div>
                  </motion.div>
                )}

                {/* 6-Database Verification Matrix */}
                <DatabaseScannerMatrix
                  mode="completed"
                  activeIndex={5}
                  cards={caseDetail.database_verification_matrix || []}
                  lang={lang}
                  excludedDbs={excludedDbs}
                />

                {/* Knowledge Graph Canvas */}
                {graphData && (
                  <div className="rounded-3xl card-executive p-3 sm:p-5 shadow-sm">
                    <KnowledgeGraphCanvas
                      graph={graphData}
                      selectedCaseId={caseDetail.case_id}
                      lang={lang}
                      maskPii={true}
                    />
                  </div>
                )}

                {/* Tabbed Details: Money Flow & Timeline | AI Reasoning & Evidence | 3-Page PDF Preview */}
                <div id="results-tabs-anchor" className="space-y-4">
                  <div className="grid grid-cols-1 sm:inline-flex w-full sm:w-auto flex-wrap items-center gap-1.5 rounded-2xl bg-gradient-to-r from-[#EEECE6] to-[#E5E1D8] p-1.5 border border-[#E4E0D8] shadow-inner">
                    {(
                      [
                        {
                          id: "financial" as const,
                          icon: Banknote,
                          label: t.tabFinancial,
                        },
                        {
                          id: "evidence" as const,
                          icon: FileSearch,
                          label: t.tabEvidence,
                        },
                        {
                          id: "dossier" as const,
                          icon: FileText,
                          label: t.tabDossier,
                        },
                      ] as const
                    ).map((tab) => {
                      const Icon = tab.icon;
                      const active = activeTab === tab.id;
                      return (
                        <motion.button
                          key={tab.id}
                          type="button"
                          whileHover={{ y: -1 }}
                          whileTap={{ scale: 0.96 }}
                          transition={springSnappy}
                          onClick={() => setActiveTab(tab.id)}
                          className="relative w-full sm:w-auto inline-flex items-center justify-center sm:justify-start gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold cursor-pointer"
                        >
                          {active && (
                            <motion.span
                              layoutId="detail-tab-pill"
                              transition={springSnappy}
                              className="absolute inset-0 rounded-xl bg-[#0B0F12] shadow-xs"
                            />
                          )}
                          <span
                            className={`relative z-10 inline-flex items-center gap-2 ${
                              active ? "text-white" : "text-[#5C564E] hover:text-[#1C1A17]"
                            }`}
                          >
                            <Icon className="h-4 w-4" />
                            <span>{tab.label}</span>
                          </span>
                        </motion.button>
                      );
                    })}
                  </div>

                  {activeTab === "financial" && (
                    <FinancialChartsAndTimeline caseDetail={caseDetail} lang={lang} />
                  )}
                  {activeTab === "evidence" && (
                    <DocumentEvidencePanel
                      uploadedDoc={uploadedDoc}
                      structuredIntake={caseDetail.structured_intake || structuredPreview}
                      lang={lang}
                      maskPii={true}
                    />
                  )}
                  {activeTab === "dossier" && (
                    <OfficialDossierModal
                      caseDetail={caseDetail}
                      lang={lang}
                      excludedDbs={excludedDbs}
                      maskPii={true}
                      onDownloadAudit={() => {
                        logAuditEvent({
                          action_type: "PDF_EXPORTED",
                          target_id: caseDetail.case_id,
                          summary: `Exported 3-page bilingual brief for ${caseDetail.case_id}`,
                        }).catch(() => {});
                      }}
                    />
                  )}
                </div>
              </motion.section>
            )}
          </AnimatePresence>
        </main>

        {/* Backend API Configuration Modal */}
        <AnimatePresence>
          {apiModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setApiModalOpen(false)}
                className="fixed inset-0 bg-[#0B0F12]/50 backdrop-blur-xs"
              />
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 8 }}
                transition={springSnappy}
                className="relative z-10 w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-2xl space-y-5"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="h-9 w-9 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
                      <Server className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        {t.apiSettingsTitle}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {t.apiSettingsSub}
                      </p>
                    </div>
                  </div>
                  <CloseIconButton
                    ariaLabel="Close modal"
                    onClick={() => setApiModalOpen(false)}
                  />
                </div>

                <div className="space-y-3">
                  <label className="block text-xs font-bold text-slate-700">
                    {t.apiEndpointLabel}
                  </label>
                  <input
                    type="url"
                    value={apiEndpoint}
                    onChange={(e) => {
                      setApiEndpoint(e.target.value);
                      setApiPingStatus("idle");
                      setApiPingMsg("");
                    }}
                    placeholder="https://xxxx.trycloudflare.com"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs font-mono text-slate-900 focus:border-emerald-500 focus:outline-none shadow-xs"
                  />

                  {apiPingStatus === "testing" && (
                    <div className="flex items-center gap-2 text-xs text-blue-600 font-medium">
                      <span className="h-2 w-2 rounded-full bg-blue-500 animate-ping" />
                      {t.apiTesting}
                    </div>
                  )}
                  {apiPingStatus === "ok" && (
                    <div className="flex items-center gap-2 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg p-2.5 font-medium">
                      <span className="h-2 w-2 rounded-full bg-emerald-500" />
                      {apiPingMsg || t.apiConnectedOk}
                    </div>
                  )}
                  {apiPingStatus === "error" && (
                    <div className="flex items-center gap-2 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2.5 font-medium">
                      <span className="h-2 w-2 rounded-full bg-rose-500" />
                      {apiPingMsg || t.apiConnError}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        setApiPingStatus("testing");
                        setApiPingMsg(t.apiAutoConnecting);
                        const probe = await discoverKaggleEndpoint();
                        if (probe.ok && probe.live && probe.api_url) {
                          setApiEndpoint(probe.api_url);
                          setCustomApiUrl(probe.api_url);
                          setApiPingStatus("ok");
                          setApiPingMsg(`${t.apiConnectedOk} (${probe.api_url})`);
                          fetchConnectorStatus()
                            .then((res) => setConnectorStatus(res))
                            .catch(() => {});
                          return;
                        }
                        const launch = await launchKaggleBackend();
                        if (!launch.ok && !launch.starting) {
                          setApiPingStatus("error");
                          setApiPingMsg(launch.error || t.apiAutoConnectFail);
                          return;
                        }
                        if (launch.live && launch.api_url) {
                          setApiEndpoint(launch.api_url);
                          setCustomApiUrl(launch.api_url);
                          setApiPingStatus("ok");
                          setApiPingMsg(`${t.apiConnectedOk} (${launch.api_url})`);
                          fetchConnectorStatus()
                            .then((res) => setConnectorStatus(res))
                            .catch(() => {});
                          return;
                        }
                        setApiPingStatus("testing");
                        setApiPingMsg(`${t.apiAutoConnecting} (${launch.kernel_status || "GPU BOOTING"})`);
                        for (let i = 0; i < 24; i += 1) {
                          await new Promise((r) => setTimeout(r, 5000));
                          const nextProbe = await discoverKaggleEndpoint();
                          if (nextProbe.ok && nextProbe.live && nextProbe.api_url) {
                            setApiEndpoint(nextProbe.api_url);
                            setCustomApiUrl(nextProbe.api_url);
                            setApiPingStatus("ok");
                            setApiPingMsg(`${t.apiConnectedOk} (${nextProbe.api_url})`);
                            fetchConnectorStatus()
                              .then((res) => setConnectorStatus(res))
                              .catch(() => {});
                            return;
                          }
                        }
                        setApiPingStatus("error");
                        setApiPingMsg(t.apiAutoConnectFail);
                      }}
                      className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                    >
                      {t.apiAutoConnect}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        setApiPingStatus("testing");
                        try {
                          const target = apiEndpoint.trim().replace(/\/+$/, "");
                          const res = await fetch(`${target}/api/system/status`, { cache: "no-store" });
                          if (res.ok) {
                            setApiPingStatus("ok");
                            setApiPingMsg(t.apiConnectedOk);
                          } else {
                            setApiPingStatus("error");
                            setApiPingMsg(`HTTP error: ${res.status}`);
                          }
                        } catch {
                          setApiPingStatus("error");
                          setApiPingMsg(t.apiConnError);
                        }
                      }}
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      {t.apiTestPing}
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setCustomApiUrl("");
                        setApiModalOpen(false);
                        window.location.reload();
                      }}
                      className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                    >
                      {t.apiResetDefault}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomApiUrl(apiEndpoint);
                        setApiModalOpen(false);
                        window.location.reload();
                      }}
                      className="rounded-xl bg-[#0B0F12] px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 shadow-xs cursor-pointer"
                    >
                      {t.apiSaveConnect}
                    </button>
                  </div>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
