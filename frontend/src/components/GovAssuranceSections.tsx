"use client";

import {
  ShieldCheck,
  Lock,
  FileCheck,
  EyeOff,
  Repeat2,
  UsersRound,
  Building2,
  Landmark,
  Upload,
  ScanSearch,
  GitFork,
  FileDown,
  Scale,
} from "lucide-react";
import type { Language } from "@/lib/i18n";

interface GovCopy {
  secTitle: string;
  secTag: string;
  assurances: Array<{ title: string; desc: string }>;
  modTitle: string;
  modTag: string;
  modules: Array<{ title: string; desc: string }>;
  sopTitle: string;
  sopTag: string;
  sop: Array<{ step: string; desc: string }>;
  notice: string;
  engine: string;
  edition: string;
}

const GOV_COPY: Record<Language, GovCopy> = {
  en: {
    secTitle: "Data Governance & Security Assurance",
    secTag: "Zero External Exposure",
    assurances: [
      { title: "On-Device Zero-Retention", desc: "Documents stay inside your browser in local mode with no external upload." },
      { title: "SHA-256 Audit Seal", desc: "Every exported dossier carries a tamper-evident cryptographic hash." },
      { title: "Advisory Screening Only", desc: "Analytical flags support, never replace, independent human officer review." },
      { title: "PII Masking Discipline", desc: "Sensitive national IDs and personal identifiers are masked by default." },
    ],
    modTitle: "Supported Verification Modules",
    modTag: "Document-Level Rules",
    modules: [
      { title: "RTGS & Payment Trails", desc: "Trace multi-hop circular transfers, reversals, and split-invoice timing." },
      { title: "Procurement Coordination", desc: "Compare shared bid IPs, submission addresses, and bidder attributes." },
      { title: "Entity & Ownership Links", desc: "Map registration IDs, signatories, and cross-entity relationships." },
      { title: "Collateral & Date Integrity", desc: "Detect double-pledged parcels and post-mortem filing anomalies." },
    ],
    sopTitle: "Standard Operating Procedure (SOP)",
    sopTag: "4-Step Officer Guide",
    sop: [
      { step: "01 · Document Intake", desc: "Upload PDF, scan, or Excel ledger" },
      { step: "02 · Local Extraction", desc: "Bilingual EN + বাংলা OCR & entity read" },
      { step: "03 · Forensic Review", desc: "Inspect ER map, timeline & page quotes" },
      { step: "04 · Dossier Export", desc: "Export SHA-256 sealed audit PDF" },
    ],
    notice:
      "Evidentiary Notice: NexusProof maps document-level links to assist authorized audit officers. It does not query live classified registries or issue official clearances (NOC); all findings require independent verification.",
    engine: "Engine: Local Deterministic Analysis",
    edition: "Edition: Institutional Audit",
  },
  bn: {
    secTitle: "তথ্য নিরাপত্তা ও গভর্ন্যান্স নিশ্চয়তা",
    secTag: "লোকাল এনভায়রনমেন্ট",
    assurances: [
      { title: "অন-ডিভাইস জিরো-রিটেনশন", desc: "নথি ব্রাউজারের বাইরে কোনো সরকারি বা বাইরের সার্ভারে সংরক্ষিত হয় না।" },
      { title: "SHA-256 টেম্পার-প্রুফ সিল", desc: "প্রতিটি এক্সপোর্ট করা ডসিয়ারে ক্রিপ্টোগ্রাফিক হ্যাশ ভেরিফিকেশন থাকে।" },
      { title: "সহায়ক স্ক্রিনিং (NOC নয়)", desc: "সিস্টেম শুধু তথ্য ও লিংক ম্যাপ করে; চূড়ান্ত সিদ্ধান্ত হিউম্যান অফিসারের।" },
      { title: "PII মাস্কিং শৃঙ্খলা", desc: "সংবেদনশীল NID ও ব্যক্তিগত পরিচয় নম্বর ডিফল্টভাবে সুরক্ষিত রাখা হয়।" },
    ],
    modTitle: "সমর্থিত অডিট ও স্ক্রিনিং মডিউল",
    modTag: "নথি-ভিত্তিক বিশ্লেষণ",
    modules: [
      { title: "RTGS ও পেমেন্ট ট্রেইল", desc: "চক্রাকার অর্থ প্রবাহ, রিটার্ন রুট ও সময়ভিত্তিক লেনদেনের ধারা যাচাই।" },
      { title: "দরদাতা সমন্বয় সংকেত", desc: "শেয়ার করা বিড IP, ঠিকানা বা সাবমিশন বৈশিষ্ট্যের তুলনা।" },
      { title: "কর্পোরেট ও মালিকানা লিংক", desc: "কমন ডিরেক্টর, রেজিস্ট্রেশন ও অসঙ্গতিপূর্ণ সত্তা সম্পর্ক বিশ্লেষণ।" },
      { title: "কোল্যাটারাল ও তারিখ যাচাই", desc: "একই সম্পদে একাধিক দাবি বা মৃত্যুর পরের নথিভুক্ত কার্যক্রম শনাক্ত।" },
    ],
    sopTitle: "স্ট্যান্ডার্ড অপারেটিং প্রসিডিউর (SOP)",
    sopTag: "অডিট ওয়ার্কফ্লো",
    sop: [
      { step: "০১ · নথি জমা", desc: "PDF, স্ক্যান বা Excel আপলোড করুন" },
      { step: "০২ · তথ্য পাঠ", desc: "বাংলা ও ইংরেজি OCR দ্বারা পাঠোদ্ধার" },
      { step: "০৩ · সম্পর্ক যাচাই", desc: "ER ডায়াগ্রাম ও পেজ-উদ্ধৃতি মিলিয়ে দেখুন" },
      { step: "০৪ · ডসিয়ার এক্সপোর্ট", desc: "SHA-256 সিলসহ PDF সংরক্ষণ করুন" },
    ],
    notice:
      "বিধিবদ্ধ নোটিশ: NexusProof নথিভিত্তিক সম্পর্ক ও অসঙ্গতি চিহ্নিত করার একটি সহায়ক টুল। এটি কোনো সরকারি ছাড়পত্র (NOC) বা আইনি রায় প্রদান করে না; চূড়ান্ত যাচাই অনুমোদিত কর্মকর্তার মাধ্যমে সম্পন্ন করতে হবে।",
    engine: "ইঞ্জিন: অন-ডিভাইস ডিটারমিনিস্টিক বিশ্লেষণ",
    edition: "সংস্করণ: সরকারি অডিট এডিশন",
  },
  ar: {
    secTitle: "حوكمة البيانات وضمان الأمن",
    secTag: "دون تعريض خارجي",
    assurances: [
      { title: "معالجة محلية دون تخزين", desc: "تبقى المستندات داخل متصفحك دون رفع خارجي." },
      { title: "ختم SHA-256 التشفيري", desc: "يحمل كل ملف مصدر بصمة تشفيرية مضادة للتلاعب." },
      { title: "فحص استرشادي فقط", desc: "المؤشرات التحليلية تدعم المراجع البشري ولا تحل محله." },
      { title: "إخفاء الهوية PII", desc: "تُحجب أرقام الهوية الوطنية والمعرفات الشخصية افتراضياً." },
    ],
    modTitle: "وحدات التحقق المدعومة",
    modTag: "قواعد على مستوى المستند",
    modules: [
      { title: "مسارات RTGS والمدفوعات", desc: "تتبع التحويلات الدائرية والاستردادات وتوقيت الفواتير." },
      { title: "تنسيق العطاءات", desc: "مقارنة عناوين IP المشتركة وعناوين التقديم." },
      { title: "روابط الشركات والملكية", desc: "ربط أرقام السجل والمفوضين بالتوقيع." },
      { title: "الضمانات وتواريخ السجلات", desc: "كشف الرهن المزدوج والتواريخ المتعارضة." },
    ],
    sopTitle: "إجراءات التشغيل القياسية (SOP)",
    sopTag: "دليل من 4 خطوات",
    sop: [
      { step: "01 · استلام المستند", desc: "رفع ملف PDF أو مسح أو Excel" },
      { step: "02 · الاستخراج المحلي", desc: "قراءة OCR واستخراج الكيانات" },
      { step: "03 · المراجعة الجنائية", desc: "فحص الخريطة والجدول الزمني" },
      { step: "04 · تصدير الملف", desc: "تصدير PDF مختوم بـ SHA-256" },
    ],
    notice:
      "إشعار إثباتي: يربط NexusProof الأدلة على مستوى المستند لمساعدة المدققين المعتمدين ولا يصدر تصاريح رسمية.",
    engine: "المحرك: تحليل حتمي محلي",
    edition: "الإصدار: تدقيق مؤسسي",
  },
  es: {
    secTitle: "Gobernanza de Datos y Seguridad",
    secTag: "Sin exposición externa",
    assurances: [
      { title: "Cero retención local", desc: "Los documentos permanecen en su navegador sin envíos externos." },
      { title: "Sello SHA-256", desc: "Cada dossier exportado incluye una firma criptográfica verificable." },
      { title: "Solo cribado consultivo", desc: "Las señales apoyan al auditor humano, nunca lo reemplazan." },
      { title: "Enmascaramiento PII", desc: "Los identificadores nacionales y personales se ocultan por defecto." },
    ],
    modTitle: "Módulos de Verificación",
    modTag: "Reglas documentales",
    modules: [
      { title: "Rutas RTGS y pagos", desc: "Rastrea transferencias circulares y devoluciones." },
      { title: "Coordinación de ofertas", desc: "Compara IPs y direcciones compartidas entre postores." },
      { title: "Vínculos societarios", desc: "Mapea registros, firmantes y relaciones." },
      { title: "Garantías y fechas", desc: "Detecta doble pignoración y fechas conflictivas." },
    ],
    sopTitle: "Procedimiento Operativo Estándar (SOP)",
    sopTag: "Guía de 4 pasos",
    sop: [
      { step: "01 · Recepción", desc: "Subir PDF, escaneo o Excel" },
      { step: "02 · Extracción", desc: "Lectura OCR y entidades" },
      { step: "03 · Revisión forense", desc: "Inspeccionar mapa ER y citas" },
      { step: "04 · Exportación", desc: "Descargar PDF con sello SHA-256" },
    ],
    notice:
      "Aviso probatorio: NexusProof mapea vínculos documentales para asistir a auditores autorizados y no emite autorizaciones oficiales.",
    engine: "Motor: Análisis determinista local",
    edition: "Edición: Auditoría institucional",
  },
  fr: {
    secTitle: "Gouvernance des Données & Sécurité",
    secTag: "Zéro exposition externe",
    assurances: [
      { title: "Zéro rétention locale", desc: "Les documents restent dans votre navigateur sans envoi externe." },
      { title: "Sceau SHA-256", desc: "Chaque dossier exporté contient une empreinte cryptographique." },
      { title: "Analyse consultative", desc: "Les alertes assistent l'auditeur humain sans le remplacer." },
      { title: "Masquage PII", desc: "Les identifiants nationaux et personnels sont masqués par défaut." },
    ],
    modTitle: "Modules de Vérification",
    modTag: "Règles documentaires",
    modules: [
      { title: "Flux RTGS & paiements", desc: "Trace les virements circulaires et remboursements." },
      { title: "Coordination d'offres", desc: "Compare les IP et adresses partagées entre soumissionnaires." },
      { title: "Liens d'entités", desc: "Cartographie les immatriculations et signataires." },
      { title: "Garanties & dates", desc: "Détecte les doubles nantissements et incohérences." },
    ],
    sopTitle: "Procédure Opérationnelle Standard (SOP)",
    sopTag: "Guide en 4 étapes",
    sop: [
      { step: "01 · Réception", desc: "Importer PDF, scan ou Excel" },
      { step: "02 · Extraction", desc: "Lecture OCR et entités" },
      { step: "03 · Contrôle", desc: "Examiner le graphe et les extraits" },
      { step: "04 · Export", desc: "Exporter le PDF scellé SHA-256" },
    ],
    notice:
      "Avis probatoire : NexusProof cartographie les liens documentaires pour assister les auditeurs agréés et ne délivre aucune habilitation officielle.",
    engine: "Moteur : Analyse déterministe locale",
    edition: "Édition : Audit institutionnel",
  },
  de: {
    secTitle: "Datenschutz & Sicherheitsgarantie",
    secTag: "Keine externe Speicherung",
    assurances: [
      { title: "Lokale Verarbeitung", desc: "Dokumente verbleiben lokal im Browser ohne externen Upload." },
      { title: "SHA-256 Prüfsiegel", desc: "Jedes exportierte Dossier enthält einen kryptografischen Hash." },
      { title: "Nur Prüfhinweise", desc: "Signale unterstützen den Prüfer, ersetzen ihn aber nicht." },
      { title: "PII-Maskierung", desc: "Sensible Ausweisnummern sind standardmäßig maskiert." },
    ],
    modTitle: "Unterstützte Prüfmodule",
    modTag: "Dokumentregeln",
    modules: [
      { title: "RTGS & Zahlungswege", desc: "Verfolgt Kreislaufzahlungen und Rückbuchungen." },
      { title: "Bieter-Koordination", desc: "Vergleicht gemeinsame IP-Adressen und Einreichungsorte." },
      { title: "Firmen- & Eigentümerlinks", desc: "Ordnet Register-IDs und Unterzeichner zu." },
      { title: "Sicherheiten & Daten", desc: "Erkennt Doppelverpfändungen und Datumskonflikte." },
    ],
    sopTitle: "Standardarbeitsanweisung (SOP)",
    sopTag: "4-Schritte-Leitfaden",
    sop: [
      { step: "01 · Eingang", desc: "PDF, Scan oder Excel hochladen" },
      { step: "02 · Extraktion", desc: "OCR-Erkennung & Entitäten" },
      { step: "03 · Forensik-Prüfung", desc: "ER-Karte & Zitate prüfen" },
      { step: "04 · Export", desc: "SHA-256-gesiegeltes PDF sichern" },
    ],
    notice:
      "Rechtlicher Hinweis: NexusProof kartiert Dokumentverknüpfungen zur Unterstützung befugter Prüfer und erteilt keine amtlichen Freigaben.",
    engine: "Engine: Lokale deterministische Analyse",
    edition: "Ausgabe: Behörden-Audit",
  },
  hi: {
    secTitle: "डेटा गवर्नेंस और सुरक्षा आश्वासन",
    secTag: "कोई बाहरी एक्सपोज़र नहीं",
    assurances: [
      { title: "ऑन-डिवाइस ज़ीरो-रिटेंशन", desc: "दस्तावेज़ लोकल मोड में आपके ब्राउज़र से बाहर नहीं जाते।" },
      { title: "SHA-256 ऑडिट सील", desc: "प्रत्येक एक्सपोर्ट किए गए PDF में क्रिप्टोग्राफिक हैश होता है।" },
      { title: "केवल सलाहकारी जाँच", desc: "विश्लेषण केवल अधिकारी की सहायता के लिए है, अंतिम निर्णय नहीं।" },
      { title: "PII मास्किंग नियम", desc: "संवेदनशील पहचान संख्या डिफ़ॉल्ट रूप से छिपी रहती है।" },
    ],
    modTitle: "समर्थित सत्यापन मॉड्यूल",
    modTag: "दस्तावेज़ नियम",
    modules: [
      { title: "RTGS और भुगतान मार्ग", desc: "चक्रिय ट्रांसफर और रिफंड की जाँच।" },
      { title: "बोली समन्वय संकेत", desc: "साझा बिड IP और पतों की तुलना।" },
      { title: "संस्था और स्वामित्व लिंक", desc: "रजिस्ट्रेशन आईडी और हस्ताक्षरकर्ताओं का मानचित्रण।" },
      { title: "संपार्श्विक और तिथि जाँच", desc: "दोहरी गिरवी और तिथि विसंगतियों की पहचान।" },
    ],
    sopTitle: "मानक संचालन प्रक्रिया (SOP)",
    sopTag: "4-चरणीय मार्गदर्शिका",
    sop: [
      { step: "01 · दस्तावेज़ अपलोड", desc: "PDF, स्कैन या Excel अपलोड करें" },
      { step: "02 · स्थानीय निष्कर्षण", desc: "OCR और इकाई पहचान" },
      { step: "03 · फॉरेंसिक समीक्षा", desc: "ER मानचित्र और उद्धरण जाँचें" },
      { step: "04 · डोजियर एक्सपोर्ट", desc: "SHA-256 सील सहित PDF डाउनलोड करें" },
    ],
    notice:
      "साक्ष्य सूचना: NexusProof अधिकृत ऑडिट अधिकारियों की सहायता के लिए दस्तावेज़-स्तरीय लिंक मैप करता है और कोई आधिकारिक NOC जारी नहीं करता।",
    engine: "इंजन: स्थानीय निर्धारक विश्लेषण",
    edition: "संस्करण: संस्थागत ऑडिट",
  },
  zh: {
    secTitle: "数据治理与安全保障",
    secTag: "零外部暴露",
    assurances: [
      { title: "本地零留存", desc: "本地模式下文件仅在浏览器内处理，不上传外部服务器。" },
      { title: "SHA-256 防篡改印章", desc: "每份导出的报告均包含可验证的加密哈希。" },
      { title: "仅作辅助筛查", desc: "分析提示用于支持人工审计员，不能替代人工复核。" },
      { title: "隐私信息脱敏", desc: "敏感证件号码默认进行脱敏保护。" },
    ],
    modTitle: "支持的核查模块",
    modTag: "文档级规则",
    modules: [
      { title: "RTGS 与资金路径", desc: "追踪多跳循环转账与退款记录。" },
      { title: "投标协同信号", desc: "比对共享投标 IP 与提交地址。" },
      { title: "实体与股权关联", desc: "映射注册号、签署人与关联方。" },
      { title: "抵押与日期核验", desc: "识别重复抵押与日期冲突异常。" },
    ],
    sopTitle: "标准操作规程 (SOP)",
    sopTag: "4 步操作指南",
    sop: [
      { step: "01 · 文件导入", desc: "上传 PDF、扫描件或 Excel" },
      { step: "02 · 本地提取", desc: "OCR 与实体识别" },
      { step: "03 · 法务复核", desc: "查看关系图谱与原文引述" },
      { step: "04 · 导出报告", desc: "导出带 SHA-256 印章的 PDF" },
    ],
    notice:
      "证据声明：NexusProof 仅对文档内关联进行映射以辅助授权审计员，不代表官方批准或清关证明。",
    engine: "引擎：本地确定性分析",
    edition: "版本：机构审计版",
  },
  ja: {
    secTitle: "データガバナンスとセキュリティ保証",
    secTag: "外部送信なし",
    assurances: [
      { title: "オンデバイス処理", desc: "ローカルモードでは書類はブラウザ外に送信されません。" },
      { title: "SHA-256 監査シール", desc: "出力されるすべてのPDFに改ざん検知ハッシュを付与。" },
      { title: "補助スクリーニング", desc: "分析フラグは担当官の判断を補助する参考情報です。" },
      { title: "PII マスキング", desc: "個人識別番号などはデフォルトで保護・マスクされます。" },
    ],
    modTitle: "対応検証モジュール",
    modTag: "書類レベル規則",
    modules: [
      { title: "RTGS・資金ルート", desc: "循環送金や返金ルートを追跡。" },
      { title: "入札協調シグナル", desc: "共有IPや提出先の重複を比較。" },
      { title: "法人・関係者リンク", desc: "登録番号や署名者の関連性を可視化。" },
      { title: "担保・日付の整合性", desc: "二重担保や死亡後申請などの矛盾を検知。" },
    ],
    sopTitle: "標準作業手順 (SOP)",
    sopTag: "4ステップ手順",
    sop: [
      { step: "01 · 書類受付", desc: "PDF・スキャン・Excelを登録" },
      { step: "02 · ローカル抽出", desc: "OCRと固有表現の読み取り" },
      { step: "03 · 法務確認", desc: "ER図と引用箇所を確認" },
      { step: "04 · PDF出力", desc: "SHA-256付き監査PDFを保存" },
    ],
    notice:
      "証拠に関する注記：NexusProof は権限ある監査官の調査を支援するものであり、公的な承認（NOC）を発行するものではありません。",
    engine: "エンジン：ローカル決定論的分析",
    edition: "エディション：機関監査版",
  },
};

export function GovAssuranceSections({ lang }: { lang: Language }) {
  const g = GOV_COPY[lang] ?? GOV_COPY.en;
  const assuranceIcons = [Lock, ShieldCheck, FileCheck, EyeOff];
  const moduleIcons = [Repeat2, UsersRound, Building2, Landmark];
  const sopIcons = [Upload, ScanSearch, GitFork, FileDown];

  return (
    <div className="gov-index-extra" aria-label={g.secTitle}>
      <section className="gov-band">
        <div className="gov-band-head">
          <h3>{g.secTitle}</h3>
          <span className="gov-pill-tag">{g.secTag}</span>
        </div>
        <div className="gov-grid-4">
          {g.assurances.map((item, idx) => {
            const Icon = assuranceIcons[idx];
            return (
              <div key={item.title} className="gov-mini-card">
                <span className="gov-mini-icon">
                  <Icon size={17} aria-hidden />
                </span>
                <div>
                  <strong>{item.title}</strong>
                  <p>{item.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="gov-band">
        <div className="gov-band-head">
          <h3>{g.modTitle}</h3>
          <span className="gov-pill-tag">{g.modTag}</span>
        </div>
        <div className="gov-grid-4">
          {g.modules.map((item, idx) => {
            const Icon = moduleIcons[idx];
            return (
              <div key={item.title} className="gov-mini-card">
                <span className="gov-mini-icon gov-icon-teal">
                  <Icon size={17} aria-hidden />
                </span>
                <div>
                  <strong>{item.title}</strong>
                  <p>{item.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="gov-band gov-sop-band">
        <div className="gov-band-head">
          <h3>{g.sopTitle}</h3>
          <span className="gov-pill-tag">{g.sopTag}</span>
        </div>
        <ol className="gov-sop-list">
          {g.sop.map((s, idx) => {
            const Icon = sopIcons[idx];
            return (
              <li key={s.step}>
                <Icon size={16} aria-hidden />
                <div>
                  <strong>{s.step}</strong>
                  <span>{s.desc}</span>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      <footer className="gov-footer">
        <div className="gov-footer-status">
          <Scale size={16} aria-hidden />
          <span>{g.notice}</span>
        </div>
        <div className="gov-footer-meta">
          <span>{g.engine}</span>
          <span>·</span>
          <span>{g.edition}</span>
        </div>
      </footer>
    </div>
  );
}
