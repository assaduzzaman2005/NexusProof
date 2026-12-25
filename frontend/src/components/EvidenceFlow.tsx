"use client";
import { useEffect, useRef, useState } from "react";
import {
  UserCheck,
  ScanLine,
  ShieldAlert,
  BrainCircuit,
  Check,
  CheckCircle2,
  Flag,
  XCircle,
  Pause,
  Play,
  Search,
  Info,
} from "lucide-react";
import type { Language } from "@/lib/i18n";
import "./evidence-flow.css";

interface FlowCopy {
  headingPre: string;
  headingAccent: string;
  headingPost: string;
  subtitle: string;
  step1Title: string;
  step1Desc: string;
  step2Title: string;
  step2Desc: string;
  step3Title: string;
  step3Bullets: [string, string, string];
  riskLabel: string;
  step4Title: string;
  step4Desc: string;
  approveTitle: string;
  approveDesc: string;
  flagTitle: string;
  flagDesc: string;
  blockTitle: string;
  blockDesc: string;
  pause: string;
  play: string;
  stepCaptions: [string, string, string, string, string, string, string];
  guideTitle: string;
  guideText: string;
}

const COPY: Partial<Record<Language, FlowCopy>> = {
  en: {
    headingPre: "HOW",
    headingAccent: "NEXUSPROOF",
    headingPost: "WORKS",
    subtitle: "From document intake to 6-registry forensic decision in seconds",
    step1Title: "1. INVESTIGATOR",
    step1Desc: "Investigator uploads tender PDF, scan, or field notes",
    step2Title: "2. EXTRACTION",
    step2Desc: "OCR, NER & PII masking capture entities in real-time",
    step3Title: "3. FORENSIC ENGINE",
    step3Bullets: [
      "Cross-checks 6 public & financial registries",
      "Graph & AI/ML models score collusion risk",
      "Detects circular rings & shell anomalies",
    ],
    riskLabel: "RISK SCORE",
    step4Title: "4. DECISION",
    step4Desc: "Risk score evaluated against policy rules and thresholds",
    approveTitle: "APPROVE",
    approveDesc: "Low Risk · Clearance Approved",
    flagTitle: "FLAG",
    flagDesc: "Medium Risk · Review Recommended",
    blockTitle: "BLOCK",
    blockDesc: "High Risk · Collusion Blocked",
    pause: "Pause animation",
    play: "Play animation",
    stepCaptions: [
      "Step 1 (Investigator): Officer uploads a tender PDF, scanned document, or ledger.",
      "Step 2 (Extraction): OCR & entity recognition extract names, IDs, and amounts while masking PII.",
      "Step 3 (Forensic Engine): Rules & graph checks cross-reference signals and compute a Risk Score.",
      "Step 4 (Decision): The Risk Score is evaluated against policy thresholds to determine next action.",
      "Outcome — APPROVE (Low Risk): No circular loops or collusion signals found; records are consistent.",
      "Outcome — FLAG (Medium Risk): Unusual links or missing records detected; human officer review recommended.",
      "Outcome — BLOCK (High Risk): Strong circular payment or bid coordination signals; escalation required.",
    ],
    guideTitle: "How to read this workflow:",
    guideText:
      "Every uploaded file moves through 4 automated stages—Document Intake, Text & Entity Extraction, Forensic Rule & Graph Scoring, and Policy Decision. Based on the Risk Score, the system highlights one of three advisory outcomes: APPROVE (low risk, consistent records), FLAG (medium risk, manual verification needed), or BLOCK (high risk, strong anomaly/collusion alert).",
  },
  bn: {
    headingPre: "",
    headingAccent: "NEXUSPROOF",
    headingPost: "যেভাবে কাজ করে",
    subtitle: "নথি জমা থেকে কয়েক সেকেন্ডেই ৬-রেজিস্ট্রি ফরেনসিক বিশ্লেষণ",
    step1Title: "১. ইনভেস্টিগেটর",
    step1Desc: "অফিসার টেন্ডার PDF, স্ক্যান বা নোট আপলোড করেন",
    step2Title: "২. এক্সট্র্যাকশন",
    step2Desc: "OCR, NER ও PII মাস্কিং রিয়েল-টাইমে তথ্য শনাক্ত করে",
    step3Title: "৩. ফরেনসিক ইঞ্জিন",
    step3Bullets: [
      "৬টি পাবলিক ও আর্থিক রেজিস্ট্রির নিয়মে যাচাই",
      "গ্রাফ ও বিশ্লেষণী মডেলে ঝুঁকি মূল্যায়ন",
      "চক্রাকার লেনদেন ও শেল-কোম্পানির অসঙ্গতি শনাক্ত",
    ],
    riskLabel: "ঝুঁকি স্কোর",
    step4Title: "৪. সিদ্ধান্ত সহায়িকা",
    step4Desc: "নীতিমালা ও থ্রেশহোল্ড অনুযায়ী ঝুঁকি মূল্যায়ন",
    approveTitle: "APPROVE",
    approveDesc: "কম ঝুঁকি · তথ্য সামঞ্জস্যপূর্ণ",
    flagTitle: "FLAG",
    flagDesc: "মাঝারি ঝুঁকি · ম্যানুয়াল রিভিউ প্রয়োজন",
    blockTitle: "BLOCK",
    blockDesc: "উচ্চ ঝুঁকি · অসঙ্গতি/যোগসাজশ সতর্কতা",
    pause: "অ্যানিমেশন থামান",
    play: "অ্যানিমেশন চালু করুন",
    stepCaptions: [
      "ধাপ ১ (ইনভেস্টিগেটর): কর্মকর্তা টেন্ডার PDF, স্ক্যান করা কাগজ বা হিসাবের নথি আপলোড করেন।",
      "ধাপ ২ (এক্সট্র্যাকশন): OCR এবং টেক্সট বিশ্লেষণের মাধ্যমে নাম, আইডি ও টাকার অঙ্ক বের করা হয় (সংবেদনশীল তথ্য মাস্ক থাকে)।",
      "ধাপ ৩ (ফরেনসিক ইঞ্জিন): ৬টি রেজিস্ট্রির নিয়ম ও গ্রাফ বিশ্লেষণ করে ঝুঁকি স্কোর (Risk Score) হিসাব করা হয়।",
      "ধাপ ৪ (সিদ্ধান্ত): প্রাপ্ত ঝুঁকি স্কোর সরকারি নীতিমালার থ্রেশহোল্ডের সাথে মিলিয়ে দেখা হয়।",
      "ফলাফল — APPROVE (কম ঝুঁকি): নথিতে কোনো চক্রাকার লেনদেন বা অসঙ্গতি পাওয়া যায়নি।",
      "ফলাফল — FLAG (মাঝারি ঝুঁকি): সন্দেহজনক সংযোগ বা অসম্পূর্ণ তথ্য রয়েছে; অফিসারের ম্যানুয়াল রিভিউ প্রয়োজন।",
      "ফলাফল — BLOCK (উচ্চ ঝুঁকি): শক্তিশালী চক্রাকার লেনদেন বা দরদাতা যোগসাজশের সংকেত পাওয়া গেছে।",
    ],
    guideTitle: "অ্যানিমেশনটির সহজ ব্যাখ্যা ও সচেতনতা:",
    guideText:
      "আপনি যখন কোনো নথি আপলোড করেন, সিস্টেমটি ৪টি ধাপে কাজ করে—(১) নথি গ্রহণ, (২) লেখা ও তথ্য পাঠোদ্ধার, (৩) ফরেনসিক ইঞ্জিনের মাধ্যমে ঝুঁকি স্কোর নির্ণয় এবং (৪) নীতিমালা অনুযায়ী ফলাফল। ঝুঁকি স্কোরের ওপর ভিত্তি করে সিস্টেম ৩টি সহায়ক সংকেত দেয়: APPROVE (কম ঝুঁকি ও তথ্য সঠিক), FLAG (মাঝারি ঝুঁকি, যাচাই প্রয়োজন) এবং BLOCK (উচ্চ ঝুঁকি, অসঙ্গতি বা যোগসাজশের সতর্কতা)। এটি কেবল অডিট সহায়িকা—চূড়ান্ত সিদ্ধান্ত কর্মকর্তা নেবেন।",
  },
  ar: {
    headingPre: "كيف يعمل",
    headingAccent: "NEXUSPROOF",
    headingPost: "",
    subtitle: "من استلام المستند إلى الفحص الجنائي عبر 6 سجلات خلال ثوانٍ",
    step1Title: "1. المحقق",
    step1Desc: "يرفع المحقق ملف PDF أو مسحاً ضوئياً أو ملاحظات ميدانية",
    step2Title: "2. الاستخراج",
    step2Desc: "يلتقط OCR وNER وإخفاء الهوية الكيانات في الوقت الفعلي",
    step3Title: "3. المحرك الجنائي",
    step3Bullets: [
      "مطابقة 6 سجلات عامة ومالية",
      "نماذج الرسم البياني والذكاء تقيس مخاطر التواطؤ",
      "كشف الحلقات الدائرية والشركات الوهمية",
    ],
    riskLabel: "درجة المخاطر",
    step4Title: "4. القرار",
    step4Desc: "تقييم درجة المخاطر وفق قواعد السياسة والعتبات",
    approveTitle: "APPROVE",
    approveDesc: "مخاطر منخفضة · السجلات متسقة",
    flagTitle: "FLAG",
    flagDesc: "مخاطر متوسطة · يوصى بالمراجعة",
    blockTitle: "BLOCK",
    blockDesc: "مخاطر عالية · تنبيه تواطؤ",
    pause: "إيقاف الحركة",
    play: "تشغيل الحركة",
    stepCaptions: [
      "الخطوة 1 (المحقق): يرفع الضابط ملف المناقصة أو المستند الممسوح.",
      "الخطوة 2 (الاستخراج): استخراج الأسماء والمعرفات والمبالغ مع إخفاء البيانات الحساسة.",
      "الخطوة 3 (المحرك الجنائي): تحليل الروابط وحساب درجة المخاطر.",
      "الخطوة 4 (القرار): تقييم النتيجة مقابل قواعد السياسة.",
      "النتيجة — APPROVE (مخاطر منخفضة): لم يتم العثور على حلقات دائرية أو مؤشرات تواطؤ.",
      "النتيجة — FLAG (مخاطر متوسطة): روابط غير معتادة أو بيانات ناقصة تتطلب مراجعة بشرية.",
      "النتيجة — BLOCK (مخاطر عالية): مؤشرات قوية على مدفوعات دائرية أو تنسيق عطاءات.",
    ],
    guideTitle: "كيفية قراءة هذا المسار:",
    guideText:
      "يمر كل ملف مرفوع عبر 4 مراحل آلية: استلام المستند، استخراج النصوص والكيانات، التقييم الجنائي للروابط، ثم التوجيه وفق السياسة (APPROVE أو FLAG أو BLOCK). هذا فحص استرشادي لدعم قرار المراجع البشري.",
  },
  es: {
    headingPre: "CÓMO FUNCIONA",
    headingAccent: "NEXUSPROOF",
    headingPost: "",
    subtitle: "De la recepción documental al análisis forense en 6 registros en segundos",
    step1Title: "1. INVESTIGADOR",
    step1Desc: "El investigador sube PDF de licitación, escaneo o notas",
    step2Title: "2. EXTRACCIÓN",
    step2Desc: "OCR, NER y enmascaramiento PII capturan entidades al instante",
    step3Title: "3. MOTOR FORENSE",
    step3Bullets: [
      "Cruza 6 registros públicos y financieros",
      "Modelos de grafos evalúan riesgo de colusión",
      "Detecta flujos circulares y empresas fantasma",
    ],
    riskLabel: "PUNTUACIÓN DE RIESGO",
    step4Title: "4. DECISIÓN",
    step4Desc: "Evaluación del riesgo según reglas y umbrales",
    approveTitle: "APPROVE",
    approveDesc: "Riesgo bajo · Registros consistentes",
    flagTitle: "FLAG",
    flagDesc: "Riesgo medio · Revisión recomendada",
    blockTitle: "BLOCK",
    blockDesc: "Riesgo alto · Alerta de colusión",
    pause: "Pausar animación",
    play: "Reproducir animación",
    stepCaptions: [
      "Paso 1 (Investigador): El funcionario carga el PDF, escaneo o registro.",
      "Paso 2 (Extracción): OCR y entidades extraen nombres, IDs y montos ocultando PII.",
      "Paso 3 (Motor Forense): Reglas y grafos calculan la puntuación de riesgo.",
      "Paso 4 (Decisión): El puntaje se evalúa frente a los umbrales de política.",
      "Resultado — APPROVE (Riesgo bajo): Sin ciclos ni señales de colusión.",
      "Resultado — FLAG (Riesgo medio): Vínculos inusuales o datos faltantes; revisar manualmente.",
      "Resultado — BLOCK (Riesgo alto): Fuertes señales de pagos circulares o coordinación.",
    ],
    guideTitle: "Cómo interpretar este flujo:",
    guideText:
      "Cada archivo pasa por 4 etapas: recepción, extracción, evaluación forense y decisión (APPROVE, FLAG o BLOCK). Es una guía de apoyo para el auditor humano.",
  },
  fr: {
    headingPre: "FONCTIONNEMENT DE",
    headingAccent: "NEXUSPROOF",
    headingPost: "",
    subtitle: "De la réception du document au contrôle forensique en quelques secondes",
    step1Title: "1. ENQUÊTEUR",
    step1Desc: "L'agent importe un PDF d'appel d'offres, un scan ou des notes",
    step2Title: "2. EXTRACTION",
    step2Desc: "OCR, NER et masquage PII extraient les entités en temps réel",
    step3Title: "3. MOTEUR FORENSIQUE",
    step3Bullets: [
      "Croise 6 registres publics et financiers",
      "Les graphes évaluent le risque de collusion",
      "Détecte les circuits circulaires et sociétés écrans",
    ],
    riskLabel: "SCORE DE RISQUE",
    step4Title: "4. DÉCISION",
    step4Desc: "Score évalué selon les seuils réglementaires",
    approveTitle: "APPROVE",
    approveDesc: "Risque faible · Données cohérentes",
    flagTitle: "FLAG",
    flagDesc: "Risque moyen · Vérification requise",
    blockTitle: "BLOCK",
    blockDesc: "Risque élevé · Alerte collusion",
    pause: "Mettre en pause",
    play: "Lire l'animation",
    stepCaptions: [
      "Étape 1 (Enquêteur) : L'agent importe le PDF ou le document numérisé.",
      "Étape 2 (Extraction) : OCR et NER extraient noms, ID et montants avec masquage PII.",
      "Étape 3 (Moteur Forensique) : Analyse des liens et calcul du score de risque.",
      "Étape 4 (Décision) : Évaluation par rapport aux seuils de conformité.",
      "Résultat — APPROVE (Risque faible) : Aucun circuit circulaire détecté.",
      "Résultat — FLAG (Risque moyen) : Liens inhabituels ou données manquantes à vérifier.",
      "Résultat — BLOCK (Risque élevé) : Indices forts de flux circulaires ou de collusion.",
    ],
    guideTitle: "Comment lire ce processus :",
    guideText:
      "Chaque document suit 4 étapes automatisées : réception, extraction, notation forensique et orientation (APPROVE, FLAG ou BLOCK) pour assister l'auditeur.",
  },
  de: {
    headingPre: "SO ARBEITET",
    headingAccent: "NEXUSPROOF",
    headingPost: "",
    subtitle: "Vom Dokumenteneingang zur forensischen 6-Register-Prüfung in Sekunden",
    step1Title: "1. PRÜFER",
    step1Desc: "Prüfer lädt Vergabe-PDF, Scan oder Notizen hoch",
    step2Title: "2. EXTRAKTION",
    step2Desc: "OCR, NER & PII-Maskierung erfassen Entitäten in Echtzeit",
    step3Title: "3. FORENSIK-ENGINE",
    step3Bullets: [
      "Prüft 6 öffentliche & Finanzregister",
      "Graphenmodelle bewerten Abspracherisiken",
      "Erkennt Geld-Kreisläufe & Scheinfirmen",
    ],
    riskLabel: "RISIKO-SCORE",
    step4Title: "4. ENTSCHEIDUNG",
    step4Desc: "Bewertung anhand von Richtlinien und Schwellenwerten",
    approveTitle: "APPROVE",
    approveDesc: "Geringes Risiko · Konsistent",
    flagTitle: "FLAG",
    flagDesc: "Mittleres Risiko · Prüfung empfohlen",
    blockTitle: "BLOCK",
    blockDesc: "Hohes Risiko · Absprache-Warnung",
    pause: "Animation pausieren",
    play: "Animation abspielen",
    stepCaptions: [
      "Schritt 1 (Prüfer): PDF, Scan oder Beleg wird hochgeladen.",
      "Schritt 2 (Extraktion): OCR & NER erfassen Namen, IDs und Beträge mit PII-Schutz.",
      "Schritt 3 (Forensik-Engine): Regeln & Graphen berechnen den Risiko-Score.",
      "Schritt 4 (Entscheidung): Abgleich mit Schwellenwerten.",
      "Ergebnis — APPROVE (Geringes Risiko): Keine Kreisläufe oder Hinweise gefunden.",
      "Ergebnis — FLAG (Mittleres Risiko): Ungewöhnliche Verknüpfungen manuell prüfen.",
      "Ergebnis — BLOCK (Hohes Risiko): Starke Hinweise auf Zirkulärzahlungen oder Absprachen.",
    ],
    guideTitle: "Hinweise zum Ablauf:",
    guideText:
      "Jede Datei durchläuft 4 Stufen: Eingang, Extraktion, Forensik-Bewertung und Entscheidungsempfehlung (APPROVE, FLAG oder BLOCK) zur Unterstützung des Prüfers.",
  },
  hi: {
    headingPre: "",
    headingAccent: "NEXUSPROOF",
    headingPost: "कैसे काम करता है",
    subtitle: "दस्तावेज़ अपलोड से कुछ सेकंड में 6-रजिस्ट्री फॉरेंसिक विश्लेषण",
    step1Title: "1. जाँचकर्ता",
    step1Desc: "अधिकारी टेंडर PDF, स्कैन या नोट्स अपलोड करते हैं",
    step2Title: "2. निष्कर्षण",
    step2Desc: "OCR, NER और PII मास्किंग रीयल-टाइम में डेटा निकालते हैं",
    step3Title: "3. फॉरेंसिक इंजन",
    step3Bullets: [
      "6 सार्वजनिक और वित्तीय रजिस्ट्रियों की जाँच",
      "ग्राफ मॉडल मिलीभगत जोखिम का आकलन करते हैं",
      "चक्रिय भुगतान और शेल कंपनी की पहचान",
    ],
    riskLabel: "जोखिम स्कोर",
    step4Title: "4. निर्णय",
    step4Desc: "नीति नियमों के अनुसार जोखिम स्कोर का मूल्यांकन",
    approveTitle: "APPROVE",
    approveDesc: "कम जोखिम · रिकॉर्ड संगत",
    flagTitle: "FLAG",
    flagDesc: "मध्यम जोखिम · समीक्षा आवश्यक",
    blockTitle: "BLOCK",
    blockDesc: "उच्च जोखिम · मिलीभगत चेतावनी",
    pause: "एनिमेशन रोकें",
    play: "एनिमेशन चलाएँ",
    stepCaptions: [
      "चरण 1 (जाँचकर्ता): अधिकारी टेंडर PDF या स्कैन अपलोड करता है।",
      "चरण 2 (निष्कर्षण): OCR नाम, आईडी और राशि निकालता है और PII छिपाता है।",
      "चरण 3 (फॉरेंसिक इंजन): नियम और ग्राफ जोखिम स्कोर की गणना करते हैं।",
      "चरण 4 (निर्णय): नीति सीमाओं के आधार पर परिणाम तय होता है।",
      "परिणाम — APPROVE (कम जोखिम): कोई चक्रिय लेनदेन या मिलीभगत नहीं मिली।",
      "परिणाम — FLAG (मध्यम जोखिम): असामान्य लिंक या अधूरी जानकारी; मैन्युअल जाँच करें।",
      "परिणाम — BLOCK (उच्च जोखिम): चक्रिय भुगतान या बोली समन्वय के मजबूत संकेत।",
    ],
    guideTitle: "इस प्रक्रिया को कैसे समझें:",
    guideText:
      "हर दस्तावेज़ 4 चरणों से गुजरता है—अपलोड, पाठ निष्कर्षण, फॉरेंसिक स्कोरिंग और नीति निर्णय (APPROVE, FLAG या BLOCK)। यह अधिकारी की सहायता के लिए है।",
  },
  zh: {
    headingPre: "",
    headingAccent: "NEXUSPROOF",
    headingPost: "工作原理",
    subtitle: "数秒内完成从文件上传到 6 个登记处的法务核查",
    step1Title: "1. 审计员",
    step1Desc: "审计员上传招标 PDF、扫描件或台账",
    step2Title: "2. 智能提取",
    step2Desc: "OCR、NER 与隐私脱敏实时提取实体信息",
    step3Title: "3. 法务引擎",
    step3Bullets: [
      "交叉核对 6 个公共与金融登记处",
      "图谱模型评估串通风险",
      "识别资金回流环与空壳异常",
    ],
    riskLabel: "风险评分",
    step4Title: "4. 决策辅助",
    step4Desc: "依据政策阈值评估风险等级",
    approveTitle: "APPROVE",
    approveDesc: "低风险 · 记录一致",
    flagTitle: "FLAG",
    flagDesc: "中风险 · 建议人工复核",
    blockTitle: "BLOCK",
    blockDesc: "高风险 · 串通预警",
    pause: "暂停动画",
    play: "播放动画",
    stepCaptions: [
      "第 1 步（审计员）：上传招标 PDF、扫描件或财务文件。",
      "第 2 步（提取）：OCR 与实体识别提取名称、编号与金额并脱敏隐私信息。",
      "第 3 步（法务引擎）：规则与关系图谱计算风险评分。",
      "第 4 步（决策）：对照政策阈值给出处理建议。",
      "结果 — APPROVE（低风险）：未发现循环付款或串通信号。",
      "结果 — FLAG（中风险）：发现异常关联或缺失信息，建议人工复核。",
      "结果 — BLOCK（高风险）：存在强循环付款或围标信号。",
    ],
    guideTitle: "流程说明：",
    guideText:
      "每份文件依次经过接收、提取、法务评分和策略判定四个阶段，并输出 APPROVE、FLAG 或 BLOCK 辅助提示供审计员复核。",
  },
  ja: {
    headingPre: "",
    headingAccent: "NEXUSPROOF",
    headingPost: "の仕組み",
    subtitle: "書類のアップロードから数秒で6レジストリの法務検証を実施",
    step1Title: "1. 監査官",
    step1Desc: "監査官がPDF・スキャン書類・台帳をアップロード",
    step2Title: "2. 情報抽出",
    step2Desc: "OCR・NER・PIIマスキングでリアルタイム抽出",
    step3Title: "3. 法務エンジン",
    step3Bullets: [
      "6つの公的・金融レジストリを照合",
      "グラフ分析で談合リスクを算出",
      "循環取引やペーパーカンパニーを検知",
    ],
    riskLabel: "リスクスコア",
    step4Title: "4. 判定補助",
    step4Desc: "ポリシー基準に基づきリスクを評価",
    approveTitle: "APPROVE",
    approveDesc: "低リスク · 整合性確認",
    flagTitle: "FLAG",
    flagDesc: "中リスク · 手動確認推奨",
    blockTitle: "BLOCK",
    blockDesc: "高リスク · 談合警告",
    pause: "一時停止",
    play: "再生",
    stepCaptions: [
      "ステップ1（監査官）：入札PDFやスキャン書類をアップロードします。",
      "ステップ2（抽出）：OCRと固有表現抽出により氏名・ID・金額を読み取り、PIIを保護します。",
      "ステップ3（法務エンジン）：ルールと関連図からリスクスコアを算出します。",
      "ステップ4（判定）：基準値と照合して次の対応を提示します。",
      "結果 — APPROVE（低リスク）：循環取引や談合の兆候は見つかりませんでした。",
      "結果 — FLAG（中リスク）：不自然な関連や不足情報があり、確認が必要です。",
      "結果 — BLOCK（高リスク）：循環送金や入札協調の強い兆候が検出されました。",
    ],
    guideTitle: "このフローの見方：",
    guideText:
      "アップロードされた書類は「受付・抽出・法務スコア算出・判定」の4段階で処理され、APPROVE / FLAG / BLOCK の3つの参考ステータスを表示します。",
  },
};

const RISK_STATES = [
  { score: "14", badge: "LOW", tone: "low" },
  { score: "14", badge: "LOW", tone: "low" },
  { score: "48", badge: "MED", tone: "med" },
  { score: "48", badge: "MED", tone: "med" },
  { score: "14", badge: "LOW", tone: "low" },
  { score: "54", badge: "FLAG", tone: "med" },
  { score: "86", badge: "HIGH", tone: "high" },
] as const;

export function EvidenceFlow({ lang }: { lang: Language }) {
  const c = COPY[lang] ?? COPY.en!;
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(true);
  const [activeStep, setActiveStep] = useState(0);
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => {
      setVisible(entry.isIntersecting);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (paused || !visible) return;
    const timer = window.setInterval(() => {
      setActiveStep((prev) => (prev + 1) % 7);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [paused, visible]);

  const actionLabel = paused ? c.play : c.pause;
  const risk = RISK_STATES[activeStep] ?? RISK_STATES[0];

  return (
    <section
      className="evidence-flow"
      ref={sectionRef}
      data-paused={!visible || paused}
      aria-label={`${c.headingPre} ${c.headingAccent} ${c.headingPost}`.trim()}
    >
      <header className="ef-header">
        <div className="ef-title-wrap">
          <h2>
            {c.headingPre ? `${c.headingPre} ` : ""}
            <span className="ef-accent">{c.headingAccent}</span> {c.headingPost}
          </h2>
          <p className="ef-subtitle">{c.subtitle}</p>
          <div className="ef-dots" aria-hidden>
            {[0, 1, 2, 3, 4, 5, 6].map((idx) => (
              <button
                key={idx}
                type="button"
                tabIndex={-1}
                onClick={() => setActiveStep(idx)}
                className={idx === activeStep ? "ef-dot active" : "ef-dot"}
              />
            ))}
          </div>
        </div>
        <button
          type="button"
          className="ef-pause-btn"
          aria-label={actionLabel}
          title={actionLabel}
          onClick={() => setPaused((p) => !p)}
        >
          {paused ? <Play size={15} /> : <Pause size={15} />}
        </button>
      </header>

      <div className="ef-stage">
        {/* Step 1 */}
        <article className={`ef-card ${activeStep === 0 ? "is-active" : ""}`}>
          <span className="ef-step-label">{c.step1Title}</span>
          <div className="ef-orb-ring">
            <div className="ef-orb">
              <UserCheck size={24} strokeWidth={1.75} aria-hidden />
            </div>
          </div>
          <p className="ef-card-desc">{c.step1Desc}</p>
        </article>

        <div className={`ef-connector ${activeStep === 0 ? "is-flowing" : ""}`} aria-hidden>
          <span className="ef-pulse-dot" />
        </div>

        {/* Step 2 */}
        <article className={`ef-card ${activeStep === 1 ? "is-active" : ""}`}>
          <span className="ef-step-label">{c.step2Title}</span>
          <div className="ef-orb-ring ef-scan-box">
            <div className="ef-orb">
              <ScanLine size={24} strokeWidth={1.75} aria-hidden />
              <i className="ef-scan-beam" />
            </div>
          </div>
          <p className="ef-card-desc">{c.step2Desc}</p>
        </article>

        <div className={`ef-connector ${activeStep === 1 ? "is-flowing" : ""}`} aria-hidden>
          <span className="ef-pulse-dot" />
        </div>

        {/* Step 3 - Center Featured Engine */}
        <article className={`ef-card ef-card-engine ${activeStep === 2 ? "is-active" : ""}`}>
          <span className="ef-step-label">{c.step3Title}</span>
          <div className="ef-engine-emblem" aria-hidden>
            <div className="ef-engine-diamond" />
            <div className="ef-engine-shield">
              <ShieldAlert size={24} strokeWidth={1.75} />
              <span className="ef-engine-search">
                <Search size={11} strokeWidth={2.5} />
              </span>
            </div>
          </div>
          <ul className="ef-bullets">
            {c.step3Bullets.map((b, i) => (
              <li key={i}>
                <Check size={13} strokeWidth={2.5} aria-hidden />
                <span>{b}</span>
              </li>
            ))}
          </ul>
          <div className={`ef-risk-box ef-risk-${risk.tone}`}>
            <span className="ef-risk-label">{c.riskLabel}</span>
            <div className="ef-risk-readout">
              <strong>{risk.score}</strong>
              <span className="ef-risk-badge">{risk.badge}</span>
            </div>
          </div>
        </article>

        <div className={`ef-connector ${activeStep === 2 ? "is-flowing" : ""}`} aria-hidden>
          <span className="ef-pulse-dot" />
        </div>

        {/* Step 4 */}
        <article className={`ef-card ${activeStep === 3 ? "is-active" : ""}`}>
          <span className="ef-step-label">{c.step4Title}</span>
          <div className="ef-orb-ring">
            <div className="ef-orb">
              <BrainCircuit size={24} strokeWidth={1.75} aria-hidden />
            </div>
          </div>
          <p className="ef-card-desc">{c.step4Desc}</p>
        </article>

        {/* Branching Outcomes (Steps 4, 5, 6) */}
        <div
          className={`ef-outcomes ${activeStep >= 3 ? "is-highlighted" : ""}`}
          data-outcome={activeStep === 4 ? "approve" : activeStep === 5 ? "flag" : activeStep === 6 ? "block" : "none"}
        >
          <div className={`ef-outcome ef-approve ${activeStep === 4 ? "is-selected" : ""}`}>
            <CheckCircle2 size={16} aria-hidden />
            <div>
              <strong>{c.approveTitle}</strong>
              <span>{c.approveDesc}</span>
            </div>
          </div>
          <div className={`ef-outcome ef-flag ${activeStep === 5 ? "is-selected" : ""}`}>
            <Flag size={16} aria-hidden />
            <div>
              <strong>{c.flagTitle}</strong>
              <span>{c.flagDesc}</span>
            </div>
          </div>
          <div className={`ef-outcome ef-block ${activeStep === 6 ? "is-selected" : ""}`}>
            <XCircle size={16} aria-hidden />
            <div>
              <strong>{c.blockTitle}</strong>
              <span>{c.blockDesc}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Live Step Caption + Permanent Plain-Language Awareness Text */}
      <div className="ef-explainer">
        <div className="ef-live-caption" role="status" aria-live="polite">
          <span className="ef-live-dot" aria-hidden />
          <span>{c.stepCaptions[activeStep]}</span>
        </div>
        <div className="ef-awareness-note">
          <Info size={16} aria-hidden />
          <p>
            <strong>{c.guideTitle}</strong> {c.guideText}
          </p>
        </div>
      </div>
    </section>
  );
}
