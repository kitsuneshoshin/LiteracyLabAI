const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { sanitizeGame, mergeGame, FIXIT_SKILL_IDS } = require("../api/_lib/vocabGame");

const APP = fs.readFileSync(path.join(__dirname, "..", "app.html"), "utf8");
const a = APP.indexOf("const DASH_ROUND = 10;"), b = APP.indexOf("// ---- Word Dash rules (end)");
const rules = new Function(APP.slice(a, b).replace(/const dashShuffle[^\n]*\n/, "") + "\nreturn { dashState, dashMerge, dashApplyRound, dashBuddy, DASH_SKILL_IDS, DASH_SKILL_PALS, DASH_PALS };")();
const { dashState, dashMerge, dashApplyRound, dashBuddy, DASH_SKILL_IDS, DASH_SKILL_PALS, DASH_PALS } = rules;

test("every Fix It skill has its own skill pal, with a face no other pal uses", () => {
  assert.deepEqual(DASH_SKILL_IDS, FIXIT_SKILL_IDS);
  const faces = DASH_PALS.map((p) => p.emoji);
  for (const id of DASH_SKILL_IDS) faces.push(DASH_SKILL_PALS[id].emoji);
  assert.equal(new Set(faces).size, faces.length);
});

test("skill pals and the buddy are cleaned the same way on the page and the server", () => {
  for (const v of [{ skillPals: ["comma", "junk", "apos", "comma"] }, { buddy: "fox", buddyAt: 1800000000000 }, { buddy: "skill:comma", buddyAt: "x" }, { buddy: "skill:junk" }, { buddy: 7 }]) {
    assert.deepEqual(sanitizeGame(v), dashState(v), JSON.stringify(v));
  }
});

test("joining two devices keeps every skill pal and the buddy chosen last", () => {
  const phone = { pals: ["fox"], skillPals: ["comma"], buddy: "fox", buddyAt: 1800000000000 };
  const laptop = { pals: ["bee"], skillPals: ["apos"], buddy: "bee", buddyAt: 1800000005000, rounds: 3 };
  for (const merge of [mergeGame, dashMerge]) {
    const m = merge(phone, laptop);
    assert.deepEqual(m.skillPals, ["comma", "apos"].sort((x, y) => DASH_SKILL_IDS.indexOf(x) - DASH_SKILL_IDS.indexOf(y)));
    assert.equal(m.buddy, "bee");
    assert.deepEqual(merge(laptop, phone), m);
    assert.equal(merge({ rounds: 9 }, phone).buddy, "fox", "a device with no buddy does not clear one");
  }
});

test("playing a round keeps the buddy and skill pals, and only an owned buddy is shown", () => {
  const before = { pals: ["fox"], skillPals: ["comma"], buddy: "skill:comma", buddyAt: 5 };
  const after = dashApplyRound(before, { coins: 40, right: 4, bestCombo: 2 }, 20000, () => 0.5).state;
  assert.equal(after.buddy, "skill:comma");
  assert.deepEqual(after.skillPals, ["comma"]);
  assert.equal(dashBuddy(after).name, DASH_SKILL_PALS.comma.name);
  assert.equal(dashBuddy({ pals: [], buddy: "fox" }), null);
});
