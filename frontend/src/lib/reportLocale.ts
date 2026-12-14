import { clearanceText } from "./clearanceText";
import type { Language } from "./i18n";
import type { Finding, Screening, Gap, Kind } from "./screen";
import { approach, copy, explanation, trace } from "./auditText";
import { mapText, mapTip, findingText } from "./mapLocale";
import { verdict } from "./caseMap";
const strings = {
  en: {
    audit: "Forensic audit",
    source: "Source document",
    pages: "Source pages",
    flags: "Flags",
    review: "Review required",
    insufficient: "Insufficient evidence",
    clear: "No risk signal in extracted links",
    coverage: "Evidence coverage",
    rows: "Table records",
    processed: "Processed",
    excluded: "Excluded",
    unresolved: "Unresolved",
    older: "Older result. Recheck the original.",
    partial: "Partial analysis. Split and recheck. Unreadable pages",
    none: "No usable connections extracted.",
    findings: "Findings and verification steps",
    request:
      "Check original records. Provide dated payments, bidder details or asset and lender IDs. A statement of clearance is not independent verification.",
    verify: "Check",
    maps: "Relationship maps",
    excerpts: "Source excerpts",
    view: "View PDF",
    download: "Download PDF",
    print: "Print",
    prevPage: "Previous page",
    nextPage: "Next page",
    closePreview: "Close preview",
    generationError: "Could not generate the PDF.",
    previewError: "Preview unavailable. Download the PDF to read it.",
    locale: "Report and map language",
  },
  bn: {
    audit: "ফরেনসিক অডিট",
    source: "উৎস নথি",
    pages: "উৎসের পৃষ্ঠা",
    flags: "সংকেত",
    review: "পর্যালোচনা প্রয়োজন",
    insufficient: "তথ্য অপর্যাপ্ত",
    clear: "পাওয়া সংযোগে ঝুঁকির সংকেত মেলেনি",
    coverage: "তথ্যের পরিধি",
    rows: "টেবিলের সারি",
    processed: "পড়া হয়েছে",
    excluded: "বাদ",
    unresolved: "অমীমাংসিত",
    older: "পুরোনো ফলাফল। মূল নথি যাচাই করুন।",
    partial: "আংশিক বিশ্লেষণ। ভাগ করে আবার যাচাই করুন। অপঠিত পৃষ্ঠা",
    none: "ব্যবহারযোগ্য সংযোগ পাওয়া যায়নি।",
    findings: "সংকেত ও যাচাইয়ের ধাপ",
    request:
      "মূল রেকর্ড মিলিয়ে তারিখসহ লেনদেন, দরদাতার তথ্য অথবা সম্পদ ও ঋণদাতার আইডি দিন। নথিতে ছাড়পত্রের উল্লেখ স্বাধীন যাচাইয়ের প্রমাণ নয়।",
    verify: "যাচাই",
    maps: "সম্পর্কের চিত্র",
    excerpts: "উৎসের উদ্ধৃতি",
    view: "PDF দেখুন",
    download: "PDF ডাউনলোড",
    print: "প্রিন্ট",
    prevPage: "আগের পৃষ্ঠা",
    nextPage: "পরের পৃষ্ঠা",
    closePreview: "প্রিভিউ বন্ধ করুন",
    generationError: "PDF তৈরি করা যায়নি।",
    previewError: "প্রিভিউ দেখা যাচ্ছে না। পড়তে PDF ডাউনলোড করুন।",
    locale: "রিপোর্ট ও চিত্রের ভাষা",
  },
  es: {
    audit: "Auditoría forense",
    source: "Documento de origen",
    pages: "Páginas de origen",
    flags: "Alertas",
    review: "Se requiere revisión",
    insufficient: "Pruebas insuficientes",
    clear: "Sin indicios de riesgo en los vínculos extraídos",
    method:
      "Se rastrean pagos, se comparan datos de licitadores y se agrupan garantías por activo. Las omisiones, los alias o los errores de OCR pueden afectar al resultado. El análisis no acredita fraude ni otorga autorización.",
    coverage: "Cobertura de las pruebas",
    rows: "Filas",
    processed: "Procesadas",
    excluded: "Excluidas",
    unresolved: "Pendientes",
    older: "Resultado anterior. Revise el original.",
    partial: "Análisis parcial. Divida y vuelva a analizar. Páginas ilegibles",
    none: "No se extrajeron conexiones útiles.",
    findings: "Hallazgos y pasos de verificación",
    request:
      "Consulte los originales y aporte pagos fechados, datos de licitadores o identificadores de activos y prestamistas. Una declaración no constituye verificación independiente.",
    verify: "Verificar",
    maps: "Mapas de relaciones",
    excerpts: "Extractos originales",
    view: "Ver PDF",
    download: "Descargar PDF",
    print: "Imprimir",
    prevPage: "Página anterior",
    nextPage: "Página siguiente",
    closePreview: "Cerrar vista previa",
    generationError: "No se pudo generar el PDF.",
    previewError: "Vista previa no disponible. Descargue el PDF para leerlo.",
    locale: "Idioma del informe y del mapa",
  },
  fr: {
    audit: "Audit juricomptable",
    source: "Document source",
    pages: "Pages sources",
    flags: "Alertes",
    review: "Vérification requise",
    insufficient: "Éléments insuffisants",
    clear: "Aucun indice de risque dans les liens extraits",
    method:
      "Le contrôle suit les paiements, compare les soumissionnaires et regroupe les garanties par actif. Des omissions, des alias ou des erreurs de reconnaissance peuvent influer sur les résultats. Ce rapport ne prouve aucune fraude et ne vaut pas autorisation.",
    coverage: "Couverture des preuves",
    rows: "Lignes",
    processed: "Traitées",
    excluded: "Exclues",
    unresolved: "En attente",
    older: "Ancien résultat. Vérifiez le document original.",
    partial:
      "Analyse partielle. Divisez et relancez le contrôle. Pages illisibles",
    none: "Aucun lien exploitable extrait.",
    findings: "Constats et vérifications",
    request:
      "Consultez les originaux et fournissez les paiements datés, les données des soumissionnaires ou les identifiants des actifs et prêteurs. Une déclaration ne vaut pas contrôle indépendant.",
    verify: "À vérifier",
    maps: "Cartes des relations",
    excerpts: "Extraits originaux",
    view: "Voir le PDF",
    download: "Télécharger le PDF",
    print: "Imprimer",
    prevPage: "Page précédente",
    nextPage: "Page suivante",
    closePreview: "Fermer l’aperçu",
    generationError: "Impossible de générer le PDF.",
    previewError: "Aperçu indisponible. Téléchargez le PDF pour le lire.",
    locale: "Langue du rapport et du schéma",
  },
  de: {
    audit: "Forensische Prüfung",
    source: "Quelldokument",
    pages: "Quellseiten",
    flags: "Hinweise",
    review: "Prüfung erforderlich",
    insufficient: "Unzureichende Belege",
    clear: "Keine Risikohinweise in den erfassten Verbindungen",
    method:
      "Die Prüfung verfolgt Zahlungen, vergleicht Bieterdaten und gruppiert Ansprüche nach Sicherheiten. Fehlende Daten, Aliasnamen oder OCR-Fehler können das Ergebnis beeinflussen. Der Bericht belegt keinen Betrug und erteilt keine Freigabe.",
    coverage: "Beleglage",
    rows: "Tabellenzeilen",
    processed: "Verarbeitet",
    excluded: "Ausgeschlossen",
    unresolved: "Offen",
    older: "Älteres Ergebnis. Original prüfen.",
    partial: "Teilanalyse. Dokument teilen und erneut prüfen. Unlesbare Seiten",
    none: "Keine verwertbaren Verbindungen erfasst.",
    findings: "Feststellungen und Prüfschritte",
    request:
      "Originale prüfen und datierte Zahlungen, Bieterdaten oder Kennungen für Sicherheiten und Kreditgeber vorlegen. Eine Erklärung ersetzt keine unabhängige Prüfung.",
    verify: "Prüfschritt",
    maps: "Beziehungsdiagramme",
    excerpts: "Originalauszüge",
    view: "PDF ansehen",
    download: "PDF herunterladen",
    print: "Drucken",
    prevPage: "Vorherige Seite",
    nextPage: "Nächste Seite",
    closePreview: "Vorschau schließen",
    generationError: "PDF konnte nicht erstellt werden.",
    previewError:
      "Vorschau nicht verfügbar. Laden Sie die PDF-Datei zum Lesen herunter.",
    locale: "Sprache für Bericht und Diagramm",
  },
  ar: {
    audit: "تدقيق جنائي مالي",
    source: "المستند الأصلي",
    pages: "صفحات المصدر",
    flags: "التنبيهات",
    review: "تجب المراجعة",
    insufficient: "الأدلة غير كافية",
    clear: "لا مؤشرات خطر في الروابط المستخرجة",
    method:
      "يتتبع الفحص المدفوعات ويقارن بيانات مقدمي العطاءات ويجمع المطالبات حسب الأصل. قد تؤثر السجلات الناقصة والأسماء البديلة وأخطاء التعرف على النص في النتيجة. لا يثبت التقرير الاحتيال ولا يمنح مخالصة.",
    coverage: "نطاق الأدلة",
    rows: "صفوف الجدول",
    processed: "تمت معالجتها",
    excluded: "مستبعدة",
    unresolved: "غير محسومة",
    older: "نتيجة قديمة. راجع الأصل.",
    partial: "تحليل جزئي. قسّم المستند وأعد الفحص. صفحات غير مقروءة",
    none: "لم يتم استخراج روابط صالحة.",
    findings: "النتائج وخطوات التحقق",
    request:
      "راجع الأصول وقدّم مدفوعات مؤرخة أو بيانات مقدمي العطاءات أو معرّفات الأصول والمقرضين. الإفادة وحدها لا تكفي للتحقق المستقل.",
    verify: "تحقق",
    maps: "خرائط العلاقات",
    excerpts: "مقتطفات من المصدر",
    view: "عرض PDF",
    download: "تنزيل PDF",
    print: "طباعة",
    prevPage: "الصفحة السابقة",
    nextPage: "الصفحة التالية",
    closePreview: "إغلاق المعاينة",
    generationError: "تعذّر إنشاء ملف PDF.",
    previewError: "المعاينة غير متاحة. نزّل ملف PDF لقراءته.",
    locale: "لغة التقرير والمخطط",
  },
  hi: {
    audit: "फॉरेंसिक लेखापरीक्षा",
    source: "मूल दस्तावेज़",
    pages: "मूल पृष्ठ",
    flags: "संकेत",
    review: "समीक्षा आवश्यक",
    insufficient: "अपर्याप्त साक्ष्य",
    clear: "मिले संबंधों में जोखिम का संकेत नहीं मिला",
    method:
      "भुगतान का क्रम, बोलीदाताओं के विवरण और एक ही संपत्ति पर दावों की जाँच की गई। अधूरे रिकॉर्ड, वैकल्पिक नाम और पाठ पहचान की त्रुटियाँ परिणाम बदल सकती हैं। यह रिपोर्ट धोखाधड़ी का प्रमाण या मंजूरी नहीं है।",
    coverage: "साक्ष्य का दायरा",
    rows: "तालिका की पंक्तियाँ",
    processed: "संसाधित",
    excluded: "हटाई गईं",
    unresolved: "अनसुलझी",
    older: "पुराना परिणाम। मूल दस्तावेज़ जाँचें।",
    partial: "आंशिक विश्लेषण। दस्तावेज़ बाँटकर फिर जाँचें। अपठनीय पृष्ठ",
    none: "उपयोगी संबंध नहीं मिले।",
    findings: "निष्कर्ष और जाँच के चरण",
    request:
      "मूल रिकॉर्ड देखें और तारीख सहित भुगतान, बोलीदाताओं के विवरण या संपत्ति और ऋणदाता के पहचान क्रमांक दें। लिखित दावा स्वतंत्र जाँच का विकल्प नहीं है।",
    verify: "जाँचें",
    maps: "संबंध आरेख",
    excerpts: "मूल दस्तावेज़ के अंश",
    view: "PDF देखें",
    download: "PDF डाउनलोड करें",
    print: "प्रिंट करें",
    prevPage: "पिछला पृष्ठ",
    nextPage: "अगला पृष्ठ",
    closePreview: "पूर्वावलोकन बंद करें",
    generationError: "PDF नहीं बन सकी।",
    previewError: "पूर्वावलोकन उपलब्ध नहीं है। पढ़ने के लिए PDF डाउनलोड करें।",
    locale: "रिपोर्ट और आरेख की भाषा",
  },
  zh: {
    audit: "法务审计",
    source: "源文件",
    pages: "源文件页数",
    flags: "风险提示",
    review: "需要复核",
    insufficient: "证据不足",
    clear: "提取的关联中未发现风险信号",
    method:
      "本次筛查追踪付款流向，比较投标人信息，并按资产编号归集抵押权利。记录缺失、别名或文字识别错误可能影响结果。本报告不构成欺诈认定或审批许可。",
    coverage: "证据覆盖范围",
    rows: "表格行数",
    processed: "已处理",
    excluded: "已排除",
    unresolved: "待核实",
    older: "旧版结果，请核对原件。",
    partial: "仅完成部分分析，请拆分后重新核查。无法读取的页面",
    none: "未提取到可用关联。",
    findings: "发现与核查步骤",
    request:
      "请核对原始记录，提供带日期的付款明细、投标人信息或资产和贷款方编号。文件中的声明不能替代独立核查。",
    verify: "核查",
    maps: "关系图",
    excerpts: "原文摘录",
    view: "查看 PDF",
    download: "下载 PDF",
    print: "打印",
    prevPage: "上一页",
    nextPage: "下一页",
    closePreview: "关闭预览",
    generationError: "无法生成 PDF。",
    previewError: "无法预览。请下载 PDF 阅读。",
    locale: "报告和关系图语言",
  },
  ja: {
    audit: "不正調査監査",
    source: "元の文書",
    pages: "原文のページ数",
    flags: "注意事項",
    review: "要確認",
    insufficient: "証拠不足",
    clear: "抽出された関連にリスクの兆候はありません",
    method:
      "支払いの流れを追跡し、入札者情報を比較し、資産番号ごとに担保権を整理します。記録の欠落、別名、文字認識の誤りが結果に影響する場合があります。本報告書は不正の証明や承認を意味しません。",
    coverage: "証拠の範囲",
    rows: "表の行数",
    processed: "処理済み",
    excluded: "除外",
    unresolved: "未解決",
    older: "過去の結果です。原本を確認してください。",
    partial: "一部のみ分析しました。分割して再確認してください。読めないページ",
    none: "有効な関連を抽出できませんでした。",
    findings: "調査結果と確認手順",
    request:
      "原本を確認し、日付付きの支払い記録、入札者情報、または資産と貸し手の識別番号を提示してください。記載内容だけでは独立した確認になりません。",
    verify: "確認",
    maps: "関係図",
    excerpts: "原文の抜粋",
    view: "PDF を表示",
    download: "PDF を保存",
    print: "印刷",
    prevPage: "前のページ",
    nextPage: "次のページ",
    closePreview: "プレビューを閉じる",
    generationError: "PDF を作成できませんでした。",
    previewError:
      "プレビューを表示できません。PDF をダウンロードしてご覧ください。",
    locale: "報告書と図の言語",
  },
};
const reasons: Record<Exclude<Language, "en" | "bn">, Record<Kind, string>> = {
  es: {
    cycle:
      "Los pagos vuelven al origen. No se ha probado que sean los mismos fondos ni que exista fraude. Compruebe cada referencia bancaria y factura.",
    syndicate:
      "Varios licitadores comparten un identificador. Compruebe los representantes autorizados.",
    pledge:
      "Hay varias reclamaciones sobre un activo. Una refinanciación o un préstamo sindicado podría explicarlas. Consulte a todos los prestamistas.",
    refund:
      "Coinciden el importe, la referencia de reversión y la nota de crédito. El remitente se infiere del pago inicial. Confirme su cuenta.",
    identity:
      "Falta un identificador principal. La similitud de nombres no basta para unir registros.",
    vital: "El año de actividad es posterior al año de defunción declarado.",
  },
  fr: {
    cycle:
      "Les paiements reviennent au point de départ. Cela ne prouve ni une fraude ni le retour des mêmes fonds. Vérifiez les références et factures.",
    syndicate:
      "Des soumissionnaires ont un identifiant commun. Vérifiez les mandataires.",
    pledge:
      "Plusieurs créances visent le même actif. Un refinancement ou un prêt syndiqué peut expliquer ce cumul. Consultez chaque prêteur.",
    refund:
      "Le montant, la référence et l’avoir concordent. L’émetteur est déduit du paiement initial. Confirmez son compte.",
    identity:
      "Un identifiant essentiel manque. La ressemblance des noms ne suffit pas à relier les dossiers.",
    vital: "L’année de l’activité est postérieure à celle du décès déclaré.",
  },
  de: {
    cycle:
      "Die Zahlungen führen zum Ausgangspunkt zurück. Das belegt weder Betrug noch die Rückkehr derselben Mittel. Bankreferenzen und Rechnungen prüfen.",
    syndicate: "Mehrere Bieter teilen eine Kennung. Bevollmächtigte prüfen.",
    pledge:
      "Mehrere Ansprüche betreffen dieselbe Sicherheit. Umschuldung oder Konsortialkredit sind mögliche Gründe. Alle Kreditgeber befragen.",
    refund:
      "Betrag, Stornoreferenz und Gutschrift passen zusammen. Der Absender wurde aus der ersten Zahlung abgeleitet. Konto prüfen.",
    identity:
      "Eine wesentliche Kennung fehlt. Namensähnlichkeit allein reicht nicht für eine Zuordnung.",
    vital: "Das Aktivitätsjahr liegt nach dem angegebenen Todesjahr.",
  },
  ar: {
    cycle:
      "تعود المدفوعات إلى نقطة البداية. لا يثبت ذلك الاحتيال أو عودة الأموال نفسها. راجع مراجع التحويل والفواتير.",
    syndicate: "يشترك مقدمو عطاءات في معرّف واحد. تحقق من الوكلاء المفوضين.",
    pledge:
      "توجد مطالبات متعددة على أصل واحد. قد يفسر ذلك إعادة التمويل أو قرض مشترك. راجع كل المقرضين.",
    refund:
      "تطابق المبلغ ومرجع الإلغاء والإشعار الدائن. استُنتج المرسل من الدفعة الأصلية. تحقق من حسابه.",
    identity: "المعرّف الأساسي مفقود. تشابه الأسماء لا يكفي لدمج السجلات.",
    vital: "سنة النشاط تلي سنة الوفاة المسجلة.",
  },
  hi: {
    cycle:
      "भुगतान आरंभिक पक्ष तक लौटे हैं। इससे धोखाधड़ी या वही धन लौटने की पुष्टि नहीं होती। बैंक संदर्भ और बिल मिलाएँ।",
    syndicate:
      "कई बोलीदाताओं का एक पहचान विवरण समान है। अधिकृत प्रतिनिधि जाँचें।",
    pledge:
      "एक संपत्ति पर कई दावे मिले। पुनर्वित्त या संयुक्त ऋण भी कारण हो सकता है। सभी ऋणदाताओं से पुष्टि करें।",
    refund:
      "राशि, वापसी संदर्भ और क्रेडिट नोट मेल खाते हैं। प्रेषक का अनुमान मूल भुगतान से लगा है। खाते की जाँच करें।",
    identity:
      "मुख्य पहचान विवरण नहीं मिला। केवल नाम की समानता से रिकॉर्ड न जोड़ें।",
    vital: "गतिविधि का वर्ष दर्ज मृत्यु वर्ष के बाद का है।",
  },
  zh: {
    cycle:
      "付款路径回到起点，不能据此认定是同一笔资金或存在欺诈。请核对银行流水编号和发票。",
    syndicate: "多个投标人使用相同的标识信息。请核查授权代理人。",
    pledge:
      "同一资产涉及多项债权，可能源于再融资或银团贷款。请向所有贷款方核实。",
    refund:
      "金额、冲正编号和贷项通知单相符。退款方由原付款推断，请核实其账户。",
    identity: "缺少主要身份证明。不能仅凭姓名相似合并记录。",
    vital: "活动年份晚于登记的死亡年份。",
  },
  ja: {
    cycle:
      "支払いが起点に戻っています。同じ資金の還流や不正を証明するものではありません。銀行の取引番号と請求書を照合してください。",
    syndicate:
      "複数の入札者で識別情報が一致しています。代理人の権限を確認してください。",
    pledge:
      "同じ資産に複数の担保権があります。借り換えや協調融資の可能性もあるため、全貸し手に確認してください。",
    refund:
      "金額、取消番号、貸方票が一致しています。返金者は元の支払いから推定したため、口座を確認してください。",
    identity:
      "主要な本人確認情報がありません。氏名の類似だけで記録を統合しないでください。",
    vital: "活動年が記録上の死亡年より後です。",
  },
};
const issues: Record<Exclude<Language, "en" | "bn">, Record<Gap, string>> = {
  es: {
    ocr: "Compare el OCR con el original.",
    prose: "Contraste el texto con los vínculos. Puede haber omisiones.",
    skipped: "Formato o estado desconocido. Revise las columnas.",
    date: "Fecha ambigua o inválida.",
    amount: "Falta el importe o no es válido.",
    conflict: "Se excluyeron registros contradictorios con el mismo ID.",
    attribute: "Identificador de licitador ausente o no válido.",
    release: "Compruebe vigencia y cancelaciones.",
    currency: "Moneda ausente, incompatible o no admitida.",
    chronology: "Sin fechas no se confirma la secuencia.",
    scope: "Sin ID de licitación. Verifique que compitieron juntos.",
    missing: "Falta un identificador o una conexión válida.",
    duplicate: "Registro repetido contado una sola vez.",
  },
  fr: {
    ocr: "Comparez le texte reconnu au document original.",
    prose: "Comparez le texte aux liens. Des omissions sont possibles.",
    skipped: "Format ou statut inconnu. Vérifiez les colonnes.",
    date: "Date ambiguë ou incorrecte.",
    amount: "Montant absent ou invalide.",
    conflict:
      "Les opérations contradictoires de même identifiant ont été écartées.",
    attribute: "Identifiant du soumissionnaire absent ou invalide.",
    release: "Vérifiez le statut et les dates de mainlevée.",
    currency: "Devise absente, incohérente ou non prise en charge.",
    chronology: "Sans dates, la chronologie reste incertaine.",
    scope: "Identifiant du marché absent. Vérifiez la participation commune.",
    missing: "Identifiant ou lien exploitable manquant.",
    duplicate: "Doublon compté une seule fois.",
  },
  de: {
    ocr: "Texterkennung mit dem Original vergleichen.",
    prose: "Text mit Verbindungen abgleichen. Angaben können fehlen.",
    skipped: "Unbekanntes Format oder Status. Spalten prüfen.",
    date: "Ungültiges oder mehrdeutiges Datum.",
    amount: "Betrag fehlt oder ist ungültig.",
    conflict:
      "Widersprüchliche Buchungen mit gleicher Kennung wurden ausgeschlossen.",
    attribute: "Bieterkennung fehlt oder ist ungültig.",
    release: "Status und Freigabedaten prüfen.",
    currency: "Währung fehlt, ist uneinheitlich oder unbekannt.",
    chronology: "Ohne Datum bleibt die Reihenfolge unklar.",
    scope: "Ausschreibungsnummer fehlt. Gemeinsame Teilnahme prüfen.",
    missing: "Kennung oder nutzbare Verbindung fehlt.",
    duplicate: "Doppelter Eintrag nur einmal gezählt.",
  },
  ar: {
    ocr: "طابق النص المستخرج مع الأصل.",
    prose: "راجع النص والروابط فقد تسقط بعض التفاصيل.",
    skipped: "تنسيق أو حالة غير معروفة. راجع الأعمدة.",
    date: "تاريخ غير صالح أو ملتبس.",
    amount: "المبلغ مفقود أو غير صالح.",
    conflict: "استُبعدت السجلات المتعارضة ذات المعرّف نفسه.",
    attribute: "معرّف مقدم العطاء مفقود أو غير صالح.",
    release: "راجع حالة الرهن وتواريخ فكه.",
    currency: "العملة غائبة أو متعارضة أو غير مدعومة.",
    chronology: "لا يمكن تأكيد التسلسل دون تواريخ.",
    scope: "معرّف المناقصة مفقود. تأكد من المشاركة في المناقصة نفسها.",
    missing: "معرّف مفقود أو لا توجد علاقة صالحة.",
    duplicate: "احتُسب السجل المكرر مرة واحدة.",
  },
  hi: {
    ocr: "पहचाने गए पाठ को मूल से मिलाएँ।",
    prose: "पाठ से संबंध मिलाएँ। कुछ बातें छूट सकती हैं।",
    skipped: "प्रारूप या स्थिति अज्ञात है। कॉलम जाँचें।",
    date: "तारीख अमान्य या अस्पष्ट है।",
    amount: "राशि नहीं मिली या अमान्य है।",
    conflict: "एक ही पहचान क्रमांक के विरोधी लेनदेन हटाए गए।",
    attribute: "बोलीदाता का पहचान विवरण नहीं मिला या अमान्य है।",
    release: "दावे की स्थिति और मुक्ति की तारीख जाँचें।",
    currency: "मुद्रा अनुपस्थित, असंगत या असमर्थित है।",
    chronology: "तारीख के बिना क्रम की पुष्टि नहीं हो सकती।",
    scope: "निविदा क्रमांक नहीं मिला। साझा भागीदारी की पुष्टि करें।",
    missing: "पहचान विवरण या उपयोगी संबंध नहीं मिला।",
    duplicate: "दोहराया रिकॉर्ड एक बार गिना गया।",
  },
  zh: {
    ocr: "请对照原件核实识别文字。",
    prose: "请对照原文核查关联，可能存在遗漏。",
    skipped: "格式或状态未知，请检查列。",
    date: "日期无效或含义不明。",
    amount: "付款金额缺失或无效。",
    conflict: "已排除交易编号相同但相互矛盾的记录。",
    attribute: "投标人标识缺失或无效。",
    release: "请核实抵押状态和解除日期。",
    currency: "币种缺失、不一致或不支持。",
    chronology: "缺少日期，无法确认交易顺序。",
    scope: "缺少招标编号，请确认是否参与同一项目。",
    missing: "缺少标识或可用关联。",
    duplicate: "重复记录仅计一次。",
  },
  ja: {
    ocr: "認識した文字を原本と照合してください。",
    prose: "原文と関連を照合してください。見落としの可能性があります。",
    skipped: "形式または状態が不明です。列を確認してください。",
    date: "日付が無効または不明確です。",
    amount: "金額が未記入または無効です。",
    conflict: "同じ取引番号で矛盾する記録を除外しました。",
    attribute: "入札者の識別情報が不足または無効です。",
    release: "担保の状態と解除日を確認してください。",
    currency: "通貨が未記入、不一致または未対応です。",
    chronology: "日付がないため順序を確認できません。",
    scope: "入札番号がありません。同じ案件への参加を確認してください。",
    missing: "識別情報または有効な関連がありません。",
    duplicate: "重複記録は一度だけ計上しました。",
  },
};

export function reportLocale(lang: Language, data: Screening) {
  const t = strings[lang],
    m = mapText[lang],
    bn = lang === "bn";
  const result = verdict(data, bn);
  const clearance = clearanceText(lang, data.clearance);
  return {
    ...t,
    m,
    method:
      data.clearance && !data.findings.length
        ? clearance.method
        : lang === "en" || lang === "bn"
          ? approach(bn)
          : strings[lang].method,
    clearance,
    status: result.documented
      ? clearance.status
      : result.risks ||
          data.clearance?.conflict ||
          data.clearance?.unbound ||
          (data.clearance && data.ocr.length)
        ? t.review
        : result.incomplete
          ? t.insufficient
          : t.clear,
    issue: (key: Gap) =>
      lang === "en" || lang === "bn" ? copy[key][+bn] : issues[lang][key],
    label: (kind: Kind) => findingText(kind, m),
    explain: (f: Finding) =>
      lang === "en" || lang === "bn"
        ? explanation(f, bn)
        : [reasons[lang][f.kind], mapTip(f.kind, lang)],
    trace: (f: Finding) => trace(f, data, bn, m.page + " "),
  };
}
