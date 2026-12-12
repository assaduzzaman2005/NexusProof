import type { Language } from "./i18n";

export interface DashboardText {
  navVerify: string;
  navDashboard: string;
  title: string;
  subtitle: string;
  refresh: string;
  updated: string;
  loading: string;
  offline: string;
  noData: string;
  kpiRecords: string;
  kpiRecordsNote: string;
  kpiCases: string;
  kpiCasesNote: string;
  kpiReviews: string;
  kpiReviewsNote: string;
  kpiAudit: string;
  auditIntact: string;
  auditBroken: string;
  entries: string;
  casesTitle: string;
  casesSub: string;
  openCase: string;
  alertsWord: string;
  meshTitle: string;
  meshSub: string;
  recordsWord: string;
  coreTag: string;
  globalTag: string;
  evidenceTitle: string;
  evidenceSub: string;
  graphLinks: string;
  sysTitle: string;
  sysSub: string;
  sysDb: string;
  sysOcr: string;
  sysNer: string;
  sysApi: string;
  sysOk: string;
  sysLimited: string;
  auditTitle: string;
  auditSub: string;
  loopRisk: string;
  queueTabPending?: string;
  queueTabDone?: string;
  queueTabAll?: string;
  markDoneBtn?: string;
  reopenBtn?: string;
  deleteBtn?: string;
  doneBadge?: string;
  notePlaceholder?: string;
  noPendingQueue?: string;
  noCompletedQueue?: string;
  uploadedTag?: string;
}

const EN: DashboardText = {
  navVerify: "Verify",
  navDashboard: "Dashboard",
  title: "Operations dashboard",
  subtitle: "Live overview of registries, cases, reviews and audit integrity.",
  refresh: "Refresh",
  updated: "Updated",
  loading: "Loading…",
  offline: "The verification API is not reachable. Dashboard data appears as soon as it is online.",
  noData: "No data yet",
  kpiRecords: "Records indexed",
  kpiRecordsNote: "across the registry mesh",
  kpiCases: "Cases analysed",
  kpiCasesNote: "in the case portfolio",
  kpiReviews: "Pending reviews",
  kpiReviewsNote: "awaiting a human decision",
  kpiAudit: "Audit chain",
  auditIntact: "Hash chain intact",
  auditBroken: "Chain broken",
  entries: "entries",
  casesTitle: "Case portfolio",
  casesSub: "Open any case to see its full verification dossier.",
  openCase: "Open",
  alertsWord: "alerts",
  meshTitle: "Registry mesh",
  meshSub: "Records indexed per registry.",
  recordsWord: "records",
  coreTag: "Core",
  globalTag: "Global",
  evidenceTitle: "Evidence status",
  evidenceSub: "How links in the knowledge graph are classified.",
  graphLinks: "graph links",
  sysTitle: "System health",
  sysSub: "Engine components",
  sysDb: "Case database",
  sysOcr: "OCR engine",
  sysNer: "Entity model",
  sysApi: "API version",
  sysOk: "Ready",
  sysLimited: "Fallback",
  auditTitle: "Audit trail",
  auditSub: "Latest tamper-evident events.",
  loopRisk: "Loop risk",
};

const BN: DashboardText = {
  navVerify: "যাচাই",
  navDashboard: "ড্যাশবোর্ড",
  title: "অপারেশন ড্যাশবোর্ড",
  subtitle: "রেজিস্ট্রি, কেস, পর্যালোচনা ও অডিট অখণ্ডতার সরাসরি চিত্র।",
  refresh: "রিফ্রেশ",
  updated: "হালনাগাদ",
  loading: "লোড হচ্ছে…",
  offline: "যাচাই API এখন পাওয়া যাচ্ছে না। অনলাইন হলেই ড্যাশবোর্ডের তথ্য দেখা যাবে।",
  noData: "এখনও কোনো তথ্য নেই",
  kpiRecords: "ইনডেক্স করা রেকর্ড",
  kpiRecordsNote: "রেজিস্ট্রি মেশ জুড়ে",
  kpiCases: "বিশ্লেষিত কেস",
  kpiCasesNote: "কেস পোর্টফোলিওতে",
  kpiReviews: "অপেক্ষমাণ পর্যালোচনা",
  kpiReviewsNote: "মানুষের সিদ্ধান্তের অপেক্ষায়",
  kpiAudit: "অডিট চেইন",
  auditIntact: "হ্যাশ চেইন অক্ষত",
  auditBroken: "চেইন ভাঙা",
  entries: "এন্ট্রি",
  casesTitle: "কেস পোর্টফোলিও",
  casesSub: "পূর্ণ যাচাই ডসিয়ার দেখতে যেকোনো কেস খুলুন।",
  openCase: "খুলুন",
  alertsWord: "সতর্কতা",
  meshTitle: "রেজিস্ট্রি মেশ",
  meshSub: "প্রতিটি রেজিস্ট্রিতে ইনডেক্স করা রেকর্ড।",
  recordsWord: "রেকর্ড",
  coreTag: "মূল",
  globalTag: "গ্লোবাল",
  evidenceTitle: "প্রমাণের অবস্থা",
  evidenceSub: "নলেজ গ্রাফের লিংক কীভাবে শ্রেণিবদ্ধ।",
  graphLinks: "গ্রাফ লিংক",
  sysTitle: "সিস্টেম স্বাস্থ্য",
  sysSub: "ইঞ্জিনের উপাদান",
  sysDb: "কেস ডেটাবেস",
  sysOcr: "OCR ইঞ্জিন",
  sysNer: "এনটিটি মডেল",
  sysApi: "API সংস্করণ",
  sysOk: "প্রস্তুত",
  sysLimited: "ফলব্যাক",
  auditTitle: "অডিট ট্রেইল",
  auditSub: "সাম্প্রতিক টেম্পার-প্রুফ ইভেন্ট।",
  loopRisk: "লুপ ঝুঁকি",
};

const AR: DashboardText = {
  navVerify: "التحقق",
  navDashboard: "لوحة المعلومات",
  title: "لوحة العمليات",
  subtitle: "نظرة مباشرة على السجلات والقضايا والمراجعات وسلامة التدقيق.",
  refresh: "تحديث",
  updated: "آخر تحديث",
  loading: "جارٍ التحميل…",
  offline: "تعذّر الوصول إلى واجهة التحقق. ستظهر البيانات فور عودتها للعمل.",
  noData: "لا توجد بيانات بعد",
  kpiRecords: "السجلات المفهرسة",
  kpiRecordsNote: "عبر شبكة السجلات",
  kpiCases: "القضايا المحلَّلة",
  kpiCasesNote: "في محفظة القضايا",
  kpiReviews: "مراجعات معلّقة",
  kpiReviewsNote: "بانتظار قرار بشري",
  kpiAudit: "سلسلة التدقيق",
  auditIntact: "السلسلة سليمة",
  auditBroken: "السلسلة مكسورة",
  entries: "إدخالات",
  casesTitle: "محفظة القضايا",
  casesSub: "افتح أي قضية لعرض ملف التحقق الكامل.",
  openCase: "فتح",
  alertsWord: "تنبيهات",
  meshTitle: "شبكة السجلات",
  meshSub: "السجلات المفهرسة لكل سجل.",
  recordsWord: "سجل",
  coreTag: "أساسي",
  globalTag: "عالمي",
  evidenceTitle: "حالة الأدلة",
  evidenceSub: "كيف تُصنَّف الروابط في الرسم المعرفي.",
  graphLinks: "رابط",
  sysTitle: "صحة النظام",
  sysSub: "مكوّنات المحرّك",
  sysDb: "قاعدة القضايا",
  sysOcr: "محرك OCR",
  sysNer: "نموذج الكيانات",
  sysApi: "إصدار الواجهة",
  sysOk: "جاهز",
  sysLimited: "بديل",
  auditTitle: "سجل التدقيق",
  auditSub: "أحدث الأحداث المحمية من العبث.",
  loopRisk: "خطر الحلقة",
};

const ES: DashboardText = {
  navVerify: "Verificar",
  navDashboard: "Panel",
  title: "Panel de operaciones",
  subtitle: "Vista en vivo de registros, casos, revisiones e integridad de auditoría.",
  refresh: "Actualizar",
  updated: "Actualizado",
  loading: "Cargando…",
  offline: "La API de verificación no está disponible. Los datos aparecerán en cuanto vuelva a estar en línea.",
  noData: "Aún no hay datos",
  kpiRecords: "Registros indexados",
  kpiRecordsNote: "en toda la red de registros",
  kpiCases: "Casos analizados",
  kpiCasesNote: "en la cartera de casos",
  kpiReviews: "Revisiones pendientes",
  kpiReviewsNote: "a la espera de decisión humana",
  kpiAudit: "Cadena de auditoría",
  auditIntact: "Cadena íntegra",
  auditBroken: "Cadena rota",
  entries: "entradas",
  casesTitle: "Cartera de casos",
  casesSub: "Abra un caso para ver su expediente de verificación completo.",
  openCase: "Abrir",
  alertsWord: "alertas",
  meshTitle: "Red de registros",
  meshSub: "Registros indexados por registro.",
  recordsWord: "registros",
  coreTag: "Núcleo",
  globalTag: "Global",
  evidenceTitle: "Estado de la evidencia",
  evidenceSub: "Cómo se clasifican los vínculos del grafo.",
  graphLinks: "vínculos",
  sysTitle: "Estado del sistema",
  sysSub: "Componentes del motor",
  sysDb: "Base de casos",
  sysOcr: "Motor OCR",
  sysNer: "Modelo de entidades",
  sysApi: "Versión de API",
  sysOk: "Listo",
  sysLimited: "Alternativo",
  auditTitle: "Pista de auditoría",
  auditSub: "Últimos eventos a prueba de manipulación.",
  loopRisk: "Riesgo de bucle",
};

const FR: DashboardText = {
  navVerify: "Vérifier",
  navDashboard: "Tableau de bord",
  title: "Tableau de bord opérationnel",
  subtitle: "Vue en direct des registres, dossiers, revues et de l'intégrité d'audit.",
  refresh: "Actualiser",
  updated: "Mis à jour",
  loading: "Chargement…",
  offline: "L'API de vérification est injoignable. Les données s'afficheront dès son retour en ligne.",
  noData: "Aucune donnée pour l'instant",
  kpiRecords: "Enregistrements indexés",
  kpiRecordsNote: "sur l'ensemble des registres",
  kpiCases: "Dossiers analysés",
  kpiCasesNote: "dans le portefeuille",
  kpiReviews: "Revues en attente",
  kpiReviewsNote: "en attente d'une décision humaine",
  kpiAudit: "Chaîne d'audit",
  auditIntact: "Chaîne intègre",
  auditBroken: "Chaîne rompue",
  entries: "entrées",
  casesTitle: "Portefeuille de dossiers",
  casesSub: "Ouvrez un dossier pour voir son rapport de vérification complet.",
  openCase: "Ouvrir",
  alertsWord: "alertes",
  meshTitle: "Réseau de registres",
  meshSub: "Enregistrements indexés par registre.",
  recordsWord: "enreg.",
  coreTag: "Cœur",
  globalTag: "Global",
  evidenceTitle: "Statut des preuves",
  evidenceSub: "Classification des liens du graphe de connaissances.",
  graphLinks: "liens",
  sysTitle: "État du système",
  sysSub: "Composants du moteur",
  sysDb: "Base des dossiers",
  sysOcr: "Moteur OCR",
  sysNer: "Modèle d'entités",
  sysApi: "Version de l'API",
  sysOk: "Prêt",
  sysLimited: "Repli",
  auditTitle: "Piste d'audit",
  auditSub: "Derniers événements infalsifiables.",
  loopRisk: "Risque de boucle",
};

const DE: DashboardText = {
  navVerify: "Prüfen",
  navDashboard: "Dashboard",
  title: "Betriebs-Dashboard",
  subtitle: "Live-Überblick über Register, Fälle, Prüfungen und Audit-Integrität.",
  refresh: "Aktualisieren",
  updated: "Aktualisiert",
  loading: "Wird geladen…",
  offline: "Die Prüf-API ist nicht erreichbar. Die Daten erscheinen, sobald sie wieder online ist.",
  noData: "Noch keine Daten",
  kpiRecords: "Indexierte Datensätze",
  kpiRecordsNote: "über alle Register",
  kpiCases: "Analysierte Fälle",
  kpiCasesNote: "im Fallportfolio",
  kpiReviews: "Offene Prüfungen",
  kpiReviewsNote: "warten auf menschliche Entscheidung",
  kpiAudit: "Audit-Kette",
  auditIntact: "Hash-Kette intakt",
  auditBroken: "Kette unterbrochen",
  entries: "Einträge",
  casesTitle: "Fallportfolio",
  casesSub: "Öffnen Sie einen Fall für das vollständige Prüfdossier.",
  openCase: "Öffnen",
  alertsWord: "Warnungen",
  meshTitle: "Registernetz",
  meshSub: "Indexierte Datensätze je Register.",
  recordsWord: "Datensätze",
  coreTag: "Kern",
  globalTag: "Global",
  evidenceTitle: "Beweisstatus",
  evidenceSub: "Wie Verknüpfungen im Wissensgraphen eingestuft werden.",
  graphLinks: "Verknüpfungen",
  sysTitle: "Systemzustand",
  sysSub: "Engine-Komponenten",
  sysDb: "Falldatenbank",
  sysOcr: "OCR-Engine",
  sysNer: "Entitätsmodell",
  sysApi: "API-Version",
  sysOk: "Bereit",
  sysLimited: "Fallback",
  auditTitle: "Audit-Trail",
  auditSub: "Neueste manipulationssichere Ereignisse.",
  loopRisk: "Schleifenrisiko",
};

const HI: DashboardText = {
  navVerify: "सत्यापन",
  navDashboard: "डैशबोर्ड",
  title: "ऑपरेशन डैशबोर्ड",
  subtitle: "रजिस्ट्री, केस, समीक्षा और ऑडिट अखंडता की लाइव झलक।",
  refresh: "रीफ़्रेश",
  updated: "अपडेट",
  loading: "लोड हो रहा है…",
  offline: "सत्यापन API उपलब्ध नहीं है। ऑनलाइन होते ही डैशबोर्ड डेटा दिखेगा।",
  noData: "अभी कोई डेटा नहीं",
  kpiRecords: "इंडेक्स किए गए रिकॉर्ड",
  kpiRecordsNote: "रजिस्ट्री मेश में",
  kpiCases: "विश्लेषित केस",
  kpiCasesNote: "केस पोर्टफोलियो में",
  kpiReviews: "लंबित समीक्षाएँ",
  kpiReviewsNote: "मानवीय निर्णय की प्रतीक्षा में",
  kpiAudit: "ऑडिट चेन",
  auditIntact: "हैश चेन सुरक्षित",
  auditBroken: "चेन टूटी",
  entries: "प्रविष्टियाँ",
  casesTitle: "केस पोर्टफोलियो",
  casesSub: "पूरा सत्यापन डोज़ियर देखने के लिए कोई भी केस खोलें।",
  openCase: "खोलें",
  alertsWord: "अलर्ट",
  meshTitle: "रजिस्ट्री मेश",
  meshSub: "प्रति रजिस्ट्री इंडेक्स किए गए रिकॉर्ड।",
  recordsWord: "रिकॉर्ड",
  coreTag: "मुख्य",
  globalTag: "वैश्विक",
  evidenceTitle: "साक्ष्य की स्थिति",
  evidenceSub: "नॉलेज ग्राफ़ के लिंक का वर्गीकरण।",
  graphLinks: "ग्राफ़ लिंक",
  sysTitle: "सिस्टम स्वास्थ्य",
  sysSub: "इंजन घटक",
  sysDb: "केस डेटाबेस",
  sysOcr: "OCR इंजन",
  sysNer: "एंटिटी मॉडल",
  sysApi: "API संस्करण",
  sysOk: "तैयार",
  sysLimited: "फ़ॉलबैक",
  auditTitle: "ऑडिट ट्रेल",
  auditSub: "हाल की छेड़छाड़-रोधी घटनाएँ।",
  loopRisk: "लूप जोखिम",
};

const ZH: DashboardText = {
  navVerify: "核验",
  navDashboard: "仪表盘",
  title: "运营仪表盘",
  subtitle: "实时概览登记库、案件、复核与审计完整性。",
  refresh: "刷新",
  updated: "更新于",
  loading: "加载中…",
  offline: "无法连接核验 API。服务恢复后将自动显示数据。",
  noData: "暂无数据",
  kpiRecords: "已索引记录",
  kpiRecordsNote: "覆盖全部登记库",
  kpiCases: "已分析案件",
  kpiCasesNote: "案件组合中",
  kpiReviews: "待复核",
  kpiReviewsNote: "等待人工决定",
  kpiAudit: "审计链",
  auditIntact: "哈希链完好",
  auditBroken: "链已断裂",
  entries: "条记录",
  casesTitle: "案件组合",
  casesSub: "打开任一案件即可查看完整核验档案。",
  openCase: "打开",
  alertsWord: "条预警",
  meshTitle: "登记库网络",
  meshSub: "各登记库已索引记录数。",
  recordsWord: "条记录",
  coreTag: "核心",
  globalTag: "全球",
  evidenceTitle: "证据状态",
  evidenceSub: "知识图谱中链接的分类情况。",
  graphLinks: "条链接",
  sysTitle: "系统健康",
  sysSub: "引擎组件",
  sysDb: "案件数据库",
  sysOcr: "OCR 引擎",
  sysNer: "实体模型",
  sysApi: "API 版本",
  sysOk: "就绪",
  sysLimited: "备用",
  auditTitle: "审计轨迹",
  auditSub: "最新防篡改事件。",
  loopRisk: "环路风险",
};

const JA: DashboardText = {
  navVerify: "検証",
  navDashboard: "ダッシュボード",
  title: "運用ダッシュボード",
  subtitle: "登録簿・案件・レビュー・監査の完全性をリアルタイムで把握します。",
  refresh: "更新",
  updated: "更新",
  loading: "読み込み中…",
  offline: "検証 API に接続できません。オンラインになり次第データが表示されます。",
  noData: "データはまだありません",
  kpiRecords: "索引済みレコード",
  kpiRecordsNote: "全登録簿の合計",
  kpiCases: "分析済み案件",
  kpiCasesNote: "案件ポートフォリオ内",
  kpiReviews: "保留中のレビュー",
  kpiReviewsNote: "人による判断待ち",
  kpiAudit: "監査チェーン",
  auditIntact: "ハッシュチェーン正常",
  auditBroken: "チェーン破損",
  entries: "件",
  casesTitle: "案件ポートフォリオ",
  casesSub: "案件を開くと検証ドシエ全体を確認できます。",
  openCase: "開く",
  alertsWord: "件のアラート",
  meshTitle: "登録簿ネットワーク",
  meshSub: "登録簿ごとの索引済みレコード数。",
  recordsWord: "件",
  coreTag: "コア",
  globalTag: "グローバル",
  evidenceTitle: "証拠ステータス",
  evidenceSub: "ナレッジグラフのリンク分類。",
  graphLinks: "リンク",
  sysTitle: "システム状態",
  sysSub: "エンジン構成要素",
  sysDb: "案件データベース",
  sysOcr: "OCR エンジン",
  sysNer: "エンティティモデル",
  sysApi: "API バージョン",
  sysOk: "準備完了",
  sysLimited: "代替",
  auditTitle: "監査証跡",
  auditSub: "最新の改ざん検知イベント。",
  loopRisk: "循環リスク",
};

const TABLE: Record<Language, DashboardText> = {
  en: EN,
  bn: BN,
  ar: AR,
  es: ES,
  fr: FR,
  de: DE,
  hi: HI,
  zh: ZH,
  ja: JA,
};

const TRACKER_EXTRA: Record<"en" | "bn", Required<Pick<
  DashboardText,
  | "queueTabPending"
  | "queueTabDone"
  | "queueTabAll"
  | "markDoneBtn"
  | "reopenBtn"
  | "doneBadge"
  | "notePlaceholder"
  | "noPendingQueue"
  | "noCompletedQueue"
  | "uploadedTag"
  | "deleteBtn"
>>> = {
  en: {
    queueTabPending: "Pending Queue",
    queueTabDone: "Completed",
    queueTabAll: "All",
    markDoneBtn: "Investigation Done",
    reopenBtn: "Reopen",
    doneBadge: "Investigation Done",
    notePlaceholder: "Optional completion note...",
    noPendingQueue: "All cases in the queue have completed investigation.",
    noCompletedQueue: "No cases marked completed yet.",
    uploadedTag: "Live Upload",
    deleteBtn: "Delete",
  },
  bn: {
    queueTabPending: "বাকি সিরিয়াল লিস্ট",
    queueTabDone: "তদন্ত সম্পন্ন",
    queueTabAll: "সব কেস",
    markDoneBtn: "তদন্ত সম্পন্ন",
    reopenBtn: "পুনরায় চালু",
    doneBadge: "তদন্ত সম্পন্ন",
    notePlaceholder: "নোট লিখুন (ঐচ্ছিক)...",
    noPendingQueue: "সিরিয়াল লিস্টের সব কেসের তদন্ত সম্পন্ন হয়েছে।",
    noCompletedQueue: "এখনো কোনো কেস সম্পন্ন হিসেবে চিহ্নিত হয়নি।",
    uploadedTag: "লাইভ আপলোড",
    deleteBtn: "মুছুন",
  },
};

export function getDashboardText(lang: Language): DashboardText & typeof TRACKER_EXTRA.en {
  const base = TABLE[lang] || EN;
  const extra = lang === "bn" ? TRACKER_EXTRA.bn : TRACKER_EXTRA.en;
  return { ...extra, ...base };
}
