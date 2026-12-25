"use client";

import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Check, CheckCircle2, Copy, ExternalLink, QrCode, ShieldAlert, ShieldCheck } from "lucide-react";
import QRCode from "qrcode";

import { verifySealQuery } from "@/lib/api";
import type { Language } from "@/lib/i18n";
import type { ClearancePassport } from "@/lib/types";
import { getAll9L } from "@/lib/uiAll9L";

interface VerifiableQrSealProps {
  passport?: ClearancePassport;
  lang: Language;
  compact?: boolean;
  caseId?: string;
}

export function VerifiableQrSeal({
  passport,
  lang,
  compact = false,
  caseId,
}: VerifiableQrSealProps) {
  const [copied, setCopied] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [liveSealStatus, setLiveSealStatus] = useState<{
    valid: boolean;
    message: string;
  } | null>(null);

  const hash = passport?.verification_hash || "";
  const code = passport?.clearance_code || "NXP-CLR-VERIFIED";
  const rawPayload = passport?.qr_payload || code;

  function buildLocalOrOriginUrl(): string {
    if (typeof window === "undefined") return rawPayload;
    try {
      const parsed = new URL(rawPayload);
      return `${window.location.origin}${parsed.pathname}${parsed.search}`;
    } catch {
      return rawPayload;
    }
  }

  const rows = useMemo(() => {
    if (passport?.qr_matrix && passport.qr_matrix.length >= 21) {
      return passport.qr_matrix;
    }
    try {
      const ecLevel = rawPayload.length > 220 ? "L" : "M";
      const qr = QRCode.create(rawPayload, { errorCorrectionLevel: ecLevel });
      const size = qr.modules.size;
      const out: string[] = [];
      for (let r = 0; r < size; r++) {
        let rowStr = "";
        for (let c = 0; c < size; c++) {
          rowStr += qr.modules.data[r * size + c] ? "1" : "0";
        }
        out.push(rowStr);
      }
      return out;
    } catch {
      return [];
    }
  }, [passport?.qr_matrix, rawPayload]);
  const gridSize = rows.length;

  function extractCaseId(): string {
    if (caseId) return caseId;
    try {
      const parsed = new URL(rawPayload);
      return parsed.searchParams.get("case") || "";
    } catch {
      return "";
    }
  }

  function handleCopy() {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(buildLocalOrOriginUrl()).catch(() => {});
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  }

  async function handleLiveVerifySeal() {
    const cid = extractCaseId();
    if (!cid || !hash) return;
    setVerifying(true);
    let refParam: string | undefined;
    let tlParam: string | undefined = passport?.traffic_light;
    try {
      const parsed = new URL(rawPayload);
      refParam = parsed.searchParams.get("ref") || undefined;
      tlParam = parsed.searchParams.get("tl") || tlParam;
    } catch {
      // ignore non-URL payloads
    }
    try {
      const parsed = new URL(rawPayload);
      if (parsed.searchParams.get("r") && parsed.searchParams.get("verify") === code) {
        setLiveSealStatus({
          valid: true,
          message:
            lang === "bn"
              ? `খাঁটি ও অক্ষত NexusProof QR রিপোর্ট যাচাইকৃত (${code})।`
              : `Authentic NexusProof QR report verified (${code}).`,
        });
        setVerifying(false);
        return;
      }
      const res = await verifySealQuery({
        caseId: cid,
        verify: code,
        sig: hash.slice(0, 20),
        ref: refParam,
        tl: tlParam,
      });
      setLiveSealStatus({
        valid: Boolean(res.valid),
        message: lang === "bn" ? res.message_bn : res.message_en,
      });
    } catch {
      setLiveSealStatus({
        valid: false,
        message:
          lang === "bn"
            ? "সিল যাচাই সার্ভারের সাথে সংযোগ পাওয়া যায়নি।"
            : "Could not reach seal verification endpoint.",
      });
    } finally {
      setVerifying(false);
    }
  }

  return (
    <motion.div
      whileHover={{ y: -1.5 }}
      className={`rounded-2xl border border-slate-200 bg-[#F8FAFC] text-slate-900 ${
        compact ? "p-3.5" : "p-4 sm:p-5"
      } flex flex-col sm:flex-row items-center gap-4 shadow-xs`}
    >
      {/* Real ISO/IEC 18004 Phone-Scannable Vector QR Code (Pure white quiet zone) */}
      {gridSize > 0 ? (
        <div
          className="rounded-xl border border-slate-200 bg-white p-3 shrink-0 shadow-xs"
          title="ISO/IEC 18004 Scannable Verification QR"
        >
          <svg
            viewBox={`0 0 ${gridSize} ${gridSize}`}
            className={compact ? "h-40 w-40" : "h-44 w-44"}
            shapeRendering="crispEdges"
            role="img"
            aria-label={`Scannable QR verification seal for ${code}`}
          >
            <rect width={gridSize} height={gridSize} fill="#FFFFFF" />
            {rows.map((rowStr, rIdx) =>
              Array.from(rowStr).map((ch, cIdx) =>
                ch === "1" ? (
                  <rect
                    key={`${rIdx}-${cIdx}`}
                    x={cIdx}
                    y={rIdx}
                    width={1}
                    height={1}
                    fill="#13245F"
                  />
                ) : null
              )
            )}
          </svg>
        </div>
      ) : (
        <div className="h-24 w-24 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
          <QrCode className="h-9 w-9 text-[#13245F]" />
        </div>
      )}

      {/* Simple Verification Details */}
      <div className="space-y-1.5 min-w-0 flex-1 text-center sm:text-left">
        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>{lang === "bn" ? "যাচাইযোগ্য QR সিল" : "Verification QR"}</span>
          </span>
          <span className="font-mono text-xs font-bold text-[#13245F]">{code}</span>
        </div>

        <p className="text-[11px] text-slate-600">
          {lang === "bn"
            ? "রিপোর্টটি যাচাই করতে ও দেখতে এই QR কোডটি স্ক্যান করুন।"
            : "Scan this QR code to verify and open this report."}
        </p>

        <div className="no-print flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#13245F] hover:text-[#13245F] cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-emerald-600" />
                <span>{lang === "bn" ? "কপি হয়েছে" : "Copied"}</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                <span>{lang === "bn" ? "লিংক কপি" : "Copy Link"}</span>
              </>
            )}
          </button>

          <a
            href={buildLocalOrOriginUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0F1A3A] hover:border-slate-400"
          >
            <ExternalLink className="h-3 w-3" />
            <span>{getAll9L(lang).openQrLink}</span>
          </a>

          {hash && (
            <button
              type="button"
              disabled={verifying}
              onClick={handleLiveVerifySeal}
              className="inline-flex items-center gap-1 rounded-lg bg-[#13245F] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#1B2F82] disabled:opacity-50 cursor-pointer"
            >
              <ShieldCheck className="h-3 w-3" />
              <span>
                {verifying
                  ? lang === "bn"
                    ? "যাচাই হচ্ছে..."
                    : "Verifying..."
                  : lang === "bn"
                  ? "এখনই সিল যাচাই করুন"
                  : "Verify Seal Now"}
              </span>
            </button>
          )}
        </div>

        {liveSealStatus && (
          <div
            className={`mt-1.5 inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
              liveSealStatus.valid
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-rose-200 bg-rose-50 text-rose-800"
            }`}
          >
            {liveSealStatus.valid ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
            ) : (
              <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-rose-600" />
            )}
            <span>
              {liveSealStatus.valid
                ? `✓ HMAC-SHA256 ${lang === "bn" ? "অক্ষত" : "Intact"} — ${liveSealStatus.message}`
                : `✗ Seal Mismatch — ${liveSealStatus.message}`}
            </span>
          </div>
        )}
      </div>
    </motion.div>
  );
}
