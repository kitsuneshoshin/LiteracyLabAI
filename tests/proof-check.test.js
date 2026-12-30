// The second look at writing feedback (30 Dec 2026), from real mistakes found in live feedback.
const test = require("node:test");
const assert = require("node:assert/strict");
const { proofCheck, proveAndDrop, falseWordInside, usableRewording, withoutComparisons } = require("../api/_lib/proofCheck");
const NYT = require("../now-you-try.js");

const TEXT = "I frist think to run away. I brought a ear plug.";
const feedback = () => ({
  glow: "“I frist think to run away” shows your choice.", grow: "Add a detail after “I brought a ear plug”.", growNext: "",
  spellingGrammarTotal: 6,
  spellingGrammar: [
    { quote: "I frist think", type: "spelling", correction: "I first think" },
    { quote: "I frist think to run away", type: "grammar", correction: "I frist thought to run away" },
    { quote: "brought a ear plug", type: "grammar", correction: "brought an ear plug" },
  ],
  vocab: [{ term: "dimension", trick: "Look for the smaller word mention inside dimension to help you read it." }, { term: "excitingly", trick: "exciting + -ly." }],
});

test("a correction that keeps the typo and a word trick that isn't true are removed without asking a model", () => {
  const f = feedback();
  proveAndDrop(f);
  assert.equal(f.spellingGrammar[1].correction, "I first thought to run away");
  assert.equal(f.vocab[0].trick, undefined);
  const g = { vocab: [{ term: "muddle", trick: "Look inside: muddle has no helpful prefix or suffix, so learn it as a whole word." }] };
  proveAndDrop(g);
  assert.equal(g.vocab[0].trick, undefined);
  assert.equal(falseWordInside("together", "Find the word get inside together."), false);
});

test("a typo in one sentence never removes a correct fix in another (found on real feedback)", () => {
  const f = { spellingGrammar: [
    { quote: "to but I don't like it", type: "spelling", correction: "too but I don't like it" },
    { quote: "The captin wanted to go.", type: "spelling", correction: "The captain wanted to go." },
  ] };
  proveAndDrop(f);
  assert.deepEqual(f.spellingGrammar.map((c) => c.correction), ["too but I don't like it", "The captain wanted to go."]);
});

test("a highlight's fuller fix is used for the same words, but never a rewording", () => {
  const f = { spellingGrammar: [{ quote: "brought a ear plug", type: "grammar", correction: "brought an ear plug" }, { quote: "Their is no one", type: "spelling", correction: "There is no one" }],
    highlights: [{ type: "grow", quote: "brought a ear plug", revision: "bought an ear plug" }, { type: "grow", quote: "Their is no one that could help", revision: "There is no one who could help" }] };
  proveAndDrop(f);
  assert.deepEqual(f.spellingGrammar.map((c) => c.correction), ["bought an ear plug", "There is no one"]);
});

test("forced comparisons are cut from a next step, and useful examples stay", () => {
  assert.equal(withoutComparisons("Add one more reason after your choice. Like a good sports team move, one pass is not enough."), "Add one more reason after your choice.");
  assert.equal(withoutComparisons("Combine your short sentences into longer ones, like a bird gliding instead of hops."), "Combine your short sentences into longer ones.");
  const example = "For “The tiny key”, add a clue the reader can see, like a hidden owner mark.";
  assert.equal(withoutComparisons(example), example);
});

test("the model's doubts are dropped and a better next step replaces the old one", async () => {
  const f = feedback();
  const generate = async (prompt) => { assert.match(prompt, /Write about a robot/); return { parsed: { badCorrections: [1], badVocab: [1], badTricks: [], glow: "", grow: "Say what the robot did after “I brought a ear plug”.", growNext: "Add more." } }; };
  await proofCheck(f, { text: TEXT, task: "Write about a robot.", generate });
  assert.deepEqual(f.spellingGrammar.map((c) => c.correction), ["I first think", "brought an ear plug"]);
  assert.deepEqual(f.vocab.map((v) => v.term), ["dimension"]);
  assert.match(f.grow, /^Say what the robot did/);
  assert.equal(f.growNext, "", "never adds a section");
});

test("a rewording that speaks as the child or invents a quote is ignored", () => {
  assert.equal(usableRewording("Explain why I hurried to the slide.", TEXT, ""), null);
  assert.equal(usableRewording("Add more after “the dragon roared loudly”.", TEXT, ""), null);
  assert.ok(usableRewording("Add more after “I brought a ear plug”.", TEXT, ""));
});

test("a failed, slow or skipped check leaves the feedback as written", async () => {
  for (const [generate, ms] of [[async () => { throw new Error("no model"); }, 15000], [() => new Promise(() => {}), 4000], [async () => { throw new Error("must not run"); }, 0]]) {
    const f = feedback();
    await proofCheck(f, { text: TEXT, task: "t", generate, ms });
    assert.equal(f.grow, "Add a detail after “I brought a ear plug”.");
  }
});

test("every written piece gets the second look before it is returned", () => {
  const submit = require("node:fs").readFileSync(require("node:path").join(__dirname, "..", "api", "submit.js"), "utf8");
  assert.match(submit, /await proofCheck\(result\.parsed, \{ text, task: generated\.prompt[^\n]*checkFeedbackJSON/);
});

test("Now you try is left out for paragraph steps and never offers a single word", () => {
  const text = "Aha! I know. The robot put the mask on and laughed.";
  assert.equal(NYT.target(text, { grow: "Start a new paragraph at “Aha!”." }), null);
  assert.deepEqual(NYT.target(text, { grow: "Add a sound after “Aha!”.", highlights: [{ type: "grow", quote: "put the mask on" }] }), { sentence: "The robot put the mask on and laughed." });
  assert.ok(NYT.target(text, { grow: "In your last paragraph, add a sound after “put the mask on”." }));
});
