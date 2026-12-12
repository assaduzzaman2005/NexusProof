"use client";

import React from "react";
import { motion } from "framer-motion";
import type { Language } from "@/lib/i18n";
import { UI_TRANSLATIONS } from "@/lib/translations";
import { springElastic } from "./MotionPrimitives";

import type { SnapPhase } from "./ThanosSnapOverlay";

interface NexusLogoProps {
  lang: Language;
  snapPhase?: SnapPhase;
}

export function NexusLogo({ lang, snapPhase = null }: NexusLogoProps) {
  return (
    <motion.div
      whileHover={{ y: -1 }}
      transition={springElastic}
      className="flex items-center gap-2 sm:gap-3 min-w-0 select-none"
    >
      <div className="relative h-9 w-9 sm:h-11 sm:w-11 shrink-0 rounded-xl shadow-[0_8px_22px_rgba(59,130,246,0.45)] ring-1 ring-sky-300/40 overflow-hidden">
        <svg
          viewBox="0 0 44 44"
          className="h-full w-full"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="nxBg" x1="0" y1="0" x2="44" y2="44" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#13245F" />
              <stop offset="100%" stopColor="#1B2F82" />
            </linearGradient>
            <linearGradient id="nxGold" x1="6" y1="6" x2="38" y2="38" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#93C5FD" />
              <stop offset="55%" stopColor="#3B82F6" />
              <stop offset="100%" stopColor="#1D4ED8" />
            </linearGradient>
          </defs>

          <rect width="44" height="44" rx="11" fill="url(#nxBg)" />
          {/* Architectural outer hex seal */}
          <polygon
            points="22,5 36,13 36,31 22,39 8,31 8,13"
            stroke="url(#nxGold)"
            strokeWidth="1.5"
            strokeOpacity="0.85"
            fill="rgba(59, 130, 246, 0.08)"
          />
          {/* Live pulse forensic network edges */}
          <line
            x1="15"
            y1="16"
            x2="29"
            y2="16"
            stroke="#10B981"
            strokeWidth="1.75"
            strokeLinecap="round"
            className="nexus-logo-pulse"
          />
          <line
            x1="29"
            y1="16"
            x2="22"
            y2="29"
            stroke="#93C5FD"
            strokeWidth="1.75"
            strokeLinecap="round"
            className="nexus-logo-pulse"
          />
          <line
            x1="22"
            y1="29"
            x2="15"
            y2="16"
            stroke="#34D399"
            strokeWidth="1.75"
            strokeLinecap="round"
            className="nexus-logo-pulse"
          />
          {/* Nexus vertices */}
          <circle cx="15" cy="16" r="3.1" fill="#10B981" stroke="#13245F" strokeWidth="1" />
          <circle cx="29" cy="16" r="3.1" fill="#93C5FD" stroke="#13245F" strokeWidth="1" />
          <circle cx="22" cy="29" r="3.4" fill="#FFFFFF" stroke="#3B82F6" strokeWidth="1.4" />
        </svg>
      </div>

      <div className="min-w-0">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <span className="text-[16px] sm:text-[19px] font-bold tracking-[-0.03em] text-white leading-none">
            Nexus<span className="bg-gradient-to-r from-emerald-300 to-sky-300 bg-clip-text text-transparent">Proof</span>
          </span>
          <span className="hidden sm:inline-flex items-center gap-1 rounded-md border border-white/20 bg-white/10 px-1.5 py-0.5 text-[11px] font-semibold tracking-wider text-sky-100 uppercase leading-none">
            <span className="h-1.5 w-1.5 rounded-full bg-[#10B981] animate-pulse" />
            Core
          </span>
        </div>
        <p className="hidden sm:block mt-1 h-[18px] leading-[18px] text-xs font-medium text-slate-300/90 truncate">
          <span
            className={`inline-block ${snapPhase ? `thanos-${snapPhase}` : ""}`}
          >
            {UI_TRANSLATIONS[lang]?.tagline || UI_TRANSLATIONS.en.tagline}
          </span>
        </p>
      </div>
    </motion.div>
  );
}
