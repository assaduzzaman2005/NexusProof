// Each line maps a field or an explicit outcome, never a document title or applicant.
const fields = [
  [
    "vendor",
    "বিক্রেতা|সরবরাহকারী|দরদাতা|المورد|البائع|proveedor|fournisseur|Anbieter|Lieferant|विक्रेता|आपूर्तिकर्ता|供应商|投标人|供給者|業者|サプライヤー",
  ],
  [
    "tender ID",
    "দরপত্র নম্বর|টেন্ডার আইডি|رقم المناقصة|licitación|appel d’offres|appel d'offres|Ausschreibung|निविदा संख्या|निविदा|招标编号|招标|入札番号|入札",
  ],
  [
    "contract ID",
    "চুক্তি নম্বর|চুক্তির আইডি|رقم العقد|contrato|contrat|Vertrag|अनुबंध संख्या|合同编号|契約番号",
  ],
  [
    "registration",
    "নিবন্ধন নম্বর|নিবন্ধন|رقم التسجيل|registro|immatriculation|Registrierung|Registernummer|पंजीकरण|注册号|登録番号",
  ],
  [
    "BIN",
    "বিআইএন|কর নম্বর|الرقم الضريبي|identificación fiscal|número fiscal|numéro fiscal|Steuer-ID|Steuernummer|कर संख्या|税号|納税者番号",
  ],
  [
    "owner",
    "প্রকৃত মালিক|মালিক|المالك|propietario|propriétaire|Inhaber|Eigentümer|मालिक|所有人|所有者",
  ],
  [
    "chairperson",
    "মূল্যায়ন কমিটির সভাপতি|সভাপতি|رئيس اللجنة|الرئيس|presidente|président|Vorsitzender|Vorsitz|अध्यक्ष|主席|委員長|議長",
  ],
  [
    "sanctions",
    "নিষেধাজ্ঞা|العقوبات|sanciones|sanctions|Sanktionen|प्रतिबंध|制裁情况|制裁",
  ],
  [
    "clear",
    "নিষেধাজ্ঞা নেই|পরিষ্কার|মুক্ত|لا توجد عقوبات|لا يوجد|sin sanciones|sin coincidencias|aucune sanction|aucune correspondance|keine Sanktionen|kein Treffer|कोई प्रतिबंध नहीं|कोई मिलान नहीं|无制裁|該当なし|制裁なし",
  ],
  [
    "credit status",
    "ঋণের অবস্থা|ঋণের স্থিতি|حالة الائتمان|estado crediticio|estado de crédito|statut de crédit|état du crédit|Kreditstatus|ऋण स्थिति|信用状态|信贷状态|信用状態",
  ],
  [
    "performing",
    "নিয়মিত|স্বাভাবিক|منتظم|al corriente|normal|régulier|ordnungsgemäß|regelmäßig|नियमित|正常|良好",
  ],
  [
    "pension",
    "পেনশন|অবসর|التقاعد|المعاش|pensión|jubilación|retraite|Rente|Ruhestand|पेंशन|सेवानिवृत्ति|养老金|退休|年金|退職",
  ],
  [
    "officer ID",
    "কর্মকর্তার আইডি|কর্মচারী নম্বর|কর্মকর্তা আইডি|رقم الموظف|identificación del funcionario|id del empleado|matricule|Personalnummer|Mitarbeiter-ID|कर्मचारी आईडी|अधिकारी आईडी|员工编号|职员编号|職員番号|社員番号",
  ],
  [
    "applicant",
    "আবেদনকারী কর্মকর্তা|আবেদনকারী|مقدم الطلب|المتقدم|solicitante|demandeur|Antragsteller|आवेदक|申请人|申請者",
  ],
  [
    "NID",
    "জাতীয় পরিচয়পত্র নম্বর|জাতীয় পরিচয়পত্র|এনআইডি|رقم الهوية الوطنية|الهوية الوطنية|الرقم الوطني|identidad nacional|documento nacional|identifiant national|numéro national|Ausweisnummer|Personalausweis|राष्ट्रीय पहचान संख्या|राष्ट्रीय पहचान|身份证号|身份证|本人確認番号|個人番号",
  ],
  [
    "registry",
    "রেজিস্ট্রি|নিবন্ধন দপ্তর|السجل|padrón|registre|Register|रजिस्ट्री|登记处|台帳",
  ],
  [
    "vital status",
    "জীবিত থাকার অবস্থা|জীবন অবস্থা|الحالة الحيوية|estado vital|état vital|Lebensstatus|जीवन स्थिति|生存状态|生存状況",
  ],
  [
    "alive",
    "জীবিত|على قيد الحياة|حي|vivo|vivant|lebend|am Leben|जीवित|健在|存活|生存",
  ],
  [
    "audit objections",
    "অডিট আপত্তি|নিরীক্ষা আপত্তি|اعتراضات التدقيق|objeciones de auditoría|objections d’audit|objections d'audit|Prüfbeanstandungen|Prüfungseinwände|ऑडिट आपत्तियाँ|लेखापरीक्षा आपत्तियाँ|审计异议|監査指摘",
  ],
  [
    "no conflict of interest",
    "স্বার্থের সংঘাত নেই|স্বার্থের দ্বন্দ্ব নেই|لا يوجد تضارب مصالح|sin conflicto de intereses|aucun conflit d’intérêts|aucun conflit d'intérêts|kein Interessenkonflikt|हितों का टकराव नहीं|无利益冲突|利益相反なし",
  ],
  [
    "conflict of interest",
    "স্বার্থের সংঘাত|স্বার্থের দ্বন্দ্ব|تضارب المصالح|conflicto de intereses|conflit d’intérêts|Interessenkonflikt|हितों का टकराव|利益冲突|利益相反",
  ],
  [
    "none",
    "নেই|শূন্য|لا توجد|ninguna|ninguno|aucune|aucun|keine|kein|कोई नहीं|नहीं|无|なし",
  ],
  [
    "adverse",
    "মৃত|মৃত্যু|বকেয়া|খেলাপি|স্থগিত|অমিল|متوفى|متوف|محظور|متعثر|fallecido|moroso|sancionado|décédé|impayé|sanctionné|verstorben|gesperrt|überfällig|मृत|बकाया|निलंबित|死亡|逾期|失效|滞納|延滞",
  ],
  ["not", "নয়|غير|ليس|nicht|pas|非|未"],
] as const;
const lookup = new Map<string, string>();
for (const [key, values] of fields)
  for (const v of values.split("|"))
    lookup.set(v.normalize("NFKC").toLowerCase(), key);
const keys = [...lookup.keys()].sort((a, b) => b.length - a.length);
const phrase = new RegExp(
  keys
    .map((v) =>
      /[\p{Script=Han}\p{Script=Katakana}\p{Script=Hiragana}]/u.test(v)
        ? v
        : "(?<![\\p{L}\\p{M}])" + v + "(?![\\p{L}\\p{M}])",
    )
    .join("|"),
  "giu",
);
export function canonicalPage(raw: string) {
  const normalized = raw
    .normalize("NFKC")
    .replace(
      /(?<=[\p{Script=Han}\p{Script=Katakana}\p{Script=Hiragana}])[ \t]+(?=[\p{Script=Han}\p{Script=Katakana}\p{Script=Hiragana}])/gu,
      "",
    )
    .replace(/[\u200b\u200e\u200f\u061c]/g, "")
    .replace(/[০-৯०-९٠-٩۰-۹]/g, (c) =>
      String(
        c.charCodeAt(0) -
          [0x9e6, 0x966, 0x660, 0x6f0].find(
            (n) => c.charCodeAt(0) >= n && c.charCodeAt(0) < n + 10,
          )!,
      ),
    )
    .replace(/[\u2010-\u2013]/g, "-")
    .replace(/[ \t]+/g, " ")
    .replace(phrase, (v) => " " + lookup.get(v.toLowerCase()) + " ");
  if (!/\p{Script=Arabic}/u.test(raw))
    return normalized.replace(/\s+/g, " ").replace(/\s+:/g, ":").trim();
  // OCR can emit mixed RTL/LTR lines in display order instead of logical order.
  return normalized
    .split(/\r?\n/)
    .map((line) =>
      line
        .trim()
        .replace(
          /^(.{1,180}?)\s*:\s*(officer ID|applicant|vendor|tender ID|contract ID|registration|BIN|owner|chairperson|vital status|credit status|audit objections|sanctions)$/i,
          "$2: $1",
        )
        .replace(/^(NID\s+\d{10,17})\s+registry$/i, "registry $1"),
    )
    .join(" ")
    .replace(/\s+/g, " ")
    .replace(/\s+:/g, ":")
    .trim();
}
