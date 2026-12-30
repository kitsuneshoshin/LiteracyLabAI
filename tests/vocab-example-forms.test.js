// NODE-6: a vocabulary example that used its word with an ordinary ending ("personified" for "personify") was rejected,
// and after three attempts the learner lost the whole piece of feedback.
const test = require("node:test");
const assert = require("node:assert");
const { validateFeedback, exampleUsesTerm } = require("../api/_lib/validate");

const vocabIssues = (term, example) =>
  validateFeedback(
    { vocab: [{ term, definition: "A plain one sentence meaning.", example }, { term: "calm", definition: "A plain one sentence meaning.", example: "The sea was calm today." }] },
    { tier: "middle", standardsList: [], targetNames: [] }
  ).issues.filter((i) => /does not actually use/.test(i));

test("an example may use the word with an ordinary ending", () => {
  for (const [term, example] of [
    ["personify", "The writer personified the angry storm."],
    ["analyse", "We spent the lesson analysing the poem."],
    ["stride", "She strides across the empty yard."],
    ["grip", "He gripped the rail as the boat tipped."],
    ["hurry", "They hurried home before the rain came."],
    ["vivid description", "Her vivid descriptions made the forest feel real."],
    ["to persevere", "She persevered until the knot came loose."],
    ["well-being", "A walk is good for your well being."],
    ["Simile (noun)", "The poet used a simile about the moon."],
    ["writer's voice", "You can hear the writer\u2019s voice in every line."],
  ]) {
    assert.deepStrictEqual(vocabIssues(term, example), [], `${term} / ${example}`);
  }
});

test("an example that does not use the word is still rejected", () => {
  assert.strictEqual(vocabIssues("gleaming", "The floor was very shiny today.").length, 1);
  assert.strictEqual(exampleUsesTerm("Look at the planet tonight.", "plane"), true); // literal match, unchanged behaviour
  assert.strictEqual(exampleUsesTerm("She is planning a trip.", "plant"), false);
  assert.strictEqual(exampleUsesTerm("The ratings were high.", "rate (verb)"), false);
});
