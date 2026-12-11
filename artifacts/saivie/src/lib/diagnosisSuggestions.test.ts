import assert from "node:assert/strict";
import test from "node:test";
import { suggestDiagnoses } from "./diagnosisSuggestions";
import { readDischargeExamination } from "./dischargeExamination";
import { readEndometriosisExamination } from "./endometriosisExamination";

test("curdy discharge with yeast on wet mount suggests B37.3 as probable", () => {
  const exam = readDischargeExamination({ discharge: "Thick, curdy white", wetMount: "Yeast seen" });
  assert.deepEqual(suggestDiagnoses({ discharge: exam }).map((s) => [s.code, s.certainty]), [["B37.3", "probable"]]);
});

test("endometriosis suggests ovary code for a cyst and infertility only when trying", () => {
  const exam = readEndometriosisExamination({ cyst: "Cyst seen" });
  const codes = (history: Record<string, string>) => suggestDiagnoses({ endometriosis: exam, endometriosisHistory: history, reasonText: "Painful periods" }).map((s) => s.code);
  assert.deepEqual(codes({}), ["N80.1", "N94.6"]);
  assert.deepEqual(codes({ "Trying to conceive": "12 months +" }), ["N80.1", "N94.6", "N97.9"]);
});

test("other pathways get a mode code plus codes from the notes", () => {
  assert.deepEqual(suggestDiagnoses({ mode: "pcos", text: "Irregular periods for 8 months" }).map((s) => s.code), ["E28.2", "N92.6"]);
  assert.deepEqual(suggestDiagnoses({ mode: "perimenopause", text: "Hot flushes, night sweats" }).map((s) => s.code), ["N95.1"]);
  assert.deepEqual(suggestDiagnoses({ mode: "pregnancy", text: "Hb below 11" }).map((s) => s.code), ["Z34.9", "D64.9"]);
});
