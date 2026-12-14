import assert from "node:assert/strict";
import { screen } from "../src/lib/screen";
import { verdict } from "../src/lib/caseMap";
import { canonicalPage } from "../src/lib/clearanceFields";
import { reportLocale } from "../src/lib/reportLocale";
import type { Language } from "../src/lib/i18n";
const cases: Record<Language, string> = {
  en: "Tender ID|Vendor|Registration|BIN|Owner|Chairperson|Sanctions: clear|Credit status: performing|Pension|Officer ID|Applicant|Registry|Vital status: alive|Audit objections: 0|No conflict of interest",
  bn: "দরপত্র নম্বর|বিক্রেতা|নিবন্ধন|বিআইএন|মালিক|সভাপতি|নিষেধাজ্ঞা: নেই|ঋণের অবস্থা: নিয়মিত|পেনশন|কর্মকর্তার আইডি|আবেদনকারী|রেজিস্ট্রি|জীবন অবস্থা: জীবিত|অডিট আপত্তি: ০|স্বার্থের সংঘাত নেই",
  ar: "رقم المناقصة|المورد|رقم التسجيل|الرقم الضريبي|المالك|الرئيس|العقوبات: لا توجد|حالة الائتمان: منتظم|التقاعد|رقم الموظف|مقدم الطلب|السجل|الحالة الحيوية: حي|اعتراضات التدقيق: ٠|لا يوجد تضارب مصالح",
  es: "Licitación|Proveedor|Registro|Número fiscal|Propietario|Presidente|Sanciones: ninguna|Estado crediticio: normal|Pensión|ID del empleado|Solicitante|Padrón|Estado vital: vivo|Objeciones de auditoría: 0|Sin conflicto de intereses",
  fr: "Appel d’offres|Fournisseur|Immatriculation|Numéro fiscal|Propriétaire|Président|Sanctions: aucune|Statut de crédit: régulier|Retraite|Matricule|Demandeur|Registre|État vital: vivant|Objections d’audit: 0|Aucun conflit d’intérêts",
  de: "Ausschreibung|Anbieter|Registrierung|Steuer-ID|Inhaber|Vorsitz|Sanktionen: keine|Kreditstatus: regelmäßig|Rente|Personalnummer|Antragsteller|Register|Lebensstatus: lebend|Prüfbeanstandungen: 0|Kein Interessenkonflikt",
  hi: "निविदा संख्या|विक्रेता|पंजीकरण|कर संख्या|मालिक|अध्यक्ष|प्रतिबंध: कोई नहीं|ऋण स्थिति: नियमित|पेंशन|कर्मचारी आईडी|आवेदक|रजिस्ट्री|जीवन स्थिति: जीवित|ऑडिट आपत्तियाँ: ०|हितों का टकराव नहीं",
  zh: "招标编号|供应商|注册号|税号|所有人|主席|制裁: 无|信用状态: 正常|养老金|员工编号|申请人|登记处|生存状态: 存活|审计异议: 0|无利益冲突",
  ja: "入札番号|業者|登録番号|納税者番号|所有者|委員長|制裁: なし|信用状態: 良好|年金|職員番号|申請者|台帳|生存状況: 生存|監査指摘: 0|利益相反なし",
};
for (const lang of Object.keys(cases) as Language[]) {
  const [t, v, r, b, o, h, s, c, p, f, a, g, l, u, i] = cases[lang].split("|");
  const vendor = [
    t +
      ": AB-333. " +
      v +
      ": River Inc. " +
      r +
      ": EX-234 " +
      b +
      ": 56981955. " +
      o +
      ": A NID 1111111111. " +
      h +
      ": B NID 2222222222.",
    b + ": 56981955. " + s + ". " + c + ".",
  ];
  const officer = [
    p + ". " + f + ": AB-300. " + a + ": C (AB-300, NID 3333333333).",
    f + ": AB-300. " + g + " NID 3333333333. " + l + ". " + u + ". " + i + ".",
  ];
  for (const pages of [vendor, officer]) {
    const data = screen(pages);
    assert(
      verdict(data, false).documented,
      JSON.stringify([
        lang,
        pages.map(canonicalPage),
        data.clearance,
        data.checks,
      ]),
    );
    assert.equal(reportLocale(lang, data).clearance.pages(3), "2");
    const scanned = screen(pages, "", [1, 2]);
    assert(scanned.clearance?.evidence.every(Boolean));
    assert(!verdict(scanned, false).documented);
    assert(!verdict(screen([...pages, "Unrelated page"]), false).documented);
    assert(
      !verdict(
        screen([
          pages[0],
          pages[1].replace("56981955", "56879998").replace("AB-300", "CX-999"),
        ]),
        false,
      ).documented,
    );
    assert(
      !verdict(screen([pages[0], pages[1] + " Debarment: HIT"]), false)
        .documented,
    );
  }
  console.log(lang, "vendor + pension OK");
}
