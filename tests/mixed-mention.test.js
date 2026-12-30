const test = require("node:test");
const assert = require("node:assert/strict");
const { computeTimeline } = require("../api/_lib/progressHistory");
const { scoreTargets } = require("../api/_lib/targetScoring");
const { scoreChildTargets } = require("../api/_lib/cohortScoring");

// Reading feedback nearly always names one skill as both the strength and the next step.
const reading = (day, score) => ({ created_at: day, kind: "reading", score, total_questions: 5, feedback: { glowTarget: "Inference", growTarget: "Inference" } });
const targets = [{ name: "Inference" }];

test("full marks on reading count as full marks, not half", () => {
  const subs = [reading("2026-12-21", 5), reading("2026-12-28", 5)];
  assert.ok(scoreTargets(targets, subs)[0].pct > 80);
  assert.equal(scoreChildTargets(targets, subs), 100);
  const [first, second] = computeTimeline(subs).map((w) => w.masteryPct);
  assert.ok(second > first, "the line rises with more full marks");
});

test("a weak reading score pulls the skill down", () => {
  assert.ok(scoreTargets(targets, [reading("2026-12-21", 1)])[0].pct < 50);
});

test("the trend line ends on the same number as the Target mastery table, levels included", () => {
  const subs = [
    { created_at: "2026-12-21", kind: "writing", word_count: 100, feedback: { glowTarget: "Inference", growTarget: "Ideas", skillLevels: { Ideas: 4 } } },
  ];
  const rows = scoreTargets([{ name: "Inference" }, { name: "Ideas" }], subs);
  const average = Math.round(rows.reduce((sum, r) => sum + r.pct, 0) / rows.length);
  assert.equal(computeTimeline(subs)[0].masteryPct, average);
});
