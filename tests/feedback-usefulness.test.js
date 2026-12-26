// Feedback a learner can use (27 Dec 2026): rewrites stay the child's own story, a curriculum skill is only claimed
// when the writing shows it, and an empty or keyboard-mash entry is asked for more instead of being marked.
const test = require("node:test");
const assert = require("node:assert/strict");
const { tooLittleToMark } = require("../api/_lib/calibrate");
const { changesVoiceOrFacts, dropChangedRevisions, validateFeedback } = require("../api/_lib/validate");
const { buildWritingPrompt } = require("../api/_lib/prompt");

test("a rewrite that drops the child's I, or changes a number or unit of time, is not shown", () => {
  assert.ok(changesVoiceOrFacts("as I'm curious I open it", "Because the pupil was curious, they opened it."));
  assert.ok(changesVoiceOrFacts("About thirty hours later, I finally found her!", "After thirty minutes, I finally found her!"));
  assert.ok(!changesVoiceOrFacts("We ride in the dark for tree hour", "We rode in the dark for three hours"));
  assert.ok(!changesVoiceOrFacts("After 1 hour Mixor wrote down 4 senses", "After one hour, Mixor wrote down four senses"));
  assert.ok(!changesVoiceOrFacts("After fifteen minutes later, I was done", "Fifteen minutes later, I was done"));
  assert.ok(!changesVoiceOrFacts("forty year's ago", "forty years ago"));
  assert.ok(changesVoiceOrFacts("the imapct made me confused", "The impact made me confused because I will explain what it was."));
  assert.ok(!changesVoiceOrFacts("i will tell my mum", "I will tell my mum."));
  const grow = (quote, revision) => ({ type: "grow", quote, revision });
  const parsed = dropChangedRevisions({ highlights: [grow("I ran", "The pupil ran."), grow("it were big", "It was big."), grow("a a dog", "a dog")] });
  assert.deepEqual(parsed.highlights.map((h) => h.quote), ["it were big", "a a dog"]);
});

test("only formal pieces are asked for a formal register; a story keeps its own voice", () => {
  const mk = (genre) => buildWritingPrompt({ tier: "middle", country: "x", gradeLabel: "Year 8", interest: "i", prompt: "w", text: "I opened the letter.", targets: [], targetNames: ["A"], genre, capabilities: {} });
  assert.ok(!/formal academic register/.test(mk("narrative")));
  assert.match(mk("persuasive"), /formal academic register/);
  for (const g of ["narrative", "persuasive"]) assert.match(mk(g), /never "the pupil"/);
});

test("writing feedback is not forced to claim a curriculum skill", () => {
  const issues = (submittedText) => validateFeedback({ glow: "Your opening line made me curious.", grow: "Add a full stop after the first idea." }, { tier: "middle", standardsList: ["Sentence Structure (X.1)"], targetNames: [], submittedText }).issues;
  assert.ok(!issues("I ran home").some((i) => /curriculum standard/.test(i)));
});

test("tiny and nonsense entries are asked for more; real attempts get through", () => {
  assert.ok(tooLittleToMark("qwertyui9o0pasdfghjklzxcvbnm", "elementary"));
  assert.ok(tooLittleToMark("Once apon a time, the end", "high"));
  assert.ok(tooLittleToMark("dog dog dog dog dog dog dog dog dog dog dog dog", "middle"));
  assert.equal(tooLittleToMark("i like my dog", "early"), 0);
  assert.equal(tooLittleToMark("Once apon a time, their was a boy with big boots.", "elementary"), 0);
  assert.equal(tooLittleToMark("The rhythm of the crypt was strange and my dad said why try.", "high"), 0);
});
