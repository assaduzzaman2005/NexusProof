"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, KeyRound, ShieldCheck } from "lucide-react";

import { authorizeFourEyesUnmask } from "@/lib/api";
import type { Language } from "@/lib/i18n";
import type { CaseDetail } from "@/lib/types";
import { getUpgradeText } from "@/lib/upgradeI18n";
import { CloseIconButton, springSnappy } from "./MotionPrimitives";

interface FourEyesUnmaskModalProps {
  open: boolean;
  onClose: () => void;
  caseId: string;
  excludedDbs: string[];
  lang: Language;
  onAuthorized: (result: {
    auditLogId: string;
    auditHash: string;
    unmaskedDetail: CaseDetail;
  }) => void;
}

export function FourEyesUnmaskModal({
  open,
  onClose,
  caseId,
  excludedDbs,
  lang,
  onAuthorized,
}: FourEyesUnmaskModalProps) {
  const u = getUpgradeText(lang);
  const [warrantRef, setWarrantRef] = useState("ACC-WRT-2026-0419");
  const [investigatorId, setInvestigatorId] = useState("INV-OFF-104");
  const [supervisorId, setSupervisorId] = useState("SUP-DIR-809");
  const [justification, setJustification] = useState(
    "Statutory identity & beneficiary account verification for audit brief"
  );
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setLoading(true);
    try {
      const res = await authorizeFourEyesUnmask({
        case_id: caseId,
        warrant_reference: warrantRef.trim(),
        investigator_id: investigatorId.trim(),
        supervisor_id: supervisorId.trim(),
        justification: justification.trim(),
        excluded_dbs: excludedDbs,
      });
      onAuthorized({
        auditLogId: res.audit_log_id,
        auditHash: res.audit_chain_hash,
        unmaskedDetail: res.unmasked_case_detail,
      });
      onClose();
    } catch (error) {
      setErr(
        error instanceof Error
          ? error.message
          : "Dual-officer authorization failed."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#13245F]/45 backdrop-blur-xs"
          />

          <motion.form
            onSubmit={handleSubmit}
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={springSnappy}
            className="relative z-10 w-full max-w-lg rounded-3xl border border-[#DCE3F1] bg-[#F5F8FE] p-5 sm:p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#DCE3F1] pb-3.5">
              <div className="flex items-start gap-3 min-w-0">
                <div className="h-10 w-10 rounded-2xl bg-[#13245F] text-white flex items-center justify-center shrink-0">
                  <KeyRound className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-[#0F1A3A]">
                    {u.fourEyesModalTitle}
                  </h3>
                  <p className="text-xs text-[#4A5578] mt-0.5 leading-relaxed">
                    {u.fourEyesModalSub}
                  </p>
                </div>
              </div>
              <CloseIconButton onClick={onClose} />
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-[#0F1A3A] mb-1">
                  {u.warrantRefLabel}
                </label>
                <input
                  type="text"
                  required
                  value={warrantRef}
                  onChange={(e) => setWarrantRef(e.target.value)}
                  className="w-full rounded-xl border border-[#DCE3F1] bg-white px-3.5 py-2 text-xs sm:text-sm font-mono text-[#0F1A3A] focus:border-[#13245F] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#0F1A3A] mb-1">
                    {u.investigatorIdLabel}
                  </label>
                  <input
                    type="text"
                    required
                    value={investigatorId}
                    onChange={(e) => setInvestigatorId(e.target.value)}
                    className="w-full rounded-xl border border-[#DCE3F1] bg-white px-3.5 py-2 text-xs sm:text-sm font-mono text-[#0F1A3A] focus:border-[#13245F] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0F1A3A] mb-1">
                    {u.supervisorIdLabel}
                  </label>
                  <input
                    type="text"
                    required
                    value={supervisorId}
                    onChange={(e) => setSupervisorId(e.target.value)}
                    className="w-full rounded-xl border border-[#DCE3F1] bg-white px-3.5 py-2 text-xs sm:text-sm font-mono text-[#0F1A3A] focus:border-[#13245F] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0F1A3A] mb-1">
                  {u.justificationLabel}
                </label>
                <input
                  type="text"
                  required
                  value={justification}
                  onChange={(e) => setJustification(e.target.value)}
                  className="w-full rounded-xl border border-[#DCE3F1] bg-white px-3.5 py-2 text-xs sm:text-sm text-[#0F1A3A] focus:border-[#13245F] focus:outline-none"
                />
              </div>
            </div>

            {err && (
              <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs font-semibold text-[#B91C1C] flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{err}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#DCE3F1]">
              <motion.button
                type="submit"
                disabled={loading}
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.97 }}
                className="shimmer-cta inline-flex items-center gap-2 rounded-xl bg-[#13245F] px-4 py-2.5 text-xs sm:text-sm font-bold text-white hover:bg-[#1B2F82] disabled:opacity-50 cursor-pointer"
              >
                <ShieldCheck className="h-4 w-4 text-[#10B981]" />
                <span>{loading ? "..." : u.authorizeUnmaskBtn}</span>
              </motion.button>
            </div>
          </motion.form>
        </div>
      )}
    </AnimatePresence>
  );
}
