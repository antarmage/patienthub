import type { DischargeExamination } from "./dischargeExamination";
import type { EndometriosisExamination } from "./endometriosisExamination";

export type DiagnosisSuggestion = { code: string; reason: string; certainty: "probable" | "suspected" };

export type ConsultationMode = "pregnancy" | "postpartum" | "pcos" | "perimenopause" | "termination" | "discharge" | "endometriosis" | "general";

export type DiagnosisSuggestionInput = {
  mode?: ConsultationMode;
  text?: string;
  discharge?: DischargeExamination | null;
  endometriosis?: EndometriosisExamination | null;
  endometriosisHistory?: Record<string, string>;
  reasonText?: string;
};

const modeBase: Partial<Record<ConsultationMode, DiagnosisSuggestion[]>> = {
  pregnancy: [{ code: "Z34.9", certainty: "probable", reason: "Antenatal supervision visit" }],
  postpartum: [{ code: "Z39.2", certainty: "probable", reason: "Postpartum follow-up visit" }],
  pcos: [{ code: "E28.2", certainty: "suspected", reason: "PCOS consultation" }],
  perimenopause: [{ code: "N95.1", certainty: "suspected", reason: "Menopausal or climacteric symptoms" }],
  termination: [{ code: "Z64.0", certainty: "probable", reason: "Request to end the pregnancy" }],
};

// Keyword rules read the reason note and the examination note, so they apply to every pathway
const textRules: { pattern: RegExp; code: string; certainty: "probable" | "suspected"; reason: string }[] = [
  { pattern: /hb below 11|low hb|anaemi|anemi/i, code: "D64.9", certainty: "suspected", reason: "Low haemoglobin or anaemia noted" },
  { pattern: /heavy (?:periods?|menstrual|bleeding)|menorrhagia/i, code: "N92.0", certainty: "suspected", reason: "Heavy bleeding reported" },
  { pattern: /irregular (?:periods?|cycles?|menses)|oligomenorrh/i, code: "N92.6", certainty: "suspected", reason: "Irregular periods reported" },
  { pattern: /amenorrh|periods? stopped|missed periods?/i, code: "N91.2", certainty: "suspected", reason: "Absent periods reported" },
  { pattern: /bleeding (?:between periods|after sex)|intermenstrual|postcoital bleeding/i, code: "N93.9", certainty: "suspected", reason: "Abnormal vaginal bleeding reported" },
  { pattern: /fibroid|leiomyoma/i, code: "D25.9", certainty: "suspected", reason: "Fibroid mentioned" },
  { pattern: /ovarian cyst/i, code: "N83.2", certainty: "suspected", reason: "Ovarian cyst mentioned" },
  { pattern: /burning (?:on|when) passing urine|dysuria|urinary tract infection|\buti\b/i, code: "N39.0", certainty: "suspected", reason: "Urinary symptoms reported" },
  { pattern: /hot flush|night sweats/i, code: "N95.1", certainty: "suspected", reason: "Hot flushes or night sweats" },
  { pattern: /vaginal dryness/i, code: "N95.2", certainty: "suspected", reason: "Vaginal dryness reported" },
  { pattern: /bp raised|hypertension|high blood pressure/i, code: "I10", certainty: "suspected", reason: "Raised blood pressure noted" },
  { pattern: /pelvic inflammatory|cervical motion tenderness: present|motion tenderness present/i, code: "N73.9", certainty: "suspected", reason: "Pelvic inflammatory signs" },
  { pattern: /mastitis|breast (?:lump or )?pain.*fever/i, code: "N61", certainty: "suspected", reason: "Breast inflammation signs" },
  { pattern: /wound (?:infection|pus)/i, code: "O86.0", certainty: "suspected", reason: "Wound infection noted" },
  { pattern: /infertil|trying to conceive/i, code: "N97.9", certainty: "suspected", reason: "Difficulty conceiving mentioned" },
  { pattern: /abnormal pap|pap.*abnormal/i, code: "R87.6", certainty: "suspected", reason: "Abnormal Pap result mentioned" },
];

export function suggestDiagnoses({ mode = "general", text = "", discharge, endometriosis, endometriosisHistory = {}, reasonText = "" }: DiagnosisSuggestionInput): DiagnosisSuggestion[] {
  const out: DiagnosisSuggestion[] = [];
  const add = (suggestion: DiagnosisSuggestion) => { if (!out.some((item) => item.code === suggestion.code)) out.push(suggestion); };
  const modeCodes = modeBase[mode] ?? [];

  if (discharge) {
    const yeast = discharge.discharge === "Thick, curdy white" || discharge.wetMount === "Yeast seen";
    const bv = discharge.discharge === "Thin, grey, fishy" || discharge.wetMount === "Clue cells" || discharge.whiff === "Positive" || discharge.ph === "Above 4.5";
    const trich = discharge.discharge === "Frothy yellow-green" || discharge.wetMount === "Trichomonads";
    if (yeast) add({ code: "B37.3", certainty: discharge.wetMount === "Yeast seen" ? "probable" : "suspected", reason: "Curdy white discharge or yeast on wet mount" });
    if (bv) add({ code: "N76.0", certainty: discharge.wetMount === "Clue cells" ? "probable" : "suspected", reason: "Thin fishy discharge, clue cells, positive whiff or raised pH" });
    if (trich) add({ code: "A59.0", certainty: discharge.wetMount === "Trichomonads" ? "probable" : "suspected", reason: "Frothy discharge or trichomonads seen" });
    if (discharge.cervix === "Inflamed, pus") add({ code: "N72", certainty: "suspected", reason: "Cervix inflamed with pus" });
    if (!out.length && (discharge.discharge || /discharge/i.test(reasonText))) add({ code: "N89.8", certainty: "suspected", reason: "Discharge with no other cause found" });
  }

  if (endometriosis) {
    const cyst = endometriosis.cyst === "Cyst seen";
    const deep = endometriosis.uterusMobility === "Fixed" || endometriosis.nodularity === "Tender nodules";
    add(cyst ? { code: "N80.1", certainty: "suspected", reason: "Ovarian cyst seen on scan" }
      : { code: "N80.9", certainty: "suspected", reason: deep ? "Fixed uterus or tender nodules" : "Painful periods and pelvic pain pattern" });
    if (/painful period|dysmenorrh/i.test(reasonText) || /Painful periods/i.test(reasonText)) add({ code: "N94.6", certainty: "probable", reason: "Painful periods reported" });
    const trying = endometriosisHistory["Trying to conceive"];
    if (trying && trying !== "Not trying") add({ code: "N97.9", certainty: "suspected", reason: `Trying to conceive: ${trying}` });
  }
  const clinical = out;
  const rest = textRules.filter((rule) => rule.pattern.test(text)).map(({ code, certainty, reason }) => ({ code, certainty, reason }));
  const merged: DiagnosisSuggestion[] = [];
  for (const item of [...clinical, ...modeCodes, ...rest]) if (!merged.some((m) => m.code === item.code)) merged.push(item);
  return merged.slice(0, 4);
}
