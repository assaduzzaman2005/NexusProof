"use client";

import {EvidenceFlow} from "./EvidenceFlow";
import {GovAssuranceSections} from "./GovAssuranceSections";
import {AuditRecommendations} from "./AuditRecommendations";
import React, { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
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
  FileCheck2,
  FileSearch,
  FileText,
  History,
  Landmark,
  LayoutDashboard,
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
  Zap,
} from "lucide-react";

import {
  analyzeManualReport,
  clearStaleTunnelOverride,
  discoverKaggleEndpoint,
  fetchCaseDetail,
  fetchConnectorStatus,
  fetchGraph,
  fetchReviewQueue,
  formatBdt,
  validEndpoint,
  getApiBase,

  isDeployedOrigin,
  launchKaggleBackend,
  logAuditEvent,
  previewManualReport,
  runAnalysis,
  setCustomApiUrl,
  uploadDocument,
  verifyReviewItem,
  verifySealQuery,
} from "@/lib/api";
import {
  appendStoredAuditEntry,
  findStoredUploadedCase,
  saveStoredUploadedCase,
} from "@/lib/localCaseStore";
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
import { getDashboardText } from "@/lib/dashboardI18n";
import { UI_TRANSLATIONS } from "@/lib/translations";
import {
  cleanEntityDisplayName,
  cleanExcerptForDisplay,
  formatSourceCitation,
  getLocalizedVerdict,
  getShortCaseRef,
} from "@/lib/plainLanguage";
import type {
  CaseDetail,
  ConnectorArchitectureStatus,
  ConnectorItemStatus,
  DocumentUploadResult,
  GraphResponse,
  ReviewQueueItem,
  StructuredIntakePayload,
} from "@/lib/types";
import {
  DEFAULT_POLICY_CONFIG,
  type EnginePolicyConfig,
  getUpgradeText,
  POLICY_STORAGE_KEY,
} from "@/lib/upgradeI18n";
import { CounterEvidencePanel } from "./CounterEvidencePanel";
import { DatabaseScannerMatrix } from "./DatabaseScannerMatrix";
import { DocumentEvidencePanel } from "./DocumentEvidencePanel";
import { FinancialChartsAndTimeline } from "./FinancialChartsAndTimeline";
import { FourEyesUnmaskModal } from "./FourEyesUnmaskModal";
import { KnowledgeGraphCanvas } from "./KnowledgeGraphCanvas";
import { LiveReasoningTrace } from "./LiveReasoningTrace";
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
import { Reveal, Tilt3D } from "./Fx";
import { Dashboard } from "./Dashboard";

import { OfficialDossierModal } from "./OfficialDossierModal";
import type {SnapPhase} from "./ThanosSnapOverlay";
import {HeroStage} from "./HeroStage";
import {CaseWork} from "./CaseWork";
import {DocumentResult, FileArt, Portfolio, Progress, Rail} from "./Desk";
import type {Phase} from "@/lib/readEvidence";
import {toGraph} from "@/lib/documentAnalysis";
import { decodeQrReportPayload } from "@/lib/qrReportShare";
import { getAll9L } from "@/lib/uiAll9L";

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

export interface RunHistoryEntry {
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

const DEFAULT_CIRCULAR_MONEY_LOOP_TITLE =
  "01_Forensic_Audit_Circular_Money_Loop_Case4";

const DEFAULT_CIRCULAR_MONEY_LOOP_TEXT = `   NEXUSPROOF   FIELD   INTAKE   NOTE   ---   UNFORMATTED   RAW   TEXT
  Contract:   CNT-2025-0004   |   Tender:   EGP-TND-2025-0004      Agency:   Bangladesh Water Development Board   (BWDB,   AG-005)
Project:    Canal Excavation & Embankment Protection Works   (Lot-BWDB-14)   ...   Award:   BDT 11,85,00,000   on   2025-03-18   to   Delta Infrastructure Development Ltd.   (COMP-0006,   Reg C-160006/2018,   BIN 006192837-0101).
   Official:   Enayet Sikder   (PER-0015,   NID 1991551196)     MD:   Nazmul Huda Sikder   (PER-0008,   NID 1979661008).

  [RTGS   Clearing   Log]     On   2025-04-10    Delta Infrastructure Development Ltd.   (COMP-0006)    transferred    BDT 3,80,00,000    (TX-2025-00007)    to    Vanguard Engineering Solutions Ltd.   (COMP-0007,   Reg C-177007/2020,   MD Zahidul Alam Bhuiyan PER-0009).
On   2025-04-14     Vanguard Engineering Solutions Ltd.   (COMP-0007)   transferred     BDT 3,45,00,000   (TX-2025-00008)   to   Orbit Consultancy & Holdings Ltd.   (COMP-0008,   Reg C-201008/2023).
   On   2025-04-18   Orbit Consultancy & Holdings Ltd.   (COMP-0008)   transferred     BDT 3,32,00,000   (TX-2025-00009)   back   to   Delta Infrastructure Development Ltd.   (COMP-0006).

  Misc   Notes:   Customs   BL-CGP-2025-9311   (HS 8429.52)   +156%   unit   price   deviation   ;;;   e-GP   Bid   IP   103.112.44.19   shared   between   COMP-0006   and   COMP-0008   (45 kWh/mo   meter   draw).`;

export function NexusProofApp() {
  const [scanLanguage, setScanLanguage] = useState<Language | "auto" | "">("");
  const [lang, setLang] = useState<Language>("en");
  const t = UI_TRANSLATIONS[lang] || UI_TRANSLATIONS.en;
  const u = getUpgradeText(lang);
  const [policy, setPolicy] = useState<EnginePolicyConfig>(DEFAULT_POLICY_CONFIG);
  const [fourEyesModalOpen, setFourEyesModalOpen] = useState(false);
  const [piiUnmasked, setPiiUnmasked] = useState(false);
  const [unmaskAuditReceipt, setUnmaskAuditReceipt] = useState<{
    logId: string;
    hash: string;
  } | null>(null);
  const [sealVerificationBanner, setSealVerificationBanner] = useState<{
    valid: boolean;
    clearance_code: string;
    traffic_light?: string;
    message_en: string;
    message_bn: string;
  } | null>(null);
  const [snapState, setSnapState] = useState<{ phase: SnapPhase; seq: number } | null>(null);

  const snapClearTimerRef = useRef<number | null>(null);
  const snapSeqRef = useRef(0);
  const [step, setStep] = useState<WorkflowStep>("intake");
  const [showHistory, setShowHistory] = useState(false);
  const [navigationReady, setNavigationReady] = useState(false);
  const [view, setView] = useState<"verify" | "dashboard">("verify");
  const [dashboardRefreshKey, setDashboardRefreshKey] = useState(0);
  const [openingCaseId, setOpeningCaseId] = useState<string | null>(null);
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
  const [manualTitle, setManualTitle] = useState(DEFAULT_CIRCULAR_MONEY_LOOP_TITLE);
  const [manualText, setManualText] = useState(DEFAULT_CIRCULAR_MONEY_LOOP_TEXT);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [structuredPreview, setStructuredPreview] = useState<StructuredIntakePayload | null>(null);
  const [previewStats, setPreviewStats] = useState<{
    entities: number;
    relationships: number;
  } | null>(null);

  // Custom 1-6 Database selection (empty excludedDbs = all 6 active)
  const [excludedDbs, setExcludedDbs] = useState<string[]>([]);
  const [showDbScope, setShowDbScope] = useState(false);
  const [guardMessage, setGuardMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [apiModalOpen, setApiModalOpen] = useState(false);
  const [apiEndpoint, setApiEndpoint] = useState(() => (typeof window !== "undefined" ? getApiBase() : ""));
  const [apiPingStatus, setApiPingStatus] = useState<"idle" | "testing" | "ok" | "error">("idle");
  const bn=lang==="bn";
  const [phase,setPhase]=useState<Phase>({stage:"read"});
  const [paused,setPaused]=useState(false);
  const missionOptions=[
    ["forensic_audit",u.missionForensic,Scale],["pre_award_clearance",u.missionPreAward,Zap],
    ["pension_noc",u.missionPension,Award],["subsidy_shield",u.missionSubsidy,FileCheck2],
  ] as const;
  const focusMission = missionOptions.find(([id]) => id === policy.mission);
  const missionIntro = {
    pre_award_clearance: bn ? "দরদাতাদের মালিকানা, ডিভাইস ও আইপির মিল দেখুন।" : "Compare bidders for shared owners, devices and IP addresses.",
    pension_noc: bn ? "পরিচয়, নাম ও জীবনসংক্রান্ত তথ্যের অসংগতি খুঁজুন।" : "Review names, identity records and vital status for discrepancies.",
    subsidy_shield: bn ? "একই সম্পদে একাধিক সক্রিয় ঋণদাবি খুঁজুন।" : "Check whether multiple lenders have active claims on one asset.",
    forensic_audit: bn ? "লেনদেনের পথ, দরদাতার যোগসূত্র ও বন্ধক যাচাই করুন।" : "Trace payments, bidder connections and collateral claims."
  }[policy.mission];
  const [remote, setRemote] = useState(true);
  const [apiPingMsg, setApiPingMsg] = useState("");

  // Execution & result state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [, setScanIndex] = useState(0);
  const [caseDetail, setCaseDetail] = useState<CaseDetail | null>(null);
  const [graphData, setGraphData] = useState<GraphResponse | null>(null);
  const [uploadedDoc, setUploadedDoc] = useState<DocumentUploadResult | null>(null);
  const [pendingResult, setPendingResult] = useState<CaseDetail | null>(null);
  const [pendingGraph, setPendingGraph] = useState<GraphResponse | null>(null);
  const [pendingUpload, setPendingUpload] = useState<DocumentUploadResult | null>(null);
  const [activeTab, setActiveTab] = useState<ResultTab>("financial");
  const [dossierDownloadNonce, setDossierDownloadNonce] = useState(0);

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

  // Replay navigation only on mount, using the current case loader.
  const restoreCase = useEffectEvent((id: string) => handleOpenCaseFromDashboard(id));
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      try {
        const savedLang = window.localStorage.getItem(LANG_STORAGE_KEY) as Language | null;
        if (savedLang && SUPPORTED_LANGUAGES.some((item) => item.code === savedLang)) {
          setLang(savedLang);
        }
        const rawPolicy = window.localStorage.getItem(POLICY_STORAGE_KEY);
        if (rawPolicy) {
          const parsedPolicy = JSON.parse(rawPolicy) as Partial<EnginePolicyConfig>;
          setPolicy((prev) => ({
            ...prev,
            ...parsedPolicy,
            activeRules: {
              ...prev.activeRules,
              ...(parsedPolicy.activeRules || {}),
            },
          }));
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

    clearStaleTunnelOverride();
    Promise.resolve().then(() => {
      if (active) {
        setNavigationReady(true);
        setApiEndpoint(getApiBase());
        setRemote(true);
      }
    });

    if (typeof window !== "undefined") {
      const qs = new URLSearchParams(window.location.search);
      const qVerify = qs.get("verify");
      const qCase = qs.get("case") || qs.get("case_id");
      const qSig = qs.get("sig");
      const qRef = qs.get("ref") || undefined;
      const qTl = qs.get("tl") || undefined;
      const qReport = qs.get("r");
      if (qReport) {
        const decoded = decodeQrReportPayload(qReport);
        if (decoded && active) {
          Promise.resolve().then(() => {
            if (!active) return;
            setCaseDetail(decoded);
            setGraphData(toGraph(decoded));
            setStep("result");
            setView("verify");
            if (qVerify) {
              setSealVerificationBanner({
                valid: true,
                clearance_code: qVerify,
                traffic_light: decoded.clearance_passport?.traffic_light || qTl,
                message_en: `Authentic NexusProof QR report verified (${qVerify}).`,
                message_bn: `খাঁটি ও অক্ষত NexusProof QR রিপোর্ট যাচাইকৃত (${qVerify})।`,
              });
            }
          });
        }
      } else if (qVerify && qCase && qSig) {
        verifySealQuery({ caseId: qCase, verify: qVerify, sig: qSig, ref: qRef, tl: qTl })
          .then((res) => {
            if (active) setSealVerificationBanner(res);
          })
          .catch(() => {});
        const targetToOpen = findStoredUploadedCase(qCase) ? qCase : qRef || qCase;
        if (targetToOpen) {
          Promise.resolve().then(() => {
            if (active) void restoreCase(targetToOpen);
          });
        }
      } else {
        try {
          const rawNav = window.sessionStorage.getItem("nexusproof_nav_state_v1");
          if (rawNav) {
            const parsedNav = JSON.parse(rawNav) as {
              view?: "verify" | "dashboard";
              step?: "intake" | "result";
              activeTab?: ResultTab;
              caseId?: string | null;
            };
            if (parsedNav.view === "dashboard") {
              Promise.resolve().then(() => {
                if (active) setView("dashboard");
              });
            } else if (parsedNav.step === "result" && parsedNav.caseId) {
              const targetId = parsedNav.caseId;
              const targetTab = parsedNav.activeTab || "financial";
              Promise.resolve().then(() => {
                if (!active) return;
                void restoreCase(targetId).then(() => {
                  if (active) setActiveTab(targetTab);
                });
              });
            }
          }
        } catch {
          // ignore sessionStorage errors
        }
      }
    }

    fetchConnectorStatus()
      .then((res) => {
        if (active) setConnectorStatus(res);
      })
      .catch(() => {});

    return () => {
      active = false;
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!navigationReady) return;
    try {
      window.sessionStorage.setItem(
        "nexusproof_nav_state_v1",
        JSON.stringify({
          view,
          step,
          activeTab,
          caseId: caseDetail?.case_id || null,
        })
      );
    } catch {
      // ignore sessionStorage errors
    }
  }, [navigationReady, view, step, activeTab, caseDetail?.case_id]);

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
    setLang(nextLang);
    setSnapState({phase:"reform-ltr",seq:++snapSeqRef.current});
    if(snapClearTimerRef.current!==null)window.clearTimeout(snapClearTimerRef.current);
    snapClearTimerRef.current=window.setTimeout(()=>setSnapState(null),320);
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
    saveStoredUploadedCase(params.detail, params.graph, params.sourceLabel);
    appendStoredAuditEntry(
      params.sourceKind === "file" ? "DOCUMENT-INTAKE" : "ANALYST-CONSOLE",
      params.sourceKind === "file" ? "DOCUMENT_VERIFIED" : "MANUAL_REPORT_ANALYZED",
      params.detail.case_id,
      `Verified ${params.sourceLabel} (${params.detail.overall_status})`
    );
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
    window.scrollTo({top:0});
    setView("verify");setStep("result");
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
      const res = !remote ? await (await import("@/lib/readEvidence")).readEvidence(manualText,manualTitle,()=>{}) : await previewManualReport({
        raw_text: manualText.trim(),
        title: manualTitle.trim() || undefined,
        excluded_dbs: excludedDbs,
      });
      setStructuredPreview(res.structured_intake ?? null);
      setPreviewStats({
        entities: res.evidence_summary?.total_extracted ?? res.extracted_entities.length,
        relationships: res.extracted_relationships?.length ?? 0,
      });
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to organize report via AI Reasoning."
      );
    } finally {
      setPreviewLoading(false);
    }
  }

  const handleProceedFromReasoning = useCallback(() => {
    if (!pendingResult) return;
    setCaseDetail(pendingResult);
    setGraphData(pendingGraph);
    setUploadedDoc(pendingUpload);
    setActiveTab("financial");
    setStep("result");
  }, [pendingResult, pendingGraph, pendingUpload, setCaseDetail, setGraphData, setUploadedDoc, setActiveTab, setStep]);

  async function runLocalVerification(overrideFile?: File) {
    const startTime = performance.now();
    const activeFile = overrideFile ?? selectedFile;
    const input = (overrideFile || intakeMode === "file") && activeFile ? activeFile : manualText.trim();
    const { readEvidence } = await import("@/lib/readEvidence");
    const result = await readEvidence(
      input,
      manualTitle.trim(),
      setPhase,
      scanLanguage || (lang === "en" || lang === "bn" ? "auto" : lang)
    );
    const detail = result.live_case_detail!;
    const first =
      policy.mission === "subsidy_shield"
        ? "pledge"
        : policy.mission === "pre_award_clearance"
          ? "syndicate"
          : policy.mission === "pension_noc"
            ? "identity"
            : "cycle";
    detail.screening!.findings.sort((a, b) => Number(b.kind === first) - Number(a.kind === first));
    const graph = toGraph(detail);
    setLastSourceKind(overrideFile ? "file" : intakeMode);
    recordVerificationRun({
      sourceKind: overrideFile ? "file" : intakeMode,
      sourceLabel: result.filename,
      detail,
      graph,
      uploaded: result,
      usedExcludedDbs: [],
    });
    setCaseDetail(detail);
    setGraphData(graph);
    setUploadedDoc(result);
    await new Promise((resolve) =>
      setTimeout(resolve, Math.max(280, 1100 - (performance.now() - startTime)))
    );
    setStep("result");
  }

  async function handleRunSamplePdf(filename: string) {
    if (isSubmitting) return;
    setErrorMessage(null);
    setGuardMessage(null);
    setIntakeMode("file");
    setPhase({ stage: "read" });
    setIsSubmitting(true);
    setScanIndex(0);
    setPendingResult(null);
    setPendingGraph(null);
    setPendingUpload(null);
    setStep("scanning");
    try {
      window.scrollTo({ top: 0 });
      const res = await fetch(`/sample-pdfs/${encodeURIComponent(filename)}`);
      if (!res.ok) {
        throw new Error(`Could not load sample PDF (${res.status}).`);
      }
      const blob = await res.blob();
      const file = new File([blob], filename, { type: "application/pdf" });
      setSelectedFile(file);
      setLastSourceKind("file");
      try {
        const uploadRes = await uploadDocument(file, undefined, excludedDbs);
        setPendingUpload(uploadRes);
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
          throw new Error("Could not produce verification result for the sample PDF.");
        }
        let resolvedGraph: GraphResponse | null = null;
        try {
          resolvedGraph = await fetchGraph({
            caseId: detail.case_id,
            excludedDbs,
          });
        } catch {
          resolvedGraph = toGraph(detail);
        }
        setPendingGraph(resolvedGraph);
        setPendingResult(detail);
        recordVerificationRun({
          sourceKind: "file",
          sourceLabel: file.name,
          detail,
          graph: resolvedGraph,
          uploaded: uploadRes,
          usedExcludedDbs: excludedDbs,
        });
        fetchConnectorStatus()
          .then((conn) => setConnectorStatus(conn))
          .catch(() => {});
        setDashboardRefreshKey((k) => k + 1);
      } catch {
        await runLocalVerification(file);
      }
    } catch (err) {
      setStep("intake");
      setErrorMessage(
        err instanceof Error ? err.message : "Could not run sample PDF."
      );
    } finally {
      setIsSubmitting(false);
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

    setPhase({stage:"read"});
    setIsSubmitting(true);
    setScanIndex(0);
    setPendingResult(null);
    setPendingGraph(null);
    setPendingUpload(null);
    setStep("scanning");
    try {

      window.scrollTo({top:0});
      if (!remote) {
        await runLocalVerification();
        return;
      }
      const minWait = Promise.resolve();


      if (intakeMode === "file" && selectedFile) {
        setLastSourceKind("file");
        const [uploadRes] = await Promise.all([
          uploadDocument(selectedFile, undefined, excludedDbs),
          minWait,
        ]);
        setPendingUpload(uploadRes);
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
        let resolvedGraph: GraphResponse | null = null;
        try {
          resolvedGraph = await fetchGraph({
            caseId: detail.case_id,
            excludedDbs,
          });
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
        }
        setPendingGraph(resolvedGraph);
        setPendingResult(detail);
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
        setDashboardRefreshKey((k) => k + 1);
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
        setPendingUpload(manualRes);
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
        let resolvedGraph: GraphResponse | null = null;
        try {
          resolvedGraph = await fetchGraph({
            caseId: detail.case_id,
            excludedDbs,
          });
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
        }
        setPendingGraph(resolvedGraph);
        setPendingResult(detail);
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
        setDashboardRefreshKey((k) => k + 1);
        logAuditEvent({
          action_type: "MANUAL_REPORT_VERIFIED",
          target_id: detail.case_id,
          summary: `AI-organized & verified manual report across ${activeDbCount}/6 registries`,
          details: { active_dbs: activeDbCount },
        }).catch(() => {});
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      const isNetworkFailure =
        remote &&
        (err instanceof TypeError || /failed to fetch|network|econnrefused|fetch/i.test(msg));
      if (isNetworkFailure) {
        try {
          setRemote(false);
          await runLocalVerification();
          return;
        } catch (localErr) {
          setStep("intake");
          setErrorMessage(
            localErr instanceof Error
              ? localErr.message
              : "Verification failed. Please verify the input and try again."
          );
          return;
        }
      }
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
      setDashboardRefreshKey((k) => k + 1);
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

  function updatePolicyConfig(nextPolicy: EnginePolicyConfig) {
    setPolicy(nextPolicy);
    try {
      window.localStorage.setItem(POLICY_STORAGE_KEY, JSON.stringify(nextPolicy));
    } catch {
      // ignore storage errors
    }
  }

  async function handleOpenCaseFromDashboard(caseId: string) {
    setErrorMessage(null);
    setGuardMessage(null);
    setOpeningCaseId(caseId);
    try {
      const stored=findStoredUploadedCase(caseId);
      if(stored?.detail.screening){
        setCaseDetail(stored.detail);setGraphData(toGraph(stored.detail));setStep("result");setView("verify");return;
      }
      let detail: CaseDetail;
      let graph: GraphResponse | null = null;
      try {
        const [dRes, gRes] = await Promise.all([
          fetchCaseDetail(caseId, excludedDbs),
          fetchGraph({ caseId, excludedDbs }),
        ]);
        detail = dRes;
        graph = gRes;
      } catch (fetchErr) {
        const cached = findStoredUploadedCase(caseId);
        if (!cached) throw fetchErr;
        detail = cached.detail;
        graph = cached.graph || {
          total_nodes_in_graph: detail.node_details.length,
          total_edges_in_graph: detail.edges.length,
          filtered_nodes_count: detail.node_details.length,
          filtered_edges_count: detail.edges.length,
          applied_filters: {},
          nodes: detail.node_details,
          edges: detail.edges,
        };
      }
      setLastSourceKind("file");
      setCaseDetail(detail);
      setGraphData(graph);
      setUploadedDoc(null);
      setActiveTab("financial");
      setCaseReviews([]);
      setReviewUndoStack([]);
      setReviewRedoStack([]);
      setPiiUnmasked(false);
      setUnmaskAuditReceipt(null);
      setStep("result");
      setView("verify");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setView("verify");
      setErrorMessage(err instanceof Error ? err.message : "Unable to open this case.");
    } finally {
      setOpeningCaseId(null);
    }
  }

  function handleResetToIntake() {
    if(isSubmitting)return;
    window.scrollTo({top:0});
    setSelectedFile(null);
    setManualText(DEFAULT_CIRCULAR_MONEY_LOOP_TEXT);
    setManualTitle(DEFAULT_CIRCULAR_MONEY_LOOP_TITLE);
    setStructuredPreview(null);
    setView("verify");
    setStep("intake");
    setErrorMessage(null);
    setGuardMessage(null);
    setCaseReviews([]);
    setReviewUndoStack([]);
    setReviewRedoStack([]);
    setPiiUnmasked(false);
    setUnmaskAuditReceipt(null);
  }

  const dashText = getDashboardText(lang);
  const navItems: Array<{ id: "verify" | "dashboard"; label: string; icon: typeof ShieldCheck }> = [
    { id: "verify", label: dashText.navVerify, icon: ShieldCheck },
    { id: "dashboard", label: dashText.navDashboard, icon: LayoutDashboard },
  ];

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
        lang={lang} dir={lang === "ar" ? "rtl" : "ltr"}
        className="workspace studio relative min-h-screen flex flex-col text-[#0F1A3A]"
      >

        {/* Fixed-Position Full-Width Header — Never Moves on Scroll */}
        <header className="app-header fixed top-0 left-0 right-0 z-40 w-full">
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

            <nav
              aria-label="Primary"
              className="hidden md:flex flex-1 justify-center"
            >
              <div className="inline-flex items-center gap-1 rounded-2xl border border-white/15 bg-white/[0.07] p-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = view === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        window.scrollTo({top:0});setShowHistory(false);setView(item.id);
                        if (item.id === "dashboard") {
                          setDashboardRefreshKey((k) => k + 1);
                        }
                      }}
                      aria-current={active ? "page" : undefined}
                      className={`relative inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer transition-colors ${
                        active ? "text-white" : "text-sky-100/80 hover:text-white"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="nav-pill-desktop"
                          transition={{ type: "spring", stiffness: 420, damping: 34 }}
                          className="absolute inset-0 rounded-xl bg-gradient-to-b from-[#3C6BFF] to-[#2346C8] shadow-[0_8px_18px_-8px_rgba(60,107,255,0.9),inset_0_1px_0_rgba(255,255,255,0.3)]"
                        />
                      )}
                      <span className="relative z-10 inline-flex items-center gap-2">
                        <Icon className="h-3.5 w-3.5" />
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </nav>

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
                className="header-btn inline-flex items-center gap-1.5 rounded-xl px-2 sm:px-3 py-1.5 sm:py-2 text-xs font-bold cursor-pointer select-none"
                title="Server Connection Settings"
              >

                <Server className="h-3.5 w-3.5 text-emerald-300" />
                <span className="hidden md:inline font-mono text-[11px]">API</span>
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ y: -1.5, scale: 1.02 }}
                whileTap={{ scale: 0.96 }}
                transition={springSnappy}
                onClick={() => setHistoryOpen(true)}
                className="header-btn inline-flex items-center gap-1 sm:gap-1.5 rounded-xl px-2 sm:px-3.5 py-1.5 sm:py-2 text-xs font-bold cursor-pointer"
                title={`${runHistory.length} verification runs`}
              >
                <History className="h-3.5 w-3.5 text-amber-300" />
                <span className="hidden sm:inline">
                  {t.runHistory}
                </span>
                <span className="rounded-md bg-sky-400/90 px-1.5 py-0.5 text-[11px] font-mono tabular-nums text-[#0B1638] font-bold leading-none">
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
                        className="header-btn inline-flex h-[34px] sm:h-[38px] items-center gap-1.5 sm:gap-2 rounded-xl px-2 sm:px-3 py-1.5 text-xs font-bold cursor-pointer select-none"
                      >
                        <CountryFlag code={currentLangObj.code} className="h-3.5 w-5 rounded-xs shadow-xs shrink-0" />
                        <span className="sm:hidden font-semibold">{currentLangObj.code.toUpperCase()}</span>
                        <span className="hidden sm:inline font-semibold">{currentLangObj.nativeName}</span>
                        <ChevronDown
                          className={`h-3.5 w-3.5 text-sky-200 transition-transform duration-200 ${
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
                              className="absolute ltr:right-0 rtl:left-0 top-[42px] sm:top-[44px] z-50 w-52 max-w-[calc(100vw-1.5rem)] max-h-[min(55vh,320px)] overflow-y-auto rounded-2xl border border-[#DCE3F1] bg-white p-1.5 shadow-xl space-y-0.5"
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
                                        ? "bg-[#13245F] text-white"
                                        : "text-[#0F1A3A] hover:bg-[#EEF2FA]"
                                    }`}
                                  >
                                    <span className="flex items-center gap-2.5">
                                      <CountryFlag code={opt.code} className="h-3.5 w-5 rounded-xs shadow-xs shrink-0" />
                                      <span>{opt.nativeName}</span>
                                    </span>
                                    <span
                                      className={`text-[10px] font-mono ${
                                        active ? "text-white" : "text-[#6A7592]"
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
          <nav aria-label="Primary" className="md:hidden px-3 pb-2.5">
            <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/15 bg-white/[0.07] p-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = view === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {window.scrollTo({top:0});setShowHistory(false);setView(item.id);}}
                    aria-current={active ? "page" : undefined}
                    className={`relative inline-flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-bold cursor-pointer transition-colors ${
                      active ? "text-white" : "text-sky-100/80"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="nav-pill-mobile"
                        transition={{ type: "spring", stiffness: 420, damping: 34 }}
                        className="absolute inset-0 rounded-lg bg-gradient-to-b from-[#3C6BFF] to-[#2346C8]"
                      />
                    )}
                    <span className="relative z-10 inline-flex items-center gap-2">
                      <Icon className="h-3.5 w-3.5" />
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </nav>

        </header>

        {/* Spacer to offset fixed header height */}
        <div className="header-spacer shrink-0" />



        {/* Slide-Over Verification Run History Drawer */}
        <AnimatePresence>
          {historyOpen && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setHistoryOpen(false)}
                className="fixed inset-0 z-50 bg-[#13245F]/35 backdrop-blur-xs"
              />
              <motion.aside
                initial={{ x: "100%" }}
                animate={{ x: 0 }}
                exit={{ x: "100%" }}
                transition={{ type: "spring", stiffness: 360, damping: 32 }}
                className="fixed right-0 top-0 bottom-0 z-50 w-full max-w-[min(100vw,28rem)] border-l border-[#DCE3F1] bg-[#F5F8FE] shadow-2xl flex flex-col"
              >
                <div className="flex items-center justify-between border-b border-[#DCE3F1] bg-white px-4 sm:px-5 py-3.5 sm:py-4">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <History className="h-4 w-4 text-[#C68B1C]" />
                      <h3 className="text-base font-bold text-[#0F1A3A]">
                        {t.historyHeading}
                      </h3>
                    </div>
                    <p className="text-xs text-[#4A5578] font-mono tabular-nums">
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
                    <div className="rounded-2xl border border-dashed border-[#CBD4E8] bg-white p-6 text-center space-y-2">
                      <Clock className="mx-auto h-7 w-7 text-[#8691AC]" />
                      <p className="text-sm font-semibold text-[#0F1A3A]">
                        {t.noHistory}
                      </p>
                      <p className="text-xs text-[#4A5578]">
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
                            isCurrent ? "border-[#059669] ring-2 ring-[#A7F3D0]/50" : "border-[#DCE3F1]"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="rounded-md bg-[#13245F] px-2 py-0.5 text-[11px] font-bold font-mono text-white">
                                Run #{entry.runNumber}
                              </span>
                              <span className="rounded-full border border-[#DCE3F1] bg-[#F5F8FE] px-2 py-0.5 text-[11px] font-semibold text-[#4A5578]">
                                {entry.sourceKind === "file" ? t.fileOcrBadge : t.aiTextBadge}
                              </span>
                              <span className="text-[11px] font-mono text-[#6A7592]">
                                {entry.activeDbCount}/6 DBs
                              </span>
                            </div>
                            <span className="text-[11px] text-[#6A7592]">
                              {formatRunTimestamp(entry.timestampIso, lang)}
                            </span>
                          </div>

                          <div className="space-y-0.5">
                            <p className="text-xs font-mono text-[#047857] truncate">
                              {entry.caseId}{entry.sourceLabel && entry.sourceLabel !== (bn ? entry.titleBn || entry.titleEn : entry.titleEn) && ` · ${entry.sourceLabel}`}
                            </p>
                            <p className="text-sm font-bold text-[#0F1A3A] line-clamp-2">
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
                                className="rounded-lg border border-[#DCE3F1] p-1.5 text-[#6A7592] hover:border-[#FECACA] hover:bg-[#FEF2F2] hover:text-[#B91C1C] cursor-pointer"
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
          className={`relative z-10 mx-auto w-full max-w-[1440px] flex-1 min-w-0 px-3 sm:px-8 lg:px-12 py-5 sm:py-10 ${
            snapState?.phase ? "language-turn" : ""
          }`}
        >
          {sealVerificationBanner && (
            <div
              className={`mb-5 rounded-2xl border px-4 py-3 flex items-center justify-between gap-3 shadow-xs ${
                sealVerificationBanner.valid
                  ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]"
                  : "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
              }`}
            >
              <div className="flex items-center gap-2.5 text-xs sm:text-sm font-bold min-w-0">
                <ShieldCheck className="h-5 w-5 shrink-0" />
                <span className="wrap-anywhere">
                  {lang === "bn"
                    ? sealVerificationBanner.message_bn
                    : sealVerificationBanner.message_en}
                </span>
              </div>
              <CloseIconButton
                ariaLabel="Dismiss QR verification result"
                onClick={() => setSealVerificationBanner(null)}
              />
            </div>
          )}

          {view === "dashboard" && (
            <motion.div
              key="dashboard-view"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
            >
              <Portfolio initiallyExpanded={showHistory} bn={bn} lang={lang} runs={runHistory} open={entry=>{setView("verify");handleOpenHistoryRun(entry);}} start={handleResetToIntake}>
              <Dashboard
                lang={lang}
                openingCaseId={openingCaseId}
                refreshKey={dashboardRefreshKey}
                onDataChanged={() => setDashboardRefreshKey((k) => k + 1)}
                onOpenCase={handleOpenCaseFromDashboard}
              /></Portfolio>
            </motion.div>
          )}

          <div hidden={view === "dashboard"}>
          <AnimatePresence mode="wait">
            {step === "intake" && (
              <motion.section
                key="step-intake"
                initial={{ opacity: 0, y: 24, scale: 0.985 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, transition:{duration:.13} }}
                transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
                className="desk intake-grid"
              >
                <div className="hero-wrap" aria-live="polite">
                  <HeroStage lang={lang} title={policy.mission !== "forensic_audit" && focusMission ? focusMission[1] : bn ? "ফরেনসিক অডিট" : lang==="en" ? "Forensic audit" : t.heroTitle}
                   description={bn || lang==="en" ? missionIntro : t.heroDesc}
                   badges={[{icon:ShieldCheck,label:remote?(bn?"কাস্টম এপিআই":"Custom API"):(bn?"এই ডিভাইসে যাচাই":"On-device analysis")},{icon:FileCheck2,label:"PDF · OCR · XLSX"},{icon:Database,label:bn?activeDbCount+"টি রেজিস্ট্রি নির্বাচিত":activeDbCount+" registries selected"}]}
                   excludedDbs={excludedDbs} paused={paused||view==="dashboard"||step!=="intake"}/>
                  <button className="pause-net" aria-pressed={paused} onClick={()=>setPaused(v=>!v)}>{paused?(bn?"▶ চালু":"▶ Play"):(bn?"Ⅱ বিরতি":"Ⅱ Pause")}</button>
                </div>
                <div className="intake-left-col">
                  <div className="mission-strip" role="group" aria-label={bn?"যাচাইয়ের ধরন":"Verification workflow"}>
                    {missionOptions.map(([id,label,Icon])=><motion.button key={id} whileHover={{y:-3}} whileTap={{scale:.97}} transition={springSnappy} aria-pressed={policy.mission===id} onClick={()=>{setErrorMessage(null);updatePolicyConfig({...policy,mission:id});}}>
                    <Icon size={20}/><span>{id==="forensic_audit"&&<small>{bn?"মূল কার্যক্রম":"PRIMARY"}</small>}{label}</span>{policy.mission===id&&<Check size={17}/>}</motion.button>)}
                  </div>
                  <div className="sample-pdf-card !p-2" role="region" aria-label={bn?"স্যাম্পল পিডিএফ":"Sample PDFs"}>
                    <div className="sample-pdf-head !px-1.5 !pb-1.5 !mb-1.5">
                      <FileText size={14} aria-hidden />
                      <span className="text-[12px]">
                        {{
                          en: "Sample PDFs",
                          bn: "স্যাম্পল PDF",
                          ar: "ملفات PDF نموذجية",
                          es: "PDFs de muestra",
                          fr: "PDF exemples",
                          de: "Beispiel-PDFs",
                          hi: "नमूना PDF",
                          zh: "示例 PDF",
                          ja: "サンプル PDF",
                        }[lang]}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {[
                        {
                          mission: "forensic_audit",
                          groupEn: "Forensic Audit",
                          groupBn: "Forensic Audit",
                          items: [
                            {
                              file: "01_Forensic_Audit_Circular_Money_Loop_Case4.pdf",
                              label: "01 · Circular Money Loop",
                              tagEn: "Payment loop & shared IP",
                              tagBn: "পেমেন্ট লুপ ও শেয়ার্ড IP",
                            },
                            {
                              file: "02_Forensic_Audit_Benign_Refund_Loop_No_Fraud.pdf",
                              label: "02 · Benign Refund Loop",
                              tagEn: "Valid refund vs. fraud",
                              tagBn: "বৈধ রিফান্ড যাচাই",
                            },
                            {
                              file: "07_Human_Review_Fuzzy_Name_87pct_Missing_NID_Hold.pdf",
                              label: "07 · Missing NID Hold",
                              tagEn: "87% match · Human Review",
                              tagBn: "87% মিল · Human Review",
                            },
                          ],
                        },
                        {
                          mission: "pre_award_clearance",
                          groupEn: "Document Check",
                          groupBn: "Document Check",
                          items: [
                            {
                              file: "03_Pre_Award_1Min_Syndicate_Dormant_Shell_Alert.pdf",
                              label: "03 · Syndicate Shell Alert",
                              tagEn: "Shared IP & shell check",
                              tagBn: "শেয়ার্ড IP ও শেল যাচাই",
                            },
                            {
                              file: "04_Pre_Award_1Min_Clean_Vendor_Green_NOC.pdf",
                              label: "04 · Clean Vendor NOC",
                              tagEn: "Vendor & clean NOC",
                              tagBn: "ভেন্ডর ও ক্লিন NOC",
                            },
                          ],
                        },
                        {
                          mission: "pension_noc",
                          groupEn: "Pending NOC",
                          groupBn: "Pending NOC",
                          items: [
                            {
                              file: "05_Pension_PRL_1Min_NOC_Clean_Officer.pdf",
                              label: "05 · Pension PRL NOC",
                              tagEn: "Officer PRL & NOC",
                              tagBn: "কর্মকর্তার PRL ও NOC",
                            },
                          ],
                        },
                        {
                          mission: "subsidy_shield",
                          groupEn: "Data & Collateral",
                          groupBn: "Data & Collateral",
                          items: [
                            {
                              file: "06_Subsidy_Collateral_Double_Pledge_and_Deceased_Signatory.pdf",
                              label: "06 · Double Pledge & Date",
                              tagEn: "Double pledge & date",
                              tagBn: "দ্বৈত বন্ধক ও তারিখ",
                            },
                          ],
                        },
                      ].map((group) => {
                        const activeGroup = policy.mission === group.mission;
                        return (
                          <div
                            key={group.mission}
                            className={`rounded-lg border p-1 transition-colors ${
                              activeGroup
                                ? "border-[#9ecdb8] bg-[#f3fbf7]"
                                : "border-[#edf3ef] bg-[#fbfdfb]"
                            }`}
                          >
                            <div className="px-1.5 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-[#006957]">
                              {bn ? group.groupBn : group.groupEn}
                            </div>
                            <div className="sample-pdf-list !gap-0.5">
                              {group.items.map((item) => (
                                <button
                                  key={item.file}
                                  type="button"
                                  disabled={isSubmitting}
                                  onClick={() => handleRunSamplePdf(item.file)}
                                  title={`${item.file} — ${bn ? item.tagBn : item.tagEn}`}
                                  className="!py-1 !px-1.5 !rounded-md"
                                >
                                  <span className="flex flex-col text-left min-w-0">
                                    <span className="truncate text-[11.5px] font-semibold text-[#132e29] leading-tight">
                                      {item.label}
                                    </span>
                                    <span className="truncate text-[10px] font-normal text-[#526861] leading-tight">
                                      {bn ? item.tagBn : item.tagEn}
                                    </span>
                                  </span>
                                  <ArrowRight size={12} aria-hidden />
                                </button>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
                <Reveal y={8} className="intake-work min-w-0">
                <div className="desk-card intake-form">
                  {/* Intake Mode Switcher */}
                  <div className="input-tabs flex flex-wrap items-center justify-between gap-3">
                    <div className="grid grid-cols-2 w-full sm:w-auto sm:inline-flex min-h-[44px] items-stretch sm:items-center rounded-2xl bg-[#E8EDF8] p-1 border border-[#DCE3F1]">
                      {(
                        [
                          {
                            id: "file" as const,
                            icon: UploadCloud,
                            label: t.uploadTab,
                          },
                          {
                            id: "manual" as const,
                            icon: Sparkles,
                            label: t.manualTab,
                          },
                        ] as const
                      ).map((tab) => {
                        const Icon = tab.icon;
                        const active = intakeMode === tab.id;
                        return (
                          <button
                            key={tab.id} aria-pressed={active}
                            type="button"
                            onClick={() => {
                              setIntakeMode(tab.id);
                              setErrorMessage(null);
                            }}
                            className={`min-h-[36px] inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-xl px-2.5 sm:px-4 py-1.5 text-xs sm:text-sm font-semibold transition-all duration-150 cursor-pointer ${
                              active
                                ? "pill-active text-white shadow-xs"
                                : "text-[#4A5578] hover:text-[#0F1A3A]"
                            }`}
                          >
                            <Icon
                              className={`h-4 w-4 ${
                                active && tab.id === "manual" ? "text-[#BAE6FD]" : ""
                              }`}
                            />
                            <span>{tab.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4A5578]">
                      <Lock className="h-3.5 w-3.5 text-[#059669]" />
                      {remote ? (bn?"কাস্টম সার্ভারে পাঠানো হবে":"Sent to custom server") : bn?"এই ব্রাউজারেই বিশ্লেষণ":"On this device"}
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
                          accept=".pdf,.png,.jpg,.jpeg,.webp,.csv,.xlsx,.json,.txt,.tsv,.md"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0] || null;
                            e.target.value = "";
                            if (!f) return;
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
                          role={selectedFile ? undefined : "button"}
                          tabIndex={selectedFile ? undefined : 0}
                          onKeyDown={(e) => {
                            if (!selectedFile && (e.key === "Enter" || e.key === " ")) {
                              e.preventDefault();
                              fileInputRef.current?.click();
                            }
                          }}
                          onClick={() => !selectedFile && fileInputRef.current?.click()}
                          className={`dropzone ${isDragging?"drag":""} rounded-2xl border-2 border-dashed p-6 sm:p-9 transition-all ${
                            selectedFile
                              ? "border-[#059669]/50 bg-[#ECFDF5]/40"
                              : isDragging
                              ? "border-[#C68B1C] bg-[#FDF8EE]"
                              : "border-[#C6D0E6] bg-[#F5F8FE] hover:border-[#13245F] hover:bg-[#FDF8EE]/40 cursor-pointer"
                          }`}
                        >
                          {selectedFile ? (
                            <div className="chosen flex flex-wrap items-center justify-between gap-4">
                              <div className="flex items-center gap-3.5 min-w-0">
                                <div className="h-12 w-12 rounded-2xl bg-[#059669] text-white flex items-center justify-center shrink-0">
                                  <FileText className="h-6 w-6" />
                                </div>
                                <div className="min-w-0">
                                  <p className="text-sm sm:text-base font-bold text-[#0F1A3A] truncate">
                                    {selectedFile.name}
                                  </p>
                                  <p className="text-xs text-[#4A5578] font-mono">
                                    {formatFileSize(selectedFile.size)} &bull; {bn?"প্রস্তুত":"Ready"}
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
                                  className="rounded-xl border border-[#DCE3F1] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F1A3A] hover:bg-[#F5F8FE] cursor-pointer"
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
                              <FileArt/>
                              <div className="space-y-1">
                                <p className="text-sm sm:text-base font-bold text-[#0F1A3A]">
                                  {t.dropFile}
                                </p>
                                <p className="text-xs sm:text-sm text-[#4A5578]">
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
                        className="manual-input space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <PenLine className="h-4 w-4 text-[#9A6B12]" />
                            <h3 className="text-sm font-bold text-[#0F1A3A]">
                              {getAll9L(lang).reportTextHeading}
                            </h3>
                          </div>
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#EADBC0] bg-[#FDF8EE] px-2.5 py-0.5 text-[11px] font-semibold text-[#9A6B12]">
                            <Lock className="h-3 w-3" />
                            {getAll9L(lang).lockedSampleBadge}
                          </span>
                        </div>

                        <input
                          type="text"
                          readOnly
                          value={manualTitle}
                          placeholder={t.manualTitlePlaceholder}
                          className="w-full rounded-xl border border-[#DCE3F1] bg-[#F8FAFC] px-4 py-2.5 text-sm font-semibold text-[#0F1A3A] focus:outline-none cursor-default"
                        />

                        <textarea
                          rows={7}
                          readOnly
                          disabled={previewLoading}
                          aria-label={t.manualTab}
                          value={manualText}
                          onKeyDown={(e) => {
                            if (e.key === "Backspace" || e.key === "Delete") {
                              e.preventDefault();
                            }
                          }}
                          placeholder={t.manualPlaceholder}
                          className="w-full rounded-xl border border-[#DCE3F1] bg-[#F8FAFC] p-4 text-sm text-[#0F1A3A] focus:outline-none leading-relaxed cursor-default select-text"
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
                              {previewLoading ? (bn?"পড়া হচ্ছে…":"Reading…") : bn ? "তথ্য দেখুন" : "Preview evidence"}
                            </span>
                          </motion.button>
                          <span className="text-xs text-[#6A7592]">
                            {bn ? "ইংরেজি NLP ও নথিভিত্তিক নিয়ম" : "English NLP + document rules"}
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
                                {bn?"নথির তথ্য":"Extracted evidence"}
                              </span>
                              <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                                {previewStats && <small>{previewStats.entities} {bn?"পক্ষ":"entities"} · {previewStats.relationships} {bn?"সংযোগ":"links"}</small>}
                              </div>
                            </div>
                            <p className="text-xs sm:text-sm text-[#0F1A3A]">
                              {lang === "bn"
                                ? structuredPreview.normalized_summary_bn
                                : structuredPreview.normalized_summary_en}
                            </p>
                            <pre className="whitespace-pre-wrap rounded-xl border border-[#EADBC0] bg-white p-3 font-mono text-xs text-[#0F1A3A] max-h-44 overflow-y-auto">
                              {structuredPreview.structured_report_text}
                            </pre>
                          </motion.div>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {!remote && intakeMode === "file" && selectedFile && /\.(pdf|png|jpe?g|webp)$/i.test(selectedFile.name) && (
                    <label className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
                      <span>{{en:"Scan language",bn:"স্ক্যানের ভাষা",ar:"لغة المسح",es:"Idioma del escaneo",fr:"Langue du scan",de:"Scansprache",zh:"扫描语言",ja:"スキャン言語",hi:"स्कैन की भाषा"}[lang]} · OCR</span>
                      <select className="rounded-lg border px-3 py-2" value={scanLanguage || (lang==="en" || lang==="bn" ? "auto" : lang)}
                        onChange={e=>setScanLanguage(e.target.value as Language | "auto")}>
                        <option value="auto">English + বাংলা · Auto</option>
                        {SUPPORTED_LANGUAGES.map(({code,nativeName})=><option key={code} value={code}>{nativeName}{!["en","zh","ja"].includes(code)?" + English":""}</option>)}
                      </select>
                    </label>
                  )}
                  {/* Compact Mesh Telemetry Strip & Collapsible 1–6 DB Selector */}
                  <div className="scope space-y-3">
                    <div className="rounded-2xl border border-[#DCE3F1] bg-[#F5F8FE] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#047857]">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#10B981] animate-pulse" />
                          {!remote ? (bn?activeDbCount+"টি নির্বাচিত · কাস্টম এপিআইয়ের জন্য":activeDbCount+" selected · custom API only") : lang === "bn"
                            ? `${activeDbCount}টি মূল ও ৪টি গ্লোবাল রেজিস্ট্রি`
                            : `${activeDbCount} core + 4 global registries`}
                        </span>
                      </div>

                      <button
                        type="button"
                        aria-expanded={showDbScope}
                        onClick={() => setShowDbScope((v) => !v)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE3F1] bg-white px-2.5 py-1 text-[11px] font-bold text-[#0F1A3A] hover:border-[#13245F] cursor-pointer"
                      >
                        <Database className="h-3.5 w-3.5 text-[#4A5578]" />
                        <span>
                          {{
                            en: "Registry filters",
                            bn: "রেজিস্ট্রি ফিল্টার",
                            ar: "مرشحات السجلات",
                            es: "Filtros de registro",
                            fr: "Filtres des registres",
                            de: "Registerfilter",
                            hi: "रजिस्ट्री फ़िल्टर",
                            zh: "注册库筛选",
                            ja: "台帳フィルター",
                          }[lang]}
                        </span>
                        <ChevronDown
                          className={`h-3.5 w-3.5 text-[#4A5578] transition-transform duration-200 ${
                            showDbScope ? "rotate-180" : ""
                          }`}
                        />
                      </button>
                    </div>

                    <AnimatePresence initial={false}>
                      {showDbScope && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={{ opacity: 0, height: 0 }}
                          className="overflow-hidden space-y-3 pt-1"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <h3 className="text-sm sm:text-base font-bold text-[#0F1A3A]">
                                {t.dbScopeHeading}
                              </h3>
                              <p className="text-xs text-[#4A5578] mt-0.5">
                                {remote?t.dbScopeSub:bn?"নথির স্থানীয় বিশ্লেষণে রেজিস্ট্রি অনুসন্ধান হয় না।":"Local screening uses document evidence only. These preferences apply to connected registry checks."}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <motion.button
                                type="button"
                                whileHover={{ y: -1 }}
                                whileTap={{ scale: 0.95 }}
                                transition={springSnappy}
                                onClick={() => applyPreset(ALL_DATABASE_OPTIONS.map((d) => d.dbCode))}
                                className="rounded-lg border border-[#DCE3F1] bg-[#F5F8FE] px-2.5 py-1 text-xs font-semibold text-[#0F1A3A] hover:bg-[#E8EDF8] cursor-pointer"
                              >
                                {t.all6}
                              </motion.button>
                              <motion.button
                                type="button"
                                whileHover={{ y: -1 }}
                                whileTap={{ scale: 0.95 }}
                                transition={springSnappy}
                                onClick={() => applyPreset(PUBLIC_AUDIT_THREE_IDS)}
                                className="rounded-lg border border-[#DCE3F1] bg-[#F5F8FE] px-2.5 py-1 text-xs font-semibold text-[#0F1A3A] hover:bg-[#E8EDF8] cursor-pointer"
                              >
                                {t.publicAudit3}
                              </motion.button>
                              <motion.button
                                type="button"
                                whileHover={{ y: -1 }}
                                whileTap={{ scale: 0.95 }}
                                transition={springSnappy}
                                onClick={() => applyPreset(FINANCIAL_TWO_IDS)}
                                className="rounded-lg border border-[#DCE3F1] bg-[#F5F8FE] px-2.5 py-1 text-xs font-semibold text-[#0F1A3A] hover:bg-[#E8EDF8] cursor-pointer"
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
                                <Tilt3D key={db.dbCode} className="h-full rounded-2xl" max={5}>
                                <motion.button
                                  type="button"
                                  whileTap={{ scale: 0.985 }}
                                  onClick={() => toggleDatabaseSelection(db.dbCode)}
                                  className={`w-full h-full rounded-2xl border p-4 text-left transition-all cursor-pointer flex items-start justify-between gap-3 ${
                                    included
                                      ? "border-[#059669]/45 bg-[#ECFDF5]/45 hover:border-[#059669] shadow-xs"
                                      : "border-[#DCE3F1] bg-[#F5F8FE] opacity-75 hover:opacity-100"
                                  }`}
                                >
                                  <div className="space-y-1.5 min-w-0">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <AnimatedIcon variant="lift" ambient={included ? "pulse" : undefined}>
                                        <span
                                          style={{
                                            backgroundColor: included ? `${db.accentHex}18` : "#E8EDF8",
                                            color: included ? db.accentHex : "#6A7592",
                                          }}
                                          className="h-7 w-7 rounded-lg flex items-center justify-center shrink-0"
                                        >
                                          <DbOptionIcon dbId={db.dbCode} />
                                        </span>
                                      </AnimatedIcon>
                                      <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-white border border-[#DCE3F1] text-[#4A5578]">
                                        {db.tier === "public"
                                          ? t.tierPublic
                                          : db.tier === "authorized"
                                          ? t.tierAuthorized
                                          : t.tierRestricted}
                                      </span>
                                      <span
                                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                          !included
                                            ? "bg-[#E8EDF8] text-[#6A7592]"
                                            : isOnline
                                            ? "bg-[#ECFDF5] text-[#047857]"
                                            : "bg-[#FDF8EE] text-[#9A6B12]"
                                        }`}
                                      >
                                        <span
                                          className={`h-1.5 w-1.5 rounded-full ${
                                            !included
                                              ? "bg-[#8691AC]"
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
                                    <p className="text-sm font-bold text-[#0F1A3A] leading-snug">
                                      {getDatabaseDisplayMeta(db.dbCode, lang).label}
                                    </p>
                                    <p className="text-xs text-[#4A5578] leading-relaxed">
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
                                        : "bg-[#E8EDF8] text-[#4A5578]"
                                    }`}
                                  >
                                    {included ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                                  </motion.span>
                                </motion.button>
                                </Tilt3D>
                              );
                            })}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {errorMessage && (
                    <div role="alert" className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs sm:text-sm font-semibold text-[#B91C1C] flex items-center gap-2">
                      <ShieldAlert className="h-4 w-4 shrink-0" />
                      <span>{errorMessage}</span>
                    </div>
                  )}

                  {/* Primary Verify CTA */}
                  <motion.button
                    type="button"
                    whileHover={{ y: -1.5 }}
                    whileTap={{ scale: 0.97 }}
                    disabled={isSubmitting || previewLoading}
                    onClick={handleRunVerification}
                    className="shimmer-cta group w-full rounded-2xl bg-[#13245F] px-6 py-4 text-sm sm:text-base font-bold text-white shadow-md hover:bg-[#1B2F82] disabled:opacity-50 flex items-center justify-center gap-2.5 cursor-pointer"
                  >
                    <ShieldCheck className="h-5 w-5 text-[#BAE6FD]" />
                    <span>
                      {lang === "bn" ? "যাচাই শুরু করুন" : lang === "en" ? "Run verification" :
                        `${t.verifyAcrossPrefix} ${activeDbCount} ${t.verifyAcrossSuffix}`}
                    </span>
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </motion.button>
                </div>
                </Reveal>
                <Rail mission={policy.mission} bn={bn} lang={lang} runs={runHistory} open={handleOpenHistoryRun} show={()=>{window.scrollTo({top:0});setShowHistory(true);setView("dashboard");}}/>
                <GovAssuranceSections lang={lang}/>
                <EvidenceFlow lang={lang}/>
              </motion.section>
            )}

            {step === "scanning" && (
              <motion.section
                key="step-scanning"
                initial={{ opacity: 0, y: 24, scale: 0.985 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, transition:{duration:.13} }}
                transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-5"
              >
                {!remote ? <Progress phase={phase} bn={bn} name={intakeMode==="file"?selectedFile?.name||"":manualTitle||t.manualTab}/> : <LiveReasoningTrace
                  lang={lang}
                  sourceLabel={
                    intakeMode === "file"
                      ? selectedFile?.name || "Uploaded Document"
                      : manualTitle || "Manual Field Report"
                  }
                  activeDbCount={activeDbCount}
                  excludedDbs={excludedDbs}
                  pendingResult={pendingResult}
                  pendingUpload={pendingUpload}
                  onProceedToResults={handleProceedFromReasoning}
                />}
              </motion.section>
            )}

            {step === "result" && caseDetail?.screening && (
              <DocumentResult key={caseDetail.case_id} detail={caseDetail} lang={lang} reset={handleResetToIntake} />
            )}
            {step === "result" && caseDetail && !caseDetail.screening && (
              <motion.section
                key="step-result"
                initial={{ opacity: 0, y: 24, scale: 0.985 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, transition:{duration:.13} }}
                transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
                className="findings space-y-5"
              >
                {caseDetail.demo_reference && (
                  <div role="note" className="sample-note">
                    {lang === "bn" ? "ডেমো ফলাফল · রেফারেন্স কেসের সাথে মিল। সরাসরি রেজিস্ট্রি যাচাই বা সরকারি ছাড়পত্র নয়।" :
                      "Demo result · Matched a reference case. No live registry checks or official clearance."}
                  </div>
                )}
                <CaseWork key={caseDetail.case_id} id={caseDetail.case_id} bn={bn}/>
                <div className="result-tools">
                  <motion.button
                    type="button"
                    whileHover={{ x: -2 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={handleResetToIntake}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-[#DCE3F1] bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-[#0F1A3A] hover:bg-[#F5F8FE] cursor-pointer"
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

                  <motion.button
                    type="button"
                    whileHover={{ y: -1.5 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => {
                      setActiveTab("dossier");
                      setDossierDownloadNonce((n) => n + 1);
                      const el = document.getElementById("results-tabs-anchor");
                      if (el) el.scrollIntoView({ behavior: "smooth" });
                    }}
                    className="shimmer-cta w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#13245F] px-4 py-2.5 text-xs sm:text-sm font-bold text-white hover:bg-[#1B2F82] shadow-xs cursor-pointer"
                  >
                    <Download className="h-4 w-4 text-[#BAE6FD]" />
                    <span>
                      {t.downloadPdf}
                    </span>
                  </motion.button>
                </div>

                {/* Editorial Verdict Card */}
                {(() => {
                  const localizedVerdict = getLocalizedVerdict(caseDetail, lang);
                  return (
                    <Reveal y={36} tilt={7}>
                    <div className={`verdict border space-y-4 ${verdictStyle.wrap}`}>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          {verdictStyle.icon}
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-bold tracking-wide ${verdictStyle.badge}`}
                          >
                            {localizedVerdict.badge}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#4A5578]">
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
                        <h2 className="text-xl sm:text-2xl font-bold text-[#0F1A3A]">
                          {localizedVerdict.title}
                        </h2>
                        {localizedVerdict.reason !== localizedVerdict.title && (
                          <p className="text-sm sm:text-base leading-relaxed">{localizedVerdict.reason}</p>
                        )}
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
                        <div className="rounded-xl border border-[#EADBC0] bg-white/80 px-4 py-3 text-xs sm:text-sm text-[#4A5578]">
                          <strong className="text-[#0F1A3A]">
                            {t.guardrailLabel}
                          </strong>{" "}
                          {localizedVerdict.guardrail}
                        </div>
                      )}
                    </div>

                    </Reveal>
                  );
                })()}
                <details className="registry-options">
                  <summary>
                    <Database size={17} />
                    {lang === "bn" ? "রেজিস্ট্রি নির্বাচন" : "Registry scope"}
                    <span>{activeDbCount} / 6</span>
                    <ChevronDown size={16}/>
                  </summary>
                  <div className="space-y-3 pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E8EDF8] text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      {activeRunNumber !== null && (
                        <span className="rounded-md bg-[#13245F] px-2 py-0.5 font-mono font-bold text-white">
                          Run #{activeRunNumber}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] px-2.5 py-0.5 font-bold text-[#047857]">
                        <Activity className="h-3 w-3" />
                        {lastSourceKind === "file" ? t.liveModeFile : t.liveModeAi}
                      </span>
                      <span className="text-[#4A5578]">
                        {t.liveDisplayedIn} ({activeDbCount}/6 {t.liveCheckedWord})
                      </span>
                    </div>

                    {isRefreshingDbs && (
                      <span className="text-xs font-semibold text-[#9A6B12] font-mono">
                        {t.liveReverifying}
                      </span>
                    )}
                  </div>

                  <p className="text-[11px] font-bold uppercase tracking-wide text-[#4A5578]">
                    {lang === "bn" ? "রেজিস্ট্রি নির্বাচন করুন" : "Select registries"}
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
                              : "border-[#DCE3F1] bg-[#F5F8FE] text-[#6A7592]"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              !included
                                ? "bg-[#8691AC]"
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
                </details>
                {/* Contextual Inline Human Confirmation + Cancel / Undo / Redo Bar */}
                {caseReviews.length > 0 && (
                  <Reveal y={26} tilt={4}>
                  <motion.div
                    variants={staggerContainer}
                    initial="hidden"
                    animate="visible"
                    className="rounded-2xl card-gradient-amber p-5 space-y-3 shadow-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <UserCheck className="h-5 w-5 text-[#9A6B12]" />
                        <h3 className="text-sm sm:text-base font-bold text-[#0F1A3A]">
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
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#EADBC0] bg-white px-3 py-1.5 text-xs font-bold text-[#0F1A3A] hover:border-[#D99B26] disabled:opacity-45 cursor-pointer"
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
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#EADBC0] bg-white px-3 py-1.5 text-xs font-bold text-[#0F1A3A] hover:border-[#D99B26] disabled:opacity-45 cursor-pointer"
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
                                <p className="text-sm sm:text-[15px] font-bold text-[#0F1A3A] wrap-anywhere">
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
                                <p className="text-[13px] font-medium text-[#1B2547] leading-relaxed wrap-anywhere">
                                  {cleanedExcerpt}
                                </p>
                              )}
                              {citation && (
                                <p className="text-[11px] font-mono text-[#4A5578] wrap-anywhere">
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
                                  className="inline-flex items-center gap-1 rounded-xl border border-[#CBD4E8] bg-[#F5F8FE] px-3 py-1.5 text-xs font-bold text-[#0F1A3A] hover:border-[#13245F] cursor-pointer disabled:opacity-60"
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
                  </Reveal>
                )}

                {/* 10-Registry Verification Matrix (Core 6 + Extended Global 4 + Zero-Copy PSI Tokens) */}
                <Reveal y={34} tilt={5}>
                <DatabaseScannerMatrix
                  mode="completed"
                  activeIndex={5}
                  cards={caseDetail.database_verification_matrix || []}
                  extendedCards={caseDetail.extended_verification_matrix || []}
                  lang={lang}
                  excludedDbs={excludedDbs}
                  schemaProfile={policy.schemaProfile}
                  zeroCopyTokenized={true}
                  onToggleSchemaProfile={() =>
                    updatePolicyConfig({
                      ...policy,
                      schemaProfile:
                        policy.schemaProfile === "global_standards"
                          ? "bangladesh_national"
                          : "global_standards",
                    })
                  }
                />
                </Reveal>

                {/* Dual-Check Shield: Risk Signals vs. Benign Counter-Evidence */}
                <Reveal y={34} tilt={5}>
                <CounterEvidencePanel
                  caseId={caseDetail.case_id}
                  bundle={caseDetail.counter_evidence}
                  lang={lang}
                />
                </Reveal>

                {/* Knowledge Graph Canvas */}
                {graphData && (
                  <Reveal y={38} tilt={6}>
                  <div className="rounded-3xl card-executive p-3 sm:p-5 shadow-sm">
                    <KnowledgeGraphCanvas
                      graph={graphData}
                      selectedCaseId={caseDetail.case_id}
                      lang={lang}
                      maskPii={!piiUnmasked}
                    />
                  </div>
                  </Reveal>
                )}

                <AuditRecommendations targets={caseDetail.audit_targets} detail={caseDetail} lang={lang} />

                {/* Tabbed Details: Money Flow & Timeline | AI Reasoning & Evidence | 3-Page PDF Preview */}
                <div id="results-tabs-anchor" className="space-y-4">
                  <div className="grid grid-cols-1 sm:inline-flex w-full sm:w-auto flex-wrap items-center gap-1.5 rounded-2xl bg-gradient-to-r from-[#E8EDF8] to-[#DCE5F7] p-1.5 border border-[#DCE3F1] shadow-inner">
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
                              className="absolute inset-0 rounded-xl pill-active"
                            />
                          )}
                          <span
                            className={`relative z-10 inline-flex items-center gap-2 ${
                              active ? "text-white" : "text-[#4A5578] hover:text-[#0F1A3A]"
                            }`}
                          >
                            <Icon className="h-4 w-4" />
                            <span>{tab.label}</span>
                          </span>
                        </motion.button>
                      );
                    })}
                  </div>

                  <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={activeTab}
                    initial={{ opacity: 0, y: 18, rotateX: 3 }}
                    animate={{ opacity: 1, y: 0, rotateX: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
                    style={{ transformPerspective: 1200 }}
                  >
                  {activeTab === "financial" && (
                    <FinancialChartsAndTimeline caseDetail={caseDetail} lang={lang} />
                  )}
                  {activeTab === "evidence" && (
                    <DocumentEvidencePanel
                      uploadedDoc={uploadedDoc}
                      structuredIntake={caseDetail.structured_intake || structuredPreview}
                      lang={lang}
                      maskPii={!piiUnmasked}
                    />
                  )}
                  {activeTab === "dossier" && (
                    <OfficialDossierModal
                      caseDetail={caseDetail}
                      lang={lang}
                      excludedDbs={excludedDbs}
                      maskPii={!piiUnmasked}
                      mission={policy.mission}
                      autoDownloadNonce={dossierDownloadNonce}
                      onRequestUnmask={() => setFourEyesModalOpen(true)}
                      onReMask={() => setPiiUnmasked(false)}
                      unmaskAuditReceipt={unmaskAuditReceipt}
                      onDownloadAudit={() => {
                        logAuditEvent({
                          action_type: "PDF_EXPORTED",
                          target_id: caseDetail.case_id,
                          summary: `Exported bilingual brief/certificate for ${caseDetail.case_id}`,
                        }).catch(() => {});
                      }}
                    />
                  )}
                  </motion.div>
                  </AnimatePresence>
                </div>
              </motion.section>
            )}
          </AnimatePresence>
          </div>
        </main>

        {/* Four-Eyes Dual-Officer PII Unmasking Modal */}
        {caseDetail && (
          <FourEyesUnmaskModal
            open={fourEyesModalOpen}
            onClose={() => setFourEyesModalOpen(false)}
            caseId={caseDetail.case_id}
            excludedDbs={excludedDbs}
            lang={lang}
            onAuthorized={({ auditLogId, auditHash, unmaskedDetail }) => {
              setPiiUnmasked(true);
              setUnmaskAuditReceipt({ logId: auditLogId, hash: auditHash });
              setCaseDetail(unmaskedDetail);
            }}
          />
        )}

        {/* Backend API Configuration Modal */}
        <AnimatePresence>
          {apiModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setApiModalOpen(false)}
                className="fixed inset-0 bg-[#13245F]/40 backdrop-blur-xs"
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
                        const finishConnected = (discoveredUrl: string) => {
                          const effectiveBase = isDeployedOrigin() ? "/api/proxy" : discoveredUrl;
                          setApiEndpoint(effectiveBase);
                          setCustomApiUrl(isDeployedOrigin() ? "" : discoveredUrl);
                          setApiPingStatus("ok");
                          setApiPingMsg(
                            isDeployedOrigin()
                              ? `${t.apiConnectedOk} (Secure Cloud Proxy)`
                              : `${t.apiConnectedOk} (${discoveredUrl})`
                          );
                          fetchConnectorStatus()
                            .then((res) => setConnectorStatus(res))
                            .catch(() => {});
                        };
                        const probe = await discoverKaggleEndpoint();
                        if (probe.ok && probe.live && probe.api_url) {
                          finishConnected(probe.api_url);
                          return;
                        }
                        const launch = await launchKaggleBackend();
                        if (!launch.ok && !launch.starting) {
                          setApiPingStatus("error");
                          setApiPingMsg(launch.error || t.apiAutoConnectFail);
                          return;
                        }
                        if (launch.live && launch.api_url) {
                          finishConnected(launch.api_url);
                          return;
                        }
                        setApiPingStatus("testing");
                        setApiPingMsg(`${t.apiAutoConnecting} (${launch.kernel_status || "GPU BOOTING"})`);
                        for (let i = 0; i < 24; i += 1) {
                          await new Promise((r) => setTimeout(r, 5000));
                          const nextProbe = await discoverKaggleEndpoint();
                          if (nextProbe.ok && nextProbe.live && nextProbe.api_url) {
                            finishConnected(nextProbe.api_url);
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
                          if(!validEndpoint(apiEndpoint.trim())){setApiPingStatus("error");setApiPingMsg(bn?"সঠিক HTTPS ঠিকানা দিন।":"Enter a valid HTTPS endpoint.");return}
                          const target = apiEndpoint.trim().replace(/\/+$/, "") || getApiBase();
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
                        setCustomApiUrl("");setRemote(false);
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
                        if(!validEndpoint(apiEndpoint.trim())){setApiPingStatus("error");setApiPingMsg(bn?"সঠিক HTTPS ঠিকানা দিন।":"Enter a valid HTTPS endpoint.");return}
                        setCustomApiUrl(apiEndpoint);setRemote(getApiBase()!=="/api/proxy" && !!apiEndpoint.trim());
                        setApiModalOpen(false);
                        window.location.reload();
                      }}
                      className="rounded-xl bg-[#13245F] px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 shadow-xs cursor-pointer"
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
