"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CalendarClock,
  Check,
  Copy,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileCode2,
  History,
  Lock,
  Mail,
  Plus,
  Printer,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlock,
  Users,
} from "lucide-react";

import {
  DEFAULT_ACCESS_CONFIG,
  DEFAULT_DOCS_CONTENT,
  evaluateDocsAccess,
  exportDocsAsMarkdown,
  loadDocsStore,
  saveDocsStore,
  type DocsStorePayload,
  type TeamMember,
} from "@/lib/docsConfig";
import { DocsArchitectureDiagram, DocsDataFlowDiagram } from "./DocsDiagrams";

interface LiveTelemetry {
  recordsIndexed: number;
  casesCount: number;
  auditEntries: number;
  connectorsCount: number;
  localChecksCount: number;
  apiVersion: string;
  lastSynced: string;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "NP";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function DocsHub() {
  const [store, setStore] = useState<DocsStorePayload>(() => ({
    access: DEFAULT_ACCESS_CONFIG,
    published: DEFAULT_DOCS_CONTENT,
    draft: DEFAULT_DOCS_CONTENT,
    versions: [],
  }));
  const [hydrated, setHydrated] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedLink, setCopiedLink] = useState(false);

  // Admin state
  const [adminOpen, setAdminOpen] = useState(false);
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [passInput, setPassInput] = useState("");
  const [passError, setPassError] = useState("");
  const [previewDraft, setPreviewDraft] = useState(false);
  const [newMember, setNewMember] = useState({ name: "", role: "", email: "", avatarUrl: "" });
  const [saveFeedback, setSaveFeedback] = useState("");

  // Live synced system telemetry
  const [telemetry, setTelemetry] = useState<LiveTelemetry>({
    recordsIndexed: 1250,
    casesCount: 5,
    auditEntries: 1,
    connectorsCount: 6,
    localChecksCount: 0,
    apiVersion: "1.4.0",
    lastSynced: "",
  });
  const [syncing, setSyncing] = useState(false);

  const syncLiveTelemetry = useCallback(async () => {
    setSyncing(true);
    let localChecks = 0;
    if (typeof window !== "undefined") {
      try {
        const uploaded = JSON.parse(window.localStorage.getItem("nexusproof_uploaded_cases_v1") || "[]");
        const runs = JSON.parse(window.localStorage.getItem("nexusproof_run_history_v1") || "[]");
        localChecks = Math.max(
          Array.isArray(uploaded) ? uploaded.length : 0,
          Array.isArray(runs) ? runs.length : 0
        );
      } catch {
        localChecks = 0;
      }
    }

    try {
      const [sysRes, sumRes, connRes] = await Promise.allSettled([
        fetch("/api/proxy/api/system/status", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
        fetch("/api/proxy/api/dashboard/summary", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
        fetch("/api/proxy/api/connectors/status", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      ]);
      const sys = sysRes.status === "fulfilled" ? sysRes.value : null;
      const sum = sumRes.status === "fulfilled" ? sumRes.value : null;
      const conn = connRes.status === "fulfilled" ? connRes.value : null;

      setTelemetry({
        recordsIndexed: Number(sys?.records_indexed ?? sum?.csv_records_total ?? 1250),
        casesCount: Number(sys?.cases_count ?? 5) + localChecks,
        auditEntries: Number(sys?.audit_chain_status?.total_entries ?? sum?.audit_log_count ?? 1),
        connectorsCount: Number(conn?.total_mesh_count ?? conn?.connected_count ?? 6),
        localChecksCount: localChecks,
        apiVersion: String(sys?.api_version || "1.4.0"),
        lastSynced: new Date().toISOString(),
      });
    } catch {
      setTelemetry((prev) => ({
        ...prev,
        localChecksCount: localChecks,
        lastSynced: new Date().toISOString(),
      }));
    } finally {
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      const loaded = loadDocsStore();
      setStore(loaded);
      setHydrated(true);
      void syncLiveTelemetry();
    });
    return () => {
      active = false;
    };
  }, [syncLiveTelemetry]);

  const persistStore = useCallback((next: DocsStorePayload) => {
    setStore(next);
    saveDocsStore(next);
  }, []);

  const activeContent = adminUnlocked && previewDraft ? store.draft : store.published;
  const accessCheck = useMemo(
    () => (hydrated ? evaluateDocsAccess(store.access) : { allowed: true, reason: "Publicly available." }),
    [hydrated, store.access]
  );

  const filteredPitch = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeContent.pitchSlides;
    return activeContent.pitchSlides.filter(
      (p) => p.title.toLowerCase().includes(q) || p.body.toLowerCase().includes(q)
    );
  }, [activeContent.pitchSlides, searchQuery]);

  const filteredSections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeContent.sections;
    return activeContent.sections.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.summary.toLowerCase().includes(q) ||
        s.bullets.some((b) => b.toLowerCase().includes(q))
    );
  }, [activeContent.sections, searchQuery]);

  function handleUnlockAdmin(e: React.FormEvent) {
    e.preventDefault();
    if (passInput.trim() === "NEXUS-ADMIN" || passInput.trim().length >= 8) {
      setAdminUnlocked(true);
      setPassError("");
    } else {
      setPassError("Enter NEXUS-ADMIN (or an 8+ char admin passphrase) to unlock.");
    }
  }

  function handleSaveDraft() {
    persistStore({ ...store });
    setSaveFeedback("Draft saved locally.");
    window.setTimeout(() => setSaveFeedback(""), 2200);
  }

  function handlePublish() {
    const nextVer = `v1.${store.versions.length + 4}.0`;
    const nextPayload: DocsStorePayload = {
      ...store,
      published: store.draft,
      versions: [
        {
          version: nextVer,
          savedAt: new Date().toISOString(),
          note: "Published from Admin Docs Studio",
          config: store.draft,
        },
        ...store.versions,
      ].slice(0, 12),
    };
    persistStore(nextPayload);
    setPreviewDraft(false);
    setSaveFeedback(`Published ${nextVer} live to /docs.`);
    window.setTimeout(() => setSaveFeedback(""), 2600);
  }

  function handleMoveSection(idx: number, dir: -1 | 1) {
    const arr = [...store.draft.sections];
    const target = idx + dir;
    if (target < 0 || target >= arr.length) return;
    const [item] = arr.splice(idx, 1);
    arr.splice(target, 0, item);
    persistStore({ ...store, draft: { ...store.draft, sections: arr } });
  }

  function handleAddTeamMember() {
    if (!newMember.name.trim() || !newMember.role.trim() || !newMember.email.trim()) return;
    const added: TeamMember = {
      id: `tm-${Date.now()}`,
      name: newMember.name.trim(),
      role: newMember.role.trim(),
      email: newMember.email.trim(),
      avatarUrl: newMember.avatarUrl.trim() || undefined,
    };
    persistStore({
      ...store,
      draft: {
        ...store.draft,
        teamMembers: [...store.draft.teamMembers, added],
      },
    });
    setNewMember({ name: "", role: "", email: "", avatarUrl: "" });
  }

  function handleExportMarkdown() {
    const md = exportDocsAsMarkdown(activeContent);
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "NexusProof_Pitch_and_Docs.md";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function handleCopyShareUrl() {
    if (typeof window === "undefined") return;
    navigator.clipboard?.writeText(window.location.href).catch(() => {});
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1800);
  }

  // Locked / Outside Scheduled Window View (unless admin previewing)
  if (hydrated && !accessCheck.allowed && !(adminUnlocked && previewDraft)) {
    return (
      <div className="min-h-screen bg-[#F5F8FE] text-[#0F1A3A] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-3xl border border-[#DCE3F1] bg-white p-8 shadow-sm text-center space-y-5">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] flex items-center justify-center text-[#B91C1C]">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <div className="space-y-2">
            <span className="inline-block rounded-full bg-[#FEF2F2] px-3 py-1 font-mono text-xs font-bold text-[#B91C1C]">
              403 &bull; ACCESS RESTRICTED
            </span>
            <h1 className="text-xl font-bold text-[#0F1A3A]">Documentation Currently Unavailable</h1>
            <p className="text-sm text-[#4A5578]">{accessCheck.reason}</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD4E8] bg-white px-4 py-2 text-xs font-bold text-[#13245F] hover:border-[#2B59E8]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to NexusProof</span>
            </Link>
            <button
              type="button"
              onClick={() => setAdminOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#13245F] px-4 py-2 text-xs font-bold text-white hover:bg-[#1B2F82] cursor-pointer"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Admin Access</span>
            </button>
          </div>

          {adminOpen && (
            <form onSubmit={handleUnlockAdmin} className="mt-4 rounded-2xl border border-[#DCE3F1] bg-[#F8FAFC] p-4 text-left space-y-3">
              <p className="text-xs font-bold text-[#0F1A3A]">Unlock Admin Panel (Demo passcode: NEXUS-ADMIN)</p>
              <input
                type="password"
                value={passInput}
                onChange={(e) => setPassInput(e.target.value)}
                placeholder="Enter NEXUS-ADMIN"
                className="w-full rounded-xl border border-[#CBD4E8] bg-white px-3 py-2 text-xs text-[#0F1A3A]"
              />
              {passError && <p className="text-[11px] text-[#B91C1C]">{passError}</p>}
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="rounded-xl bg-[#059669] px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                >
                  Unlock &amp; Restore Public View
                </button>
                {adminUnlocked && (
                  <button
                    type="button"
                    onClick={() =>
                      persistStore({ ...store, access: { ...store.access, enabled: true, scheduleMode: "always" } })
                    }
                    className="rounded-xl bg-[#2B59E8] px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                  >
                    Turn Visibility ON
                  </button>
                )}
              </div>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F8FE] text-[#0F1A3A]">
      {/* Sticky Top Header */}
      <header className="no-print sticky top-0 z-30 border-b border-[#DCE3F1] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE3F1] bg-[#F8FAFC] px-3 py-1.5 text-xs font-bold text-[#13245F] hover:border-[#2B59E8]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Live App</span>
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm sm:text-base text-[#0F1A3A]">NexusProof /docs</span>
                <span className="inline-flex items-center gap-1 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-bold text-[#047857]">
                  <ShieldCheck className="h-3 w-3" />
                  {store.access.scheduleMode === "window" ? "Scheduled Public" : "Public Live"}
                </span>
              </div>
              <p className="text-[11px] text-[#6A7592] hidden sm:block">
                YC-Style Pitch Deck &bull; Technical Whitepaper &bull; Live System State
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6A7592]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search pitch & docs..."
                className="w-44 sm:w-56 rounded-xl border border-[#CBD4E8] bg-[#F8FAFC] py-1.5 pl-8 pr-3 text-xs text-[#0F1A3A] focus:border-[#2B59E8] focus:bg-white focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={handleExportMarkdown}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD4E8] bg-white px-3 py-1.5 text-xs font-semibold text-[#13245F] hover:border-[#2B59E8] cursor-pointer"
            >
              <FileCode2 className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Markdown</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD4E8] bg-white px-3 py-1.5 text-xs font-semibold text-[#13245F] hover:border-[#2B59E8] cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Print / PDF</span>
            </button>

            <button
              type="button"
              onClick={handleCopyShareUrl}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD4E8] bg-white px-3 py-1.5 text-xs font-semibold text-[#13245F] hover:border-[#2B59E8] cursor-pointer"
            >
              {copiedLink ? <Check className="h-3.5 w-3.5 text-[#059669]" /> : <Copy className="h-3.5 w-3.5" />}
              <span className="hidden md:inline">{copiedLink ? "Copied" : "Share"}</span>
            </button>

            <button
              type="button"
              onClick={() => setAdminOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer ${
                adminOpen
                  ? "bg-[#13245F] text-white"
                  : "border border-[#D99B26] bg-[#FDF8EE] text-[#9A670D] hover:bg-[#FBEFCF]"
              }`}
            >
              {adminUnlocked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
              <span>Admin</span>
            </button>
          </div>
        </div>
      </header>

      {/* Admin Control & Editor Drawer */}
      {adminOpen && (
        <section className="no-print border-b border-[#DCE3F1] bg-white">
          <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 space-y-5">
            {!adminUnlocked ? (
              <form onSubmit={handleUnlockAdmin} className="flex flex-wrap items-end gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[#0F1A3A]">
                    Admin Passphrase <span className="font-normal text-[#6A7592]">(Demo: NEXUS-ADMIN)</span>
                  </label>
                  <input
                    type="password"
                    value={passInput}
                    onChange={(e) => setPassInput(e.target.value)}
                    placeholder="NEXUS-ADMIN"
                    className="w-64 rounded-xl border border-[#CBD4E8] bg-[#F8FAFC] px-3 py-2 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-xl bg-[#13245F] px-4 py-2 text-xs font-bold text-white hover:bg-[#1B2F82] cursor-pointer"
                >
                  Unlock Admin Studio
                </button>
                {passError && <p className="text-xs font-semibold text-[#B91C1C]">{passError}</p>}
              </form>
            ) : (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-[#0F1A3A]">
                      Admin Access Control, Scheduling &amp; Content Editor
                    </h2>
                    <p className="text-xs text-[#4A5578]">
                      Toggle public visibility, configure availability window, edit sections, reorder, or publish versions.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {saveFeedback && (
                      <span className="rounded-lg bg-[#ECFDF5] px-2.5 py-1 text-xs font-bold text-[#047857]">
                        {saveFeedback}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setPreviewDraft((p) => !p)}
                      className="rounded-xl border border-[#CBD4E8] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#13245F] cursor-pointer"
                    >
                      {previewDraft ? "Viewing Draft" : "Viewing Published"}
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveDraft}
                      className="rounded-xl border border-[#CBD4E8] bg-white px-3 py-1.5 text-xs font-bold text-[#13245F] cursor-pointer"
                    >
                      Save Draft
                    </button>
                    <button
                      type="button"
                      onClick={handlePublish}
                      className="rounded-xl bg-[#059669] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#047857] cursor-pointer"
                    >
                      Publish Live
                    </button>
                  </div>
                </div>

                {/* Access & Schedule Row */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-4 rounded-2xl border border-[#DCE3F1] bg-[#F8FAFC] p-4">
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-[#4A5578]">
                      Visibility Toggle
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        persistStore({
                          ...store,
                          access: { ...store.access, enabled: !store.access.enabled },
                        })
                      }
                      className={`w-full inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-bold cursor-pointer ${
                        store.access.enabled
                          ? "bg-[#059669] text-white"
                          : "bg-[#B91C1C] text-white"
                      }`}
                    >
                      {store.access.enabled ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                      <span>{store.access.enabled ? "ON — Publicly Visible" : "OFF — 403 Hidden"}</span>
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-[#4A5578]">
                      Publishing Mode
                    </span>
                    <select
                      value={store.access.scheduleMode}
                      onChange={(e) =>
                        persistStore({
                          ...store,
                          access: {
                            ...store.access,
                            scheduleMode: e.target.value === "window" ? "window" : "always",
                          },
                        })
                      }
                      className="w-full rounded-xl border border-[#CBD4E8] bg-white px-3 py-2 text-xs font-semibold text-[#0F1A3A]"
                    >
                      <option value="always">Always Public (Override)</option>
                      <option value="window">Scheduled Date/Time Window</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-bold uppercase tracking-wide text-[#4A5578]">
                      Start Date &amp; Time
                    </label>
                    <input
                      type="datetime-local"
                      value={store.access.startDateTime}
                      onChange={(e) =>
                        persistStore({
                          ...store,
                          access: { ...store.access, startDateTime: e.target.value },
                        })
                      }
                      className="w-full rounded-xl border border-[#CBD4E8] bg-white px-3 py-1.5 text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-bold uppercase tracking-wide text-[#4A5578]">
                      End Date &amp; Time
                    </label>
                    <input
                      type="datetime-local"
                      value={store.access.endDateTime}
                      onChange={(e) =>
                        persistStore({
                          ...store,
                          access: { ...store.access, endDateTime: e.target.value },
                        })
                      }
                      className="w-full rounded-xl border border-[#CBD4E8] bg-white px-3 py-1.5 text-xs"
                    />
                  </div>
                </div>

                {/* Team Member Manager */}
                <div className="rounded-2xl border border-[#DCE3F1] bg-[#F8FAFC] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#0F1A3A]">
                      Team Members (Mandatory Showcase — Auto-Resized Avatars)
                    </span>
                    <input
                      type="text"
                      value={store.draft.teamName}
                      onChange={(e) =>
                        persistStore({ ...store, draft: { ...store.draft, teamName: e.target.value } })
                      }
                      placeholder="Team Name"
                      className="rounded-lg border border-[#CBD4E8] bg-white px-2.5 py-1 text-xs font-semibold"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-5">
                    <input
                      type="text"
                      value={newMember.name}
                      onChange={(e) => setNewMember({ ...newMember, name: e.target.value })}
                      placeholder="Full Name"
                      className="rounded-lg border border-[#CBD4E8] bg-white px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      value={newMember.role}
                      onChange={(e) => setNewMember({ ...newMember, role: e.target.value })}
                      placeholder="Role in Application"
                      className="rounded-lg border border-[#CBD4E8] bg-white px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="email"
                      value={newMember.email}
                      onChange={(e) => setNewMember({ ...newMember, email: e.target.value })}
                      placeholder="Email Address"
                      className="rounded-lg border border-[#CBD4E8] bg-white px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="url"
                      value={newMember.avatarUrl}
                      onChange={(e) => setNewMember({ ...newMember, avatarUrl: e.target.value })}
                      placeholder="Avatar URL (optional)"
                      className="rounded-lg border border-[#CBD4E8] bg-white px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleAddTeamMember}
                      className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#2B59E8] px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add Member</span>
                    </button>
                  </div>
                </div>

                {/* Section Order & Inline Quick Editor */}
                <div className="rounded-2xl border border-[#DCE3F1] bg-[#F8FAFC] p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#0F1A3A]">
                      Section Reorder &amp; Inline Summary Editor (Draft)
                    </span>
                    <span className="font-mono text-[11px] text-[#6A7592]">
                      Versions stored: {store.versions.length}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                    {store.draft.sections.map((sec, idx) => (
                      <div
                        key={sec.id}
                        className="flex items-start gap-2 rounded-xl border border-[#DCE3F1] bg-white p-2.5"
                      >
                        <div className="flex flex-col gap-1 pt-0.5">
                          <button
                            type="button"
                            onClick={() => handleMoveSection(idx, -1)}
                            disabled={idx === 0}
                            className="rounded border border-[#DCE3F1] p-0.5 text-[#4A5578] disabled:opacity-30 cursor-pointer"
                            aria-label="Move up"
                          >
                            <ArrowUp className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveSection(idx, 1)}
                            disabled={idx === store.draft.sections.length - 1}
                            className="rounded border border-[#DCE3F1] p-0.5 text-[#4A5578] disabled:opacity-30 cursor-pointer"
                            aria-label="Move down"
                          >
                            <ArrowDown className="h-3 w-3" />
                          </button>
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-[#0F1A3A]">
                            <Edit3 className="h-3 w-3 text-[#2B59E8]" />
                            <span>
                              {sec.code}. {sec.title}
                            </span>
                          </div>
                          <input
                            type="text"
                            value={sec.summary}
                            onChange={(e) => {
                              const nextSecs = store.draft.sections.map((s) =>
                                s.id === sec.id ? { ...s, summary: e.target.value } : s
                              );
                              persistStore({ ...store, draft: { ...store.draft, sections: nextSecs } });
                            }}
                            className="w-full rounded-lg border border-[#DCE3F1] bg-[#F8FAFC] px-2 py-1 text-[11px] text-[#2B3558]"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Main Layout */}
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-8 sm:px-6 lg:grid-cols-12">
        {/* Sidebar Navigation */}
        <aside className="no-print lg:col-span-3">
          <div className="sticky top-20 rounded-2xl border border-[#DCE3F1] bg-white p-4 shadow-xs space-y-4">
            <div className="space-y-1">
              <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#6A7592]">
                Navigation
              </span>
              <nav className="flex flex-col gap-1 text-xs font-semibold">
                <a href="#live-telemetry" className="rounded-lg px-2.5 py-1.5 text-[#13245F] hover:bg-[#F5F8FE]">
                  Live System State
                </a>
                <a href="#pitch-deck" className="rounded-lg px-2.5 py-1.5 text-[#13245F] hover:bg-[#F5F8FE]">
                  A. YC-Style Pitch Deck
                </a>
                <a href="#team" className="rounded-lg px-2.5 py-1.5 text-[#13245F] hover:bg-[#F5F8FE]">
                  Team Showcase
                </a>
                <a href="#architecture" className="rounded-lg px-2.5 py-1.5 text-[#13245F] hover:bg-[#F5F8FE]">
                  D. Architecture Diagram
                </a>
                <a href="#data-flow" className="rounded-lg px-2.5 py-1.5 text-[#13245F] hover:bg-[#F5F8FE]">
                  E. Data Flow Diagram
                </a>
                {filteredSections.map((sec) => (
                  <a
                    key={sec.id}
                    href={`#${sec.id}`}
                    className="rounded-lg px-2.5 py-1.5 text-[#4A5578] hover:bg-[#F5F8FE] hover:text-[#0F1A3A]"
                  >
                    {sec.code}. {sec.title}
                  </a>
                ))}
              </nav>
            </div>

            <div className="border-t border-[#E8EDF8] pt-3 space-y-2 text-[11px] text-[#4A5578]">
              <div className="flex items-center gap-1.5 font-semibold text-[#0F1A3A]">
                <CalendarClock className="h-3.5 w-3.5 text-[#2B59E8]" />
                <span>Window Config</span>
              </div>
              <p className="font-mono text-[10.5px]">
                {store.access.scheduleMode === "always"
                  ? "Always Public (Override)"
                  : `${store.access.startDateTime} → ${store.access.endDateTime}`}
              </p>
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="lg:col-span-9 space-y-8">
          {/* Hero + Live System State */}
          <section
            id="live-telemetry"
            className="rounded-3xl border border-[#DCE3F1] bg-white p-6 sm:p-8 shadow-xs space-y-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-2 max-w-2xl">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE3F1] bg-[#F5F8FE] px-3 py-1 font-mono text-[11px] font-bold text-[#13245F]">
                  FINSphere AI &bull; FraudShield &bull; v{telemetry.apiVersion}
                </span>
                <h1 className="font-display text-2xl sm:text-4xl font-semibold text-[#0F1A3A] leading-tight">
                  NexusProof: Deterministic Cross-Document Forensics &amp; Relationship Mesh
                </h1>
                <p className="text-sm sm:text-base text-[#4A5578] leading-relaxed">
                  Trace circular payments, shared bidder infrastructure, and double-pledged collateral directly in
                  the browser—with every link pinned to an exact source page and quoted excerpt.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void syncLiveTelemetry()}
                disabled={syncing}
                className="no-print inline-flex items-center gap-1.5 rounded-xl border border-[#CBD4E8] bg-[#F8FAFC] px-3 py-2 text-xs font-bold text-[#13245F] hover:border-[#2B59E8] cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
                <span>Sync Live Data</span>
              </button>
            </div>

            {/* Live Metrics Grid */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: "Indexed Records", value: telemetry.recordsIndexed.toLocaleString(), tone: "text-[#2B59E8]" },
                { label: "Cases & Browser Checks", value: String(telemetry.casesCount), tone: "text-[#6D28D9]" },
                { label: "Registry Connectors", value: `${telemetry.connectorsCount} Core`, tone: "text-[#059669]" },
                { label: "Audit Chain Entries", value: String(telemetry.auditEntries), tone: "text-[#C68B1C]" },
              ].map((m) => (
                <div key={m.label} className="rounded-2xl border border-[#DCE3F1] bg-[#F8FAFC] p-4">
                  <p className="text-[11px] font-semibold text-[#6A7592]">{m.label}</p>
                  <p className={`mt-1 font-display text-2xl font-bold tabular-nums ${m.tone}`}>{m.value}</p>
                </div>
              ))}
            </div>
            <p className="font-mono text-[11px] text-[#6A7592]">
              Live sync timestamp: {telemetry.lastSynced ? new Date(telemetry.lastSynced).toLocaleString() : "Syncing..."} &bull; Browser checks cached:{" "}
              {telemetry.localChecksCount}
            </p>
          </section>

          {/* A. YC-Style Pitch Deck */}
          <section id="pitch-deck" className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-[#0F1A3A]">A. YC-Style Pitch Deck</h2>
              <span className="font-mono text-xs text-[#6A7592]">{filteredPitch.length} slides</span>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {filteredPitch.map((slide, idx) => (
                <article
                  key={slide.id}
                  className="rounded-2xl border border-[#DCE3F1] bg-white p-5 shadow-xs space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-bold text-[#2B59E8]">
                      SLIDE {String(idx + 1).padStart(2, "0")}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-[#0F1A3A]">{slide.title}</h3>
                  <p className="text-sm text-[#4A5578] leading-relaxed">{slide.body}</p>
                </article>
              ))}
            </div>
          </section>

          {/* Team Section (Mandatory Enhancement) */}
          <section id="team" className="rounded-3xl border border-[#DCE3F1] bg-white p-6 shadow-xs space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-[#EEF2FF] text-[#2B59E8] flex items-center justify-center">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-[#0F1A3A]">Team: {activeContent.teamName}</h2>
                  <p className="text-xs text-[#4A5578]">Engineering, Forensic Rules &amp; Quality Assurance</p>
                </div>
              </div>
              <span className="rounded-full border border-[#DCE3F1] bg-[#F8FAFC] px-3 py-1 font-mono text-xs font-bold text-[#13245F]">
                {activeContent.teamMembers.length} Members
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {activeContent.teamMembers.map((member) => (
                <div
                  key={member.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#DCE3F1] bg-[#F8FAFC] p-4 space-y-3"
                >
                  <div className="flex items-center gap-3.5">
                    {member.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={member.avatarUrl}
                        alt={member.name}
                        className="h-16 w-16 shrink-0 rounded-2xl border border-[#CBD4E8] object-cover bg-white"
                      />
                    ) : (
                      <div className="h-16 w-16 shrink-0 rounded-2xl border border-[#CBD4E8] bg-[#13245F] text-white flex items-center justify-center font-bold text-lg">
                        {getInitials(member.name)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-[#0F1A3A] truncate">{member.name}</h3>
                      <p className="text-xs font-medium text-[#2B59E8]">{member.role}</p>
                      <a
                        href={`mailto:${member.email}`}
                        className="mt-1 inline-flex items-center gap-1 text-[11px] text-[#4A5578] hover:text-[#0F1A3A] break-all"
                      >
                        <Mail className="h-3 w-3 shrink-0" />
                        <span>{member.email}</span>
                      </a>
                    </div>
                  </div>
                  {adminUnlocked && store.draft.teamMembers.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        persistStore({
                          ...store,
                          draft: {
                            ...store.draft,
                            teamMembers: store.draft.teamMembers.filter((m) => m.id !== member.id),
                          },
                        })
                      }
                      className="no-print self-end inline-flex items-center gap-1 text-[11px] font-semibold text-[#B91C1C] hover:underline cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* D. Architecture Diagram */}
          <section id="architecture" className="space-y-3">
            <h2 className="text-xl font-bold text-[#0F1A3A]">D. System Architecture Diagram</h2>
            <DocsArchitectureDiagram />
          </section>

          {/* E. Data Flow Diagram */}
          <section id="data-flow" className="space-y-3">
            <h2 className="text-xl font-bold text-[#0F1A3A]">E. Data Flow Diagram</h2>
            <DocsDataFlowDiagram />
          </section>

          {/* B, C, F–O Technical Documentation Sections */}
          <div className="space-y-5">
            {filteredSections.map((sec) => (
              <section
                key={sec.id}
                id={sec.id}
                className="rounded-2xl border border-[#DCE3F1] bg-white p-6 shadow-xs space-y-3"
              >
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#13245F] font-mono text-xs font-bold text-white">
                    {sec.code}
                  </span>
                  <h2 className="text-lg font-bold text-[#0F1A3A]">{sec.title}</h2>
                </div>
                <p className="text-sm font-medium text-[#2B3558]">{sec.summary}</p>
                <ul className="space-y-1.5 text-sm text-[#4A5578] list-disc pl-5">
                  {sec.bullets.map((b, i) => (
                    <li key={i}>{b}</li>
                  ))}
                </ul>
              </section>
            ))}
          </div>

          {/* Version History Footer */}
          <section className="rounded-2xl border border-[#DCE3F1] bg-white p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-[#0F1A3A]">
                <History className="h-4 w-4 text-[#D99B26]" />
                <span>Documentation Version History</span>
              </div>
              <button
                type="button"
                onClick={handleExportMarkdown}
                className="no-print inline-flex items-center gap-1.5 text-xs font-bold text-[#2B59E8] hover:underline cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download Markdown Spec</span>
              </button>
            </div>
            <div className="space-y-1.5 text-xs text-[#4A5578]">
              {store.versions.map((v) => (
                <div key={v.version} className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E8EDF8] pt-2">
                  <span>
                    <strong className="font-mono text-[#13245F]">{v.version}</strong> &mdash; {v.note}
                  </span>
                  <span className="font-mono text-[11px] text-[#6A7592]">
                    {new Date(v.savedAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
