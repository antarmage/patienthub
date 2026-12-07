import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

const source = readFileSync(new URL("./ClinicianPortal.tsx", import.meta.url), "utf8");
const file = ts.createSourceFile("ClinicianPortal.tsx", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const nodes: ts.Node[] = [];
const collect = (node: ts.Node) => { nodes.push(node); ts.forEachChild(node, collect); };
collect(file);

test("patient navigation cannot open the retired detail screen", () => {
  const destinations = nodes.filter(ts.isCallExpression)
    .filter((node) => node.expression.getText(file) === "setPatientDetailTab")
    .flatMap((node) => node.arguments.filter(ts.isStringLiteral).map((argument) => argument.text));
  assert.ok(destinations.includes("medicine"));
  assert.ok(destinations.includes("investigations"));
  assert.ok(destinations.includes("surgery"));
  assert.ok(destinations.every((destination) => ["summary", "consultation", "record", "medicine", "vaccines", "investigations", "surgery", "postop", "genome", "menopause"].includes(destination)));
  assert.doesNotMatch(source, /openRecordSection|ConsultationOrderDialogs/);
});

test("quick actions open the dedicated tabs and each original layout has one rendering source", () => {
  const openings = nodes.filter((node): node is ts.JsxOpeningElement | ts.JsxSelfClosingElement =>
    ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node));
  const findByAttribute = (name: string, value: string) => openings.filter((node) =>
    node.attributes.properties.some((attribute) => ts.isJsxAttribute(attribute) &&
      attribute.name.getText(file) === name && attribute.initializer &&
      ts.isStringLiteral(attribute.initializer) && attribute.initializer.text === value));
  const testsAction = findByAttribute("data-testid", "quick-action-tests")[0];
  const medicineAction = findByAttribute("data-testid", "quick-action-medication")[0];
  assert.ok(testsAction);
  assert.ok(medicineAction);
  assert.match(testsAction.getText(file), /setPatientDetailTab\('investigations'\)/);
  assert.match(medicineAction.getText(file), /onClick=\{openMedicine\}/);
  assert.equal(findByAttribute("id", "patient-medications").length, 1);
  assert.equal(findByAttribute("id", "patient-investigations").length, 1);
  assert.equal(findByAttribute("data-testid", "patient-medicine-tab").length, 1);
  assert.equal(findByAttribute("data-testid", "patient-investigations-tab").length, 1);
});

test("consultation keeps patient context available across the three themed screens and review", () => {
  assert.match(source, /data-testid="patient-file-menu"/);
  assert.match(source, /data-testid="consultation-context-menu"/);
  assert.match(source, /data-testid="consultation-why-banner"/);
  assert.match(source, /aria-label="Consultation journey"/);
  assert.match(source, /grid grid-cols-3 gap-1 border-b/);
  assert.match(source, /grid-cols-1 items-start gap-4 2xl:grid-cols-\[minmax\(0,1fr\)_280px\]/);
  assert.match(source, /hidden min-w-0 space-y-3 2xl:block" aria-label="Clinical copilot"/);
  assert.match(source, /\{ id: 'reason', label: 'Reason', matches:/);
  assert.match(source, /\{ id: 'examine', label: 'Exam', matches:/);
  assert.match(source, /\{ id: 'evidence', label: 'Plan', matches:/);
  assert.ok(source.indexOf(">Summary</button>") < source.indexOf(">Record</button>"));
  assert.match(source, /Next: \$\{consultationScreens\[activeConsultationScreenIndex \+ 1\]\.label\}/);
  assert.match(source, /data-testid="consultation-ipad-navigation"/);
  assert.match(source, /w-\[184px\].*bg-saivie-plum px-3 py-4 text-white md:flex/);
  assert.match(source, /isPatientOverview \? 'md:pl-\[184px\]'/);
  assert.match(source, /activeConsultationScreenIndex === index \? 'border-\[#6E415F\] bg-\[#F2E5EB\] text-\[#6E415F\]'/);
  assert.match(source, /h-9 shrink-0 bg-\[#21241F\] text-xs text-white/);
  assert.equal((source.match(/data-testid="consultation-patient-rail"/g) || []).length, 2);
  assert.equal((source.match(/w-\[184px\]/g) || []).length, 2);
  assert.match(source, /bg-\[#6E415F\].*data-testid="consultation-why-banner"/);
  assert.match(source, /selected \? 'border-\[#6E415F\] bg-\[#F2E5EB\] text-\[#6E415F\]'/);
  assert.match(source, /data-testid="consultation-review"/);
  assert.match(source, /data-testid="consultation-review-bar"/);
  assert.match(source, /Back to Plan/);
  assert.match(source, /Review &amp; finish/);
  assert.doesNotMatch(source, /#5B3FD0|#8A72E8|#F0ECFF|#4D35B8|border-\[#E8E4F3\]/);
  assert.match(source, /activeConsultationScreenIndex \+ 1\]\.id/);
});

test("Reason screen presents the complaint, duration, red flags, symptoms and recorded history", () => {
  assert.match(source, /border border-\[#21241F\] bg-\[#21241F\].*data-testid="consultation-reason-entry"/);
  assert.match(source, /className="text-\[10px\] font-semibold uppercase tracking-\[0\.16em\] text-white\/75">\s*Chief complaint ·/);
  for (const selector of [
    'data-testid="consultation-reason-screen"',
    'data-testid="consultation-reason-entry"',
    'data-testid="consultation-red-flags"',
    'data-testid="consultation-other-symptoms"',
    'data-testid="consultation-history-summary"',
  ]) assert.ok(source.includes(selector), selector);
  for (const label of [
    'Why is she here?',
    'Prefilled from booking. Confirm or change.',
    'Looks right',
    'How long?',
    'None of these',
    'Other symptoms · tap to add',
    'History · from record',
  ]) assert.ok(source.includes(label), label);
  assert.match(source, /updateReasonNoteSection\('Duration'/);
  assert.match(source, /updateReasonNoteSection\('Red flags selected'/);
  assert.match(source, /updateReasonNoteSection\('Symptoms selected'/);
});
