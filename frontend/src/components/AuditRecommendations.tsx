"use client";

import { useState } from "react";
import {
  UserCheck,
  Building2,
  ShieldAlert,
  Fingerprint,
  Phone,
  FileBadge2,
  Briefcase,
  CheckCircle2,
  AlertTriangle,
  Check,
  X,
} from "lucide-react";
import type { Language } from "@/lib/i18n";
import type { AuditTarget, CaseDetail } from "@/lib/types";

function deriveFallbackTargets(detail?: CaseDetail): AuditTarget[] {
  if (!detail) return [];
  const list: AuditTarget[] = [];
  const seen = new Set<string>();
  const findings = detail.screening?.findings ?? [];
  const flaggedKinds = new Set(findings.filter((f) => f.kind !== "refund").map((f) => f.kind));

  const reasonFor = (id: string) => {
    const matched = findings.filter((f) => f.kind !== "refund" && f.path.includes(id));
    if (matched.some((f) => f.kind === "cycle")) {
      return {
        en: "Involved in circular payment path — verify bank RTGS & beneficial ownership",
        bn: "চক্রাকার লেনদেনে যুক্ত — ব্যাংক RTGS ও প্রকৃত মালিকানা যাচাই করুন",
        high: true,
      };
    }
    if (matched.some((f) => f.kind === "syndicate")) {
      return {
        en: "Shared bid attribute detected — verify bidder independence & IP logs",
        bn: "শেয়ার করা বিড তথ্য পাওয়া গেছে — দরদাতার স্বাতন্ত্র্য ও IP লগ যাচাই করুন",
        high: true,
      };
    }
    if (matched.some((f) => f.kind === "pledge")) {
      return {
        en: "Multiple collateral claims — verify land/asset registry",
        bn: "একাধিক বন্ধক দাবি — ভূমি/সম্পদ রেজিস্ট্রি যাচাই করুন",
        high: true,
      };
    }
    if (matched.some((f) => f.kind === "identity")) {
      return {
        en: "Incomplete identity / missing NID — verify EC NID registry",
        bn: "পরিচয়/NID অসম্পূর্ণ — নির্বাচন কমিশন NID রেজিস্ট্রি যাচাই করুন",
        high: true,
      };
    }
    return {
      en: flaggedKinds.size > 0
        ? "Connected to flagged case — verify official registration & records"
        : "Verify identity, registration & official clearance records",
      bn: flaggedKinds.size > 0
        ? "ফ্ল্যাগকৃত কেসের সাথে যুক্ত — রেজিস্ট্রেশন ও নথিপত্র যাচাই করুন"
        : "পরিচয়, রেজিস্ট্রেশন ও দাপ্তরিক তথ্য যাচাই করুন",
      high: false,
    };
  };

  for (const node of detail.node_details || []) {
    if (node.node_type === "BidAttribute") continue;
    const key = node.node_id.toUpperCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const isPerson = node.node_type === "Person" || /^(PER|OFF|EMP)-/i.test(node.node_id);
    const r = reasonFor(node.node_id);
    list.push({
      id: node.node_id,
      name: node.label_en || node.node_id,
      kind: isPerson ? "person" : "company",
      positionEn: isPerson ? "Signatory / Official" : "Contracting / Transacting Party",
      positionBn: isPerson ? "সংশ্লিষ্ট কর্মকর্তা / স্বাক্ষরকারী" : "সংশ্লিষ্ট প্রতিষ্ঠান / পক্ষ",
      priority: r.high ? "high" : flaggedKinds.size > 0 ? "medium" : "routine",
      nid: node.nid_10_digit || undefined,
      regNo: node.company_reg_no || undefined,
      binTin: node.bin_14_digit || undefined,
      page: 1,
      reasonEn: r.en,
      reasonBn: r.bn,
    });
  }

  for (const f of findings) {
    if (f.kind === "refund") continue;
    for (const p of f.path) {
      if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(p)) continue;
      const key = p.toUpperCase();
      if (seen.has(key)) continue;
      seen.add(key);
      const isPerson = /^(PER|OFF|EMP)-/i.test(p);
      const r = reasonFor(p);
      list.push({
        id: p,
        name: p,
        kind: isPerson ? "person" : "company",
        positionEn: isPerson ? "Flagged Official / Person" : "Flagged Entity / Party",
        positionBn: isPerson ? "ফ্ল্যাগকৃত ব্যক্তি / কর্মকর্তা" : "ফ্ল্যাগকৃত প্রতিষ্ঠান / পক্ষ",
        priority: "high",
        page: f.sources[0]?.page || 1,
        reasonEn: r.en,
        reasonBn: r.bn,
      });
    }
  }

  return list;
}

interface RecCopy {
  heading: string;
  sub: string;
  priorityBadge: (n: number) => string;
  routineBadge: string;
  rolesLabel: string;
  defaultRole: string;
  auditPriority: string;
  verifyLabel: string;
  phone: string;
  regNo: string;
  tradeLicense: string;
  notListed: string;
  manualEntity: string;
  emptyMsg: string;
  pagePrefix: string;
}

const REC_COPY: Record<Language, RecCopy> = {
  en: {
    heading: "AI Audit & Verification Recommendations",
    sub: "Subjects, positions, and identification details extracted from this document for officer follow-up.",
    priorityBadge: (n) => `${n} Priority Audit Targets`,
    routineBadge: "Routine Verification List",
    rolesLabel: "Positions & Roles to Check:",
    defaultRole: "Document Signatory & Approving Official",
    auditPriority: "Audit Priority",
    verifyLabel: "Verify",
    phone: "Phone",
    regNo: "Reg No.",
    tradeLicense: "Trade License",
    notListed: "Not listed (Manual check)",
    manualEntity: "Verify Registration / Trade License via RJSC & NBR",
    emptyMsg: "No explicit person or company IDs were extracted from this document. Manually verify the document signatory and primary parties.",
    pagePrefix: "p.",
  },
  bn: {
    heading: "এআই অডিট ও যাচাই সুপারিশ (কাকে ও কোন পদবি চেক করবেন)",
    sub: "নথিতে প্রাপ্ত তথ্য বিশ্লেষণ করে সংশ্লিষ্ট ব্যক্তি, প্রতিষ্ঠান, পদবি ও শনাক্তকারী নম্বর নিচে আলাদাভাবে দেওয়া হলো।",
    priorityBadge: (n) => `${n}টি অগ্রাধিকার অডিট লক্ষ্য`,
    routineBadge: "নিয়মিত যাচাই তালিকা",
    rolesLabel: "যে পদবি ও ভূমিকা যাচাই করতে হবে:",
    defaultRole: "নথির স্বাক্ষরকারী ও অনুমোদনকারী কর্মকর্তা",
    auditPriority: "অডিট প্রয়োজন",
    verifyLabel: "যাচাই করুন",
    phone: "ফোন",
    regNo: "রেজিস্ট্রেশন নং",
    tradeLicense: "ট্রেড লাইসেন্স",
    notListed: "নথিতে নেই (ম্যানুয়াল চেক)",
    manualEntity: "রেজিস্ট্রেশন / ট্রেড লাইসেন্স রেজিস্ট্রি থেকে যাচাই করুন",
    emptyMsg: "এই নথিতে কোনো নির্দিষ্ট ব্যক্তি বা প্রতিষ্ঠানের আইডি পাওয়া যায়নি। নথির স্বাক্ষরকারী কর্মকর্তা ও মূল পক্ষগুলোর পরিচয় ম্যানুয়ালি যাচাই করুন।",
    pagePrefix: "পৃষ্ঠা ",
  },
  ar: {
    heading: "توصيات التدقيق والتحقق بالذكاء الاصطناعي",
    sub: "الأشخاص والجهات والمناصب وأرقام التعريف المستخرجة للمتابعة.",
    priorityBadge: (n) => `${n} أهداف تدقيق ذات أولوية`,
    routineBadge: "قائمة التحقق الروتينية",
    rolesLabel: "المناصب والأدوار المطلوب فحصها:",
    defaultRole: "الموقع على المستند والمسؤول المعتمد",
    auditPriority: "أولوية التدقيق",
    verifyLabel: "تحقق",
    phone: "الهاتف",
    regNo: "رقم التسجيل",
    tradeLicense: "الرخصة التجارية",
    notListed: "غير مدرج (فحص يدوي)",
    manualEntity: "تحقق من السجل التجاري والضريبي",
    emptyMsg: "لم يتم استخراج معرفات صريحة. يرجى التحقق يدوياً من الموقعين والأطراف الرئيسية.",
    pagePrefix: "ص ",
  },
  es: {
    heading: "Recomendaciones de Auditoría y Verificación IA",
    sub: "Personas, entidades, cargos e identificadores extraídos para seguimiento del oficial.",
    priorityBadge: (n) => `${n} objetivos prioritarios`,
    routineBadge: "Lista de verificación",
    rolesLabel: "Cargos y roles a verificar:",
    defaultRole: "Firmante y funcionario aprobador",
    auditPriority: "Prioridad de auditoría",
    verifyLabel: "Verificar",
    phone: "Teléfono",
    regNo: "N.º Registro",
    tradeLicense: "Licencia comercial",
    notListed: "No figura (Revisión manual)",
    manualEntity: "Verificar registro mercantil y fiscal",
    emptyMsg: "No se extrajeron IDs explícitos. Verifique manualmente al firmante y partes principales.",
    pagePrefix: "pág. ",
  },
  fr: {
    heading: "Recommandations d'Audit et de Vérification IA",
    sub: "Personnes, entités, postes et identifiants extraits pour le suivi de l'agent.",
    priorityBadge: (n) => `${n} cibles prioritaires`,
    routineBadge: "Liste de vérification",
    rolesLabel: "Postes et rôles à vérifier :",
    defaultRole: "Signataire et responsable d'approbation",
    auditPriority: "Priorité d'audit",
    verifyLabel: "Vérifier",
    phone: "Téléphone",
    regNo: "N° d'immat.",
    tradeLicense: "Licence commerciale",
    notListed: "Non indiqué (Contrôle manuel)",
    manualEntity: "Vérifier l'immatriculation et la licence",
    emptyMsg: "Aucun identifiant explicite extrait. Vérifiez manuellement le signataire et les parties.",
    pagePrefix: "p. ",
  },
  de: {
    heading: "KI-Prüfungs- & Verifizierungsempfehlungen",
    sub: "Extrahierte Personen, Unternehmen, Positionen und Kennnummern zur Prüfung.",
    priorityBadge: (n) => `${n} vorrangige Prüfziele`,
    routineBadge: "Routine-Prüfliste",
    rolesLabel: "Zu prüfende Positionen & Rollen:",
    defaultRole: "Unterzeichner & genehmigender Beamter",
    auditPriority: "Prüfpriorität",
    verifyLabel: "Prüfen",
    phone: "Telefon",
    regNo: "Reg.-Nr.",
    tradeLicense: "Gewerbelizenz",
    notListed: "Nicht angegeben (Manuelle Prüfung)",
    manualEntity: "Handelsregister & Steuernummer prüfen",
    emptyMsg: "Keine expliziten IDs extrahiert. Unterzeichner und Hauptparteien manuell prüfen.",
    pagePrefix: "S. ",
  },
  hi: {
    heading: "एआई ऑडिट और सत्यापन अनुशंसाएँ",
    sub: "अधिकारी की जाँच के लिए निकाले गए व्यक्ति, संस्थाएँ, पद और पहचान संख्या।",
    priorityBadge: (n) => `${n} प्राथमिकता ऑडिट लक्ष्य`,
    routineBadge: "नियमित सत्यापन सूची",
    rolesLabel: "जाँचने योग्य पद और भूमिकाएँ:",
    defaultRole: "दस्तावेज़ हस्ताक्षरकर्ता एवं अनुमोदक अधिकारी",
    auditPriority: "ऑडिट प्राथमिकता",
    verifyLabel: "सत्यापित करें",
    phone: "फ़ोन",
    regNo: "पंजीकरण सं.",
    tradeLicense: "ट्रेड लाइसेंस",
    notListed: "सूचीबद्ध नहीं (मैन्युअल जाँच)",
    manualEntity: "रजिस्ट्रेशन और ट्रेड लाइसेंस सत्यापित करें",
    emptyMsg: "कोई स्पष्ट व्यक्ति या कंपनी आईडी नहीं मिली। हस्ताक्षरकर्ता की मैन्युअल जाँच करें।",
    pagePrefix: "पृ. ",
  },
  zh: {
    heading: "AI 审计与核查建议",
    sub: "从文档中提取的人员、机构、职位及识别号码，供审计员跟进核查。",
    priorityBadge: (n) => `${n} 个优先审计目标`,
    routineBadge: "常规核查清单",
    rolesLabel: "需核查的职位与角色：",
    defaultRole: "文件签署人与审批官员",
    auditPriority: "优先审计",
    verifyLabel: "核查",
    phone: "电话",
    regNo: "注册号",
    tradeLicense: "营业执照",
    notListed: "未列出（需人工核查）",
    manualEntity: "通过注册处核查营业执照与税务号",
    emptyMsg: "未提取到明确的人员或公司编号，请人工核对签署人与主要当事方。",
    pagePrefix: "第 ",
  },
  ja: {
    heading: "AI 監査・検証レコメンデーション",
    sub: "文書から抽出された対象者、組織、役職、および識別番号の一覧です。",
    priorityBadge: (n) => `${n}件の優先監査対象`,
    routineBadge: "通常確認リスト",
    rolesLabel: "確認すべき役職・役割：",
    defaultRole: "文書署名者および承認担当官",
    auditPriority: "優先監査",
    verifyLabel: "確認",
    phone: "電話",
    regNo: "登録番号",
    tradeLicense: "営業許可",
    notListed: "記載なし（手動確認）",
    manualEntity: "法人登記・営業許可を照合してください",
    emptyMsg: "明示的なIDが抽出されませんでした。署名者と主要当事者を手動で確認してください。",
    pagePrefix: "p.",
  },
};

export function AuditRecommendations({
  targets,
  detail,
  lang,
}: {
  targets?: AuditTarget[];
  detail?: CaseDetail;
  lang: Language;
}) {
  const resolved = targets && targets.length > 0 ? targets : deriveFallbackTargets(detail);
  const bn = lang === "bn";
  const rc = REC_COPY[lang] ?? REC_COPY.en;

  const uniquePositions = resolved.length > 0
    ? Array.from(new Set(resolved.map((t) => (bn ? t.positionBn : t.positionEn))))
    : [rc.defaultRole];
  const highCount = resolved.filter((t) => t.priority === "high").length;

  const caseKey = detail?.case_id || "default";
  const [decisions, setDecisions] = useState<Record<string, "approved" | "rejected">>(() => {
    if (typeof window === "undefined") return {};
    try {
      const raw = window.localStorage.getItem(`nexusproof_topic_hitl_${caseKey}`);
      return raw ? (JSON.parse(raw) as Record<string, "approved" | "rejected">) : {};
    } catch {
      return {};
    }
  });

  const toggleDecision = (targetId: string, choice: "approved" | "rejected") => {
    setDecisions((prev) => {
      const next = { ...prev };
      if (next[targetId] === choice) {
        delete next[targetId];
      } else {
        next[targetId] = choice;
      }
      if (typeof window !== "undefined") {
        window.localStorage.setItem(`nexusproof_topic_hitl_${caseKey}`, JSON.stringify(next));
      }
      return next;
    });
  };

  const approvedCount = resolved.filter((t) => decisions[t.id] === "approved").length;
  const rejectedCount = resolved.filter((t) => decisions[t.id] === "rejected").length;

  return (
    <section
      className="mt-6 rounded-2xl border border-[#d4e2da] bg-[#f8fbf9] p-4 sm:p-5"
      aria-label={rc.heading}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#dce8e1] pb-3.5">
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#006957] text-white">
            <ShieldAlert size={17} aria-hidden />
          </span>
          <div>
            <h2 className="text-base font-bold text-[#132e29]">
              {rc.heading}
            </h2>
            <p className="text-xs text-[#4f6661]">
              {rc.sub}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {resolved.length > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#c7ddd2] bg-white px-3 py-1 text-xs font-bold text-[#14362f]">
              <UserCheck size={13} className="text-[#006957]" aria-hidden />
              {`Human Verification: ${approvedCount}/${resolved.length} Approved${rejectedCount ? ` · ${rejectedCount} Rejected` : ""}`}
            </span>
          )}
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
              highCount > 0
                ? "border border-[#f3c677] bg-[#fff3db] text-[#8a4508]"
                : "border border-[#a7f3d0] bg-[#e6f5ee] text-[#006957]"
            }`}
          >
            {highCount > 0 ? (
              <>
                <AlertTriangle size={13} aria-hidden />
                {rc.priorityBadge(highCount)}
              </>
            ) : (
              <>
                <CheckCircle2 size={13} aria-hidden />
                {rc.routineBadge}
              </>
            )}
          </span>
        </div>
      </div>

      {/* Positions to Check */}
      <div className="mt-3.5 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#23463f]">
          <Briefcase size={13} className="text-[#006957]" aria-hidden />
          {rc.rolesLabel}
        </span>
        {uniquePositions.map((pos) => (
          <span
            key={pos}
            className="rounded-lg border border-[#c7ddd2] bg-white px-2.5 py-0.5 text-xs font-semibold text-[#14362f]"
          >
            {pos}
          </span>
        ))}
      </div>

      {/* One Box per Person / Entity */}
      <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-2">
        {resolved.length === 0 && (
          <article className="col-span-full rounded-xl border border-[#d4e2da] bg-white p-4 text-sm text-[#35524b]">
            {rc.emptyMsg}
          </article>
        )}
        {resolved.map((target) => {
          const isPerson = target.kind === "person";
          const isHigh = target.priority === "high";
          const hasIds =
            target.nid ||
            target.phone ||
            target.tradeLicense ||
            target.regNo ||
            target.binTin;

          return (
            <article
              key={`${target.kind}-${target.id}-${target.name}`}
              className={`flex flex-col justify-between rounded-xl border bg-white p-4 shadow-2xs ${
                isHigh
                  ? "border-[#e5c48c] border-l-4 border-l-[#c36a1d]"
                  : "border-[#d4e2da] border-l-4 border-l-[#006957]"
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        isPerson
                          ? "bg-[#e1f5eb] text-[#006957]"
                          : "bg-[#e8f0f8] text-[#1d4ed8]"
                      }`}
                    >
                      {isPerson ? (
                        <UserCheck size={16} aria-hidden />
                      ) : (
                        <Building2 size={16} aria-hidden />
                      )}
                    </span>
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-bold text-[#132e29]">
                        {target.name}
                      </h3>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11.5px]">
                        <span className="font-mono font-semibold text-[#006957]">
                          {target.id}
                        </span>
                        <span className="text-[#8aa199]">·</span>
                        <span className="font-semibold text-[#35524b]">
                          {bn ? target.positionBn : target.positionEn}
                        </span>
                      </div>
                    </div>
                  </div>

                  <span
                    className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-bold ${
                      isHigh
                        ? "bg-[#fff1db] text-[#853708]"
                        : target.priority === "medium"
                          ? "bg-[#eef4f0] text-[#295449]"
                          : "bg-[#e6f5ee] text-[#006957]"
                    }`}
                  >
                    {isHigh ? rc.auditPriority : rc.verifyLabel}
                  </span>
                </div>

                {/* Identification Details */}
                <div className="mt-3 grid grid-cols-1 gap-1.5 rounded-lg border border-[#e3ece7] bg-[#fbfcfa] p-2.5 text-xs">
                  {target.nid ? (
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[#526861]">
                        <Fingerprint size={13} className="text-[#006957]" aria-hidden />
                        NID
                      </span>
                      <span className="font-mono font-semibold text-[#132e29]">
                        {target.nid}
                      </span>
                    </div>
                  ) : isPerson ? (
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[#526861]">
                        <Fingerprint size={13} className="text-[#c36a1d]" aria-hidden />
                        NID
                      </span>
                      <span className="font-semibold text-[#9a4d0e]">
                        {rc.notListed}
                      </span>
                    </div>
                  ) : null}

                  {target.phone && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[#526861]">
                        <Phone size={13} className="text-[#006957]" aria-hidden />
                        {rc.phone}
                      </span>
                      <span className="font-mono font-semibold text-[#132e29]">
                        {target.phone}
                      </span>
                    </div>
                  )}

                  {target.regNo && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[#526861]">
                        <FileBadge2 size={13} className="text-[#006957]" aria-hidden />
                        {rc.regNo}
                      </span>
                      <span className="font-mono font-semibold text-[#132e29]">
                        {target.regNo}
                      </span>
                    </div>
                  )}

                  {target.tradeLicense && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[#526861]">
                        <FileBadge2 size={13} className="text-[#006957]" aria-hidden />
                        {rc.tradeLicense}
                      </span>
                      <span className="font-mono font-semibold text-[#132e29]">
                        {target.tradeLicense}
                      </span>
                    </div>
                  )}

                  {target.binTin && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[#526861]">
                        <FileBadge2 size={13} className="text-[#006957]" aria-hidden />
                        BIN / TIN
                      </span>
                      <span className="font-mono font-semibold text-[#132e29]">
                        {target.binTin}
                      </span>
                    </div>
                  )}

                  {!hasIds && !isPerson && (
                    <div className="text-[#785021]">
                      {rc.manualEntity}
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-2.5 flex items-start justify-between gap-2 text-[11.5px] text-[#3f5952]">
                <span>{bn ? target.reasonBn : target.reasonEn}</span>
                <span className="shrink-0 font-mono text-[10.5px] text-[#6d827b]">
                  {`${rc.pagePrefix}${target.page}`}
                </span>
              </div>

              <div className="no-print mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#e3ece7] pt-2.5">
                <span className="text-[11px] font-semibold text-[#526861]">
                  {decisions[target.id] === "approved"
                    ? bn
                      ? "Verified ✓ (তথ্য সঠিক)"
                      : "Verified ✓"
                    : decisions[target.id] === "rejected"
                      ? bn
                        ? "Rejected ✗ (বাতিল)"
                        : "Rejected ✗"
                      : "Human Verification:"}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggleDecision(target.id, "approved")}
                    aria-pressed={decisions[target.id] === "approved"}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer border transition-colors ${
                      decisions[target.id] === "approved"
                        ? "bg-[#059669] text-white border-[#059669]"
                        : "bg-white text-[#059669] border-[#a7f3d0] hover:bg-[#e6f5ee]"
                    }`}
                  >
                    <Check size={12} aria-hidden />
                    <span>Approve</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleDecision(target.id, "rejected")}
                    aria-pressed={decisions[target.id] === "rejected"}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer border transition-colors ${
                      decisions[target.id] === "rejected"
                        ? "bg-[#b91c1c] text-white border-[#b91c1c]"
                        : "bg-white text-[#b91c1c] border-[#fecaca] hover:bg-[#fef2f2]"
                    }`}
                  >
                    <X size={12} aria-hidden />
                    <span>Reject</span>
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
