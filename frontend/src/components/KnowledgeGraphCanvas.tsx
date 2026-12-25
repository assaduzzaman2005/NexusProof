"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Background,
  BaseEdge,
  ControlButton,
  Controls,
  EdgeLabelRenderer,
  Handle,
  MarkerType,
  Panel,
  Position,
  ReactFlow,
  getBezierPath,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Edge,
  type EdgeProps,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowDown,
  Building2,
  Database,
  FileCheck2,
  FileText,
  GitBranch,
  GripHorizontal,
  Landmark,
  ListTree,
  MapPin,
  Maximize2,
  Minimize2,
  MousePointerClick,
  RotateCcw,
  User,
  UserCheck,
  X,
} from "lucide-react";

import { formatBdt } from "@/lib/api";
import type { Language } from "@/lib/i18n";
import { UI_TRANSLATIONS } from "@/lib/translations";
import {
  cleanEntityDisplayName,
  formatSourceCitation,
  getEdgeDatabaseStyle,
  getNodeBadgePrefixes,
  getPlainEdgeLabel,
  getPlainNodeRole,
  maskIdentifier,
} from "@/lib/plainLanguage";
import type { GraphEdge, GraphNode, GraphResponse } from "@/lib/types";
import { getUpgradeText, type GraphLens } from "@/lib/upgradeI18n";
import { AnimatedIcon, springSnappy } from "./MotionPrimitives";
import { StatusBadge } from "./StatusBadge";

interface KnowledgeGraphCanvasProps {
  graph: GraphResponse | null;
  selectedCaseId: string;
  lang?: Language;
  maskPii?: boolean;
}

type LegendFilterKey =
  | "Official"
  | "Company"
  | "Person"
  | "Contract"
  | "PaymentFlow"
  | "Unverified"
  | "SoftClue";

type HighlightState = "normal" | "focused" | "dimmed";

const NODE_PALETTE: Record<
  string,
  {
    accent: string;
    border: string;
    headerBg: string;
    iconColor: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  GovernmentAgency: {
    accent: "#13245F",
    border: "border-[#CBD4E8]",
    headerBg: "bg-[#E8EDF8]",
    iconColor: "text-[#13245F]",
    icon: Landmark,
  },
  Official: {
    accent: "#0F766E",
    border: "border-[#99F6E4]",
    headerBg: "bg-[#F0FDFA]",
    iconColor: "text-[#0F766E]",
    icon: UserCheck,
  },
  Contract: {
    accent: "#1E293B",
    border: "border-[#CBD5E1]",
    headerBg: "bg-[#EEF2FA]",
    iconColor: "text-[#1E293B]",
    icon: FileText,
  },
  Company: {
    accent: "#6D28D9",
    border: "border-[#DDD6FE]",
    headerBg: "bg-[#F5F3FF]",
    iconColor: "text-[#6D28D9]",
    icon: Building2,
  },
  Person: {
    accent: "#059669",
    border: "border-[#A7F3D0]",
    headerBg: "bg-[#ECFDF5]",
    iconColor: "text-[#059669]",
    icon: User,
  },
  Address: {
    accent: "#C68B1C",
    border: "border-[#F3D89B]",
    headerBg: "bg-[#FDF8EE]",
    iconColor: "text-[#C68B1C]",
    icon: MapPin,
  },
  Party: {
    accent: "#6D28D9",
    border: "border-[#DDD6FE]",
    headerBg: "bg-[#F5F3FF]",
    iconColor: "text-[#6D28D9]",
    icon: Building2,
  },
  BidAttribute: {
    accent: "#C68B1C",
    border: "border-[#F3D89B]",
    headerBg: "bg-[#FDF8EE]",
    iconColor: "text-[#C68B1C]",
    icon: MapPin,
  },
  Lender: {
    accent: "#13245F",
    border: "border-[#CBD4E8]",
    headerBg: "bg-[#E8EDF8]",
    iconColor: "text-[#13245F]",
    icon: Landmark,
  },
  Collateral: {
    accent: "#C68B1C",
    border: "border-[#F3D89B]",
    headerBg: "bg-[#FDF8EE]",
    iconColor: "text-[#C68B1C]",
    icon: FileCheck2,
  },
};

function VibrantEntityNode({ data, selected }: NodeProps) {
  const gnode = data.raw as GraphNode;
  const lang = (data.lang as Language) || "en";
  const maskPii = Boolean(data.maskPii);
  const highlightState = (data.highlightState as HighlightState) || "normal";
  const palette = NODE_PALETTE[gnode.node_type] ?? NODE_PALETTE.Person;
  const Icon = palette.icon;
  const roleLabel = getPlainNodeRole(gnode.node_type, lang);
  const prefixes = getNodeBadgePrefixes(lang);
  const displayName = cleanEntityDisplayName(
    lang === "bn" ? gnode.label_bn || gnode.label_en : gnode.label_en || gnode.label_bn
  );

  return (
    <div
      className={`w-[228px] cursor-grab active:cursor-grabbing rounded-2xl border-2 bg-white shadow-sm transition-shadow duration-150 select-none ${
        highlightState === "dimmed"
          ? "opacity-25"
          : highlightState === "focused"
          ? "border-[#13245F] ring-4 ring-[#D99B26]/70 shadow-lg"
          : selected
          ? "border-[#13245F] ring-4 ring-[#F3D89B]/60 shadow-md"
          : `${palette.border} hover:shadow-md hover:border-slate-800`
      }`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!h-3 !w-3 !border-2 !border-white !bg-[#059669]"
      />

      <div
        className={`flex items-center justify-between gap-2 rounded-t-[13px] px-3 py-1.5 ${palette.headerBg}`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <Icon className={`h-3.5 w-3.5 shrink-0 ${palette.iconColor}`} />
          <span
            style={{ color: palette.accent }}
            className="text-[11.5px] font-bold tracking-wide wrap-anywhere"
          >
            {roleLabel}
          </span>
        </div>
        <GripHorizontal className="h-3.5 w-3.5 shrink-0 text-[#8691AC]/70" />
      </div>

      <div className="p-3 space-y-1">
        <p className="text-[13.5px] font-bold text-[#0F172A] leading-snug tracking-[-0.01em] wrap-anywhere">
          {displayName}
        </p>

        {gnode.nid_10_digit &&
          gnode.nid_10_digit !== "UNVERIFIED_OCR_MISSING" && (
            <p className="text-[11px] font-medium text-[#475569] tabular-nums wrap-anywhere font-mono">
              NID: {maskIdentifier(gnode.nid_10_digit, maskPii)}
            </p>
          )}
        {gnode.company_reg_no && (
          <p className="text-[11px] font-medium text-[#475569] wrap-anywhere font-mono">
            {prefixes.reg}: {gnode.company_reg_no}
          </p>
        )}

        {gnode.award_amount_bdt > 0 && (
          <div className="rounded-lg border border-[#F3D89B] bg-[#FDF8EE] px-2 py-0.5 text-[11px] font-bold text-[#9A670D] tabular-nums wrap-anywhere">
            {formatBdt(gnode.award_amount_bdt, lang)}
          </div>
        )}
        {gnode.vital_status === "DECEASED_VERIFIED" && (
          <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-2 py-0.5 text-[11px] font-bold text-[#991B1B] wrap-anywhere">
            {prefixes.deceased}: {gnode.death_date_bdris}
          </div>
        )}
      </div>

      <Handle
        type="source"
        position={Position.Right}
        className="!h-3 !w-3 !border-2 !border-white !bg-[#D99B26]"
      />
    </div>
  );
}

function ProvenanceFlowEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
  markerEnd,
  selected,
}: EdgeProps) {
  const { getZoom } = useReactFlow();
  const gedge = data?.raw as GraphEdge | undefined;
  const lang = (data?.lang as Language) || "en";
  const highlightState = (data?.highlightState as HighlightState) || "normal";
  const siblingIndex = Number(data?.siblingIndex ?? 0);
  const siblingCount = Number(data?.siblingCount ?? 1);
  const minGraphY = Number(data?.minGraphY ?? Math.min(sourceY, targetY));
  const maxGraphY = Number(data?.maxGraphY ?? Math.max(sourceY, targetY));
  const labelOffset =
    (data?.labelOffset as { dx: number; dy: number } | undefined) || { dx: 0, dy: 0 };
  const onDragLabel = data?.onDragLabel as
    | ((edgeId: string, dx: number, dy: number) => void)
    | undefined;
  const onSelectEdge = data?.onSelectEdge as ((edge: GraphEdge) => void) | undefined;

  const isPayment = gedge?.edge_type === "PAID_TO";
  const isUnverified = gedge?.verification_status === "Unverified link";
  const isSoftClue = Boolean(
    gedge?.is_soft_clue ||
      gedge?.edge_type === "SHARES_ADDRESS_WITH" ||
      gedge?.edge_type === "ASSOCIATED_IN_DOCUMENT"
  );

  const dbStyle = getEdgeDatabaseStyle(gedge, lang);
  const label = getPlainEdgeLabel(
    gedge?.edge_type || "",
    gedge?.verification_status,
    lang
  );

  const isCrossBand = Math.abs(targetY - sourceY) >= 130;
  const isReturnEdge = !isCrossBand && targetX <= sourceX + 20;
  const isLongJump = !isCrossBand && !isReturnEdge && Math.abs(targetX - sourceX) > 480;
  const siblingOffset =
    siblingCount > 1 ? (siblingIndex - (siblingCount - 1) / 2) * 48 : 0;

  let edgePath = "";
  let baseLabelX = (sourceX + targetX) / 2;
  let baseLabelY = (sourceY + targetY) / 2;

  if (isReturnEdge) {
    const arcY = Math.max(maxGraphY + 82, Math.max(sourceY, targetY) + 82) + siblingOffset;
    edgePath = `M ${sourceX} ${sourceY} C ${sourceX + 20} ${arcY}, ${targetX - 20} ${arcY}, ${targetX} ${targetY}`;
    baseLabelX = (sourceX + targetX) / 2;
    baseLabelY = arcY * 0.72 + ((sourceY + targetY) / 2) * 0.28 - 4;
  } else if (isLongJump) {
    const liftY = Math.min(minGraphY - 88, Math.min(sourceY, targetY) - 88) + siblingOffset;
    edgePath = `M ${sourceX} ${sourceY} C ${sourceX + 50} ${liftY}, ${targetX - 50} ${liftY}, ${targetX} ${targetY}`;
    baseLabelX = (sourceX + targetX) / 2;
    baseLabelY = liftY * 0.72 + ((sourceY + targetY) / 2) * 0.28;
  } else if (isCrossBand) {
    const midY = (sourceY + targetY) / 2 + siblingOffset * 0.45;
    const midX = (sourceX + targetX) / 2;
    const pullX = sourceX <= targetX ? 55 : 75;
    edgePath = `M ${sourceX} ${sourceY} C ${sourceX + pullX} ${midY}, ${targetX - pullX} ${midY}, ${targetX} ${targetY}`;
    baseLabelX = midX;
    // Keep cross-band labels slightly closer to the upper node so they never collide with horizontal flow labels below
    const upperY = Math.min(sourceY, targetY);
    const lowerY = Math.max(sourceY, targetY);
    baseLabelY = upperY + (lowerY - upperY) * 0.36 + siblingOffset * 0.45;
  } else if (siblingCount > 1) {
    const midX = (sourceX + targetX) / 2;
    const ctrlY = (sourceY + targetY) / 2 + siblingOffset * 1.3;
    edgePath = `M ${sourceX} ${sourceY} Q ${midX} ${ctrlY} ${targetX} ${targetY}`;
    baseLabelX = midX;
    baseLabelY = ((sourceY + targetY) / 2 + ctrlY) / 2;
  } else {
    const [bPath, bx, by] = getBezierPath({
      sourceX,
      sourceY,
      sourcePosition,
      targetX,
      targetY,
      targetPosition,
    });
    edgePath = bPath;
    baseLabelX = bx;
    baseLabelY = by;
  }

  // Automatic Collision Avoidance with Source and Target Node Cards:
  // Card dimensions: width = 228px, height = ~88px.
  const pillHalfW = 68;
  const pillHalfH = 20;

  let safeX = baseLabelX + labelOffset.dx;
  let safeY = baseLabelY + labelOffset.dy;

  // If investigator has not manually dragged this specific pill, apply smart collision avoidance
  if (Math.abs(labelOffset.dx) < 2 && Math.abs(labelOffset.dy) < 2) {
    // Target card boundary
    const tgtLeft = targetPosition === Position.Left ? targetX : targetX - 228;
    const tgtRight = targetPosition === Position.Left ? targetX + 228 : targetX;
    const tgtTop = targetY - 48;
    const tgtBottom = targetY + 48;

    const collidesTarget =
      safeX + pillHalfW > tgtLeft &&
      safeX - pillHalfW < tgtRight &&
      safeY + pillHalfH > tgtTop &&
      safeY - pillHalfH < tgtBottom;

    if (collidesTarget) {
      if (Math.abs(sourceY - targetY) < 40) {
        safeY = targetY - 56;
      } else if (targetPosition === Position.Left) {
        safeX = tgtLeft - pillHalfW - 12;
      } else {
        safeX = tgtRight + pillHalfW + 12;
      }
    }

    // Source card boundary
    const srcLeft = sourcePosition === Position.Right ? sourceX - 228 : sourceX;
    const srcRight = sourcePosition === Position.Right ? sourceX : sourceX + 228;
    const srcTop = sourceY - 48;
    const srcBottom = sourceY + 48;

    const collidesSource =
      safeX + pillHalfW > srcLeft &&
      safeX - pillHalfW < srcRight &&
      safeY + pillHalfH > srcTop &&
      safeY - pillHalfH < srcBottom;

    if (collidesSource) {
      if (Math.abs(sourceY - targetY) < 40) {
        safeY = srcTop - pillHalfH - 8;
      } else if (sourcePosition === Position.Right) {
        safeX = srcRight + pillHalfW + 12;
      } else {
        safeX = srcLeft - pillHalfW - 12;
      }
    }
  }

  const finalLabelX = safeX;
  const finalLabelY = safeY;

  if (Math.abs(labelOffset.dx) > 1 || Math.abs(labelOffset.dy) > 1) {
    const ctrlX = 2 * finalLabelX - 0.5 * (sourceX + targetX);
    const ctrlY = 2 * finalLabelY - 0.5 * (sourceY + targetY);
    edgePath = `M ${sourceX} ${sourceY} Q ${ctrlX} ${ctrlY} ${targetX} ${targetY}`;
  }

  const strokeColor = selected
    ? "#13245F"
    : highlightState === "focused"
    ? isPayment
      ? "#B91C1C"
      : "#13245F"
    : isUnverified
    ? "#C68B1C"
    : isSoftClue
    ? "#8691AC"
    : isPayment
    ? "#B91C1C"
    : dbStyle.accentHex;

  const strokeDash = isUnverified ? "6 4" : isSoftClue ? "3 4" : undefined;

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        style={{
          stroke: strokeColor,
          strokeWidth:
            selected || highlightState === "focused"
              ? 3.4
              : isPayment
              ? 2.4
              : 1.9,
          strokeDasharray: strokeDash,
          opacity: highlightState === "dimmed" ? 0.16 : 1,
          transition: "opacity 180ms ease, stroke-width 180ms ease",
        }}
        className={isPayment && !isUnverified && highlightState !== "dimmed" ? "nexus-edge-pulse" : ""}
      />
      <EdgeLabelRenderer>
        <div
          style={{
            position: "absolute",
            transform: `translate(-50%, -50%) translate(${finalLabelX}px,${finalLabelY}px)`,
            pointerEvents: "all",
            zIndex: selected || highlightState === "focused" ? 30 : 12,
            opacity: highlightState === "dimmed" ? 0.2 : 1,
          }}
          onPointerDown={(evt) => {
            evt.stopPropagation();
            const startX = evt.clientX;
            const startY = evt.clientY;
            const baseDx = labelOffset.dx;
            const baseDy = labelOffset.dy;
            const zoom = Math.max(0.18, getZoom());
            let moved = false;

            const onMove = (moveEvt: PointerEvent) => {
              const sdx = moveEvt.clientX - startX;
              const sdy = moveEvt.clientY - startY;
              if (Math.hypot(sdx, sdy) > 4) {
                moved = true;
              }
              if (moved && onDragLabel) {
                onDragLabel(id, baseDx + sdx / zoom, baseDy + sdy / zoom);
              }
            };

            const onUp = () => {
              window.removeEventListener("pointermove", onMove);
              window.removeEventListener("pointerup", onUp);
              if (!moved && gedge && onSelectEdge) {
                onSelectEdge(gedge);
              }
            };

            window.addEventListener("pointermove", onMove);
            window.addEventListener("pointerup", onUp);
          }}
          title={
            lang === "bn"
              ? "টেনে সরান বা ক্লিক করে তথ্যসূত্র দেখুন"
              : "Drag pill to reposition • Click to inspect registry source"
          }
          className={`nopan select-none cursor-grab active:cursor-grabbing rounded-xl border bg-white/95 px-2.5 py-1 shadow-sm transition-shadow max-w-[144px] text-center backdrop-blur-xs ${
            highlightState === "focused"
              ? "border-[#13245F] ring-2 ring-[#D99B26]"
              : selected
              ? "border-[#13245F] ring-2 ring-[#F3D89B]"
              : isUnverified
              ? "border-[#E8C478] bg-[#FDF8EE]/95"
              : isSoftClue
              ? "border-[#CBD4E8] bg-[#E8EDF8]/95"
              : isPayment
              ? "border-[#FECACA]"
              : "border-[#DCE3F1] hover:border-[#D99B26]"
          }`}
        >
          <div
            className={`text-[11px] font-bold leading-snug wrap-anywhere ${
              isUnverified
                ? "text-[#9A670D]"
                : isSoftClue
                ? "text-[#4A5578]"
                : isPayment
                ? "text-[#B91C1C]"
                : "text-[#0F1A3A]"
            }`}
          >
            {label}
          </div>
          {gedge?.amount_bdt ? (
            <div className="mt-0.5 text-[11px] font-bold text-[#0F1A3A] tabular-nums">
              {formatBdt(gedge.amount_bdt, lang)}
            </div>
          ) : null}
        </div>
      </EdgeLabelRenderer>
    </>
  );
}

const nodeTypes = { vibrantEntity: VibrantEntityNode };
const edgeTypes = { provenanceEdge: ProvenanceFlowEdge };

function FitViewHelper({
  triggerKey,
  disabled,
  bounds,
}: {
  triggerKey: string;
  disabled: boolean;
  bounds?: { x: number; y: number; width: number; height: number } | null;
}) {
  const { fitView, fitBounds } = useReactFlow();
  useEffect(() => {
    if (disabled) return;
    let timerId = 0;
    let rafId = 0;

    const runFit = (delayMs: number, durationMs: number) => {
      if (timerId) window.clearTimeout(timerId);
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        timerId = window.setTimeout(() => {
          const rfEl = document.querySelector("#nexusproof-er-diagram-container .react-flow") as HTMLElement | null;
          if (!rfEl || rfEl.clientWidth < 50 || rfEl.clientHeight < 50) return;
          const isNarrow = typeof window !== "undefined" && window.innerWidth < 640;
          if (
            bounds &&
            Number.isFinite(bounds.x) &&
            Number.isFinite(bounds.y) &&
            bounds.width > 0 &&
            bounds.height > 0
          ) {
            fitBounds(bounds, {
              padding: isNarrow ? 0.14 : 0.08,
              duration: durationMs,
            });
          } else {
            fitView({
              padding: isNarrow ? 0.28 : 0.22,
              duration: durationMs,
              maxZoom: 1.0,
            });
          }
        }, delayMs);
      });
    };

    runFit(120, 240);

    const onResize = () => runFit(140, 180);
    window.addEventListener("resize", onResize);

    return () => {
      window.removeEventListener("resize", onResize);
      if (rafId) window.cancelAnimationFrame(rafId);
      if (timerId) window.clearTimeout(timerId);
    };
  }, [fitView, fitBounds, bounds, triggerKey, disabled]);
  return null;
}

function FocusZoomController({
  activeFilter,
  focusNodeIds,
  bounds,
}: {
  activeFilter: LegendFilterKey | null;
  focusNodeIds: string[];
  bounds?: { x: number; y: number; width: number; height: number } | null;
}) {
  const { fitView, fitBounds } = useReactFlow();
  const prevFilterRef = useRef<LegendFilterKey | null>(null);

  useEffect(() => {
    const hasCanvas = () => {
      const rfEl = document.querySelector("#nexusproof-er-diagram-container .react-flow") as HTMLElement | null;
      return Boolean(rfEl && rfEl.clientWidth >= 50 && rfEl.clientHeight >= 50);
    };

    if (activeFilter && focusNodeIds.length > 0) {
      const id = window.setTimeout(() => {
        if (!hasCanvas()) return;
        fitView({
          nodes: focusNodeIds.map((nid) => ({ id: nid })),
          padding: 0.22,
          duration: 480,
          maxZoom: 1.35,
        });
      }, 45);
      prevFilterRef.current = activeFilter;
      return () => window.clearTimeout(id);
    }

    if (prevFilterRef.current !== null && activeFilter === null) {
      const id = window.setTimeout(() => {
        if (!hasCanvas()) return;
        if (bounds && bounds.width > 0 && bounds.height > 0) {
          fitBounds(bounds, { padding: 0.08, duration: 360 });
        } else {
          fitView({ padding: 0.12, duration: 360, maxZoom: 1.15 });
        }
      }, 45);
      prevFilterRef.current = null;
      return () => window.clearTimeout(id);
    }

    prevFilterRef.current = activeFilter;
    return undefined;
  }, [activeFilter, focusNodeIds, fitView, fitBounds, bounds]);

  return null;
}

function layoutReadableMap(
  nodes: GraphNode[],
  edges: GraphEdge[]
): { positions: Record<string, { x: number; y: number }>; minY: number; maxY: number } {
  const mainRankMap: Record<string, number> = {
    GovernmentAgency: 0,
    Official: 1,
    Contract: 2,
    Collateral: 2,
    Company: 3,
    Party: 3,
    Lender: 3,
  };

  const flowEdges = edges
    .filter((e) => e.edge_type === "PAID_TO" || e.edge_type === "SUBCONTRACTED_TO")
    .sort((a, b) =>
      `${a.source_node}::${a.target_node}::${a.edge_id}`.localeCompare(
        `${b.source_node}::${b.target_node}::${b.edge_id}`
      )
    );
  const companyIds = nodes
    .filter((n) => n.node_type === "Company" || n.node_type === "Party")
    .map((n) => n.node_id)
    .sort((a, b) => a.localeCompare(b));
  const companySet = new Set(companyIds);
  const companyFlowEdges = flowEdges.filter(
    (e) => companySet.has(e.source_node) && companySet.has(e.target_node)
  );
  const companyColOverride: Record<string, number> = {};

  // Only spread companies horizontally across columns when connected in a real payment/subcontract chain.
  // Unchained companies stay stacked vertically in compact columns instead of stringing horizontally.
  if (companyFlowEdges.length >= 1) {
    const chainedSet = new Set<string>();
    for (const fe of companyFlowEdges) {
      chainedSet.add(fe.source_node);
      chainedSet.add(fe.target_node);
    }
    const sortedChained = Array.from(chainedSet).sort((a, b) => a.localeCompare(b));
    const orderedChained: string[] = [];
    const startComp =
      sortedChained.find((cid) =>
        edges.some((e) => e.edge_type === "TENDER_AWARDED_TO" && e.target_node === cid)
      ) || sortedChained[0];

    const queue = startComp ? [startComp] : [];
    while (queue.length > 0) {
      const curr = queue.shift()!;
      if (orderedChained.includes(curr)) continue;
      orderedChained.push(curr);
      for (const fe of companyFlowEdges) {
        if (fe.source_node === curr && !orderedChained.includes(fe.target_node)) {
          queue.push(fe.target_node);
        }
      }
    }
    for (const cid of sortedChained) {
      if (!orderedChained.includes(cid)) orderedChained.push(cid);
    }
    orderedChained.forEach((cid, i) => {
      companyColOverride[cid] = 3 + Math.min(i, 2);
    });
  }

  const unchainedCompanies = companyIds.filter((cid) => companyColOverride[cid] === undefined);
  unchainedCompanies.forEach((cid, idx) => {
    if (unchainedCompanies.length >= 2 && unchainedCompanies.length <= 4 && companyFlowEdges.length === 0) {
      // Spread small groups of unchained companies/parties horizontally so footprint links form a clean triangle/fan
      companyColOverride[cid] = 3 + idx;
    } else {
      companyColOverride[cid] = 3 + Math.min(1, Math.floor(idx / 3));
    }
  });

  const mainColumns: Record<number, GraphNode[]> = {};
  const upperFootprintNodes: GraphNode[] = [];
  const secondaryNodes: GraphNode[] = [];

  const sortedNodes = [...nodes].sort((a, b) => a.node_id.localeCompare(b.node_id));
  for (const n of sortedNodes) {
    if (n.node_type === "BidAttribute") {
      upperFootprintNodes.push(n);
    } else if (n.node_type === "Person" || n.node_type === "Address") {
      secondaryNodes.push(n);
    } else {
      let col = companyColOverride[n.node_id] ?? mainRankMap[n.node_type] ?? 2;
      if (col <= 2 && mainColumns[col] && mainColumns[col].length >= 3) {
        col = col;
      }
      if (!mainColumns[col]) mainColumns[col] = [];
      mainColumns[col].push(n);
    }
  }

  const positions: Record<string, { x: number; y: number }> = {};
  const colKeys = Object.keys(mainColumns)
    .map(Number)
    .sort((a, b) => a - b);

  const nodeVisualCol: Record<string, number> = {};
  const maxMainRows = Math.max(1, ...colKeys.map((k) => mainColumns[k].length));
  const colGap = 380;
  const rowGap = 160;
  const upperBandOffset = upperFootprintNodes.length > 0 ? 215 : 0;
  let minY = 100 + upperBandOffset;
  let maxY = 180 + upperBandOffset;

  colKeys.forEach((colKey, visualCol) => {
    const group = [...mainColumns[colKey]].sort((a, b) => a.node_id.localeCompare(b.node_id));
    const colHeightOffset = ((maxMainRows - group.length) * rowGap) / 2;
    group.forEach((n, rowIdx) => {
      const cycleArchOffset =
        companyFlowEdges.length >= 2 &&
        companyColOverride[n.node_id] !== undefined &&
        group.length === 1
          ? visualCol % 2 === 0
            ? 0
            : -42
          : 0;
      const y = Math.max(
        60 + upperBandOffset,
        colHeightOffset + rowIdx * rowGap + 70 + upperBandOffset + cycleArchOffset
      );
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y + 120);
      nodeVisualCol[n.node_id] = visualCol;
      positions[n.node_id] = {
        x: visualCol * colGap + 30,
        y,
      };
    });
  });

  // Place BidAttribute (e.g. shared IP/device) cleanly above the connected companies, centered horizontally
  if (upperFootprintNodes.length > 0) {
    const totalSpan = Math.max(0, colKeys.length - 1) * colGap;
    upperFootprintNodes.forEach((n, idx) => {
      const neighborCols = edges
        .filter((e) => e.source_node === n.node_id || e.target_node === n.node_id)
        .map((e) => nodeVisualCol[e.source_node === n.node_id ? e.target_node : e.source_node])
        .filter((c): c is number => c !== undefined);

      const avgCol =
        neighborCols.length > 0
          ? neighborCols.reduce((sum, c) => sum + c, 0) / neighborCols.length
          : Math.max(0, colKeys.length - 1) / 2;

      const x =
        upperFootprintNodes.length === 1
          ? Math.max(30, avgCol * colGap + 30)
          : Math.max(30, totalSpan / 2 + (idx - (upperFootprintNodes.length - 1) / 2) * 280 + 30);
      const y = 32;
      minY = Math.min(minY, y);
      positions[n.node_id] = { x, y };
    });
  }

  // Clean Lower Band for Person / Address nodes placed horizontally side-by-side so lines never cross stacked cards
  const lowerStartY = (colKeys.length > 0 ? maxY : 80) + (companyFlowEdges.length >= 2 ? 155 : 115);
  const lowerColBuckets: Record<number, GraphNode[]> = {};

  for (const n of secondaryNodes) {
    const neighborIds = edges
      .filter((e) => e.source_node === n.node_id || e.target_node === n.node_id)
      .map((e) => (e.source_node === n.node_id ? e.target_node : e.source_node));

    const matchedVisualCol = neighborIds
      .map((nid) => nodeVisualCol[nid])
      .find((vc) => vc !== undefined);

    const bucketCol =
      matchedVisualCol !== undefined
        ? matchedVisualCol
        : n.node_type === "Address"
        ? Math.max(1, Math.min(2, colKeys.length - 1))
        : 0;

    if (!lowerColBuckets[bucketCol]) lowerColBuckets[bucketCol] = [];
    lowerColBuckets[bucketCol].push(n);
  }

  Object.keys(lowerColBuckets)
    .map(Number)
    .sort((a, b) => a - b)
    .forEach((visualCol) => {
      const group = [...lowerColBuckets[visualCol]].sort((a, b) => a.node_id.localeCompare(b.node_id));
      const perRow = Math.min(group.length, 3);
      group.forEach((n, rowIdx) => {
        const subRow = Math.floor(rowIdx / 3);
        const subCol = rowIdx % 3;
        const y = lowerStartY + subRow * rowGap;
        const xSpreadOffset = (subCol - (perRow - 1) / 2) * 255;
        const x = Math.max(
          30,
          visualCol * colGap + 30 + xSpreadOffset + (n.node_type === "Address" ? 60 : 0)
        );
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y + 120);
        positions[n.node_id] = { x, y };
      });
    });

  return { positions, minY, maxY };
}

export function KnowledgeGraphCanvas({
  graph,
  selectedCaseId,
  lang = "en",
  maskPii = true,
}: KnowledgeGraphCanvasProps) {
  const [viewMode, setViewMode] = useState<"graph" | "linear">("graph");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hasDraggedNodes, setHasDraggedNodes] = useState(false);
  const [edgeLabelOffsets, setEdgeLabelOffsets] = useState<
    Record<string, { dx: number; dy: number }>
  >({});
  const [activeLegendFilter, setActiveLegendFilter] = useState<LegendFilterKey | null>(
    null
  );
  const [activeLens, setActiveLens] = useState<GraphLens>("all");
  const [fitNonce, setFitNonce] = useState(0);
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [selectedEdge, setSelectedEdge] = useState<GraphEdge | null>(null);

  const userPositionsRef = useRef<Record<string, { x: number; y: number }>>({});

  // Prioritize connected nodes so relationship hubs are always included within cap=14
  const limitedNodes = useMemo(() => {
    const rawNodes = graph?.nodes || [];
    const rawEdges = graph?.edges || [];
    const deg = new Map<string, number>();
    for (const e of rawEdges) {
      deg.set(e.source_node, (deg.get(e.source_node) || 0) + 1);
      deg.set(e.target_node, (deg.get(e.target_node) || 0) + 1);
    }
    const prioritized = [...rawNodes].sort((a, b) => {
      const da = deg.get(a.node_id) || 0;
      const db = deg.get(b.node_id) || 0;
      if ((da > 0 ? 0 : 1) !== (db > 0 ? 0 : 1)) {
        return da > 0 ? -1 : 1;
      }
      if (db !== da) return db - da;
      return a.node_id.localeCompare(b.node_id);
    });
    return prioritized.slice(0, 14);
  }, [graph]);

  const allowedNodeSet = useMemo(
    () => new Set(limitedNodes.map((n) => n.node_id)),
    [limitedNodes]
  );

  // Ensure zero disconnected islands on the canvas (even for older cached History runs)
  const limitedEdges = useMemo(() => {
    const baseEdges = (graph?.edges || []).filter(
      (e) => allowedNodeSet.has(e.source_node) && allowedNodeSet.has(e.target_node)
    );
    if (limitedNodes.length <= 1) return baseEdges;

    const deg = new Map<string, number>();
    for (const n of limitedNodes) deg.set(n.node_id, 0);
    for (const e of baseEdges) {
      deg.set(e.source_node, (deg.get(e.source_node) || 0) + 1);
      deg.set(e.target_node, (deg.get(e.target_node) || 0) + 1);
    }
    const isolated = limitedNodes.filter((n) => (deg.get(n.node_id) || 0) === 0);
    if (isolated.length === 0) return baseEdges;

    const focalHub =
      [...limitedNodes].sort((a, b) => {
        const score = (n: GraphNode) =>
          n.node_type === "Contract" ? 0 : n.node_type === "GovernmentAgency" ? 1 : 2;
        const sa = score(a);
        const sb = score(b);
        if (sa !== sb) return sa - sb;
        const dDiff = (deg.get(b.node_id) || 0) - (deg.get(a.node_id) || 0);
        if (dDiff !== 0) return dDiff;
        return a.node_id.localeCompare(b.node_id);
      })[0];

    const synthetic: GraphEdge[] = isolated
      .filter((n) => n.node_id !== focalHub.node_id)
      .map((iso, idx) => {
        const isUpstream =
          iso.node_type === "GovernmentAgency" || iso.node_type === "Official";
        const excerpt =
          "Co-extracted in this document alongside the focal record; independent registry verification required.";
        return {
          edge_id: `SYN-CTX-${selectedCaseId}-${idx + 1}`,
          edge_type: "ASSOCIATED_IN_DOCUMENT",
          source_node: isUpstream ? iso.node_id : focalHub.node_id,
          target_node: isUpstream ? focalHub.node_id : iso.node_id,
          effective_date: "",
          effective_date_range: "",
          source_authority: "Document Contextual Link",
          document_reference: `${selectedCaseId}#page=1`,
          source_excerpt: excerpt,
          extraction_method_raw: "document_cooccurrence_link",
          human_reviewer_verified: false,
          data_classification: "synthetic",
          verification_status: "Unverified link" as const,
          db_code: "BPPA_EGP",
          database_badge: "Document Context",
          database_badge_bn: "নথির প্রাসঙ্গিক সংযোগ",
          is_soft_clue: true,
          metadata: {
            source_document: `${selectedCaseId}#page=1`,
            page_or_record_id: `${selectedCaseId}#page=1`,
            effective_date_range: "",
            text_excerpt: excerpt,
            extraction_method: "model_extracted" as const,
            verification_status: "unverified" as const,
            formal_status: "Unverified link" as const,
            data_classification: "synthetic" as const,
          },
        };
      });

    const sortedBaseEdges = [...baseEdges, ...synthetic].sort((a, b) =>
      `${a.edge_type}::${a.source_node}::${a.target_node}::${a.edge_id}`.localeCompare(
        `${b.edge_type}::${b.source_node}::${b.target_node}::${b.edge_id}`
      )
    );
    return sortedBaseEdges;
  }, [graph, limitedNodes, allowedNodeSet, selectedCaseId]);

  const topologyKey = useMemo(
    () =>
      `${selectedCaseId}|${limitedNodes.map((n) => n.node_id).join(",")}|${limitedEdges
        .map((e) => e.edge_id)
        .join(",")}`,
    [selectedCaseId, limitedNodes, limitedEdges]
  );

  const prevTopologyRef = useRef<string>("");

  const legendMatches = useMemo(() => {
    const empty = () => ({ nodeIds: new Set<string>(), edgeIds: new Set<string>() });
    const map: Record<LegendFilterKey, { nodeIds: Set<string>; edgeIds: Set<string> }> = {
      Official: empty(),
      Company: empty(),
      Person: empty(),
      Contract: empty(),
      PaymentFlow: empty(),
      Unverified: empty(),
      SoftClue: empty(),
    };

    for (const n of limitedNodes) {
      if (n.node_type === "Official") map.Official.nodeIds.add(n.node_id);
      if (n.node_type === "Company" || n.node_type === "Party" || n.node_type === "Lender") {
        map.Company.nodeIds.add(n.node_id);
      }
      if (n.node_type === "Person") map.Person.nodeIds.add(n.node_id);
      if (
        n.node_type === "Contract" ||
        n.node_type === "GovernmentAgency" ||
        n.node_type === "Collateral"
      ) {
        map.Contract.nodeIds.add(n.node_id);
      }
      if (n.verification_status === "Unverified link") {
        map.Unverified.nodeIds.add(n.node_id);
      }
    }

    for (const e of limitedEdges) {
      const isSoft = Boolean(
        e.is_soft_clue ||
          e.edge_type === "SHARES_ADDRESS_WITH" ||
          e.edge_type === "ASSOCIATED_IN_DOCUMENT"
      );
      if (e.edge_type === "PAID_TO") {
        map.PaymentFlow.edgeIds.add(e.edge_id);
        map.PaymentFlow.nodeIds.add(e.source_node);
        map.PaymentFlow.nodeIds.add(e.target_node);
      }
      if (e.verification_status === "Unverified link") {
        map.Unverified.edgeIds.add(e.edge_id);
        map.Unverified.nodeIds.add(e.source_node);
        map.Unverified.nodeIds.add(e.target_node);
      }
      if (isSoft) {
        map.SoftClue.edgeIds.add(e.edge_id);
        map.SoftClue.nodeIds.add(e.source_node);
        map.SoftClue.nodeIds.add(e.target_node);
      }
    }
    return map;
  }, [limitedNodes, limitedEdges]);

  const lensMatches = useMemo(() => {
    const empty = () => ({ nodeIds: new Set<string>(), edgeIds: new Set<string>() });
    const map: Record<Exclude<GraphLens, "all">, { nodeIds: Set<string>; edgeIds: Set<string> }> = {
      money_loops: empty(),
      ubo_kinship: empty(),
      footprint_ip: empty(),
    };
    for (const n of limitedNodes) {
      if (n.node_type === "Address" || n.node_type === "BidAttribute") {
        map.footprint_ip.nodeIds.add(n.node_id);
      }
    }
    for (const e of limitedEdges) {
      if (
        e.edge_type === "PAID_TO" ||
        e.edge_type === "TENDER_AWARDED_TO" ||
        e.edge_type === "SUBCONTRACTED_TO"
      ) {
        map.money_loops.edgeIds.add(e.edge_id);
        map.money_loops.nodeIds.add(e.source_node);
        map.money_loops.nodeIds.add(e.target_node);
      }
      if (
        e.edge_type === "OWNS" ||
        e.edge_type === "CONTROLS" ||
        e.edge_type === "DIRECTOR_OF" ||
        e.edge_type === "DECLARED_RELATION" ||
        e.edge_type === "OFFICIAL_PARTICIPATED_IN_DECISION"
      ) {
        map.ubo_kinship.edgeIds.add(e.edge_id);
        map.ubo_kinship.nodeIds.add(e.source_node);
        map.ubo_kinship.nodeIds.add(e.target_node);
      }
      if (
        e.is_soft_clue ||
        e.edge_type === "SHARES_ADDRESS_WITH" ||
        e.edge_type === "ASSOCIATED_IN_DOCUMENT" ||
        /ADDRESS|IP_ADDRESS|SHARED_IP|DEVICE|FOOTPRINT|BID_ATTRIBUTE/.test(e.edge_type)
      ) {
        map.footprint_ip.edgeIds.add(e.edge_id);
        map.footprint_ip.nodeIds.add(e.source_node);
        map.footprint_ip.nodeIds.add(e.target_node);
      }
    }
    return map;
  }, [limitedNodes, limitedEdges]);

  const activeFocusNodeIdsArray = useMemo(() => {
    if (activeLens !== "all") {
      return Array.from(lensMatches[activeLens].nodeIds);
    }
    if (!activeLegendFilter) return [];
    return Array.from(legendMatches[activeLegendFilter].nodeIds);
  }, [activeLens, lensMatches, activeLegendFilter, legendMatches]);

  const handleEdgeLabelDrag = useCallback((edgeId: string, dx: number, dy: number) => {
    setHasDraggedNodes(true);
    setEdgeLabelOffsets((prev) => ({
      ...prev,
      [edgeId]: { dx, dy },
    }));
  }, []);

  const handleSelectEdgeDirect = useCallback((ed: GraphEdge) => {
    setSelectedNode(null);
    setSelectedEdge(ed);
  }, []);

  const computedGraph = useMemo(() => {
    const { positions, minY, maxY } = layoutReadableMap(limitedNodes, limitedEdges);
    const activeMatch =
      activeLens !== "all"
        ? lensMatches[activeLens]
        : activeLegendFilter
        ? legendMatches[activeLegendFilter]
        : null;

    const fNodes: Node[] = limitedNodes.map((n) => {
      const highlightState: HighlightState = activeMatch
        ? activeMatch.nodeIds.has(n.node_id)
          ? "focused"
          : "dimmed"
        : "normal";
      return {
        id: n.node_id,
        type: "vibrantEntity",
        position: positions[n.node_id] || { x: 30, y: 85 },
        data: { raw: n, lang, maskPii, highlightState },
      };
    });

    const pairCounts = new Map<string, number>();
    const pairSeen = new Map<string, number>();
    for (const e of limitedEdges) {
      const k = [e.source_node, e.target_node].sort().join("::");
      pairCounts.set(k, (pairCounts.get(k) || 0) + 1);
    }

    const fEdges: Edge[] = limitedEdges.map((e) => {
      const k = [e.source_node, e.target_node].sort().join("::");
      const idx = pairSeen.get(k) || 0;
      pairSeen.set(k, idx + 1);
      const count = pairCounts.get(k) || 1;
      const isUnverified = e.verification_status === "Unverified link";
      const isSoft = Boolean(
        e.is_soft_clue ||
          e.edge_type === "SHARES_ADDRESS_WITH" ||
          e.edge_type === "ASSOCIATED_IN_DOCUMENT"
      );

      const highlightState: HighlightState = activeMatch
        ? activeMatch.edgeIds.has(e.edge_id) ||
          (activeMatch.nodeIds.has(e.source_node) &&
            activeMatch.nodeIds.has(e.target_node) &&
            (activeLegendFilter === "Official" ||
              activeLegendFilter === "Company" ||
              activeLegendFilter === "Person" ||
              activeLegendFilter === "Contract"))
          ? "focused"
          : "dimmed"
        : "normal";

      return {
        id: e.edge_id,
        source: e.source_node,
        target: e.target_node,
        type: "provenanceEdge",
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: isUnverified
            ? "#C68B1C"
            : isSoft
            ? "#8691AC"
            : e.edge_type === "PAID_TO"
            ? "#B91C1C"
            : "#059669",
        },
        data: {
          raw: e,
          lang,
          siblingIndex: idx,
          siblingCount: count,
          minGraphY: minY,
          maxGraphY: maxY,
          highlightState,
          labelOffset: edgeLabelOffsets[e.edge_id] || { dx: 0, dy: 0 },
          onDragLabel: handleEdgeLabelDrag,
          onSelectEdge: handleSelectEdgeDirect,
        },
      };
    });

    const hasReturnArc = fEdges.some((fe) => {
      const srcPos = positions[fe.source];
      const tgtPos = positions[fe.target];
      if (!srcPos || !tgtPos) return false;
      const isCross = Math.abs(tgtPos.y - srcPos.y) >= 130;
      return !isCross && tgtPos.x <= srcPos.x + 20;
    });

    const xs = fNodes.map((fn) => fn.position.x);
    const ys = fNodes.map((fn) => fn.position.y);
    const minX = xs.length ? Math.min(...xs) - 24 : 0;
    const maxX = xs.length ? Math.max(...xs) + 252 : 600;
    const topY = ys.length ? Math.min(...ys) - 68 : 0;
    const bottomY = ys.length ? Math.max(...ys) + (hasReturnArc ? 200 : 120) : 400;

    return {
      flowNodes: fNodes,
      flowEdges: fEdges,
      bounds: { x: minX, y: topY, width: maxX - minX, height: bottomY - topY },
    };
  }, [
    limitedNodes,
    limitedEdges,
    lang,
    maskPii,
    activeLens,
    lensMatches,
    activeLegendFilter,
    legendMatches,
    edgeLabelOffsets,
    handleEdgeLabelDrag,
    handleSelectEdgeDirect,
  ]);

  const [nodes, setNodes, onNodesChange] = useNodesState<Node>(computedGraph.flowNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(computedGraph.flowEdges);

  useEffect(() => {
    const isNewTopology = prevTopologyRef.current !== topologyKey;
    prevTopologyRef.current = topologyKey;

    if (isNewTopology) {
      userPositionsRef.current = {};
    }

    const id = window.setTimeout(() => {
      if (isNewTopology) {
        setHasDraggedNodes(false);
        setEdgeLabelOffsets({});
        setActiveLegendFilter(null);
        setActiveLens("all");
        setNodes(computedGraph.flowNodes);
      } else {
        setNodes(
          computedGraph.flowNodes.map((fn) => ({
            ...fn,
            position: userPositionsRef.current[fn.id] || fn.position,
          }))
        );
      }
      setEdges(computedGraph.flowEdges);
    }, 0);

    return () => window.clearTimeout(id);
  }, [topologyKey, computedGraph, setNodes, setEdges]);

  useEffect(() => {
    if (!isFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (evt: KeyboardEvent) => {
      if (evt.key === "Escape") {
        setIsFullscreen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isFullscreen]);

  const handleResetLayout = useCallback(() => {
    userPositionsRef.current = {};
    setEdgeLabelOffsets({});
    setHasDraggedNodes(false);
    setActiveLegendFilter(null);
    setActiveLens("all");
    setNodes(computedGraph.flowNodes);
    setFitNonce((n) => n + 1);
  }, [computedGraph.flowNodes, setNodes]);

  const handleToggleFullscreen = useCallback(() => {
    setViewMode("graph");
    setIsFullscreen((prev) => !prev);
  }, []);

  const handleLegendClick = useCallback(
    (key: LegendFilterKey) => {
      if (legendMatches[key].nodeIds.size === 0 && legendMatches[key].edgeIds.size === 0) {
        return;
      }
      setViewMode("graph");
      setActiveLens("all");
      setActiveLegendFilter((prev) => (prev === key ? null : key));
    },
    [legendMatches]
  );

  const nodeMap = useMemo(
    () => new Map(limitedNodes.map((n) => [n.node_id, n])),
    [limitedNodes]
  );

  const citation = selectedEdge
    ? formatSourceCitation(selectedEdge.document_reference, lang)
    : null;
  const selectedDbStyle = selectedEdge
    ? getEdgeDatabaseStyle(selectedEdge, lang)
    : null;

  const t = UI_TRANSLATIONS[lang] || UI_TRANSLATIONS.en;
  const legendItems: Array<{
    key: LegendFilterKey;
    label: string;
    count: number;
    idleCls: string;
    activeCls: string;
  }> = [
    {
      key: "Official",
      label: t.erLegendOfficial,
      count: legendMatches.Official.nodeIds.size,
      idleCls: "border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E] hover:border-[#0F766E]",
      activeCls: "border-[#13245F] bg-[#0F766E] text-white ring-2 ring-[#D99B26]",
    },
    {
      key: "Company",
      label: t.erLegendCompany,
      count: legendMatches.Company.nodeIds.size,
      idleCls: "border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9] hover:border-[#6D28D9]",
      activeCls: "border-[#13245F] bg-[#6D28D9] text-white ring-2 ring-[#D99B26]",
    },
    {
      key: "Person",
      label: t.erLegendPerson,
      count: legendMatches.Person.nodeIds.size,
      idleCls: "border-[#A7F3D0] bg-[#ECFDF5] text-[#047857] hover:border-[#047857]",
      activeCls: "border-[#13245F] bg-[#047857] text-white ring-2 ring-[#D99B26]",
    },
    {
      key: "Contract",
      label: t.erLegendContract,
      count: legendMatches.Contract.nodeIds.size,
      idleCls: "border-[#CBD5E1] bg-[#EEF2FA] text-[#1E293B] hover:border-[#13245F]",
      activeCls: "border-[#13245F] bg-[#1E293B] text-white ring-2 ring-[#D99B26]",
    },
    {
      key: "PaymentFlow",
      label: t.erLegendPayment,
      count: legendMatches.PaymentFlow.edgeIds.size,
      idleCls: "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] hover:border-[#B91C1C]",
      activeCls: "border-[#13245F] bg-[#B91C1C] text-white ring-2 ring-[#D99B26]",
    },
    {
      key: "Unverified",
      label: t.erLegendUnverified,
      count: legendMatches.Unverified.edgeIds.size || legendMatches.Unverified.nodeIds.size,
      idleCls: "border-[#F3D89B] bg-[#FDF8EE] text-[#9A670D] hover:border-[#9A670D]",
      activeCls: "border-[#13245F] bg-[#C68B1C] text-white ring-2 ring-[#13245F]",
    },
    {
      key: "SoftClue",
      label: t.erLegendSoftClue,
      count: legendMatches.SoftClue.edgeIds.size,
      idleCls: "border-[#CBD4E8] bg-[#E8EDF8] text-[#4A5578] hover:border-[#0F1A3A]",
      activeCls: "border-[#13245F] bg-[#4A5578] text-white ring-2 ring-[#D99B26]",
    },
  ];

  const canvasContent = (
    <div
      id="nexusproof-er-diagram-container"
      className={
        isFullscreen
          ? "fixed inset-0 z-[9999] w-screen h-screen flex flex-col bg-[#F5F8FE] p-3 sm:p-6 gap-2.5 sm:gap-3 overflow-hidden select-none"
          : "rounded-2xl sm:rounded-3xl border border-[#DCE3F1] bg-white p-4 sm:p-7 shadow-[0_2px_8px_rgba(28,26,23,0.03)] space-y-4 sm:space-y-5 min-w-0"
      }
    >
      <div className="flex flex-wrap items-start justify-between gap-3 sm:gap-4 shrink-0">
        <div className="space-y-1 min-w-0">
          <h3 className="text-base sm:text-lg font-bold text-[#0F1A3A]">
            {t.erTitle}
          </h3>
          <p className="text-xs sm:text-sm text-[#4A5578]">
            {t.erSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <div className="grid grid-cols-2 w-full sm:w-auto sm:inline-flex rounded-xl border border-[#DCE3F1] bg-[#E8EDF8] p-1">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={springSnappy}
              onClick={() => setViewMode("graph")}
              className="relative inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 sm:px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
            >
              {viewMode === "graph" && (
                <motion.span
                  layoutId="graph-view-pill"
                  transition={springSnappy}
                  className="absolute inset-0 rounded-lg bg-[#13245F] shadow-xs"
                />
              )}
              <span
                className={`relative z-10 inline-flex items-center gap-1.5 ${
                  viewMode === "graph" ? "text-white" : "text-[#4A5578] hover:text-[#0F1A3A]"
                }`}
              >
                <AnimatedIcon variant="lift" ambient={viewMode === "graph" ? "pulse" : "none"}>
                  <GitBranch className="h-3.5 w-3.5" />
                </AnimatedIcon>
                <span>{t.erMapView}</span>
              </span>
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={springSnappy}
              onClick={() => setViewMode("linear")}
              className="relative inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 sm:px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
            >
              {viewMode === "linear" && (
                <motion.span
                  layoutId="graph-view-pill"
                  transition={springSnappy}
                  className="absolute inset-0 rounded-lg bg-[#13245F] shadow-xs"
                />
              )}
              <span
                className={`relative z-10 inline-flex items-center gap-1.5 ${
                  viewMode === "linear" ? "text-white" : "text-[#4A5578] hover:text-[#0F1A3A]"
                }`}
              >
                <AnimatedIcon variant="lift" ambient={viewMode === "linear" ? "pulse" : "none"}>
                  <ListTree className="h-3.5 w-3.5" />
                </AnimatedIcon>
                <span>{t.erStepView}</span>
              </span>
            </motion.button>
          </div>

          {(hasDraggedNodes || activeLegendFilter) && viewMode === "graph" && (
            <motion.button
              type="button"
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              whileHover={{ y: -1, scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              transition={springSnappy}
              onClick={handleResetLayout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE3F1] bg-white px-3 py-2 text-xs font-semibold text-[#0F1A3A] hover:border-[#D99B26] cursor-pointer shadow-xs"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#C68B1C]" />
              <span>{t.erResetLayout}</span>
            </motion.button>
          )}

          <motion.button
            type="button"
            whileHover={{ y: -1.5, scale: 1.02 }}
            whileTap={{ scale: 0.96 }}
            transition={springSnappy}
            onClick={handleToggleFullscreen}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold cursor-pointer shadow-xs ${
              isFullscreen
                ? "border-[#13245F] bg-[#13245F] text-white hover:bg-[#0F1A3A]"
                : "border-[#A7F3D0] bg-[#ECFDF5] text-[#047857] hover:border-[#10B981]"
            }`}
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="h-3.5 w-3.5" />
                <span>{t.erExitFullscreen}</span>
              </>
            ) : (
              <>
                <Maximize2 className="h-3.5 w-3.5" />
                <span>{t.erEnterFullscreen}</span>
              </>
            )}
          </motion.button>
        </div>
      </div>

      {/* Smart Graph Lens Switcher (All | Money Loops | UBO & Kinship | Shared IP & Address) */}
      {(() => {
        const u = getUpgradeText(lang);
        const lensOptions: Array<{ id: GraphLens; label: string; count?: number }> = [
          { id: "all", label: u.lensAll },
          { id: "money_loops", label: u.lensMoneyLoops, count: lensMatches.money_loops.edgeIds.size },
          { id: "ubo_kinship", label: u.lensUboKinship, count: lensMatches.ubo_kinship.edgeIds.size },
          { id: "footprint_ip", label: u.lensFootprintIp, count: lensMatches.footprint_ip.edgeIds.size },
        ];
        return (
          <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-[#DCE3F1] bg-[#F5F8FE] px-3 py-2 text-xs shrink-0">
            <span className="font-bold text-[#4A5578] mr-1">{u.lensLabel}</span>
            {lensOptions.map((lo) => {
              const active = activeLens === lo.id;
              const disabled = lo.id !== "all" && (lo.count ?? 0) === 0;
              return (
                <motion.button
                  key={lo.id}
                  type="button"
                  disabled={disabled}
                  whileTap={!disabled ? { scale: 0.96 } : undefined}
                  transition={springSnappy}
                  onClick={() => {
                    setViewMode("graph");
                    setActiveLegendFilter(null);
                    setActiveLens(lo.id);
                  }}
                  className="relative inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {active && (
                    <motion.span
                      layoutId="er-graph-lens-pill"
                      transition={springSnappy}
                      className="absolute inset-0 rounded-xl bg-[#13245F] shadow-xs"
                    />
                  )}
                  <span
                    className={`relative z-10 inline-flex items-center gap-1 ${
                      active ? "text-white" : "text-[#0F1A3A] hover:text-[#9A670D]"
                    }`}
                  >
                    <span>{lo.label}</span>
                    {lo.count !== undefined && (
                      <span className="font-mono text-[10px] opacity-80">({lo.count})</span>
                    )}
                  </span>
                </motion.button>
              );
            })}
          </div>
        );
      })()}

      {/* Click-to-Focus & Zoom Interactive Legend Pills */}
      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-semibold shrink-0">
        {legendItems.map((item) => {
          const isActive = activeLegendFilter === item.key;
          const isDisabled = item.count === 0;
          return (
            <motion.button
              key={item.key}
              type="button"
              disabled={isDisabled}
              whileHover={!isDisabled ? { y: -1, scale: 1.03 } : undefined}
              whileTap={!isDisabled ? { scale: 0.95 } : undefined}
              transition={springSnappy}
              onClick={() => handleLegendClick(item.key)}
              title={
                isDisabled
                  ? t.erLegendEmptyTip
                  : t.erLegendFocusTip
              }
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                isActive ? item.activeCls : item.idleCls
              }`}
            >
              <span>{item.label}</span>
              <span
                className={`rounded-full px-1.5 py-0 text-[10px] font-mono tabular-nums ${
                  isActive ? "bg-white/20 text-white" : "bg-white/80 text-[#0F1A3A]"
                }`}
              >
                {item.count}
              </span>
            </motion.button>
          );
        })}

        {activeLegendFilter && (
          <motion.button
            type="button"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            whileHover={{ y: -1, scale: 1.03 }}
            whileTap={{ scale: 0.95 }}
            transition={springSnappy}
            onClick={() => setActiveLegendFilter(null)}
            className="inline-flex items-center gap-1 rounded-full border border-[#13245F] bg-[#13245F] px-3 py-1 text-xs font-bold text-white cursor-pointer"
          >
            <X className="h-3 w-3" />
            <span>{t.erShowAll}</span>
          </motion.button>
        )}
      </div>

      {viewMode === "graph" ? (
        <div
          dir="ltr"
          className={
            isFullscreen
              ? "flex-1 min-h-0 w-full h-full overflow-hidden rounded-2xl border border-[#CBD4E8] bg-white shadow-sm relative"
              : "h-[360px] sm:h-[460px] lg:h-[520px] w-full overflow-hidden rounded-2xl border border-[#DCE3F1] bg-[#F5F8FE]"
          }
        >
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            nodesDraggable={true}
            nodesConnectable={false}
            elementsSelectable={true}
            minZoom={0.14}
            maxZoom={1.8}
            fitView
            fitViewOptions={{ padding: 0.25, maxZoom: 1.02 }}
            onNodeDragStop={(_evt, node) => {
              userPositionsRef.current[node.id] = node.position;
              setHasDraggedNodes(true);
            }}
            onNodeClick={(_evt, node) => {
              setSelectedEdge(null);
              setSelectedNode((node.data as { raw: GraphNode }).raw);
            }}
            onEdgeClick={(_evt, edge) => {
              setSelectedNode(null);
              const rawEdge = (edge.data as { raw?: GraphEdge })?.raw;
              if (rawEdge) setSelectedEdge(rawEdge);
            }}
          >
            <FitViewHelper
              triggerKey={`${topologyKey}-${isFullscreen ? "fs" : "in"}-${fitNonce}`}
              disabled={activeLegendFilter !== null || activeLens !== "all"}
              bounds={computedGraph.bounds}
            />
            <FocusZoomController
              activeFilter={activeLens !== "all" ? (activeLens as unknown as LegendFilterKey) : activeLegendFilter}
              focusNodeIds={activeFocusNodeIdsArray}
              bounds={computedGraph.bounds}
            />
            <Background color="#CBD4E8" gap={26} size={1} />
            <Panel position="bottom-left" className="!m-2 sm:!m-4">
              <motion.div
                drag
                dragMomentum={false}
                whileDrag={{ scale: 1.03 }}
                className="cursor-grab active:cursor-grabbing scale-90 sm:scale-100 origin-bottom-left"
                title={t.erDragToolbarTip}
              >
                <Controls
                  showInteractive={false}
                  showFitView={false}
                  className="!relative !m-0 !static"
                >
                  <ControlButton
                    onClick={handleToggleFullscreen}
                    title={
                      isFullscreen
                        ? t.erExitFullscreen
                        : t.erEnterFullscreen
                    }
                  >
                    {isFullscreen ? (
                      <Minimize2 className="h-3.5 w-3.5" />
                    ) : (
                      <Maximize2 className="h-3.5 w-3.5" />
                    )}
                  </ControlButton>
                  <ControlButton
                    onClick={handleResetLayout}
                    title={t.erResetLayout}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </ControlButton>
                </Controls>
              </motion.div>
            </Panel>
          </ReactFlow>
        </div>
      ) : (
        <div className="rounded-2xl border border-[#DCE3F1] bg-[#F5F8FE] p-4 sm:p-6 space-y-3">
          {limitedEdges.length === 0 ? (
            <p className="text-sm text-[#4A5578]">
              {t.erStepEmpty}
            </p>
          ) : (
            limitedEdges.map((ed) => {
              const sNode = nodeMap.get(ed.source_node);
              const tNode = nodeMap.get(ed.target_node);
              const sName =
                cleanEntityDisplayName(
                  lang === "bn" ? sNode?.label_bn || sNode?.label_en : sNode?.label_en
                ) || ed.source_node;
              const tName =
                cleanEntityDisplayName(
                  lang === "bn" ? tNode?.label_bn || tNode?.label_en : tNode?.label_en
                ) || ed.target_node;
              const dbS = getEdgeDatabaseStyle(ed, lang);
              return (
                <motion.button
                  key={ed.edge_id}
                  type="button"
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.99 }}
                  onClick={() => {
                    setSelectedNode(null);
                    setSelectedEdge(ed);
                  }}
                  className="w-full text-left rounded-xl border border-[#DCE3F1] bg-white p-4 hover:border-[#D99B26] hover:shadow-xs transition-all cursor-pointer space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      style={{
                        backgroundColor: dbS.softFillHex,
                        color: dbS.textHex,
                        borderColor: dbS.borderHex,
                      }}
                      className="rounded-full border px-2.5 py-0.5 text-xs font-bold"
                    >
                      {dbS.badgeText}
                    </span>
                    <StatusBadge status={ed.verification_status} compact lang={lang} />
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 text-sm font-bold text-[#0F1A3A]">
                    <span>{sName}</span>
                    <span className="inline-flex items-center gap-1 text-[#059669] font-semibold text-xs">
                      <ArrowDown className="h-3.5 w-3.5 sm:-rotate-90" />
                      {getPlainEdgeLabel(ed.edge_type, ed.verification_status, lang)}
                      {ed.amount_bdt ? ` (${formatBdt(ed.amount_bdt, lang)})` : ""}
                    </span>
                    <span>{tName}</span>
                  </div>
                </motion.button>
              );
            })
          )}
        </div>
      )}

      {/* Draggable & Click-to-Inspect Database Provenance Card */}
      <AnimatePresence mode="wait">
        {selectedEdge && citation && selectedDbStyle ? (
          <motion.div
            key={selectedEdge.edge_id}
            drag
            dragMomentum={false}
            whileDrag={{ scale: 1.01 }}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            style={{
              borderColor: selectedDbStyle.borderHex,
              backgroundColor: `${selectedDbStyle.softFillHex}66`,
            }}
            className="cursor-grab active:cursor-grabbing rounded-2xl border-2 p-5 relative z-20"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1.5 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <GripHorizontal className="h-3.5 w-3.5 text-[#8691AC] shrink-0" />
                  <FileCheck2
                    style={{ color: selectedDbStyle.accentHex }}
                    className="h-4 w-4 shrink-0"
                  />
                  <span className="text-sm font-bold text-[#0F1A3A]">
                    {getPlainEdgeLabel(
                      selectedEdge.edge_type,
                      selectedEdge.verification_status,
                      lang
                    )}
                  </span>
                  <span
                    style={{
                      backgroundColor: selectedDbStyle.softFillHex,
                      color: selectedDbStyle.textHex,
                      borderColor: selectedDbStyle.borderHex,
                    }}
                    className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold"
                  >
                    <Database className="h-3 w-3" />
                    {selectedDbStyle.badgeText}
                  </span>
                  <StatusBadge
                    status={selectedEdge.verification_status}
                    compact
                    lang={lang}
                  />
                </div>
                <p className="text-sm text-[#2B3558] wrap-anywhere">
                  <strong>{t.erSourceDoc}</strong>{" "}
                  {citation.documentName} ({citation.pageOrRecord})
                  {selectedEdge.effective_date
                    ? ` | ${t.erDate}: ${selectedEdge.effective_date}`
                    : ""}
                  {selectedEdge.amount_bdt
                    ? ` | ${t.erAmount}: ${formatBdt(selectedEdge.amount_bdt, lang)}`
                    : ""}
                </p>
                {selectedEdge.source_excerpt && (
                  <p className="text-sm text-[#4A5578] wrap-anywhere">
                    <strong>{t.erExcerpt}</strong>{" "}
                    {selectedEdge.source_excerpt}
                  </p>
                )}
              </div>
              <motion.button
                type="button"
                whileHover={{ rotate: 90, scale: 1.08 }}
                whileTap={{ scale: 0.9 }}
                transition={springSnappy}
                onClick={() => setSelectedEdge(null)}
                className="rounded-lg p-1.5 text-[#4A5578] hover:bg-white hover:text-[#B91C1C] cursor-pointer"
                aria-label="Close source details"
              >
                <X className="h-4 w-4" />
              </motion.button>
            </div>
          </motion.div>
        ) : selectedNode ? (
          <motion.div
            key={selectedNode.node_id}
            drag
            dragMomentum={false}
            whileDrag={{ scale: 1.01 }}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="cursor-grab active:cursor-grabbing rounded-2xl border-2 border-[#D99B26]/60 bg-[#FDF8EE]/80 p-5 relative z-20"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <GripHorizontal className="h-3.5 w-3.5 text-[#8691AC] shrink-0" />
                  <span className="text-sm font-bold text-[#0F1A3A] wrap-anywhere">
                    {cleanEntityDisplayName(
                      lang === "bn"
                        ? selectedNode.label_bn || selectedNode.label_en
                        : selectedNode.label_en
                    )}
                  </span>
                  <StatusBadge
                    status={selectedNode.verification_status}
                    compact
                    lang={lang}
                  />
                </div>
                <p className="text-sm text-[#4A5578] wrap-anywhere">
                  <strong>{t.erRole}</strong>{" "}
                  {getPlainNodeRole(selectedNode.node_type, lang)}
                  {selectedNode.nid_10_digit &&
                  selectedNode.nid_10_digit !== "UNVERIFIED_OCR_MISSING"
                    ? ` | NID: ${maskIdentifier(selectedNode.nid_10_digit, maskPii)}`
                    : ""}
                  {selectedNode.company_reg_no
                    ? ` | ${getNodeBadgePrefixes(lang).reg}: ${selectedNode.company_reg_no}`
                    : ""}
                </p>
              </div>
              <motion.button
                type="button"
                whileHover={{ rotate: 90, scale: 1.08 }}
                whileTap={{ scale: 0.9 }}
                transition={springSnappy}
                onClick={() => setSelectedNode(null)}
                className="rounded-lg p-1.5 text-[#4A5578] hover:bg-white hover:text-[#B91C1C] cursor-pointer"
                aria-label="Close entity details"
              >
                <X className="h-4 w-4" />
              </motion.button>
            </div>
          </motion.div>
        ) : (
          <div className="flex items-center gap-2.5 rounded-xl border border-dashed border-[#CBD4E8] bg-[#F5F8FE] px-4 py-3 text-sm text-[#4A5578] shrink-0">
            <AnimatedIcon variant="pulse" ambient="pulse">
              <MousePointerClick className="h-4 w-4 text-[#C68B1C]" />
            </AnimatedIcon>
            <span>
              {t.erHintBar}
            </span>
          </div>
        )}
      </AnimatePresence>
    </div>
  );

  if (isFullscreen && typeof document !== "undefined") {
    return createPortal(canvasContent, document.body);
  }

  return canvasContent;
}
