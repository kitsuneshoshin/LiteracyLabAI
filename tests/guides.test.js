const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const I18N = require("../app-i18n.js");

// The set-up wizard and the per-tab guides: who gets which one, and that every line of them is translated.
const ROOT = path.join(__dirname, "..");
const APP = fs.readFileSync(path.join(ROOT, "app.html"), "utf8");
const a = APP.indexOf("// ---- Guide rules (start)"), b = APP.indexOf("// ---- Guide rules (end)");
assert.ok(a > 0 && b > a, "the guide rules are in app.html");
const G = new Function(APP.slice(a, b) + "\nreturn { GUIDES_LAUNCHED, FEATURE_GUIDES, guideToShow };")();

test("a new learner gets each tab's guide once", () => {
  for (const g of G.FEATURE_GUIDES) {
    const earlier = G.FEATURE_GUIDES.slice(0, G.FEATURE_GUIDES.indexOf(g)).filter((x) => x.tab === g.tab).map((x) => x.id);
    assert.equal(G.guideToShow(g.tab, earlier, "2027-01-05T10:00:00Z").id, g.id);
    // Once seen, the only thing that may follow on the same screen is a newer feature announced there.
    const next = G.guideToShow(g.tab, [...earlier, g.id], "2027-01-05T10:00:00Z");
    assert.ok(next === null || (next.tab === g.tab && !!next.released), g.id);
  }
});

test("learners from before the wizards are not shown guides for features they already had", () => {
  for (const g of G.FEATURE_GUIDES.filter((x) => !x.released)) {
    const shown = G.guideToShow(g.tab, [], "2026-11-01T00:00:00Z");
    assert.ok(shown === null || !!shown.released, g.id);
  }
  assert.equal(G.guideToShow("writing", [], undefined), null);
});

test("a newly launched feature reaches everyone who has not seen it, marked New for existing learners", () => {
  const list = [...G.FEATURE_GUIDES, { id: "later", tab: "games", title: "t", released: "2027-02-01", steps: [["a", "b"]] }];
  const old = G.guideToShow("games", [], "2026-11-01", list);
  assert.equal(old.id, "later");
  assert.equal(old.isNew, true);
  assert.equal(G.guideToShow("games", [], "2027-03-01", list).id, "games", "a later starter gets the basics first");
  assert.equal(G.guideToShow("games", ["games"], "2027-03-01", list).isNew, false);
  assert.equal(G.guideToShow("games", ["later"], "2026-11-01", list), null);
});

test("every language has a translation for every line of the wizards", () => {
  const ui = APP.slice(APP.indexOf("function Wizard("), APP.indexOf("function Workspace({ plan,"));
  const keys = new Set([
    ...G.FEATURE_GUIDES.flatMap((g) => [g.title, ...g.steps.flat()]),
    ...[...ui.matchAll(/title: "([^"]+)"/g)].map((m) => m[1]),
    ...[...ui.matchAll(/(?:heading|choices)\("([^"]+)"/g)].map((m) => m[1]),
    ...[...ui.matchAll(/<(?:GuideText|p [^>]*|button [^>]*)>([^<>{}]+)<\//g)].map((m) => m[1].trim()),
    ...[...ui.matchAll(/\[Icon\w+, "([^"]+)", "([^"]+)"\]/g)].flatMap((m) => [m[1], m[2]]),
    "Step {n0} of {n1}", "Skip for now", "Back", "Next", "Got it", "New", "Start Writing", "How this works", "Guide me step by step", "See plans", "Learner setup",
  ]);
  assert.ok(keys.size > 45, "the wizard wording was picked up (" + keys.size + ")");
  for (const { code } of I18N.LANGUAGES.filter((l) => l.code !== "en")) {
    const have = new Set(Object.keys(JSON.parse(fs.readFileSync(path.join(ROOT, "app-i18n", code + ".json"), "utf8")).strings).map(I18N.norm));
    assert.deepEqual([...keys].filter((k) => !have.has(I18N.norm(k))), [], code + " is missing wizard lines");
  }
});
