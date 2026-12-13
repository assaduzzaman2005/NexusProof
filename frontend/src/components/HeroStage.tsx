"use client";

import React from "react";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "framer-motion";
import {
  Banknote,
  Building2,
  Database,
  FileSearch,
  FileText,
  Landmark,
  Lock,
  Scale,
  ShieldCheck,
  Users,
} from "lucide-react";

import dynamic from "next/dynamic";
const ForensicNetworkCanvas=dynamic(()=>import("./ForensicNetworkCanvas").then(m=>m.ForensicNetworkCanvas),{ssr:false});
import { ALL_DATABASE_OPTIONS, getDatabaseDisplayMeta, type Language } from "@/lib/i18n";

interface HeroBadge {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
}

interface HeroStageProps {
  lang: Language;
  title: string;
  description: string;
  badges: HeroBadge[];
  excludedDbs: string[];
  paused?: boolean;
}

function RegistryGlyph({ dbCode, className }: { dbCode: string; className?: string }) {
  switch (dbCode) {
    case "BPPA_EGP":
      return <FileText className={className} />;
    case "RJSC_FORM12":
      return <Building2 className={className} />;
    case "MOPA_CAG_ACC":
      return <Scale className={className} />;
    case "EC_NID_BDRIS":
      return <Users className={className} />;
    case "NBR_ETIN_DLRMS":
      return <Landmark className={className} />;
    case "BFIU_IBAS_BANK":
      return <Banknote className={className} />;
    default:
      return <Database className={className} />;
  }
}

// Registry spectrum — kept in sync with the --spec-* tokens in globals.css.
const SPECTRUM: Record<string, string> = {
  BPPA_EGP: "#2b59e8",
  RJSC_FORM12: "#6d4ae0",
  MOPA_CAG_ACC: "#0f9d8f",
  EC_NID_BDRIS: "#0ea66b",
  NBR_ETIN_DLRMS: "#d9961a",
  BFIU_IBAS_BANK: "#d4344a",
};

const CORE_FACES: Array<{ transform: string; icon: React.ComponentType<{ className?: string }> }> = [
  { transform: "rotateY(0deg)", icon: ShieldCheck },
  { transform: "rotateY(90deg)", icon: Lock },
  { transform: "rotateY(180deg)", icon: FileSearch },
  { transform: "rotateY(-90deg)", icon: Database },
  { transform: "rotateX(90deg)", icon: Scale },
  { transform: "rotateX(-90deg)", icon: Landmark },
];

export const HeroStage = React.memo(function HeroStage({
  lang,
  title,
  description,
  badges,
  excludedDbs,
  paused = false,
}: HeroStageProps) {
  const reduce = useReducedMotion();
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const sx = useSpring(px, { stiffness: 90, damping: 18, mass: 0.6 });
  const sy = useSpring(py, { stiffness: 90, damping: 18, mass: 0.6 });
  const rigRotateY = useTransform(sx, [-1, 1], [-14, 14]);
  const rigRotateX = useTransform(sy, [-1, 1], [8, -8]);
  const glowX = useTransform(sx, [-1, 1], ["36%", "64%"]);

  function onMove(e: React.PointerEvent<HTMLDivElement>) {
    if (paused || reduce || e.pointerType === "touch") return;
    const r = e.currentTarget.getBoundingClientRect();
    px.set(((e.clientX - r.left) / r.width) * 2 - 1);
    py.set(((e.clientY - r.top) / r.height) * 2 - 1);
  }

  function onLeave() {
    px.set(0);
    py.set(0);
  }

  const excluded = new Set(excludedDbs.map((d) => d.toUpperCase()));

  return (
    <div
      data-paused={paused} onPointerMove={onMove}
      onPointerLeave={onLeave}
      className="hero-stage rounded-3xl sm:rounded-[2rem] text-white"
    >
      <ForensicNetworkCanvas paused={paused||!!reduce} />
      <div className="hero-scrim" aria-hidden="true" />

      <div className="relative z-10 grid items-center gap-4 lg:grid-cols-[1.02fr_1fr] px-5 py-8 sm:px-10 sm:py-10 lg:px-14 lg:py-12">
        {/* Copy */}
        <div className="relative z-10 space-y-5 sm:space-y-6 max-w-xl">
          <motion.span
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="inline-flex items-center gap-2 rounded-full border border-sky-300/30 bg-white/10 px-3 py-1 text-[11px] font-mono font-semibold uppercase tracking-[0.14em] text-sky-100 backdrop-blur-sm"
          >
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
            NexusProof
          </motion.span>

          <motion.h1
            initial={{ opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="font-display text-[1.7rem] leading-[1.12] sm:text-[2.6rem] lg:text-[3rem] font-semibold text-white"
          >
            {title}
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="text-sm sm:text-base leading-relaxed text-slate-300/95"
          >
            {description}
          </motion.p>

          <motion.ul
            initial="hidden"
            animate="visible"
            variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.09, delayChildren: 0.35 } } }}
            className="flex flex-wrap gap-2"
          >
            {badges.map((b, i) => {
              const Icon = b.icon;
              return (
                <motion.li
                  key={i}
                  variants={{
                    hidden: { opacity: 0, y: 10, scale: 0.96 },
                    visible: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.5, ease: [0.16, 1, 0.3, 1] } },
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.07] px-3 py-1.5 text-[11px] sm:text-xs font-semibold text-sky-50 backdrop-blur-sm"
                >
                  <Icon className="h-3.5 w-3.5 text-sky-300" />
                  <span>{b.label}</span>
                </motion.li>
              );
            })}
          </motion.ul>

          {/* Registry spectrum legend */}
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {ALL_DATABASE_OPTIONS.map((db, i) => (
              <motion.span
                key={db.dbCode}
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.7, delay: 0.55 + i * 0.07, ease: [0.16, 1, 0.3, 1] }}
                style={{ backgroundColor: SPECTRUM[db.dbCode], transformOrigin: "left" }}
                className="h-1 w-9 sm:w-12 rounded-full shadow-[0_0_10px_rgba(255,255,255,0.15)]"
              />
            ))}
          </div>
        </div>

        {/* 3D registry orbit */}
        <div
          className="orbit-scene relative mx-auto hidden h-[380px] w-full max-w-[560px] sm:block lg:h-[400px] [--orbit-r:210px] [--tile-w:148px] [--core:84px]"
          aria-hidden="true"
        >
          <motion.div
            className="core-glow"
            style={{ left: glowX }}
          />
          <motion.div
            className="orbit-rig"
            style={{ rotateX: rigRotateX, rotateY: rigRotateY }}
          >
            <div className="orbit-ring">
              <div className="orbit-path" />
              <div className="orbit-core">
                {CORE_FACES.map((f, i) => {
                  const Icon = f.icon;
                  return (
                    <div
                      key={i}
                      className="core-face"
                      style={{ transform: `${f.transform} translateZ(calc(var(--core) / 2))` }}
                    >
                      <Icon className="h-[38%] w-[38%]" />
                    </div>
                  );
                })}
              </div>

              {ALL_DATABASE_OPTIONS.map((db, i) => {
                const meta = getDatabaseDisplayMeta(db.dbCode, lang);
                const accent = SPECTRUM[db.dbCode] || db.accentHex;
                const off = excluded.has(db.dbCode);
                return (
                  <div
                    key={db.dbCode}
                    className="orbit-tile"
                    style={{ ["--a" as string]: `${i * 60}deg` } as React.CSSProperties}
                  >
                    <div
                      className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 transition-[filter,opacity] duration-300 ${
                        off ? "grayscale opacity-45" : ""
                      }`}
                      style={{
                        background: "#103a36f5",
                        borderColor: `${accent}aa`,
                        boxShadow: `0 0 0 1px ${accent}40, 0 12px 24px -12px ${accent}cc, 0 1px 0 rgba(255,255,255,0.22) inset`,
                      }}
                    >
                      <span
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white"
                        style={{
                          background: `linear-gradient(145deg, ${accent}, ${accent}b3)`,
                          boxShadow: `0 6px 14px -6px ${accent}`,
                        }}
                      >
                        <RegistryGlyph dbCode={db.dbCode} className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 leading-tight">
                        <span className="block truncate text-[11px] sm:text-xs font-bold text-white">
                          {meta.shortCode}
                        </span>
                        <span className="mt-0.5 flex items-center gap-1 font-mono text-[9px] uppercase tracking-wider text-sky-200/80">
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${off ? "bg-slate-400" : "bg-emerald-400"}`}
                          />
                          {db.dbCode.split("_")[0]}
                        </span>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
});
