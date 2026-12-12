const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { buildActivity, summariseGames, summariseLeague, summariseLanguages } = require("../api/_lib/activity");
const { readLearnerGames } = require("../api/_lib/learnerGames");
const { weekOf } = require("../api/_lib/league");

// The owner's view of the games: who plays, how the weekly league is doing, which home languages are used, and the
// per-learner Games panel. Built from usage events and the saved game, so Free players count too.

const NOW = new Date("2026-12-10T12:00:00Z");
const profiles = [
  { id: "p1", email: "a@x.com", plan: "premium", created_at: "2026-10-01T00:00:00Z" },
  { id: "p2", email: "b@x.com", plan: "free", created_at: "2026-10-02T00:00:00Z" },
  { id: "p3", email: "c@x.com", plan: "core", created_at: "2026-10-03T00:00:00Z" },
];
const ev = (profile_id, name, status, day = "2026-12-09") => ({ profile_id, name, props: status == null ? {} : { status }, created_at: `${day}T10:00:00Z` });
const events = [
  ev("p1", "vocab_dash_start"), ev("p1", "vocab_dash_round", 3), ev("p1", "fixit_start"), ev("p1", "fixit_round", 2),
  ev("p2", "vocab_dash_start"), ev("p2", "vocab_dash_round", 0), ev("p2", "boss_start"),
  ev("p3", "view"), ev("p3", "vocab_cards"),
];

test("people rows count finished rounds per game, and only finished ones", () => {
  const r = buildActivity({ events, profiles, now: NOW });
  const by = Object.fromEntries(r.users.map((u) => [u.userId, u]));
  assert.deepEqual([by.p1.dash, by.p1.fixit, by.p1.boss], [1, 1, 0]);
  assert.deepEqual([by.p2.dash, by.p2.fixit, by.p2.boss], [1, 0, 0], "a started Boss Battle is not a finished round");
  assert.deepEqual([by.p3.dash, by.p3.fixit, by.p3.boss], [0, 0, 0]);
});

test("the games summary covers every plan, finish rate, stars and who is active but not playing", () => {
  const g = summariseGames(events, profiles, NOW, 30);
  assert.equal(g.players, 2);
  assert.equal(g.activePeople, 3);
  assert.equal(g.playRate, 67);
  assert.equal(g.flashcardPeople, 1);
  const dash = g.byGame.find((x) => x.key === "dash");
  assert.deepEqual([dash.players, dash.starts, dash.rounds, dash.finishRate, dash.avgStars, dash.threeStarRate], [2, 2, 2, 100, 1.5, 50]);
  assert.equal(g.byGame.find((x) => x.key === "boss").finishRate, 0);
  assert.deepEqual(g.byPlan.free, { accounts: 1, players: 1 }, "Free players show up through events");
  assert.equal(g.perDay[0].rounds, 3);
});

test("the league summary counts this week's learners per year group and says when a board is showing", () => {
  const wk = weekOf(NOW.getTime());
  const mk = (coins, grade, extra = {}) => ({ league: { week: wk, coins, ...extra }, country: "🇬🇧 United Kingdom", grade_idx: grade });
  const rows = [mk(10, 4), mk(20, 4), mk(30, 4), mk(40, 4), mk(50, 4), mk(5, 6), mk(9, 6), mk(7, 6, { out: true }), { league: { week: wk - 1, coins: 99 }, country: "🇬🇧 United Kingdom", grade_idx: 6 }, mk(0, 6)];
  const l = summariseLeague(rows, NOW.getTime());
  assert.equal(l.playersThisWeek, 7);
  assert.equal(l.rankedGroups, 1);
  assert.equal(l.buildingGroups, 1);
  assert.equal(l.optedOut, 1);
  assert.equal(l.groups[0].grade, "Year 4");
  assert.equal(l.groups[0].status, "ranked");
  assert.equal(l.groups[0].top, 50);
  assert.equal(l.groups[1].status, "building");
});

test("home languages are read from translated pieces, one list per account", () => {
  const r = summariseLanguages([
    { profile_id: "p1", translations: { pl: {}, es: {} } },
    { profile_id: "p1", translations: { pl: {} } },
    { profile_id: "p2", translations: { zz: {} } },
    { profile_id: "p3", translations: null },
  ]);
  assert.deepEqual(r.byUser.p1, ["Polish", "Spanish"]);
  assert.equal(r.byUser.p2, undefined, "an unknown code is ignored");
  assert.deepEqual(r.totals[0], { label: "Polish", count: 2, people: 1 });
  const rep = buildActivity({ profiles, translationRows: [{ profile_id: "p1", translations: { pl: {} } }], now: NOW });
  assert.deepEqual(rep.users.find((u) => u.userId === "p1").languages, ["Polish"]);
  assert.equal(rep.eventsTruncated, false);
  assert.equal(buildActivity({ profiles, truncated: true, now: NOW }).eventsTruncated, true);
});

// A tiny stand-in for the database client: each table answers with fixed rows and ignores filters.
function fakeDb(tables) {
  const q = (rows) => { const o = { select: () => o, eq: () => o, in: () => o, order: () => o, limit: () => o, filter: () => o, maybeSingle: () => Promise.resolve({ data: Array.isArray(rows) ? rows[0] || null : rows, error: null }), then: (res) => res({ data: rows, error: null }) }; return o; };
  return { from: (t) => q(tables[t]) };
}

test("a learner's Games panel reads rounds from events and coins, skills and league from the saved game", async () => {
  const wk = weekOf(NOW.getTime());
  const child = { id: "c1", country: "🇬🇧 United Kingdom", grade_idx: 4 };
  const db = fakeDb({
    vocab_game: [{ state: { coins: 120, pals: ["fox", "bee"], streak: 3, rounds: 9, right: 60, bestCombo: 5, perfect: 2, fixit: { stats: { apos: { n: 10, r: 7 } } }, league: { week: wk, coins: 40 } }, updated_at: "2026-12-09T00:00:00Z", child_id: "c1", league: { week: wk, coins: 40 } }],
    usage_events: [{ name: "fixit_round", props: { status: 3 }, created_at: "2026-12-09T10:00:00Z" }, { name: "fixit_start", props: {}, created_at: "2026-12-09T09:59:00Z" }],
  });
  const g = await readLearnerGames(db, child, "premium", NOW.getTime());
  assert.equal(g.saved.coins, 120);
  assert.equal(g.saved.pals, 2);
  assert.deepEqual(g.fixit, [{ skill: "apos", n: 10, r: 7 }]);
  const fix = g.rounds.find((r) => r.key === "fixit");
  assert.deepEqual([fix.starts, fix.rounds, fix.avgStars], [1, 1, 3]);
  assert.equal(g.anyPlay, true);
  assert.equal(g.league.state, "building", "one learner is below the five needed for a board");
});

test("a Free learner has no saved game but still shows rounds; the panel never writes", async () => {
  const db = fakeDb({ vocab_game: [], usage_events: [{ name: "boss_round", props: { status: 1 }, created_at: "2026-12-09T10:00:00Z" }] });
  const g = await readLearnerGames(db, { id: "c2", country: "x", grade_idx: 1 }, "free", NOW.getTime());
  assert.equal(g.saved, null);
  assert.equal(g.league, null);
  assert.equal(g.rounds.find((r) => r.key === "boss").rounds, 1);
  assert.equal(typeof db.from("vocab_game").update, "undefined", "the fake has no write methods, so any write would throw");
});

test("the admin page has the new People columns, filters, Games and League sections and learner panel", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "admin.html"), "utf8");
  for (const needle of ['"Word Dash", "Fix It", "Boss", "Language"', 'value="games"', 'value="nogames"', 'id="gameTable"', 'id="leagueTable"', 'id="gaEvents"', "function gamesPanel", "add(box, gamesPanel(d.games))", "action=ga&events=1"]) assert.ok(html.includes(needle), needle);
  const email = fs.readFileSync(path.join(__dirname, "..", "api", "email.js"), "utf8");
  assert.ok(/range\(i \* PAGE/.test(email), "events are read a page at a time, not capped at one request");
});
