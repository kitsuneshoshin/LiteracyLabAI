// "Now you try" (27 Dec 2026): the sentence practised, and the checks around the AI reply.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { target } = require("../now-you-try");
const { checkPractice, MAX_CHECKS } = require("../api/_lib/practice");
const I18N = require("../app-i18n.js");

const TEXT = "i like my dog he is brown. we play in the park he runs fast. It's fun.";

test("the sentence comes from the words the next step quotes, else from the longest thing to work on", () => {
  assert.equal(target(TEXT, { grow: "After “he runs fast”, say what he does." }).sentence, "we play in the park he runs fast.");
  assert.equal(target(TEXT, { grow: "After 'i like my dog', say why." }).sentence, "i like my dog he is brown.");
  assert.equal(target(TEXT, { grow: "Add a detail.", highlights: [{ type: "glow", quote: "he is brown" }, { type: "grow", quote: "It's fun" }] }).sentence, "It's fun.");
  assert.equal(target(TEXT, { grow: "Add a detail." }), null);
  assert.equal(target("", { grow: "Add “x”." }), null);
  const runOn = "the dog " + "ran and ".repeat(40) + "sat down.";
  assert.equal(target(runOn, { grow: "Split “ran and sat down” into two." }).sentence, "ran and sat down", "a long run-on is cut to the quoted words");
});

function fakeDb(row) {
  const saved = [];
  const chain = { select: () => chain, eq: () => chain, maybeSingle: async () => ({ data: row, error: null }) };
  return { saved, from: () => ({ ...chain, update: (v) => { saved.push(v); const u = { eq: () => u, then: (r) => r({ error: null }) }; return u; } }) };
}
const ROW = { id: "s1", kind: "writing", grade_label: "Year 2", country: "x", content: { text: TEXT }, feedback: { grow: "After “he runs fast”, say where." } };
const run = (row, attempt, reply = { done: true, reply: "You added where!" }, userBody = {}) => {
  const db = fakeDb(row);
  let calls = 0;
  return checkPractice({ supabase: db, userId: "u", body: { submissionId: "s1", attempt, ...userBody }, checkRateLimit: async () => {}, generate: async () => { calls += 1; return { parsed: reply }; } })
    .then((out) => ({ ...out, calls, saved: db.saved }));
};

test("a real attempt is checked and recorded beside the piece", async () => {
  const out = await run(ROW, "We play in the park and he runs fast to the swings.");
  assert.deepEqual(out.body, { done: true, reply: "You added where!" });
  assert.equal(out.saved[0].content.practice.tries, 1);
  assert.equal(out.saved[0].content.text, TEXT, "the piece itself is untouched");
});

test("no AI call for an unchanged or one-word answer, too many tries, or a missing piece", async () => {
  for (const attempt of ["we play in the park he runs fast.", "dog"]) assert.equal((await run(ROW, attempt)).calls, 0);
  const worn = await run({ ...ROW, content: { text: TEXT, practice: { tries: MAX_CHECKS } } }, "He runs fast to the swings.");
  assert.equal(worn.status, 429);
  assert.equal(worn.calls, 0);
  assert.equal((await run(null, "He runs fast to the swings.")).status, 404);
  assert.equal((await run(ROW, "x".repeat(500))).status, 400);
  assert.equal((await run(ROW, "He runs fast to the swings.", { reply: "no verdict" })).status, 502);
});

test("the card sits under the next step and every language has its wording", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "app.html"), "utf8");
  assert.match(app, /<script defer src="now-you-try\.js"><\/script>/);
  assert.match(app, /<NowYouTry /);
  const keys = ["Now you try", "Check my sentence", "You did it!", "Not quite yet", "Type your new sentence here", "Practising is free: it doesn't use up a piece."];
  for (const l of I18N.LANGUAGES.filter((x) => x.code !== "en")) {
    const have = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "app-i18n", l.code + ".json"), "utf8")).strings;
    assert.deepEqual(keys.filter((k) => !have[k]), [], l.code);
  }
});

// Found on screen: the picker and the card were both called NowYouTry, so the card overwrote the picker and never showed.
test("the sentence picker's browser name is not reused by anything in the app", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "app.html"), "utf8");
  assert.match(app, /window\.NowYouTryRules\.target/);
  assert.doesNotMatch(app, /function NowYouTryRules\b/);
});

test("the card shows the wording that is translated", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "app.html"), "utf8");
  assert.ok(app.includes("Practising is free: it doesn't use up a piece."));
});
