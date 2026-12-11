import assert from "node:assert/strict";
import test from "node:test";
import { emptyTerminationPlan, terminationConsentFromTaps, terminationPlanNote } from "./terminationPlan.ts";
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

test("plan note lists the kit only for the medical method", () => {
  const kit = defaultTerminationSop.medicines.filter((item) => item.category === "kit").map((item) => item.key);
  const base = { ...emptyTerminationPlan, kit, hospitalisation: true, antiD: true, scanIn: "In 2 weeks" };
  const medical = terminationPlanNote({ ...base, method: "Medical" }, "Note.", defaultTerminationSop.medicines);
  assert.match(medical, /Kit schedule:/);
  assert.match(medical, /Immediate hospitalisation if required\./);
  assert.match(medical, /Scan to confirm the termination is complete in 2 weeks\./);
  assert.match(medical, /Anti-D injection/);
  assert.doesNotMatch(terminationPlanNote({ ...base, method: "Surgical (vacuum)" }, "Note.", defaultTerminationSop.medicines), /Kit schedule:/);
});
