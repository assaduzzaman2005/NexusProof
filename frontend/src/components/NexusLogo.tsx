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
      <div className="relative h-9 w-9 sm:h-11 sm:w-11 shrink-0 rounded-xl shadow-[0_6px_16px_rgba(11,15,18,0.22)] ring-1 ring-[#D99B26]/35 overflow-hidden">
        <svg
          viewBox="0 0 44 44"
          className="h-full w-full"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="nxBg" x1="0" y1="0" x2="44" y2="44" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#0B0F12" />
              <stop offset="100%" stopColor="#1B242D" />
            </linearGradient>
            <linearGradient id="nxGold" x1="6" y1="6" x2="38" y2="38" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F5C451" />
              <stop offset="55%" stopColor="#D99B26" />
              <stop offset="100%" stopColor="#B47B14" />
            </linearGradient>
          </defs>

          <rect width="44" height="44" rx="11" fill="url(#nxBg)" />
          {/* Architectural outer hex seal */}
          <polygon
            points="22,5 36,13 36,31 22,39 8,31 8,13"
            stroke="url(#nxGold)"
            strokeWidth="1.5"
            strokeOpacity="0.85"
            fill="rgba(217, 155, 38, 0.06)"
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
            stroke="#F5C451"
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
          <circle cx="15" cy="16" r="3.1" fill="#10B981" stroke="#0B0F12" strokeWidth="1" />
          <circle cx="29" cy="16" r="3.1" fill="#F5C451" stroke="#0B0F12" strokeWidth="1" />
          <circle cx="22" cy="29" r="3.4" fill="#FFFFFF" stroke="#D99B26" strokeWidth="1.4" />
        </svg>
      </div>

      <div className="min-w-0">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <span className="text-[16px] sm:text-[19px] font-bold tracking-[-0.03em] text-[#1C1A17] leading-none">
            Nexus<span className="text-[#059669]">Proof</span>
          </span>
          <span className="hidden sm:inline-flex items-center gap-1 rounded-md border border-[#D99B26]/40 bg-[#FDF8EE] px-1.5 py-0.5 text-[11px] font-semibold tracking-wider text-[#9A670D] uppercase leading-none">
            <span className="h-1.5 w-1.5 rounded-full bg-[#10B981] animate-pulse" />
            Core
          </span>
        </div>
        <p className="hidden sm:block mt-1 h-[18px] leading-[18px] text-xs font-medium text-[#5C564E] truncate">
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
