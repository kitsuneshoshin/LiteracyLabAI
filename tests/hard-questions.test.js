const test = require("node:test");
const assert = require("node:assert/strict");

const QT = require("../api/_lib/questionTypes");
const { buildReadingPassagePrompt } = require("../api/_lib/prompt");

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

const { sharpenQuestions } = require("../api/_lib/sharpen");

const original = () => ({ passage: "A long passage.", questions: [{ type: "mc", q: "Why does she stop?", options: ["She is tired after the long walk", "no", "nope", "never"], correct: 0 }] });
const examiner = (defensible) => async (prompt) => {
  if (!/fairness/.test(prompt)) return { parsed: { questions: [{ n: 1, right: "She wants to look back", wrong: [{ text: "She has lost the path home" }, { text: "She hears someone calling" }, { text: "She fears the coming dark" }] }] } };
  assert.doesNotMatch(prompt, /\[right\]/, "the checker is not told the key");
  const at = Number(prompt.match(/(\d)\) She wants to look back/)[1]);
  return { parsed: { questions: [{ n: 1, defensible: defensible(at) }] } };
};

test("the examiner's options are used only when the checker finds exactly the right one defensible", async () => {
  const good = original();
  assert.equal(await sharpenQuestions(good, examiner((at) => [at])), true);
  assert.equal(good.questions[0].options[good.questions[0].correct], "She wants to look back");
  for (const verdict of [(at) => [at, (at + 1) % 4], (at) => [(at + 1) % 4], () => []]) {
    const kept = original();
    assert.equal(await sharpenQuestions(kept, examiner(verdict)), false);
    assert.deepEqual(kept, original());
  }
});

test("data texts and a failing examiner leave the questions as written", async () => {
  const data = { ...original(), visual: { type: "table" } };
  assert.equal(await sharpenQuestions(data, async () => { throw new Error("not called"); }), false);
  const kept = original();
  assert.equal(await sharpenQuestions(kept, async () => { throw new Error("down"); }), false);
  assert.deepEqual(kept, original());
});

test("a gap-fill copied from the passage is replaced by a reworded one, only when the check agrees", async () => {
  const { copiesPassage } = require("../api/_lib/sharpen");
  const passage = "Mira kept stirring, listening for the gentle hiss that meant the sauce was thickening. She waited by the stove until the timer rang.";
  assert.ok(copiesPassage("Mira kept stirring, listening for the gentle ___ that meant it.", passage));
  assert.ok(!copiesPassage("Mira's close attention shows that she was ___ about the result.", passage));
  const set = () => ({ passage, questions: [{ type: "cloze", q: "Choose the best word for each gap.", text: "Listening for the gentle ___ that meant the sauce was thickening.", blanks: [["hiss", "hum", "click", "pop"]], correct: [0] }] });
  const writer = (versions, gaps) => async (prompt) => /senior examiner/.test(prompt)
    ? { parsed: { questions: [{ n: 1, versions }] } }
    : { parsed: { sentences: [{ n: 1, gaps: gaps(prompt) }] } };
  const good = { text: "Her close attention shows that Mira was ___ about the result.", blanks: [{ answer: "careful", wrong: ["careless", "bored", "relaxed"] }] };
  const right = (prompt) => [[Number(prompt.match(/(\d)\) careful/)[1])]];

  let parsed = set();
  assert.equal(await sharpenQuestions(parsed, writer([good], right)), true);
  const q = parsed.questions[0];
  assert.equal(q.text, good.text);
  assert.equal(q.blanks[0][q.correct[0]], "careful");

  for (const [versions, gaps] of [
    [[good], () => [[0, 1]]],
    [[{ ...good, text: "Listening for the gentle hiss that meant Mira was ___ today." }], right],
    [[{ ...good, blanks: [{ answer: "timer", wrong: ["a", "b", "c"] }] }], right],
  ]) {
    parsed = set();
    assert.equal(await sharpenQuestions(parsed, writer(versions, gaps)), false);
    assert.deepEqual(parsed, set(), "the original stays");
  }
});
