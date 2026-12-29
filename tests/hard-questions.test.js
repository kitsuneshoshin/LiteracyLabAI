const test = require("node:test");
const assert = require("node:assert/strict");

const QT = require("../api/_lib/questionTypes");
const { buildReadingPassagePrompt } = require("../api/_lib/prompt");
const { givesAwayByLength, validatePassage } = require("../api/_lib/validate");

const UK = "🇬🇧 United Kingdom";
const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

test("the right answer is not left where the model put it, and the key follows it", () => {
  const places = [0, 0, 0, 0];
  for (let i = 0; i < 400; i++) {
    const [mc, ev] = QT.normalizeQuestions([
      { q: "Which one?", options: ["right", "b", "c", "d"], correct: 0 },
      { q: "Which line?", options: ["right", "b", "c", "d"], correct: 0 },
    ], ["mc", "evidence"], seeded(i * 7919 + 1));
    assert.equal(mc.options[mc.correct], "right");
    assert.equal(ev.options[ev.correct], "right");
    places[mc.correct]++;
  }
  assert.ok(places.every((n) => n > 60), places.join(","));
});

test("a broken answer key is passed through for the validator to refuse", () => {
  const [q] = QT.normalizeQuestions([{ q: "Which one?", options: ["a", "b"], correct: 7 }], ["mc"]);
  assert.equal(q.correct, 7);
});

test("older learners are asked for hard questions; the youngest are not", () => {
  const prompt = (tier, gradeLabel) => buildReadingPassagePrompt({ tier, country: UK, gradeLabel, template: QT.TEMPLATES[tier][0] });
  for (const [tier, grade] of [["elementary", "Year 4"], ["middle", "Year 8"], ["high", "Year 12"]]) assert.match(prompt(tier, grade), /HARD QUESTIONS/);
  assert.doesNotMatch(prompt("early", "Year 2"), /HARD QUESTIONS/);
});

test("older data texts are rarer, longer and must be reasoned about", () => {
  let data = 0;
  for (let i = 0; i < 1000; i++) if (QT.pickTextType("high", seeded(i * 7919 + 13)).visual) data++;
  assert.ok(data > 40 && data < 180, String(data));
  const table = QT.TEXT_TYPES.high.find((t) => t.visual === "table");
  const p = buildReadingPassagePrompt({ tier: "high", country: UK, gradeLabel: "Year 11", textType: table, template: ["mc", "tfng", "mc", "tfng", "mc"] });
  assert.match(p, /250-350 words/);
  assert.match(p, /Never ask for a single value, total or subtraction/);
});

test("a right answer that stands out by its length is caught, short answers are not", () => {
  const mc = (right, others) => ({ type: "mc", options: [right, ...others], correct: 0 });
  const even = ["She wants the town to notice it", "He hopes the crowd will leave soon", "They mean the bridge is too old"];
  assert.equal(givesAwayByLength([mc("It was the work of many hands", even)]), false);
  assert.equal(givesAwayByLength([mc("It depended on the careful work of very many people over many long years", even)]), true);
  assert.equal(givesAwayByLength([mc("Seventeen", ["Two", "Six", "Nine"])]), false);
});

test("the length giveaway only counts on the stricter first tries", () => {
  const questions = Array.from({ length: 5 }, (_, i) => ({ q: `Question number ${i + 1}?`, options: ["It depended on the careful work of very many people over many long years", "It was easy", "It was quick", "It was cheap"], correct: 0 }));
  const parsed = { title: "Title", skill: "Inference", passage: "The bridge stood over the gorge. ".repeat(20), questions };
  const at = (strictLevel) => validatePassage(parsed, { tier: "high", country: UK, gradeLabel: "Year 11", strictLevel }).issues.join(" | ");
  assert.match(at(true), /longest option/);
  assert.doesNotMatch(at(false), /longest option/);
});
