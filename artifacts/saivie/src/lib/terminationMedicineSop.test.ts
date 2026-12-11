import assert from "node:assert/strict";
import test from "node:test";
import { defaultTerminationSop, readTerminationSop, saveTerminationSop } from "./terminationMedicineSop.ts";

test("termination SOP starts with the Mifegest kit and keeps only named medicines and non-blank advice", () => {
  const store = new Map<string, string>();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
  };
  assert.deepEqual(readTerminationSop(), defaultTerminationSop);
  saveTerminationSop({
    medicines: [
      { key: "a", category: "kit" as const, name: "Medicine A", dose: "", route: "Oral", timing: "Day 1", description: "Why" },
      { key: "b", category: "supportive" as const, name: " ", dose: "", route: "", timing: "", description: "" },
    ],
    advice: ["Return if bleeding is heavy", "  "],
    warningSigns: ["Fever", " "],
    consentNote: " Consent text ",
  });
  const sop = readTerminationSop();
  assert.equal(sop.medicines.length, 1);
  assert.equal(sop.medicines[0].description, "Why");
  assert.deepEqual(sop.advice, ["Return if bleeding is heavy"]);
  assert.equal(sop.consentNote, "Consent text");
  assert.deepEqual(sop.warningSigns, ["Fever"]);
});
