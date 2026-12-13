const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { quickTarget, assessLength } = require("../api/_lib/calibrate");
const { writingFocusFor } = require("../api/_lib/focus");
const { buildWritingPrompt, buildWritingPromptGenerator } = require("../api/_lib/prompt");
const { buildFreeEmail } = require("../api/_lib/freeEmails");

const UK = "🇬🇧 United Kingdom";
const APP = fs.readFileSync(path.join(__dirname, "..", "app.html"), "utf8");

// A quick piece is a short warm-up the learner chooses: a few sentences, marked against a shorter expected length.

test("quick target: 40% of the grade's target, never under 15 words and never over the full one", () => {
  assert.equal(quickTarget(160), 64);
  assert.equal(quickTarget(30), 15);
  assert.equal(quickTarget(10), 10, "never more than the full target");
  assert.equal(quickTarget(800), 320);
});

test("the page and the server agree on the quick target", () => {
  const m = APP.match(/function quickTarget\(target\)\{ return Math\.min\(target, Math\.max\((\d+), Math\.round\(target \* ([\d.]+)\)\)\); \}/);
  assert.ok(m, "app.html has quickTarget");
  for (const t of [10, 30, 60, 150, 350, 800]) {
    assert.equal(Math.min(t, Math.max(Number(m[1]), Math.round(t * Number(m[2])))), quickTarget(t), `target ${t}`);
  }
});

const SHORT = "The storm hit the village at midnight. Windows rattled, the wind howled and the lights went out one by one. Mia hid under her blanket and held her torch tightly while thunder shook the old house. In the morning the sky was clear, the streets were wet and everything was quiet again, as if nothing had happened at all.";

test("a short piece that is fine as a quick piece is not 'short' against the full target", () => {
  const args = { text: SHORT, tier: "elementary", country: UK, gradeLabel: "Year 5" };
  assert.notEqual(assessLength(args).level, "ok", "against the full Year 5 target this is short");
  const q = assessLength({ ...args, quick: true });
  assert.equal(q.level, "ok");
  assert.equal(q.target, quickTarget(160));
});

test("a quick piece that is one line is still flagged: the shorter target is a floor, not a free pass", () => {
  const q = assessLength({ text: "It was a storm.", tier: "elementary", country: UK, gradeLabel: "Year 5", quick: true });
  assert.notEqual(q.level, "ok");
});

test("the quick choice is accepted for every plan and only as a real true", () => {
  const ctx = { tier: "elementary", country: UK, gradeLabel: "Year 5", capabilities: { deepFeedback: false } };
  assert.equal(writingFocusFor(ctx, { quick: true }).quick, true);
  assert.equal(writingFocusFor(ctx, { quick: "yes" }).quick, false);
  assert.equal(writingFocusFor(ctx, {}).quick, false);
});

test("the prompt generator asks for a task that fits a few sentences, and the marking prompt judges a quick piece as one", () => {
  const gen = buildWritingPromptGenerator({ tier: "elementary", country: UK, gradeLabel: "Year 5", quick: true });
  assert.match(gen, /QUICK PIECE/);
  assert.match(gen, /3 to 5 sentences/);
  assert.doesNotMatch(buildWritingPromptGenerator({ tier: "elementary", country: UK, gradeLabel: "Year 5" }), /QUICK PIECE/);
  const base = { tier: "elementary", country: UK, gradeLabel: "Year 5", prompt: "Write about a storm.", text: SHORT, capabilities: {}, targets: [], targetNames: [], genre: "narrative" };
  const marking = buildWritingPrompt({ ...base, quick: true });
  assert.match(marking, /QUICK PIECE: the learner chose a short warm-up of about 64 words/);
  assert.doesNotMatch(buildWritingPrompt(base), /QUICK PIECE/);
});

test("the page offers the quick piece, remembers it with the other choices and shows the shorter target", () => {
  assert.match(APP, /Quick piece: just a few sentences, about 5 minutes/);
  assert.match(APP, /if \(o\.quick === true\) out\.quick = true;/);
  assert.match(APP, /target: writingPrompt\.quick \? quickTarget\(lim\.target\) : lim\.target/);
});

test("the limit email no longer says three pieces were finished", () => {
  const e = buildFreeEmail("free-limit", { token: "t", address: "x", stats: {} });
  assert.doesNotMatch(e.text, /three pieces done/);
  assert.match(e.text, /used all three of this month's free pieces/);
});
