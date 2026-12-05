const test = require("node:test");
const assert = require("node:assert/strict");
const { MIN_OTHER_PEERS, LADDER_SIZE, EARLY_DATA_BELOW, GUIDE_BANDS, guideForScore, scoreChildTargets, buildCohortResult } = require("../api/_lib/cohortScoring");

const TARGETS = [{ name: "A" }, { name: "B" }];

test("scoreChildTargets: no submissions -> null (excluded from cohort, not scored as 0)", () => {
  assert.equal(scoreChildTargets(TARGETS, []), null);
});

test("scoreChildTargets: averages per-target pct across assessed targets only", () => {
  // Target A: 3 glow, 1 grow -> 75%. Target B: never mentioned -> excluded.
  const subs = [
    { feedback: { glowTarget: "A" } },
    { feedback: { glowTarget: "A" } },
    { feedback: { glowTarget: "A" } },
    { feedback: { growTarget: "A" } },
  ];
  assert.equal(scoreChildTargets(TARGETS, subs), 75);
});

test("scoreChildTargets: a target mentioned only as growth scores 0%, not excluded", () => {
  const subs = [{ feedback: { growTarget: "A" } }];
  assert.equal(scoreChildTargets(TARGETS, subs), 0);
});

test("buildCohortResult: caller with no assessed data -> no_data_yet, regardless of peers", () => {
  const scores = new Map([["you", null], ["p1", 80], ["p2", 80], ["p3", 80], ["p4", 80]]);
  // simulate a caller genuinely absent from the map (as the real caller would be if scoreChildTargets returned null)
  scores.delete("you");
  const result = buildCohortResult(scores, "you");
  assert.deepEqual(result, { available: false, reason: "no_data_yet" });
});

test("buildCohortResult: privacy floor blocks comparison below MIN_OTHER_PEERS", () => {
  const scores = new Map([["you", 60], ["p1", 50], ["p2", 70], ["p3", 40]]); // 3 others
  assert.ok(3 < MIN_OTHER_PEERS, "test assumes MIN_OTHER_PEERS > 3");
  const result = buildCohortResult(scores, "you");
  assert.equal(result.available, false);
  assert.equal(result.reason, "not_enough_peers");
  assert.equal(result.cohortSize, 3);
});

test("buildCohortResult: exactly MIN_OTHER_PEERS others unlocks the comparison", () => {
  const scores = new Map([["you", 60], ["p1", 50], ["p2", 70], ["p3", 40], ["p4", 60]]); // 4 others
  const result = buildCohortResult(scores, "you");
  assert.equal(result.available, true);
  assert.equal(result.cohortSize, 5);
});

test("buildCohortResult: average, percentile and rank math are correct on a known cohort", () => {
  // you=60; others = [40, 50, 60, 80, 90] -> avg 64, below-you=2 (40,50), equal-you=1 (60)
  const scores = new Map([["you", 60], ["p1", 40], ["p2", 50], ["p3", 60], ["p4", 80], ["p5", 90]]);
  const result = buildCohortResult(scores, "you");
  assert.equal(result.available, true);
  assert.equal(result.cohortAverage, Math.round((40 + 50 + 60 + 80 + 90) / 5)); // 64
  // percentile = (countBelow + countEqual/2) / others.length * 100 = (2 + 0.5)/5*100 = 50
  assert.equal(result.percentile, 50);
  // ranked desc: 90,80,60(you or p3 - tie),60,50,40 -> you is one of the two 60s
  assert.equal(result.yourScore, 60);
  assert.ok(result.yourRank === 3 || result.yourRank === 4, `expected rank 3 or 4 for a tied score, got ${result.yourRank}`);
});

test("league ladder: ranked descending by score", () => {
  const scores = new Map([["you", 30], ["p1", 90], ["p2", 10], ["p3", 50], ["p4", 70], ["p5", 20]]);
  const result = buildCohortResult(scores, "you");
  assert.equal(result.available, true);
  const ladderScores = result.ladder.map((r) => r.score);
  const sorted = [...ladderScores].sort((a, b) => b - a);
  assert.deepEqual(ladderScores, sorted, "ladder must be sorted highest score first");
  assert.deepEqual(result.ladder.map((r) => r.rank), ladderScores.map((_, i) => i + 1), "ranks must be sequential starting at 1");
});

test("league ladder: exactly one row is marked isYou, and it is the caller's own score", () => {
  const scores = new Map([["you", 55], ["p1", 90], ["p2", 10], ["p3", 50], ["p4", 70], ["p5", 20]]);
  const result = buildCohortResult(scores, "you");
  const youRows = result.ladder.filter((r) => r.isYou);
  assert.equal(youRows.length, 1);
  assert.equal(youRows[0].score, 55);
});

test("league ladder: every row is fully anonymous except the caller's - no identifying fields leak", () => {
  const scores = new Map([["you", 55], ["p1", 90], ["p2", 10], ["p3", 50], ["p4", 70], ["p5", 20]]);
  const result = buildCohortResult(scores, "you");
  for (const row of result.ladder) {
    const keys = Object.keys(row).sort();
    assert.deepEqual(keys, ["isYou", "rank", "score"], "a ladder row must only ever carry rank/score/isYou - never a child_id, display_name, or any other identifier");
  }
});

test("league ladder: capped at LADDER_SIZE, with the caller's own row appended if ranked below the cap", () => {
  const scores = new Map();
  scores.set("you", 1); // guaranteed last place
  for (let i = 0; i < LADDER_SIZE + 10; i++) scores.set(`p${i}`, 100 - i); // all rank above "you"
  const result = buildCohortResult(scores, "you");
  assert.equal(result.available, true);
  // top LADDER_SIZE ranked rows, plus one extra appended row for "you"
  assert.equal(result.ladder.length, LADDER_SIZE + 1);
  const last = result.ladder[result.ladder.length - 1];
  assert.equal(last.isYou, true);
  assert.equal(last.score, 1);
  assert.equal(last.rank, result.yourRank);
  assert.equal(last.rank, LADDER_SIZE + 11); // "you" is ranked last among LADDER_SIZE+11 total entrants
});

test("league ladder: caller inside the top LADDER_SIZE is not duplicated", () => {
  const scores = new Map();
  scores.set("you", 100); // guaranteed first place
  for (let i = 0; i < 10; i++) scores.set(`p${i}`, 50 - i);
  const result = buildCohortResult(scores, "you");
  const youRows = result.ladder.filter((r) => r.isYou);
  assert.equal(youRows.length, 1, "the caller must appear exactly once, not duplicated by the append-if-outside-cap logic");
  assert.equal(result.ladder[0].isYou, true);
  assert.equal(result.ladder[0].rank, 1);
});

// ---- Reading guide (few real peers) and early-data flag ----------------------

test("guide bands cover 0-100 with no gaps or overlaps", () => {
  for (let n = 0; n <= 100; n++) {
    const hits = GUIDE_BANDS.filter((b) => n >= b.min && n <= b.max);
    assert.equal(hits.length, 1, `score ${n} must fall in exactly one band`);
  }
});

test("guideForScore picks the right band at the edges", () => {
  assert.equal(guideForScore(0).band, "emerging");
  assert.equal(guideForScore(34).band, "emerging");
  assert.equal(guideForScore(35).band, "developing");
  assert.equal(guideForScore(55).band, "secure");
  assert.equal(guideForScore(74).band, "secure");
  assert.equal(guideForScore(75).band, "strong");
  assert.equal(guideForScore(100).band, "strong");
});

test("few peers: returns the child's own score and a guide, and NO peer figures", () => {
  const scores = new Map([["you", 62], ["p1", 50], ["p2", 70]]); // 2 others
  const r = buildCohortResult(scores, "you");
  assert.equal(r.available, false);
  assert.equal(r.reason, "not_enough_peers");
  assert.equal(r.yourScore, 62);
  assert.equal(r.guide.band, "secure");
  for (const k of ["cohortAverage", "percentile", "yourRank", "ladder"]) {
    assert.ok(!(k in r), `${k} must not be revealed below the privacy floor`);
  }
  // Nothing in the payload may carry another child's score.
  const json = JSON.stringify(r);
  assert.ok(!/"(50|70)"/.test(json) && !json.includes("p1") && !json.includes("p2"));
});

test("guide never invents students: even with zero other peers there is no cohort data", () => {
  const r = buildCohortResult(new Map([["you", 40]]), "you");
  assert.equal(r.available, false);
  assert.equal(r.cohortSize, 0);
  assert.equal(r.guide.band, "developing");
});

test("real comparison below EARLY_DATA_BELOW is flagged as early data; at or above it is not", () => {
  const mk = (n) => { const m = new Map([["you", 60]]); for (let i = 0; i < n - 1; i++) m.set(`p${i}`, 40 + (i % 40)); return m; };
  assert.equal(buildCohortResult(mk(5), "you").earlyData, true);
  assert.equal(buildCohortResult(mk(EARLY_DATA_BELOW - 1), "you").earlyData, true);
  assert.equal(buildCohortResult(mk(EARLY_DATA_BELOW), "you").earlyData, false);
  assert.equal(buildCohortResult(mk(60), "you").earlyData, false);
});

const fs = require("node:fs");
const path = require("node:path");
const APPSRC = fs.readFileSync(path.join(__dirname, "..", "app.html"), "utf8");
const ordStart = APPSRC.indexOf("function ordinal(n)");
const ordEnd = APPSRC.indexOf("// end ordinal");
assert.ok(ordStart > 0 && ordEnd > ordStart, "ordinal helper is in app.html");
const ordinal = new Function(APPSRC.slice(ordStart, ordEnd) + "\nreturn ordinal;")();

test("percentile ordinal: 1st 2nd 3rd 4th, the teens are all th, 21st 22nd 23rd, 100th, 101st", () => {
  const want = { 0: "0th", 1: "1st", 2: "2nd", 3: "3rd", 4: "4th", 10: "10th", 11: "11th", 12: "12th", 13: "13th", 14: "14th", 21: "21st", 22: "22nd", 23: "23rd", 50: "50th", 63: "63rd", 72: "72nd", 81: "81st", 99: "99th", 100: "100th", 101: "101st", 111: "111th" };
  for (const [n, out] of Object.entries(want)) assert.equal(ordinal(Number(n)), out);
});

test("percentile ordinal: every 0-100 value ends in a valid suffix and never 'th' after a 1/2/3 outside the teens", () => {
  for (let n = 0; n <= 100; n++) {
    const o = ordinal(n);
    assert.ok(/^\d+(st|nd|rd|th)$/.test(o), o);
    if (n % 100 < 11 || n % 100 > 13) {
      if (n % 10 === 1) assert.ok(o.endsWith("st"), o);
      if (n % 10 === 2) assert.ok(o.endsWith("nd"), o);
      if (n % 10 === 3) assert.ok(o.endsWith("rd"), o);
    }
  }
});

test("the parent page and admin page both use the helper, not a hard-coded 'th'", () => {
  assert.ok(!/percentile\}th/.test(APPSRC), "app.html must not append a fixed th");
  assert.ok(!/percentile \+ "th"/.test(fs.readFileSync(path.join(__dirname, "..", "admin.html"), "utf8")), "admin.html must not append a fixed th");
});

test("percentile ordinal: in a non-English app language it is the plain number, never an English ending", () => {
  const withLang = (lang) => new Function("document", APPSRC.slice(ordStart, ordEnd) + "\nreturn ordinal;")({ documentElement: { lang } });
  assert.equal(withLang("pl")(63), "63");
  assert.equal(withLang("ar")(21), "21");
  assert.equal(withLang("en")(21), "21st");
  assert.equal(withLang("en-GB")(22), "22nd");
});
