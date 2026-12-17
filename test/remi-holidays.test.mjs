import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";

const { outputFiles } = await build({ entryPoints: ["src/remi/holidays.ts"], bundle: true, format: "esm", write: false });
const H = await import(`data:text/javascript,${encodeURIComponent(outputFiles[0].text)}`);

// School days Monday, Tuesday, Thursday, Friday (1, 2, 4, 5); rest days Wednesday, Saturday, Sunday (3, 6, 0).
const school = { event_id: "a", switch: "switch.school", days: [1, 2, 4, 5], holiday: false, enabled: true };
const rest = { event_id: "b", switch: "switch.rest", days: [0, 3, 6], holiday: true, enabled: true };
const only = { event_id: "c", switch: "switch.only", days: [], holiday: true, enabled: true };
const monday = { event_id: "d", switch: "switch.monday", days: [1], holiday: false, enabled: true };

test("a working day: every programme keeps its own days", () => {
  for (const p of [school, rest, monday]) assert.deepEqual(H.repeatFor(p, 1, false), p.days);
  assert.equal(H.onFor(only, 1, false), false);
});

test("a Monday holiday: the rest-day programmes run, the school ones do not", () => {
  assert.deepEqual(H.repeatFor(school, 1, true), [2, 4, 5]);
  assert.deepEqual(H.repeatFor(rest, 1, true), [0, 1, 3, 6]);
  assert.deepEqual(H.repeatFor(only, 1, true), [1]);
  assert.equal(H.onFor(only, 1, true), true);
  // Left with no day: switched off for the day, not given an empty list.
  assert.deepEqual(H.repeatFor(monday, 1, true), []);
  assert.equal(H.onFor(monday, 1, true), false);
  // Switched off by the user: stays off.
  assert.equal(H.onFor({ ...rest, enabled: false }, 1, true), false);
});

test("one automation per Remi, at night and at start, carrying on without the sensor", () => {
  assert.equal(H.holidaysId("837e9a87-6d"), "remi_card_holidays_837e9a87_6d");
  const a = H.holidaysAutomation({ workday: "binary_sensor.workday", programmes: [rest, school] }, "x", "y");
  assert.deepEqual(a.triggers, [{ trigger: "time", at: "00:00:30" }, { trigger: "homeassistant", event: "start" }]);
  assert.deepEqual(a.variables.programmes.map((p) => p.event_id), ["a", "b"]);
  assert.equal(a.actions[0].action, "workday.check_date");
  assert.equal(a.actions[0].continue_on_error, true);
  assert.match(a.actions[1].variables.holiday, /has_value\(workday\) and check is defined/);
  const steps = a.actions[2].repeat.sequence;
  assert.ok(steps.slice(1).every((s) => s.then[0].continue_on_error));
  assert.match(steps[1].if[0].value_template, /want \| length > 0/);
});

test("what the card wrote reads back; anything else does not", () => {
  const a = JSON.parse(JSON.stringify(H.holidaysAutomation({ workday: "binary_sensor.workday", programmes: [school, only] }, "x", "y")));
  assert.deepEqual(H.readHolidays(a), { workday: "binary_sensor.workday", programmes: [school, only] });
  assert.equal(H.readHolidays({ alias: "mine", actions: [] }), undefined);
  assert.equal(H.readHolidays(undefined), undefined);
});

test("new programmes come in, run on holidays when they run on Sundays; deleted ones go", () => {
  const live = [
    { event_id: "a", switch: "switch.school_2", days: [2, 4], enabled: false },
    { event_id: "e", switch: "switch.sunday_nap", days: [0], enabled: true },
    { event_id: "f", switch: "switch.friday", days: [5], enabled: true },
  ];
  assert.deepEqual(H.syncHolidays([school, rest], live), [
    // Stored days and on/off are the reference; the switch follows a rename.
    { ...school, switch: "switch.school_2" },
    { event_id: "e", switch: "switch.sunday_nap", days: [0], holiday: true, enabled: true },
    { event_id: "f", switch: "switch.friday", days: [5], holiday: false, enabled: true },
  ]);
});
