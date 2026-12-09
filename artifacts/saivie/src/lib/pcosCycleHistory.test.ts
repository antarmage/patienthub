import assert from "node:assert/strict";
import test from "node:test";
import { recordedCycleHistory } from "./pcosCycleHistory";

test("derives completed cycle lengths and the current interval from recorded dates", () => {
  assert.deepEqual(recordedCycleHistory(["2026-03-01", "2026-01-01", "2026-02-01", "2026-02-01"], "2026-03-11"), {
    cycles: [{ start: "2026-01-01", days: 31 }, { start: "2026-02-01", days: 28 }],
    currentDays: 10,
  });
});

test("does not invent cycles from missing, invalid, or future dates", () => {
  assert.deepEqual(recordedCycleHistory(["2026-02-30", "2027-01-01"], "2026-03-11"), { cycles: [], currentDays: null });
  assert.deepEqual(recordedCycleHistory([], "2026-03-11", "2026-03-01"), { cycles: [], currentDays: 10 });
  assert.deepEqual(recordedCycleHistory(["2026-02-01"], "2026-03-11", "2026-03-01"), { cycles: [], currentDays: 10 });
  assert.throws(() => recordedCycleHistory([], "invalid"), /Invalid cycle history date/);
});
