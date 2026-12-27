const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const L = require("../api/_lib/league");
const { writeVocabGame, setLeagueOut } = require("../api/_lib/vocabGame");
const I18N = require("../app-i18n.js");

// The weekly year-group league: ranked by coins earned this week, scored on the server from how far the stored coin total
// went up (never from a total the page sends), capped per save and per day, anonymous, and a parent can leave it.
const ROOT = path.join(__dirname, "..");
const MON = Date.UTC(2026, 11, 7, 10); // Monday 7 Dec 2026
const DAY = 86400000;

test("weeks start on Monday and the league record rolls over with them", () => {
  assert.equal(L.weekOf(MON), L.weekOf(MON + 6 * DAY - 3600000 * 10), "Monday to Sunday is one week");
  assert.equal(L.weekOf(MON + 7 * DAY - 3600000 * 10), L.weekOf(MON) + 1, "the next Monday starts a new one");
  assert.equal(new Date(L.weekEndsAt(MON)).getUTCDay(), 1);
  assert.equal(L.weekEndsAt(MON), "2026-12-14T00:00:00.000Z");
  const a = L.creditLeague(null, 50, MON);
  assert.deepEqual([a.coins, a.dayCoins], [50, 50]);
  const b = L.creditLeague(a, 30, MON + 3600000);
  assert.equal(b.coins, 80);
  const c = L.creditLeague(b, 20, MON + DAY);
  assert.deepEqual([c.coins, c.dayCoins], [100, 20], "a new day restarts the day count, not the week");
  const d = L.creditLeague(c, 20, MON + 8 * DAY);
  assert.equal(d.coins, 20, "a new week restarts the score");
});

test("a save can only add a capped amount, so a made-up total cannot buy the top spot", () => {
  assert.equal(L.creditLeague(null, 5000, MON).coins, L.SAVE_CAP);
  let lg = null;
  for (let i = 0; i < 10; i++) lg = L.creditLeague(lg, 5000, MON + i * 60000);
  assert.equal(lg.coins, L.DAILY_CAP, "a day can add at most the daily cap");
  assert.equal(L.creditLeague(null, -40, MON).coins, 0);
  assert.equal(L.creditLeague(null, NaN, MON).coins, 0);
  assert.equal(L.creditLeague({ week: "x", coins: "9" }, 10, MON).coins, 10, "junk in the stored record is ignored");
});

test("leaving the league clears the score, stops it counting, and rejoining starts clean", () => {
  const out = L.creditLeague({ week: L.weekOf(MON), coins: 90, day: L.dayOf(MON), dayCoins: 90, out: true }, 100, MON);
  assert.deepEqual([out.coins, out.out], [0, true]);
});

test("the board needs five learners, ranks ties together, and shows only numbers", () => {
  const e = (id, coins) => ({ id, coins });
  const few = L.buildStanding([e("a", 10), e("b", 20), e("me", 5)], "me", MON);
  assert.deepEqual([few.state, few.size, few.coins, few.min], ["building", 3, 5, 5]);
  assert.equal(L.buildStanding([e("a", 10)], "me", MON).state, "start", "no coins yet this week");
  const six = [e("a", 100), e("b", 80), e("c", 80), e("me", 60), e("d", 40), e("f", 10)];
  const r = L.buildStanding(six, "me", MON);
  assert.deepEqual([r.state, r.size, r.rank, r.coins, r.top, r.toNext], ["ranked", 6, 4, 60, 100, 20]);
  assert.deepEqual(r.board.map((x) => [x.rank, x.coins, !!x.you]), [[1, 100, false], [2, 80, false], [2, 80, false], [4, 60, true], [5, 40, false]]);
  const low = L.buildStanding(six, "f", MON);
  assert.deepEqual(low.board[low.board.length - 1], { rank: 6, coins: 10, you: true }, "your own row is always shown");
  assert.deepEqual(Object.keys(r.board[0]).sort(), ["coins", "rank", "you"], "no names, avatars or ids on the board");
  assert.equal(L.buildStanding(six, "a", MON).toNext, 0);
});

// A tiny stand-in for the vocab_game table.
function fakeDb(initial) {
  const rows = new Map(initial || []);
  return {
    rows,
    from() {
      let childId = null;
      const q = {
        select() { return q; },
        eq(col, v) { if (col === "child_id") childId = v; return q; },
        maybeSingle: async () => ({ data: rows.has(childId) ? { state: rows.get(childId) } : null, error: null }),
        upsert: async (row) => { rows.set(row.child_id, row.state); return { error: null }; },
      };
      return q;
    },
  };
}

test("the server credits the league from how far the stored coins went up, and never from the first save", async () => {
  const db = fakeDb();
  const now = Date.now();
  const first = await writeVocabGame(db, "p", "kid", { coins: 800, rounds: 5 });
  assert.equal(first.coins, 800);
  assert.equal(db.rows.get("kid").league, undefined, "the first save is old play, not this week's");
  await writeVocabGame(db, "p", "kid", { coins: 840, rounds: 6 });
  const lg = db.rows.get("kid").league;
  assert.equal(lg.coins, 40);
  assert.equal(lg.week, L.weekOf(now));
  await writeVocabGame(db, "p", "kid", { coins: 840, rounds: 7 });
  assert.equal(db.rows.get("kid").league.coins, 40, "no new coins, no new score");
  await writeVocabGame(db, "p", "kid", { coins: 90000, rounds: 8 });
  assert.ok(db.rows.get("kid").league.coins <= L.DAILY_CAP, "a made-up total is capped");
  await writeVocabGame(db, "p", "kid", { coins: 10, rounds: 9 });
  assert.ok(db.rows.get("kid").league.coins <= L.DAILY_CAP, "a lower total never takes coins away or adds any");
  const back = await writeVocabGame(db, "p", "kid", { coins: 90000, rounds: 10 });
  assert.equal(back.league, undefined, "the league record is never sent to the page");
});

test("leaving the league keeps the game, hides the score and stays out across saves", async () => {
  const db = fakeDb();
  await writeVocabGame(db, "p", "kid", { coins: 100 });
  await writeVocabGame(db, "p", "kid", { coins: 130 });
  assert.equal(db.rows.get("kid").league.coins, 30);
  assert.deepEqual(await setLeagueOut(db, "p", "kid", true), { out: true });
  assert.equal(db.rows.get("kid").league.coins, 0);
  assert.equal(db.rows.get("kid").coins, 130, "the game itself is untouched");
  await writeVocabGame(db, "p", "kid", { coins: 200 });
  assert.deepEqual([db.rows.get("kid").league.coins, db.rows.get("kid").league.out], [0, true]);
  assert.deepEqual(await setLeagueOut(db, "p", "kid", false), { out: false });
  await writeVocabGame(db, "p", "kid", { coins: 230 });
  assert.equal(db.rows.get("kid").league.coins, 30);
  assert.deepEqual(await setLeagueOut(fakeDb(), "p", "new", true), { out: true }, "a learner with no saved game can still leave");
});

test("wiring: the league is read on the Core and Premium plans only, the choice is saved, and the card is on the Games tab", () => {
  const history = fs.readFileSync(path.join(ROOT, "api", "history.js"), "utf8");
  assert.match(history, /if \(req\.query\.league\) \{[\s\S]*?vocabBank === false\) return res\.status\(200\)\.json\(\{ state: "locked" \}\)/);
  assert.match(history, /body\.league && typeof body\.league === "object" && !body\.game/);
  const APP = fs.readFileSync(path.join(ROOT, "app.html"), "utf8");
  const ui = APP.slice(APP.indexOf("function LeagueCard("), APP.indexOf("function GamesHub("));
  assert.match(ui, /league=1/);
  assert.match(ui, /league: \{ out \}/);
  assert.match(ui, /min-h-\[44px\]/, "easy to tap");
  assert.match(ui, /dir="ltr"/, "numbers keep their order right to left");
  assert.ok(!/\.name|displayName|avatar/i.test(ui), "no names or pictures on the board");
  assert.match(APP.slice(APP.indexOf("function GamesHub(")), /<LeagueCard childId=\{childId\} session=\{session\} online=\{online\} canSync=\{canSync\} tick=\{leagueTick\} \/>/);
});

test("every language has the lines the league shows", () => {
  const KEYS = ["Year Group League", "Earn coins this week to climb the board. It only shows scores, never names.",
    "The weekly league is part of Core and Premium, where your game is saved to your account.", "Play a round to join this week's league.",
    "{n0} of {n1} learners in your year have played this week. The board opens when enough have joined.", "Coins this week: {n0}",
    "Rank {n0} of {n1} learners in your year", "You are top of the league!", "{n0} coins to move up a place", "You", "{n0} coins",
    "New league in {n0} days", "New league tomorrow", "New league today",
    "You have left the league. Your scores are hidden and you are not on anyone's board.", "Join the league", "Leave the league", "Leave the league? This week's score will be lost.", "Yes, leave", "Stay in the league", "Last week you reached rank {n0} of {n1}"];
  const ph = (x) => (x.match(/\{n?\d\}/g) || []).map((p) => p.replace("n", "")).sort().join();
  for (const code of I18N.LANGUAGES.map((l) => l.code).filter((c) => c !== "en")) {
    const dict = JSON.parse(fs.readFileSync(path.join(ROOT, "app-i18n", code + ".json"), "utf8")).strings;
    const byNorm = new Map(Object.entries(dict).map(([k, v]) => [I18N.norm(k), v]));
    for (const k of KEYS) {
      const v = byNorm.get(I18N.norm(k));
      assert.ok(v, code + " is missing: " + k);
      assert.equal(ph(v), ph(k), code + ": placeholders differ for " + k);
    }
  }
});

test("the last standing is kept across the turn of the week so the next week can say where the learner ended up", () => {
  const wk = L.weekOf(MON);
  const lg = L.creditLeague({ week: wk, coins: 50, day: L.dayOf(MON), dayCoins: 50, snap: { week: wk, rank: 3, size: 12 } }, 10, MON + 8 * DAY);
  assert.deepEqual(lg.snap, { week: wk, rank: 3, size: 12 }, "the snap survives the new week's reset");
  assert.equal(lg.coins, 10);
  assert.equal(L.sanitizeLeague({ snap: { week: "x", rank: 0, size: 5 } }).snap, null, "junk is dropped");
  assert.equal(L.sanitizeLeague({ snap: { week: 1, rank: 2, size: 9, name: "Sam" } }).snap.name, undefined, "nothing but numbers is kept");
});
