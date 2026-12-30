// Redos found by timing real pieces (30 Dec 2026): each one added about ten seconds to a child's wait.
const test = require("node:test");
const assert = require("node:assert/strict");
const { validateFeedback, dropFaultyFrameworkTip } = require("../api/_lib/validate");

const about = (issues, start) => issues.filter((i) => i.startsWith(start));

test("Premium: a faulty framework tip is left out, not asked for again", () => {
  const parsed = { modelResponse: "A model answer.", frameworkTip: { name: "Show, Don't Tell" } };
  dropFaultyFrameworkTip(parsed, "early", "story", "The dog ran.");
  assert.equal(parsed.frameworkTip, undefined);
  const opts = { tier: "early", genre: "story", submittedText: "The dog ran.", standardsList: [], targetNames: [] };
  assert.equal(about(validateFeedback({ modelResponse: "A model answer." }, { ...opts, capabilities: { deepFeedback: true } }).issues, "frameworkTip").length, 0);
  assert.ok(about(validateFeedback({}, { ...opts, capabilities: {} }).issues, "frameworkTip").length > 0, "other plans show it, so it is still required");
});

test("a short piece that missed its task may be sent back to the task", () => {
  const opts = { tier: "middle", lengthLevel: "thin", standardsList: [], targetNames: [], capabilities: {} };
  const check = (grow) => about(validateFeedback({ grow }, opts).issues, "grow must be about developing").length;
  assert.equal(check("The task asks for an empty playground. Rewrite the scene with Zack alone."), 0);
  assert.equal(check("Fix the capital letters in your first line, please."), 1);
});
