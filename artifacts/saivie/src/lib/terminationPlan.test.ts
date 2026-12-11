import assert from "node:assert/strict";
import test from "node:test";
import { emptyTerminationPlan, terminationConsentFromTaps, terminationPlanNote, terminationSopMedicine } from "./terminationPlan.ts";
import { defaultTerminationSop } from "./terminationMedicineSop.ts";

test("consent note is built only from what was tapped", () => {
  assert.equal(terminationConsentFromTaps(emptyTerminationPlan),
    "Patient does not wish to continue the pregnancy. She has not chosen a method yet.");
  assert.equal(
    terminationConsentFromTaps({
      ...emptyTerminationPlan,
      reasons: ["Contraceptive failure"],
      explained: ["Both methods explained", "Pros and cons"],
      method: "Medical",
    }),
    "Patient does not wish to continue the pregnancy, since it is a case of contraceptive failure. Both medical and surgical methods explained with pros and cons. She chose the medical method of termination.",
  );
});

test("plan note carries the safety lines that print under advice", () => {
  const note = terminationPlanNote({ ...emptyTerminationPlan, hospitalisation: true, antiD: true, scanIn: "In 2 weeks" }, "Note.");
  assert.match(note, /Immediate hospitalisation if required\./);
  assert.match(note, /Scan to confirm the termination is complete in 2 weeks\./);
  assert.match(note, /Anti-D injection/);
});

test("SOP route and timing print in the prescription frequency column", () => {
  const misoprostol = defaultTerminationSop.medicines.find((item) => item.key === "mifegest-misoprostol-am")!;
  assert.equal(terminationSopMedicine(misoprostol).frequency, "Sublingual · Day 3 · 9 am");
});
