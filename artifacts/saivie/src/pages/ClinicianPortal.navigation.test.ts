import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import test from "node:test";
import ts from "typescript";

const source = readFileSync(new URL("./ClinicianPortal.tsx", import.meta.url), "utf8");
const diagnosisEditorSource = readFileSync(new URL("../components/IcdDiagnoses.tsx", import.meta.url), "utf8");
const planOrderDialogsSource = readFileSync(new URL("../components/ConsultationPlanOrderDialogs.tsx", import.meta.url), "utf8");
const postpartumExaminationSource = readFileSync(new URL("../components/PostpartumExamination.tsx", import.meta.url), "utf8");
const postpartumExaminationModelSource = readFileSync(new URL("../lib/postpartumExamination.ts", import.meta.url), "utf8");
const pcosExaminationSource = readFileSync(new URL("../components/PcosExamination.tsx", import.meta.url), "utf8");
const pcosExaminationModelSource = readFileSync(new URL("../lib/pcosExamination.ts", import.meta.url), "utf8");
const perimenopauseExaminationSource = readFileSync(new URL("../components/PerimenopauseExamination.tsx", import.meta.url), "utf8");
const perimenopauseExaminationModelSource = readFileSync(new URL("../lib/perimenopauseExamination.ts", import.meta.url), "utf8");
const consultationDurationSource = readFileSync(new URL("../lib/consultationDuration.ts", import.meta.url), "utf8");
const navigationStyles = readFileSync(new URL("../components/portal-navigation.css", import.meta.url), "utf8");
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
  assert.ok(destinations.every((destination) => ["summary", "consultation", "record", "medicine", "vaccines", "investigations", "surgery", "postop", "menopause"].includes(destination)));
  assert.doesNotMatch(source, /openRecordSection|ConsultationOrderDialogs/);
});

test("patient workspace no longer exposes genome navigation or results", () => {
  assert.doesNotMatch(source, /GenomeInsights|['"]genome['"]|>Genome</);
});

test("pregnancy overview exposes the pre-visit context and direct patient tabs", () => {
  assert.match(source, /data-testid="patient-overview-header-context"[^>]*>Pregnancy pre-visit/);
  assert.match(source, /data-testid=\{`patient-overview-tab-\$\{tab\.id\}`\}/);
  assert.match(source, /aria-label="Patient overview tabs"/);
  assert.match(source, /label: 'Consultation'/);
  assert.match(source, /label: 'Investigations'/);
  assert.match(source, /label: 'Post-Op'/);
});

test("consultation add menu retains test and medication actions", () => {
  const openings = nodes.filter((node): node is ts.JsxOpeningElement | ts.JsxSelfClosingElement =>
    ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node));
  const findByAttribute = (name: string, value: string) => openings.filter((node) =>
    node.attributes.properties.some((attribute) => ts.isJsxAttribute(attribute) &&
      attribute.name.getText(file) === name && attribute.initializer &&
      ts.isStringLiteral(attribute.initializer) && attribute.initializer.text === value));
  assert.match(source, />Order test<\/button>/);
  assert.match(source, />Prescribe<\/button>/);
  assert.match(source, /openPlanTests\(\);\s*}}>Order test<\/button>/);
  assert.match(source, /openPlanMedicine\(\);\s*}}>Prescribe<\/button>/);
  assert.equal(findByAttribute("id", "patient-medications").length, 1);
  assert.equal(findByAttribute("id", "patient-investigations").length, 1);
  assert.equal(findByAttribute("data-testid", "patient-medicine-tab").length, 1);
  assert.equal(findByAttribute("data-testid", "patient-investigations-tab").length, 1);
});

test("consultation keeps patient context available across the three themed screens and review", () => {
  const consultationRailStart = source.lastIndexOf('data-testid="consultation-patient-rail"');
  const consultationRailEnd = source.indexOf("</aside>", consultationRailStart);
  const consultationRail = source.slice(consultationRailStart, consultationRailEnd);
  assert.ok(consultationRail.includes('data-testid="consultation-back"'));
  assert.match(consultationRail, /aria-label=\{backScreenLabel\}/);
  assert.match(source, /patientDetailTab === 'consultation' \? 'md:hidden' : ''/);
  assert.match(source, /data-testid="patient-file-menu"/);
  assert.match(source, /data-testid="consultation-context-menu"/);
  assert.match(source, /data-testid="consultation-why-banner"/);
  assert.match(source, /aria-label="Consultation steps"/);
  assert.doesNotMatch(source, /consultation-quick-actions|Consultation Status|Recent patient activity/);
  assert.doesNotMatch(source, /consultation-survey-review|Review patient survey and visit focus/);
  assert.doesNotMatch(source, /consultation-exam-vitals|Last recorded blood pressure/);
  assert.doesNotMatch(source, /button-save-consultation-note|button-preview-consultation-note|button-save-continue/);
  assert.match(source, /\{ id: 'reason', label: 'Reason', matches:/);
  assert.match(source, /\{ id: 'examine', label: 'Exam', matches:/);
  assert.match(source, /\{ id: 'evidence', label: 'Plan', matches:/);
  assert.ok(source.indexOf(">Summary</button>") < source.indexOf(">Record</button>"));
  assert.match(source, /Next: \$\{consultationScreens\[activeConsultationScreenIndex \+ 1\]\.label\}/);
  assert.match(source, /data-testid="consultation-ipad-navigation"/);
  assert.match(source, /w-\[240px\].*bg-\[#4A2A40\] px-\[18px\] py-\[22px\] text-white md:flex/);
  assert.match(source, /patientDetailTab === 'consultation' \? 'md:pl-\[240px\]' : patientDetailTab === 'summary' && isPatientOverview \? 'md:pl-\[340px\]' : isPatientOverview \? 'md:pl-\[184px\]'/);
  assert.match(source, /activeConsultationScreenIndex === index \? 'border-\[#7A4A6B\] bg-\[#F4E8EE\] text-\[#6A3B5C\]'/);
  assert.match(source, /h-12 shrink-0 rounded-xl bg-\[#252822\] px-5 text-base/);
  assert.equal((source.match(/data-testid="consultation-patient-rail"/g) || []).length, 2);
  assert.equal((source.match(/w-\[184px\]/g) || []).length, 1);
  assert.match(source, /bg-\[#7A4A6B\].*data-testid="consultation-why-banner"/);
  assert.match(source, /selected \? `border-\[#7A4A6B\] bg-\[#F4E8EE\] text-\[#6A3B5C\]/);
  assert.match(source, /aria-label="Dictate complaint"/);
  assert.match(source, /Copilot · \{copilotSuggestionCount\}/);
  assert.match(source, /aria-label=\{\`\$\{added \? 'Remove' : 'Add'\} suggested question:/);
  assert.match(source, /toggleCopilotQuestion\(suggestion\.question\)/);
  assert.match(source, /No record-backed questions to suggest right now\./);
  assert.match(source, /h-\[92px\]/);
  assert.match(source, /aria-label="Needs your attention"/);
  assert.match(source, /data-testid="consultation-review"/);
  assert.match(source, /data-testid="consultation-review-bar"/);
  assert.match(source, /consultationObjective \|\| 'Not recorded'/);
  assert.match(source, /Edit plan/);
  assert.match(source, /Review &amp; finish/);
  assert.doesNotMatch(source, /#5B3FD0|#8A72E8|#F0ECFF|#4D35B8|border-\[#E8E4F3\]/);
  assert.match(source, /activeConsultationScreenIndex \+ 1\]\.id/);
});

test("Back returns Reason to the patient Summary, preserves other workflow steps and exits only from Summary", () => {
  const declaration = (name: string) => {
    const node = nodes.find((node): node is ts.VariableDeclaration => ts.isVariableDeclaration(node) && node.name.getText(file) === name);
    assert.ok(node?.initializer, `Missing ${name}`);
    return `const ${name} = ${node.initializer.getText(file)};`;
  };
  const script = ts.transpileModule([
    declaration("consultationScreens"), declaration("backScreenLabel"), declaration("goBackOneScreen"),
    "goBackOneScreen(); backScreenLabel;",
  ].join("\n"), { compilerOptions: { target: ts.ScriptTarget.ESNext } }).outputText;
  for (const [tab, index, action, destination, label] of [
    ["consultation", 0, "tab", "summary", "Back to consultation"],
    ["consultation", 1, "step", "reason", "Back to Reason"],
    ["consultation", 2, "step", "examine", "Back to Exam"],
    ["summary", 0, "view", "patient_list", "Back to patients"],
    ["investigations", 0, "tab", "consultation", "Back to consultation"],
  ] as const) {
    const actions: [string, string][] = [];
    const actualLabel = runInNewContext(script, {
      patientDetailTab: tab, activeConsultationScreenIndex: index,
      setActiveView: (value: string) => actions.push(["view", value]),
      setPatientDetailTab: (value: string) => actions.push(["tab", value]),
      setConsultationStep: (value: string) => actions.push(["step", value]),
    });
    assert.deepEqual(actions, [[action, destination]]);
    assert.equal(actualLabel, label);
  }
});

test("consultation context strips appear in reference order on each workflow step", () => {
  const whyStart = source.indexOf('aria-label="Why she is here"');
  const attentionStart = source.indexOf('aria-label="Needs your attention"', whyStart);
  const contentStart = source.indexOf("patientDetailTab === 'menopause'", attentionStart);
  assert.ok(whyStart >= 0 && attentionStart > whyStart && contentStart > attentionStart);
  const why = source.slice(source.lastIndexOf("{patientDetailTab === 'consultation'", whyStart), attentionStart);
  assert.match(why, /!consultationReviewOpen/);
  assert.doesNotMatch(why, /activeConsultationScreenIndex/);
  assert.match(why, /min-h-16/);
  assert.match(why, /consultationReason/);
  assert.match(source.slice(attentionStart, contentStart), /flaggedLabResults\.slice\(0, 3\)/);
});

test("consultation header title uses the same sans-serif style as its navigation controls", () => {
  assert.match(source, /<h2 className="font-sans text-lg font-semibold text-saivie-plum">Consultation<\/h2>/);
});

test("consultation navigation participates in the header layout and the reason heading is not duplicated", () => {
  const header = source.slice(source.indexOf("{/* 1. STICKY PATIENT CONTEXT HEADER */}"), source.indexOf('aria-label="Why she is here"'));
  assert.match(header, /md:grid-cols-\[minmax\(0,1fr\)_auto\]/);
  assert.match(header, /md:col-start-2 md:row-start-1/);
  assert.doesNotMatch(header, /md:absolute/);
  assert.doesNotMatch(source, />Why is she here\?<\/h2>/);
  assert.match(source, /data-testid="consultation-reason-entry"/);
});

test("consultation header measures active visits from seenAt and completed visits through completedAt", () => {
  assert.match(source, /formatConsultationDuration\(activeAppointment\?\.seenAt, consultationTimerEnd\)/);
  assert.match(source, /activeAppointment\?\.completedAt\s*\|\|\s*\(isConsultationInProgress/);
  assert.match(source, /setInterval\(\(\) => setConsultationClockNow\(Date\.now\(\)\), 15_000\)/);
  assert.match(source, /isConsultationCompleted &&/);
  assert.match(source, /Consultation · \$\{consultationDuration\}/);
  assert.match(consultationDurationSource, /end < start/);
});

test("postpartum consultation uses its dedicated examination layout and saves structured findings", () => {
  assert.match(source, /isPostpartumConsultation = careMode === "postpartum" && !showPregnancyContext/);
  assert.match(source, /<PostpartumExamination key=\{consultationSurveyKey\} value=\{postpartumDraft\}/);
  assert.match(source, /postpartumVisitExamination\(assessmentVisit\?\.examination, soapObjectiveDraft, postpartumDraft\)/);
  assert.match(source, /objectiveEdits\?\.key === consultationSurveyKey \|\| obstetricEdits\?\.key === consultationSurveyKey \|\| postpartumEdits\?\.key === consultationSurveyKey \|\| pcosEdits\?\.key === consultationSurveyKey \|\| perimenopauseEdits\?\.key === consultationSurveyKey \? \{ objective: consultationObjective \}/);
  assert.match(postpartumExaminationSource, /aria-label="Postpartum examination areas"/);
  assert.match(postpartumExaminationSource, /Next: \{nextArea\.label\}/);
  assert.match(postpartumExaminationSource, /Note from your findings/);
  for (const label of ["Wound (LSCS)", "Breasts", "Uterus & lochia", "Mood (EPDS)"]) {
    assert.ok(postpartumExaminationModelSource.includes(label), label);
  }
});

test("PCOS consultation uses its dedicated examination layout and saves structured findings", () => {
  assert.match(source, /showPcosPanel = isPcosConsultation/);
  assert.match(source, /<PcosExamination key=\{consultationSurveyKey\} value=\{pcosDraft\}/);
  assert.match(source, /pcosVisitExamination\(assessmentVisit\?\.examination, soapObjectiveDraft, pcosDraft, pcosExaminationContext\)/);
  assert.match(source, /pcosEdits\?\.key === consultationSurveyKey/);
  assert.match(pcosExaminationSource, /aria-label="PCOS examination areas"/);
  assert.match(pcosExaminationSource, /Next: \{nextArea\.label\}/);
  assert.match(pcosExaminationSource, /data-testid="pcos-examination-metabolic-prompt"/);
  for (const label of ["General & BMI", "Skin", "Thyroid", "Breasts", "Abdomen", "Pelvic"]) {
    assert.ok(pcosExaminationModelSource.includes(label), label);
  }
});

test("perimenopause consultation uses its dedicated examination layout and saves structured findings", () => {
  assert.match(source, /showPerimenopausePanel = isPerimenopauseConsultation/);
  assert.match(source, /<PerimenopauseExamination key=\{consultationSurveyKey\} value=\{perimenopauseDraft\}/);
  assert.match(source, /perimenopauseVisitExamination\(assessmentVisit\?\.examination, soapObjectiveDraft, perimenopauseDraft, perimenopauseExaminationContext\)/);
  assert.match(source, /perimenopauseEdits\?\.key === consultationSurveyKey/);
  assert.match(perimenopauseExaminationSource, /aria-label="Perimenopause examination areas"/);
  assert.match(perimenopauseExaminationSource, /Next: \{nextArea\.label\}/);
  assert.match(perimenopauseExaminationSource, /Review whether screening is due based on age and local guidance/);
  for (const label of ["General & BP", "Thyroid", "Breasts", "Abdomen", "Pelvic", "Speculum & Pap"]) {
    assert.ok(perimenopauseExaminationModelSource.includes(label), label);
  }
});

test("consultation patient rail keeps today's vitals visible independently of the workflow step", () => {
  const vitalsIndex = source.lastIndexOf('data-testid="consultation-patient-rail-vitals"');
  const railStart = source.lastIndexOf("<aside", vitalsIndex);
  const railEnd = source.indexOf("</aside>", vitalsIndex);
  const rail = source.slice(railStart, railEnd);

  assert.ok(vitalsIndex >= 0);
  assert.ok(railStart >= 0);
  assert.ok(railEnd > railStart);
  assert.match(rail, /aria-label="Patient context"/);
  assert.match(rail, /Today’s vitals/);
  for (const vital of ["BP", "Pulse", "Weight", "Temp"]) assert.ok(rail.includes(`>${vital}</dt>`), vital);
  assert.doesNotMatch(rail, /consultationStep|activeConsultationScreenIndex|consultationReviewOpen/);
  assert.match(rail, /isPerimenopauseConsultation \? 'BMI' : 'G \/ P'/);
  assert.match(rail, /isPerimenopauseConsultation \? pcosBmi \|\| '—'/);
  assert.match(rail, /isPerimenopauseConsultation \? recordedParity \|\| '—'/);
});

test("vitals trend graphs are limited to Summary, not consultation steps", () => {
  assert.doesNotMatch(source, /ConsultationVitalsTrends|consultation-vitals-trends/);
  assert.match(source, /data-testid="consultation-mobile-todays-vitals"/);
  assert.match(source, /patientDetailTab === 'summary' && <VitalsSparklineGrid/);
  assert.match(source, /patientDetailTab === 'summary' && <PatientSummaryDashboard/);
});

test("Summary patient rail follows the pre-visit context layout", () => {
  assert.match(source, /patientDetailTab === 'summary' \? 'w-\[340px\] px-6 py-7'/);
  for (const label of ["CYCLE LENGTH", "POG · LMP ESTIMATE", "BLOOD GROUP", "ALLERGIES", "MARRIED SINCE", "CONTRACEPTION"]) {
    assert.ok(source.includes(`label: '${label}'`), label);
  }
  assert.match(source, /patientDetailTab !== 'summary' && <Card/);
});

test("Copilot keeps clinical actions clinician-controlled without the removed evidence panel", () => {
  assert.match(source, /consultationCopilotRoles\[consultationStep\]\.title/);
  assert.match(source, /data-testid="consultation-copilot-suggestions"/);
  assert.match(source, /data-copilot-stage=\{consultationStep\}/);
  assert.match(source, /data-testid="consultation-copilot-examination-prompt"/);
  assert.match(source, /focusExaminationCopilotArea\(prompt\.area\)/);
  assert.match(source, /Copilot never fills examination findings/);
  assert.doesNotMatch(source, /consultation-copilot-evidence-prompt/);
  assert.match(source, /data-testid="consultation-copilot-plan-prompt"/);
  assert.match(source, /toggleInvestigation\(suggestion\.testName\)/);
  assert.match(source, /toggleCopilotFollowUp\(suggestion\.text\)/);
  assert.match(source, /Consider adding · you decide/);
  assert.match(source, /No medicines are prescribed/);
  assert.match(source, /addFolicAcidReviewToPlan/);
  assert.match(source, /toggleCopilotFollowUp\(folicAcidFollowUpText\)/);
});

test("iPad consultation palette is scoped to the consultation workspace", () => {
  assert.match(navigationStyles, /\.portal-shell\[data-workspace="consultation"\]\s*\{[^}]*--saivie-page:\s*#F9F5E7/);
  assert.match(navigationStyles, /--saivie-ivory:\s*#FEFAF6/);
  assert.match(navigationStyles, /--saivie-plum:\s*#2A2622/);
  assert.match(navigationStyles, /--saivie-teal:\s*#6A3B5C/);
  assert.match(navigationStyles, /--saivie-border:\s*#EDE6D8/);
});

test("Reason screen presents the complaint, duration, red flags, symptoms and recorded history", () => {
  assert.match(source, /isPcosConsultation \? 'bg-\[#7A4A6B\] py-2\.5' : 'bg-\[#252822\] py-3\.5'.*data-testid="consultation-reason-entry"/);
  assert.match(source, /className="text-xs font-semibold uppercase tracking-\[0\.16em\] text-\[#F0D9E5\]">\s*Chief complaint ·/);
  for (const selector of [
    'data-testid="consultation-reason-screen"',
    'data-testid="consultation-reason-entry"',
    'data-testid="consultation-red-flags"',
    'data-testid="consultation-other-symptoms"',
    'data-testid="consultation-history-summary"',
  ]) assert.ok(source.includes(selector), selector);
  for (const label of [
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

test("postpartum Reason and history use postpartum-specific concerns and recorded delivery context", () => {
  for (const text of [
    "Heavy bleeding", "Breast lump or pain", "Calf pain or swelling", "Chest pain or breathless",
    "Low mood or self-harm thoughts", "Wound pain", "Poor sleep", "Feeding trouble", "Mood low",
    "Dizziness", "None of the red flags", "Other concerns · tap to add",
  ]) assert.ok(source.includes(text), text);
  assert.match(source, /isPostpartumConsultation = careMode === "postpartum" && !showPregnancyContext/);
  assert.match(source, /deliveryRecordSchema\.parse\(record\)/);
  assert.match(source, /postpartumDeliverySummary/);
  assert.match(source, /Delivery history could not be loaded/);
  assert.match(source, /postpartumReasonHistorySummary \|\| 'No postpartum, medical or surgical history recorded\.'/);
});

test("PCOS Reason and history show cycle context, symptoms, and pregnancy goals", () => {
  assert.match(source, /isPcosConsultation = !showPregnancyContext && !isPostpartumConsultation/);
  for (const text of [
    "3 months", "6 months", "8 months +", "1 year +",
    "Acne", "Excess hair", "Hair thinning", "Weight gain",
    "Planning a pregnancy?",
    "Not now", "Within a year", "Trying now", "Cycle regularity?",
  ]) assert.ok(source.includes(text), text);
  assert.match(source, /<PcosCycleHistory patientId=\{selectedPatient\.id\}/);
  assert.match(source, /updateReasonNoteSection\('Pregnancy plans'/);
  assert.match(source, /pcosReasonHistorySummary \|\| 'No cycle, medical, surgical or family history recorded\.'/);
});

test("perimenopause Reason and history record symptom severity, cycle changes, and safety concerns", () => {
  assert.match(source, /isPerimenopauseConsultation = !showPregnancyContext && !isPostpartumConsultation && !isPcosConsultation/);
  for (const text of [
    "Symptoms · how bad is each?", "Hot flushes", "Night sweats", "Sleep", "Mood or anxiety",
    "Vaginal dryness", "Joint aches", "Periods lately", "Irregular", "Missed some", "Heavier",
    "Bleeding after sex", "Bleeding between periods", "Very heavy bleeding", "Pelvic pain",
    "Thoughts of self-harm", "Contraception &amp; history · from record",
    "this total is not a validated diagnostic score",
  ]) assert.ok(source.includes(text), text);
  assert.match(source, /updateReasonNoteSection\('Menopause symptoms'/);
  assert.match(source, /updateReasonNoteSection\('Periods lately'/);
  assert.match(source, /perimenopauseHistorySummary \|\| 'No contraception or medical history recorded\.'/);
});

test("Assessment & plan presents diagnoses and actionable plan cards without the impression panel", () => {
  assert.match(source, /data-testid="consultation-plan-screen"/);
  assert.match(source, /Assessment &amp; plan/);
  assert.match(source, /Drafted by Copilot\. You decide what stays\./);
  assert.match(source, /data-testid="consultation-plan-screen"/);
  assert.match(source, /lg:grid-cols-3" data-testid="consultation-plan-orders"/);
  assert.match(source, /<IcdDiagnosisEditor/);
  assert.match(diagnosisEditorSource, /aria-label=\{`Certainty for \$\{item\.code\}`\}/);
  assert.match(diagnosisEditorSource, /nextDiagnosisCertainty\(entry\.certainty\)/);
  assert.match(diagnosisEditorSource, /disabled=\{disabled \|\| items\.length >= 4\}/);
  assert.match(source, /aria-label="Tests"[^>]*data-testid="consultation-plan-tests"/);
  assert.match(source, /data-testid="consultation-plan-test-suggestion"/);
  assert.match(source, /data-testid="consultation-plan-follow-up-suggestion"/);
  assert.match(source, /toggleInvestigation\(test\)/);
  assert.match(source, /const openPlanTests = \(\) => setConsultationTestDialogOpen\(true\)/);
  assert.match(source, /const openPlanMedicine = \(\) => setConsultationMedicineDialogOpen\(true\)/);
  assert.match(source, /onClick=\{openPlanTests\}/);
  assert.match(source, /onClick=\{openPlanMedicine\}/);
  assert.match(source, /aria-label="Add tests"[^>]*onClick=\{openPlanTests\}/);
  assert.match(source, /aria-label="Add medicine"[^>]*onClick=\{openPlanMedicine\}/);
  assert.match(source, /prescriptions:\s*\{\s*medicines: consultationVisitMedicines\s*\}/);
  assert.match(planOrderDialogsSource, /Add investigations/);
  assert.match(planOrderDialogsSource, /Add medicine/);
  assert.match(planOrderDialogsSource, /Add to prescription/);
  assert.match(planOrderDialogsSource, /Will print as:/);
  assert.equal((planOrderDialogsSource.match(/bottom-0 top-auto max-h-\[92dvh\]/g) || []).length, 2);
  assert.match(planOrderDialogsSource, /pregnancy \? pregnancyMedicineOptions : \[\]/);
  assert.match(planOrderDialogsSource, /pregnancy && \["400 mcg", "5 mg"\]/);
  assert.match(source, /consultationPlanTestOptions\(\s*careMode/);
  assert.match(source, /allergies=\{planAllergies\}/);
  assert.match(planOrderDialogsSource, /Allergy:/);
  assert.match(source, /aria-label="Medicines"[^>]*data-testid="consultation-plan-medicines"/);
  assert.match(source, /aria-label="Follow-up and advice"[^>]*data-testid="consultation-plan-follow-up"/);
  assert.doesNotMatch(source, /Clinical impression &amp; evidence review|consultation-assessment-details/);
  assert.match(source, /data-testid="input-consultation-plan"/);
  assert.match(source, /changes are saved with the consultation note/);
  assert.match(source, /const focusConsultationDiagnosis = \(\) =>/);
  assert.match(source, /Search ICD-10 code or diagnosis/);
});

test("Review & finish uses record-backed checks and saves before completing the visit", () => {
  assert.match(source, /aria-label="Check before you sign"/);
  assert.match(source, /consultationVisitMedicines\.map\(\(item, index\)/);
  assert.match(source, /isPregnancyPlan && <p><span className="block text-\[10px\] text-saivie-plum\/70">Pregnancy/);
  assert.match(source, /data-testid="consultation-review-columns"/);
  assert.match(source, /data-testid="consultation-review-findings"/);
  assert.doesNotMatch(source, /consultation-review-save-status/);
  assert.match(source, /reviewedFlaggedResultCount/);
  assert.match(source, /data-testid="consultation-review-flagged-result"/);
  assert.match(source, /Needs a plan/);
  assert.match(source, /Add to plan/);
  assert.match(source, /The record lists \{stoppedFolicAcidMedication\.name\} as/);
  assert.match(source, /data-testid="button-add-folic-acid-review-to-plan"/);
  assert.match(source, /addFolicAcidReviewToPlan/);
  assert.match(source, /this will not create a prescription/);
  assert.doesNotMatch(source, /openConsultationEvidenceReview|>Review evidence</);
  assert.match(source, /previously reviewed/);
  assert.match(source, /if \(consultationCanSave && !consultationNoteSaved && !\(await saveConsultationNote\(\)\)\) return/);
  assert.match(source, /Retry diagnosis history before signing/);
  assert.doesNotMatch(source, /No clash with penicillin allergy|both have a plan/);
  assert.match(source, /title="Patient delivery is not available in this workflow"/);
  assert.match(source, /← Edit plan/);
  assert.match(source, /Sign &amp; finish/);
});
