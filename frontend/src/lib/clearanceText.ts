import type { Language } from "./i18n";
import type { Clearance } from "./clearance";
const rows = {
  en: "Document checks consistent · clearance pending|Vendor registration, tax ID and procurement reference|Owner and chair IDs differ|Debarment / sanctions|Credit status|Officer and national IDs agree|Vital status|Pending audit objections|Conflict of interest|Missing or inconsistent|Adverse or ambiguous data. Resolve before clearance.|Document only. Confirm identity, dates and current results with the issuing registries. No NOC issued.",
  bn: "নথিতে তথ্য মিলেছে · অনুমোদন বাকি|বিক্রেতার নিবন্ধন, কর ও ক্রয় রেফারেন্স|মালিক ও সভাপতির পরিচয় নম্বর আলাদা|নিষেধাজ্ঞা|ঋণের অবস্থা|কর্মকর্তার আইডি ও জাতীয় পরিচয় নম্বরের মিল|জীবিত থাকার তথ্য|অনিষ্পন্ন অডিট আপত্তি|স্বার্থের সংঘাত|অসম্পূর্ণ বা অমিল|বিরূপ বা অস্পষ্ট তথ্য আগে যাচাই করুন।|শুধু নথির তথ্য। সংশ্লিষ্ট রেজিস্ট্রিতে পরিচয়, তারিখ ও বর্তমান ফল যাচাই করুন। ছাড়পত্র দেওয়া হয়নি।",
  es: "Datos coherentes · autorización pendiente|Registro, identificación fiscal y contrato|Identificadores distintos del dueño y presidente|Sanciones|Crédito|Identificadores del funcionario coincidentes|Estado vital|Objeciones pendientes|Conflicto de interés|Falta o discrepancia|Revise datos adversos o ambiguos.|Solo documento. Verifique identidad, fechas y resultados actuales en los registros. Sin autorización.",
  fr: "Données cohérentes · autorisation en attente|Immatriculation, fiscalité et marché|Identifiants du propriétaire et du président distincts|Sanctions|Crédit|Identifiants de l’agent concordants|État vital|Objections en attente|Conflit d’intérêts|Absent ou incohérent|Vérifier toute ambiguïté ou donnée défavorable.|Document seul. Vérifier identité, dates et résultats actuels auprès des registres. Aucune autorisation délivrée.",
  de: "Angaben konsistent · Freigabe offen|Registrierung, Steuer-ID und Vergabe|Verschiedene IDs für Inhaber und Vorsitz|Sanktionen|Kreditstatus|Personal- und Ausweisnummern konsistent|Lebensstatus|Offene Prüfbeanstandungen|Interessenkonflikt|Fehlt oder widersprüchlich|Negative oder unklare Angaben prüfen.|Nur Dokument. Identität, Daten und aktuelle Ergebnisse im Register prüfen. Keine Freigabe erteilt.",
  ar: "البيانات متسقة · الموافقة معلقة|تسجيل المورد والضريبة والعقد|اختلاف هويتي المالك والرئيس|العقوبات|حالة الائتمان|تطابق أرقام الموظف والهوية|الحالة الحيوية|اعتراضات التدقيق المعلقة|تضارب المصالح|ناقص أو غير متسق|راجع البيانات السلبية أو الغامضة.|المستند فقط. تحقق من الهوية والتواريخ والنتائج الحالية لدى السجلات. لم تصدر شهادة.",
  hi: "दस्तावेज़ में संगति · स्वीकृति लंबित|पंजीकरण, कर और खरीद संदर्भ|मालिक और अध्यक्ष के अलग पहचान नंबर|प्रतिबंध|ऋण स्थिति|कर्मचारी और राष्ट्रीय पहचान का मिलान|जीवन स्थिति|लंबित ऑडिट आपत्तियाँ|हितों का टकराव|अपूर्ण या असंगत|प्रतिकूल या अस्पष्ट जानकारी जाँचें।|केवल दस्तावेज़। रजिस्टर में पहचान, तारीखें और वर्तमान परिणाम जाँचें। अनापत्ति प्रमाणपत्र जारी नहीं हुआ।",
  zh: "文件信息一致 · 待审批|供应商注册、税号及采购编号|所有人与主席证件号码不同|制裁|信贷状态|员工及身份证号一致|生存状态|待处理审计异议|利益冲突|缺失或不一致|请核实不利或含糊信息。|仅依据文件。请向登记机关核实身份、日期及最新结果。未签发许可。",
  ja: "書類内の情報は整合・承認待ち|業者登録・税番号・調達番号|所有者と議長の識別番号が異なる|制裁|信用状態|職員番号と本人確認番号の整合|生存状況|未解決の監査指摘|利益相反|不足または不一致|不利または曖昧な情報を確認してください。|書類のみ。登録機関で本人情報、日付、最新の結果を確認してください。証明書は未発行です。",
} satisfies Record<Language, string>;
const methods: Record<Language, string> = {
  en: "Checks compare identifiers and explicit results for one subject in the document. A listed registry alone is not evidence of its result.",
  bn: "নথিতে একই ব্যক্তি বা প্রতিষ্ঠানের পরিচয় নম্বর ও লিখিত ফল মিলিয়ে দেখা হয়েছে। শুধু রেজিস্ট্রির নাম থাকলে তা যাচাইয়ের ফল হিসেবে ধরা হয়নি।",
  ar: "تُقارن المعرّفات والنتائج الصريحة لطرف واحد في المستند. ذكر السجل وحده لا يثبت النتيجة.",
  es: "Se comparan identificadores y resultados explícitos de un solo sujeto en el documento. Nombrar un registro no acredita el resultado.",
  fr: "Comparaison des identifiants et résultats explicites pour une seule entité dans le document. Citer un registre ne prouve pas le résultat.",
  de: "Verglichen werden Kennungen und ausdrückliche Ergebnisse zu einem Vorgang im Dokument. Ein Registername allein belegt kein Ergebnis.",
  hi: "इस दस्तावेज़ में एक ही पक्ष की पहचान और दर्ज परिणामों का मिलान किया गया। केवल रजिस्टर का नाम परिणाम का प्रमाण नहीं है।",
  zh: "仅比对本文件同一主体的标识和明确结果。仅列出登记机构名称不能证明核验结果。",
  ja: "この文書の同一対象の識別情報と明記された結果を照合します。登録機関名だけでは結果を証明できません。",
};
const binding: Record<Language, string> = {
  en: "Pages lack a shared identifier. Review each record separately.",
  bn: "সব পৃষ্ঠায় একই পরিচয় নম্বর মেলেনি। নথিগুলো আলাদা করে যাচাই করুন।",
  fr: "Identifiant commun manquant. Vérifier chaque dossier séparément.",
  es: "Falta un identificador común. Revise cada expediente por separado.",
  de: "Keine gemeinsame Kennung. Vorgänge einzeln prüfen.",
  ar: "لا يوجد معرّف مشترك بين الصفحات. راجع كل سجل على حدة.",
  hi: "सभी पृष्ठों पर एक ही पहचान संख्या नहीं मिली। अलग से जाँचें।",
  zh: "各页缺少共同编号，请分别核查。",
  ja: "各ページに共通する番号がありません。個別に確認してください。",
};
export function clearanceText(lang: Language, c?: Clearance) {
  const a = rows[lang].split("|");
  return {
    status: a[0],
    method: methods[lang],
    pages: (i: number) => {
      const values = c?.sources?.[i];
      if (!values) return "1";
      if (
        values.length > 1 &&
        values[values.length - 1] - values[0] === values.length - 1
      )
        return values[0] + "–" + values[values.length - 1];
      return values.join(", ");
    },
    items: c?.unbound
      ? []
      : (c?.evidence.map(
          (value, i) =>
            a[(c.scope === "vendor" ? 1 : 5) + i] + " — " + (value ?? a[9]),
        ) ?? []),
    note: c
      ? (c.unbound ? binding[lang] + " " : c.conflict ? a[10] + " " : "") +
        a[11]
      : "",
  };
}
