const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { loadHandler, call } = require("./harness");
const { gamePieces, countFixes, GAMES_WINDOW, GAMES_PIECES } = require("../api/_lib/bossFixes");

// The Games tab used to ask for the learner's whole history (up to 500 pieces with all their feedback, about 4 seconds on the
// live site) just to get the saved game and a list of past pieces. It now asks for `?games=1`: one light response with the
// saved game and the pieces that can be battled, each carrying its text and flagged sentences so opening one is instant.

const hl = (quote, revision, type = "grow") => ({ type, quote, revision, note: "A note." });
const piece = (id, over = {}) => ({
  id, kind: "writing", word_count: 40, created_at: "2026-11-2" + (id.length % 9) + "T01:00:00Z",
  content: { text: "me and my dad built a sandcastle. then the tide came in.", generatedPrompt: { title: "x" } },
  feedback: { glow: "Good.", highlights: [hl("me and my dad", "My dad and I"), hl("then the tide came in", "Then the tide came in")] },
  ...over,
});
const GAME = { coins: 120, egg: 20, pals: ["fox"], streak: 2, lastDay: 100, freezes: 0, rounds: 3, right: 20, bestCombo: 4, perfect: 0, fixit: { stats: { caps: { n: 5, r: 4 } }, recent: ["a"] } };

function db(rows, { game = GAME, log } = {}) {
  return (q) => {
    if (log) log.push(q);
    if (q.table === "submissions") return { data: rows, error: null };
    if (q.table === "vocab_game") return { data: game ? { state: game } : null, error: null };
    return { data: null, error: null };
  };
}
const get = (plan, rows, opts = {}) => call(loadHandler("history.js", { plan, db: db(rows, opts) }), { method: "GET", query: { childId: "c1", games: "1" } });

test("the Games tab gets the saved game and the battleable pieces, with their text and flagged sentences", async () => {
  const res = await get("core", [piece("a"), piece("b", { kind: "reading", content: {}, feedback: { highlights: [] } }), piece("c", { feedback: { glow: "x", highlights: [hl("me and my dad", "me and my dad")] } }), piece("d", { feedback: { _pending: true } })]);
  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  assert.equal(res.headers["Cache-Control"], "no-store");
  assert.equal(res.body.vocabLocked, false);
  assert.equal(res.body.vocabGame.coins, 120);
  assert.deepEqual(res.body.vocabGame.fixit.stats, { caps: { n: 5, r: 4 } }, "the skill record comes with the game");
  assert.deepEqual(res.body.pieces.map((p) => p.id), ["a"], "only a writing piece with a Grow that has a different rewrite");
  const p = res.body.pieces[0];
  assert.equal(p.text, "me and my dad built a sandcastle. then the tide came in.");
  assert.equal(p.wordCount, 40);
  assert.equal(p.highlights.length, 2);
  assert.deepEqual(Object.keys(p.highlights[0]).sort(), ["note", "quote", "revision", "type"]);
  assert.ok(!("feedback" in p) && !("content" in p), "nothing else from the piece is sent");
});

test("a plan without the vocabulary bank gets no saved game, and only its own recent window of pieces", async () => {
  const rows = Array.from({ length: 14 }, (_, i) => piece("p" + i + "x".repeat(i)));
  const free = await get("free", rows);
  assert.equal(free.statusCode, 200);
  assert.equal(free.body.vocabLocked, true);
  assert.equal(free.body.vocabGame, null, "the saved game is Core and Premium");
  assert.equal(free.body.pieces.length, 10, "never more than the last ten on Free");
  assert.ok(free.body.pieces.every((p) => rows.slice(0, 10).some((r) => r.id === p.id)), "Free only reaches its last 10 pieces, the same as the activity list");
  const fewer = await get("free", [...Array.from({ length: 10 }, (_, i) => piece("r" + i, { kind: "reading", content: {}, feedback: {} })), piece("old")]);
  assert.deepEqual(fewer.body.pieces, [], "a battleable piece outside Free's last 10 is not offered");
  const paid = await get("premium", [...Array.from({ length: GAMES_PIECES + 4 }, (_, i) => piece("q" + i + "y".repeat(i)))]);
  assert.equal(paid.body.pieces.length, GAMES_PIECES);
  assert.equal(paid.body.vocabLocked, false);
});

test("it reads only this learner's pieces with one small query, and the saved game for this learner only", async () => {
  const log = [];
  const res = await get("core", [piece("a")], { log });
  assert.equal(res.statusCode, 200);
  const subs = log.filter((q) => q.table === "submissions");
  assert.equal(subs.length, 1, "one query for the pieces");
  const ops = subs[0].ops;
  assert.ok(ops.some(([n, k, v]) => n === "eq" && k === "profile_id" && v === "user-1"));
  assert.ok(ops.some(([n, k, v]) => n === "eq" && k === "child_id" && v === "c1"));
  assert.deepEqual(ops.find(([n]) => n === "limit").slice(1), [GAMES_WINDOW], "a small window, not the 500-piece history");
  assert.ok(ops.some(([n, a, o]) => n === "order" && a === "created_at" && o && o.ascending === false), "newest first");
  const fields = ops.find(([n]) => n === "select")[1];
  assert.ok(!/\*/.test(fields) && /content/.test(fields) && /feedback/.test(fields), "named columns only");
  const game = log.filter((q) => q.table === "vocab_game");
  assert.equal(game.length, 1);
  assert.ok(game[0].ops.some(([n, k, v]) => n === "eq" && k === "profile_id" && v === "user-1") && game[0].ops.some(([n, k, v]) => n === "eq" && k === "child_id" && v === "c1"));
  assert.ok(log.every((q) => ["submissions", "vocab_game"].includes(q.table) || q.table === undefined), "no other table is read");
});

test("a learner with no saved game, a failing game table or no pieces still gets a normal answer; a missing childId is refused", async () => {
  const none = await get("core", [], { game: null });
  assert.equal(none.statusCode, 200);
  assert.equal(none.body.vocabGame, null);
  assert.deepEqual(none.body.pieces, []);
  const bad = await call(loadHandler("history.js", { plan: "core", db: () => ({ data: null, error: null }) }), { method: "GET", query: { games: "1" } });
  assert.equal(bad.statusCode, 400);
  const failing = await call(loadHandler("history.js", { plan: "core", db: (q) => (q.table === "submissions" ? { data: null, error: { message: "boom" } } : { data: null, error: null }) }), { method: "GET", query: { childId: "c1", games: "1" } });
  assert.equal(failing.statusCode, 500, "a failed read is an error the page can show, not an empty list");
});

test("the piece chooser keeps the order, skips what cannot be battled and clips what it sends", () => {
  const rows = [piece("1"), piece("2", { kind: "reading" }), piece("3", { content: { text: "" } }), piece("4", { feedback: null }), piece("5")];
  assert.deepEqual(gamePieces(rows, 500).map((p) => p.id), ["1", "5"]);
  assert.deepEqual(gamePieces(rows, 1).map((p) => p.id), ["1"], "the plan's window limits how far back it looks");
  assert.deepEqual(gamePieces(rows, 0), []);
  assert.deepEqual(gamePieces(null, 10), []);
  assert.equal(gamePieces(Array.from({ length: 30 }, (_, i) => piece("m" + i + "z".repeat(i))), Infinity).length, GAMES_PIECES);
  const long = piece("L", { feedback: { highlights: [hl("me and my dad", "My dad and I"), { type: "weird", quote: "x".repeat(900), revision: "y".repeat(900), note: "n".repeat(900) }, null, { type: "grow" }] } });
  const [p] = gamePieces([long], 10);
  assert.equal(p.highlights.length, 2, "empty or missing highlights are dropped");
  assert.equal(p.highlights[1].type, "glow", "an unknown type is not treated as a Grow");
  assert.ok(p.highlights[1].quote.length <= 400 && p.highlights[1].revision.length <= 400 && p.highlights[1].note.length <= 400);
  assert.equal(countFixes(long.feedback), 1);
});

test("wiring: the page asks for the light response and does not wait for a second request to open a piece", () => {
  const history = fs.readFileSync(path.join(__dirname, "..", "api", "history.js"), "utf8");
  assert.match(history, /if \(req\.query\.games\) \{[\s\S]{0,900}Promise\.all\(\[\s*timed\("plan", getPlanCapabilities\(supabase, user\.id\)\),\s*timed\("game", readVocabGame\(supabase, user\.id, childId\)\),/, "the three reads run at the same time, and only the plan lookup (not the monthly tally) is needed");
  const APP = fs.readFileSync(path.join(__dirname, "..", "app.html"), "utf8");
  const ui = APP.slice(APP.indexOf("function BossPieces("), APP.indexOf("// Tell us what you think: a short form"));
  assert.match(ui, /\/api\/history\?childId=\$\{childId\}&games=1/);
  assert.ok(!/submissionId=/.test(ui), "opening a piece makes no second request");
});

test("the response says how long each step took, so a slow step can be seen", async () => {
  const res = await get("core", [piece("a")]);
  const timing = res.headers["Server-Timing"];
  assert.ok(timing, "a Server-Timing header");
  for (const name of ["auth", "plan", "game", "pieces", "total"]) assert.match(timing, new RegExp("(^|, )" + name + ";dur=[0-9]+"));
});

test("the plan lookup is one small query and gives the same plan and admin rule as the monthly tally", async () => {
  // The shared test harness replaces this module with a stand-in, so load the real one.
  delete require.cache[require.resolve("../api/_lib/usage")];
  const real = require("../api/_lib/usage");
  const ask = async (profile) => {
    const log = [];
    const sb = { from(t) { log.push(t); const chain = { select() { return chain; }, eq() { return chain; }, single: async () => ({ data: profile, error: null }) }; return chain; } };
    return { r: await real.getPlanCapabilities(sb, "u1"), log };
  };
  const free = await ask({ plan: "free", email: "a@example.com" });
  assert.equal(free.r.plan, "free");
  assert.equal(free.r.capabilities.vocabBank, false);
  assert.equal(free.r.capabilities.recentHistoryLimit, 10);
  assert.deepEqual(free.log, ["profiles"], "one small query, not the monthly count");
  const core = await ask({ plan: "core", email: "a@example.com" });
  assert.equal(core.r.capabilities.vocabBank, true);
  assert.equal(core.r.capabilities.recentHistoryLimit, 500);
  const failing = { from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: null, error: new Error("nope") }) }) }) }) };
  await assert.rejects(real.getPlanCapabilities(failing, "u"), /nope/);
});

test("the small row the endpoint really asks for is read the same way as a whole saved piece", () => {
  const small = { id: "s1", kind: "writing", word_count: 12, created_at: "2026-11-20T01:00:00Z", text: "me and my dad built it.", highlights: [hl("me and my dad", "My dad and I")], pending: null };
  assert.deepEqual(gamePieces([small], 10).map((p) => [p.id, p.text, p.highlights.length]), [["s1", "me and my dad built it.", 1]]);
  assert.deepEqual(gamePieces([{ ...small, pending: "true" }], 10), [], "feedback still being written is left out");
  assert.deepEqual(gamePieces([{ ...small, highlights: null }], 10), []);
  assert.deepEqual(gamePieces([{ ...small, text: null }], 10), []);
  assert.deepEqual(gamePieces([{ ...small, kind: "reading" }], 10), []);
  const history = fs.readFileSync(path.join(__dirname, "..", "api", "history.js"), "utf8");
  assert.ok(history.includes('select("id, kind, word_count, created_at, text:content->>text, highlights:feedback->highlights, pending:feedback->>_pending")'), "it asks for just the writing and the flagged sentences");
});
