const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { BOSS_MAX, norm, countFixes } = require("../api/_lib/bossFixes");
const I18N = require("../app-i18n.js");

// Boss Battle on the Games tab: the learner's own past pieces that have sentences to fix. The activity list carries a small
// `fixes` count per piece (api/_lib/bossFixes.js); the page offers only those and works out the real bosses when one is opened.
const ROOT = path.join(__dirname, "..");
const APP = fs.readFileSync(path.join(ROOT, "app.html"), "utf8");
const s = APP.indexOf("// ---- Boss Battle rules (start)"), e = APP.indexOf("// ---- Boss Battle rules (end)");
const B = new Function(APP.slice(s, e) + "\nreturn { BOSS_MAX, bossNorm, bossList, bossPieces };")();

const hl = (quote, revision, type = "grow") => ({ quote, revision, type, note: "n" });

test("the server's count and the page's list follow the same rules, so a piece is offered exactly when it can be battled", () => {
  assert.equal(BOSS_MAX, B.BOSS_MAX);
  assert.equal(norm("It’s  “fine” "), B.bossNorm("It’s  “fine” "));
  const text = "me and my dad built a sandcastle. then the tide came in. We laughed a lot at the end of the day.";
  const cases = [
    [hl("me and my dad", "My dad and I"), hl("then the tide came in", "Then the tide came in")],
    [hl("me and my dad", "me and my dad"), hl("then", ""), hl("We laughed", "We laughed", "glow")],
    [hl("me and my dad", "  me   and my dad "), { quote: "x", type: "grow" }, null, {}],
    [hl("a sandcastle", "a big sandcastle"), hl("the tide", "The Tide"), hl("a lot", "much"), hl("the end", "the end of it"), hl("We", "They"), hl("built", "made")],
    [hl("x".repeat(230), "short")], [hl("me and my dad", "y".repeat(301))],
  ];
  for (const hls of cases) {
    // In the page a boss must also be found in the writing; here every quote is, so the two counts agree.
    const present = hls.filter((h) => h && h.quote && text.toLowerCase().includes(String(h.quote).toLowerCase()) || (h && String(h.quote || "").length > 220));
    const server = countFixes({ highlights: hls });
    const page = B.bossList(text, hls).length;
    assert.ok(page <= server, "the server's count is never lower than the real bosses: " + JSON.stringify([server, page]));
    if (present.length === hls.filter(Boolean).length) assert.ok(server >= page);
  }
  assert.equal(countFixes({ highlights: cases[0] }), 2);
  assert.equal(countFixes({ highlights: cases[1] }), 0, "same rewrite, empty rewrite and glows do not count");
  assert.equal(countFixes({ highlights: cases[3] }), BOSS_MAX, "at most five bosses");
  assert.equal(countFixes({ highlights: cases[4] }) + countFixes({ highlights: cases[5] }), 0, "too long to edit in a box");
  for (const bad of [null, undefined, {}, { highlights: "x" }, { highlights: [null] }]) assert.equal(countFixes(bad), 0);
});

test("the Games tab offers the pieces that really have bosses, in the order the server sent them, at most eight", () => {
  const text = "me and my dad built a sandcastle. then the tide came in.";
  const withBosses = (id, extra = {}) => ({ id, createdAt: "2026-11-20T01:00:00Z", wordCount: 80, text, highlights: [hl("me and my dad", "My dad and I"), hl("then the tide came in", "Then the tide came in")], ...extra });
  const pieces = [
    withBosses("a"),
    withBosses("no-text", { text: undefined }),
    withBosses("quote-gone", { highlights: [hl("not in the writing", "x")] }),
    withBosses("glow-only", { highlights: [hl("me and my dad", "My dad and I", "glow")] }),
    withBosses("one", { highlights: [hl("me and my dad", "My dad and I")], wordCount: 5 }),
    null, { text }, { id: "x" },
  ];
  assert.deepEqual(B.bossPieces(pieces).map((p) => [p.id, p.bosses]), [["a", 2], ["one", 1]], "the count is the real number of bosses, worked out here");
  const first = B.bossPieces(pieces)[0];
  assert.equal(first.text, text);
  assert.equal(first.wordCount, 80);
  assert.equal(first.highlights.length, 2, "the text and the sentences travel with the piece");
  const many = Array.from({ length: 20 }, (_, i) => withBosses("p" + i));
  assert.equal(B.bossPieces(many).length, 8);
  assert.equal(B.bossPieces(many)[0].id, "p0");
  assert.deepEqual(B.bossPieces(null), []);
  assert.deepEqual(B.bossPieces("x"), []);
});

test("wiring: the activity list still carries the count, and the Games tab starts a battle straight from the list", () => {
  const history = fs.readFileSync(path.join(ROOT, "api", "history.js"), "utf8");
  assert.match(history, /const \{ countFixes, gamePieces, GAMES_WINDOW \} = require\("\.\/_lib\/bossFixes"\);/);
  assert.match(history, /fixes: s\.kind === "writing" \? countFixes\(s\.feedback\) : 0,/);
  const ui = APP.slice(APP.indexOf("function BossPieces("), APP.indexOf("// Tell us what you think: a short form"));
  assert.match(ui, /const online = !!\(backendLive && childId && session\);/, "the list is fetched on every plan, not only the ones that save the game");
  assert.match(ui, /setPieces\(bossPieces\(d\.pieces, 24\)\);[^\n]*\s*if \(!canSync \|\| d\.vocabLocked\) return;/, "and the account sync stays behind its own plan gate");
  assert.match(ui, /function openPiece\(p\)\{ setBattle\(\{ id: p\.id, text: p\.text, highlights: p\.highlights \}\); setView\("boss"\); \}/, "opening a piece is instant");
  assert.match(ui, /backLabel="Back"/, "the way back from the Games tab says Back");
  assert.match(ui, /\{pieces === false \? null : <BossPieces /, "hidden when the history is not available (demo, signed out, offline)");
  assert.ok(!/isPaidPlan|LockedFeature|onSeePlans/.test(ui.slice(0, ui.indexOf("function BossBattle("))), "the Games tab card is not behind a plan");
  // Layout: pieces in one, two or three columns, tap targets at least 44px, no double-tap delay.
  assert.match(ui, /grid gap-2 md:grid-cols-2 xl:grid-cols-3/);
  assert.match(ui, /touch-manipulation rounded-full px-4 min-h-\[44px\]/);
});

test("every language has the lines the Boss Battle card shows", () => {
  const KEYS = ["Battle the sentences from your own pieces that need work.", "Your pieces with sentences to fix", "Bosses: {n0}", "Battle",
    "Finish a piece of writing and read its feedback to unlock boss battles here.",
    "{n0} words", "Back", "Loading…"];
  const codes = I18N.LANGUAGES.map((l) => l.code).filter((c) => c !== "en");
  const ph = (x) => (x.match(/\{n?\d\}/g) || []).map((p) => p.replace("n", "")).sort().join();
  for (const code of codes) {
    const dict = JSON.parse(fs.readFileSync(path.join(ROOT, "app-i18n", code + ".json"), "utf8")).strings;
    const byNorm = new Map(Object.entries(dict).map(([k, v]) => [I18N.norm(k), v]));
    for (const k of KEYS) {
      const v = byNorm.get(I18N.norm(k));
      assert.ok(v, code + " is missing: " + k);
      if (typeof v === "string") assert.equal(ph(v), ph(k), code + ": placeholders differ for " + k);
    }
  }
});
