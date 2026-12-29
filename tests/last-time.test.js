// "Last time you were working on" (27 Dec 2026): the tip carried from the previous piece, and the check of the new one.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { tipForNewPiece, checkAgainstTip } = require("../api/_lib/lastTime");
const { collectTranslatable } = require("../api/_lib/translateFeedback");

const db = (rows, error = null) => {
  const chain = { select: () => chain, eq: () => chain, not: () => chain, order: () => chain, limit: async () => ({ data: rows, error }) };
  return { from: () => chain };
};
const says = (parsed) => { const calls = []; const generate = async (prompt) => { calls.push(prompt); return { parsed }; }; generate.calls = calls; return generate; };
const tip = (supabase, generate) => tipForNewPiece({ supabase, userId: "u", childId: "c", gradeLabel: "Year 5", generate });

test("the tip comes from the newest earlier piece that has a next step", async () => {
  const generate = says({ tip: "Say why after each opinion." });
  assert.equal(await tip(db([{ grow: null }, { grow: "After “I like it”, say why." }]), generate), "Say why after each opinion.");
  assert.match(generate.calls[0], /say why/);
});

test("the tip is made knowing the new task, so one that does not fit can be left out", async () => {
  const generate = says({ tip: "" });
  const task = { genre: "instructions", title: "Make a Sandwich", prompt: "Explain how to make a sandwich." };
  assert.equal(await tipForNewPiece({ supabase: db([{ grow: "Say how your character feels." }]), userId: "u", childId: "c", task, generate }), null);
  assert.match(generate.calls[0], /Explain how to make a sandwich\./);
  assert.match(generate.calls[0], /does not naturally fit/);
  const route = fs.readFileSync(path.join(__dirname, "..", "api", "writing-prompt.js"), "utf8");
  assert.ok(route.indexOf("task: parsed") > route.indexOf("await generateAndValidate(llmPrompt"), "the task is written first");
});

test("a first piece, an unusable answer or a failure shows nothing and never throws", async () => {
  const unused = says({ tip: "x" });
  assert.equal(await tip(db([]), unused), null);
  assert.equal(unused.calls.length, 0, "no AI call for a first piece");
  assert.equal(await tip(db(null, new Error("db down")), unused), null);
  assert.equal(await tip(db([{ grow: "Say why." }]), says({ tip: "" })), null);
  assert.equal(await tip(db([{ grow: "Say why." }]), async () => { throw new Error("no model"); }), null);
});

test("the new piece is told it did it, not yet, or nothing when there was no chance", async () => {
  const check = (parsed, t = "Say why.") => checkAgainstTip({ tip: t, text: "I like dogs because they run.", gradeLabel: "Year 2", generate: says(parsed) });
  assert.deepEqual(await check({ result: "yes", note: "You wrote \"because they run\"." }), { tip: "Say why.", done: true, note: "You wrote \"because they run\"." });
  assert.equal((await check({ result: "not-yet", note: "Try it after your first line." })).done, false);
  assert.equal(await check({ result: "no-chance", note: "" }), null);
  assert.equal(await check({ result: "maybe", note: "?" }), null);
  assert.equal(await check({ result: "yes", note: "x" }, null), null, "no tip, no check");
  assert.equal(await checkAgainstTip({ tip: "t", text: "a", generate: () => new Promise(() => {}), ms: 20 }), null, "a slow check is given up on");
});

test("both screens show it, and its sentences can be translated", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "app.html"), "utf8");
  assert.match(app, /writingPrompt\.lastTip/);
  assert.match(app, /<LastTimeCard lastTime=\{feedback\?\.lastTime\} \/>/);
  assert.deepEqual(collectTranslatable({ lastTime: { tip: "Say why.", note: "Well done.", done: true } }).map((i) => i.path), ["lastTime.tip", "lastTime.note"]);
});
