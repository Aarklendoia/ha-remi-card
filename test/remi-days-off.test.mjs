import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";

const { outputFiles } = await build({ entryPoints: ["src/remi/days-off.ts"], bundle: true, format: "esm", write: false });
const { daysOffAutomation, daysOffId, readDaysOff, withProgramme } = await import(`data:text/javascript,${encodeURIComponent(outputFiles[0].text)}`);

test("one automation per Remi, with a safe id", () => {
  assert.equal(daysOffId("837e9a876d544be2"), "remi_card_days_off_837e9a876d544be2");
  assert.equal(daysOffId("a-b c"), "remi_card_days_off_a_b_c");
});

test("the automation asks the Workday sensor about tomorrow at noon", () => {
  const a = daysOffAutomation({ workday: "binary_sensor.workday", programmes: ["switch.b", "switch.a"] }, "Kids: not on public holidays", "…");
  assert.deepEqual(a.triggers, [{ trigger: "time", at: "12:00:00" }]);
  assert.deepEqual(a.variables.programmes, ["switch.a", "switch.b"]);
  assert.equal(a.actions[0].action, "workday.check_date");
  assert.equal(a.actions[0].target.entity_id, "binary_sensor.workday");
  assert.equal(a.actions[1].if[0].value_template, "{{ tomorrow['binary_sensor.workday'].workday }}");
  assert.equal(a.actions[1].then[0].action, "switch.turn_on");
  assert.equal(a.actions[1].else[0].action, "switch.turn_off");
});

test("what the card wrote reads back; anything else does not", () => {
  const a = daysOffAutomation({ workday: "binary_sensor.workday", programmes: ["switch.a"] }, "x", "y");
  assert.deepEqual(readDaysOff(JSON.parse(JSON.stringify(a))), { workday: "binary_sensor.workday", programmes: ["switch.a"] });
  assert.equal(readDaysOff({ alias: "mine", actions: [] }), undefined);
  assert.equal(readDaysOff(undefined), undefined);
});

test("programmes are added once and taken off", () => {
  assert.deepEqual(withProgramme(["switch.b"], "switch.a", true), ["switch.a", "switch.b"]);
  assert.deepEqual(withProgramme(["switch.a"], "switch.a", true), ["switch.a"]);
  assert.deepEqual(withProgramme(["switch.a", "switch.b"], "switch.a", false), ["switch.b"]);
});
