"use client";

import React from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Lock,
  ShieldCheck,
} from "lucide-react";

import type { Language } from "@/lib/i18n";
import { formatPlainStatus } from "@/lib/plainLanguage";
import { springElastic } from "./MotionPrimitives";

interface StatusBadgeProps {
  status: string;
  compact?: boolean;
  lang?: Language;
}

export function StatusBadge({ status, compact = false, lang = "en" }: StatusBadgeProps) {
  const label = formatPlainStatus(status, lang);
  const raw = (status || "").trim();

  let style = "border-[#D9D4CA] bg-[#EEECE6] text-[#44403C]";
  let Icon = HelpCircle;

  if (
    raw === "Verified fact" ||
    raw === "Verified Fact" ||
    raw === "human_verified" ||
    raw === "registry_verified"
  ) {
    style = "border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]";
    Icon = CheckCircle2;
  } else if (raw === "Potential concern" || raw === "Potential Concern") {
    style = "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]";
    Icon = AlertTriangle;
  } else if (raw === "restricted_db_skipped") {
    style = "border-[#D9D4CA] bg-[#F5F4F0] text-[#5C564E]";
    Icon = Lock;
  } else if (
    raw === "extracted_unverified" ||
    raw === "Unverified link" ||
    raw === "Unverified Link" ||
    raw === "candidate_match"
  ) {
    style = "border-[#F3D89B] bg-[#FDF8EE] text-[#9A670D]";
    Icon = HelpCircle;
  } else if (raw === "No matching evidence found" || raw === "No Matching Evidence Found") {
    style = "border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]";
    Icon = ShieldCheck;
  }

  return (
    <motion.span
      initial={{ opacity: 0.9, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={springElastic}
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold transition-[filter,box-shadow] duration-150 hover:brightness-95 ${style} ${
        compact ? "px-2.5 py-0.5 text-xs" : "px-3.5 py-1 text-sm"
      }`}
    >
      <motion.span
        initial={{ rotate: -10, scale: 0.85 }}
        animate={{ rotate: 0, scale: 1 }}
        transition={springElastic}
        className="inline-flex shrink-0"
      >
        <Icon className={compact ? "h-3.5 w-3.5" : "h-4 w-4"} />
      </motion.span>
      <span className="whitespace-nowrap">{label}</span>
    </motion.span>
  );
}
