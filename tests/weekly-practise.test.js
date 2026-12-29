const test = require("node:test");
const { buildAnyEmail } = require("../api/_lib/emailAny");
const assert = require("node:assert/strict");
const { PLANS } = require("../api/_lib/plans");
const { pickPracticeNext, strongestSkill, readingSkillFor, genreFor } = require("../api/_lib/practiseNext");
const { buildWeeklyReport } = require("../api/_lib/weeklyReport");
const { buildPaidEmail } = require("../api/_lib/paidEmails");
const { runFreeEmailJob } = require("../api/_lib/emailJob");
const { fakeDb } = require("./fakedb");

// "Practise next" and the weekly parent report are Core and Premium extras built from data every plan already collects.

const T = (name, pct, assessedCount, strengths, nextSteps, standard = "") => ({
  name, standard, pct, assessedCount, strengths, nextSteps,
  status: pct == null ? "Not Yet Assessed" : pct >= 80 ? "Mastered" : pct >= 50 ? "In Progress" : "Needs Attention",
});

test("plans: practise next is Core and Premium, never Free", () => {
  assert.equal(PLANS.free.practiseNext, false);
  assert.equal(PLANS.core.practiseNext, true);
  assert.equal(PLANS.premium.practiseNext, true);
});

test("practise next: nothing assessed means nothing to suggest", () => {
  assert.equal(pickPracticeNext([T("A", null, 0, 0, 0)], "elementary"), null);
  assert.equal(pickPracticeNext([], "elementary"), null);
});

test("practise next: picks the lowest skill that is not mastered, and names the evidence", () => {
  const p = pickPracticeNext([
    T("Fronted Adverbials", 82, 6, 5, 1),
    T("Modal Verbs & Relative Clauses", 31, 5, 1, 4),
    T("Building Cohesion Across Paragraphs", 55, 4, 2, 2),
  ], "elementary");
  assert.equal(p.skill.name, "Modal Verbs & Relative Clauses");
  assert.match(p.why, /31%/);
  assert.match(p.why, /last 5 times/);
  assert.match(p.why, /4 were a next step and 1 was a strength/);
  assert.deepEqual(p.also.map((a) => a.name), ["Building Cohesion Across Paragraphs"], "only skills still open are offered as alternatives");
  assert.equal(p.keepSharp, false);
});

test("practise next: a skill with only one piece of evidence loses to one with more, and is flagged as an early signal", () => {
  const solid = pickPracticeNext([T("Thin", 20, 1, 0, 1), T("Solid", 45, 4, 2, 2)], "elementary");
  assert.equal(solid.skill.name, "Solid");
  const thin = pickPracticeNext([T("Thin", 20, 1, 0, 1), T("Done", 90, 4, 4, 0)], "elementary");
  assert.equal(thin.skill.name, "Thin");
  assert.equal(thin.thin, true);
  assert.match(thin.why, /early signal/);
});

test("practise next: when everything is mastered it says so and offers the weakest to keep sharp", () => {
  const p = pickPracticeNext([T("A", 95, 5, 5, 0), T("B", 84, 5, 4, 1)], "elementary");
  assert.equal(p.keepSharp, true);
  assert.equal(p.skill.name, "B");
  assert.match(p.why, /80% or more/);
});

test("practise next: a reading skill is turned into a focus the app offers for that age, a writing skill into a kind of piece", () => {
  const reading = pickPracticeNext([T("Inference From the Text", 30, 4, 1, 3, "Content domain 2d · KS2 reading")], "elementary");
  assert.equal(reading.mode, "reading");
  assert.deepEqual(reading.focus, { skill: "infer" });
  assert.match(reading.activity, /Reading between the lines/);
  const writing = pickPracticeNext([T("Argument Writing", 30, 4, 1, 3, "CCSS.ELA-LITERACY.W.6.1")], "middle");
  assert.equal(writing.mode, "writing");
  assert.deepEqual(writing.focus, { genre: "persuasive" });
  // The youngest age is not offered "evidence", so that suggestion carries no focus rather than a choice the app would refuse.
  const early = pickPracticeNext([T("Citing Textual Evidence", 30, 4, 1, 3, "CCSS.ELA-LITERACY.RL.6.1 / RI.6.1")], "early");
  assert.equal(early.focus, null);
  assert.equal(readingSkillFor("Something unrelated"), null);
  assert.equal(genreFor("Something unrelated"), null);
});

test("strongest skill needs two pieces of evidence", () => {
  assert.deepEqual(strongestSkill([T("A", 99, 1, 1, 0), T("B", 80, 3, 3, 0)]), { name: "B", pct: 80 });
  assert.equal(strongestSkill([T("A", 99, 1, 1, 0)]), null);
});

// ------------------------------------------------------------------ the weekly report

const NOW = new Date("2026-10-12T22:00:00Z"); // a Monday
const at = (days) => new Date(NOW.getTime() - days * 86400000).toISOString();
const piece = (days, glowTarget, growTarget, extra = {}) => ({
  created_at: at(days), kind: "writing", tier: "elementary", country: "🇬🇧 United Kingdom", grade_label: "Year 5", word_count: 100, score: null, total_questions: null,
  feedback: { glowTarget, growTarget }, ...extra,
});
const MODAL = "Modal Verbs & Relative Clauses";
const COHESION = "Building Cohesion Across Paragraphs";

test("weekly report: this week against last, mastery movement, what is going well and what to practise next", () => {
  const subs = [
    piece(20, COHESION, MODAL), piece(15, COHESION, MODAL), piece(10, COHESION, MODAL),
    piece(5, COHESION, MODAL), piece(3, COHESION, MODAL, { word_count: 150 }), piece(1, COHESION, MODAL),
    { ...piece(2, COHESION, MODAL), feedback: null }, // a prompt that was never answered
    { ...piece(2, COHESION, MODAL), feedback: { _pending: true } },
  ];
  const r = buildWeeklyReport(subs, NOW);
  assert.equal(r.pieces, 3, "only finished pieces in the last 7 days");
  assert.equal(r.words, 350);
  assert.equal(r.prevPieces, 1);
  assert.equal(r.next.skill.name, MODAL);
  assert.equal(r.going.name, COHESION);
  assert.ok(Number.isInteger(r.masteryPct));
  assert.ok(r.masteryDelta === null || Number.isInteger(r.masteryDelta));
});

test("weekly report: nothing finished means no report", () => {
  assert.equal(buildWeeklyReport([], NOW), null);
  assert.equal(buildWeeklyReport([{ ...piece(1, COHESION, MODAL), feedback: null }], NOW), null);
});

// ------------------------------------------------------------------ the email

const TOKEN = "11111111-2222-3333-4444-555555555555";
const report = {
  pieces: 3, words: 420, prevPieces: 2, prevWords: 200, masteryPct: 64, masteryDelta: 5, going: { name: "Cohesion", pct: 82 },
  next: { skill: { name: "Modal Verbs", pct: 38 }, why: "Modal Verbs is at 38%.", activity: "Write a story." },
};

test("Core weekly email: says how the week compares, the mastery movement, and what to practise next", () => {
  const e = buildPaidEmail("core-weekly", { token: TOKEN, address: "x", pieces: 3, words: 420, days: 3, readingAvg: null, glow: null, grow: null, report });
  assert.match(e.html, /Last week there were 2 pieces, so this week is 1 more\./);
  assert.match(e.text, /Average target mastery: 64%, up 5 points on a week ago/);
  assert.match(e.text, /Going well: Cohesion \(82%\)/);
  assert.match(e.text, /Practise next: Modal Verbs\. It is at 38%\. Write a story\./);
  assert.equal(e.text.split("Modal Verbs").length, 2, "the skill is named once");
  assert.match(e.text, /Practise next: Modal Verbs/);
});

test("Weekly emails never name one skill as both the strength and the next step", () => {
  const same = { token: TOKEN, address: "x", pieces: 1, words: 10, days: 1, glow: "Commas", grow: "Commas" };
  const free = buildAnyEmail("free-weekly-lite", { ...same, stats: same });
  for (const e of [buildPaidEmail("core-weekly", same), free]) {
    assert.doesNotMatch(e.text, /What went well/);
    assert.match(e.text, /Next skill to work on: Commas\./);
  }
});

test("Core weekly email: with no report it is exactly the plain weekly numbers, with no practise-next block", () => {
  const e = buildPaidEmail("core-weekly", { token: TOKEN, address: "x", pieces: 1, words: 0, days: 1, readingAvg: null, glow: null, grow: null });
  assert.doesNotMatch(e.html, /Practise next/);
  assert.doesNotMatch(e.html, /Last week there/);
});

test("Core weekly email: a drop or a flat week is reported honestly", () => {
  const down = buildPaidEmail("core-weekly", { token: TOKEN, address: "x", pieces: 1, words: 0, days: 1, report: { ...report, pieces: 1, prevPieces: 3, masteryDelta: -2 } });
  assert.match(down.html, /this week is 2 fewer/);
  assert.match(down.html, /down 2 points on a week ago/);
  const flat = buildPaidEmail("core-weekly", { token: TOKEN, address: "x", pieces: 2, words: 0, days: 1, report: { ...report, pieces: 2, masteryDelta: 0 } });
  assert.match(flat.html, /the same number/);
  assert.match(flat.html, /same as a week ago/);
  const noPrev = buildPaidEmail("core-weekly", { token: TOKEN, address: "x", pieces: 2, words: 0, days: 1, report: { ...report, prevPieces: 0 } });
  assert.doesNotMatch(noPrev.html, /Last week there/);
});

test("Premium digest: names the skill to practise next for each learner who has one", () => {
  const e = buildPaidEmail("prem-digest", { token: TOKEN, address: "x", pieces: 3, words: 420, learners: [{ name: "Maya", pieces: 2, words: 300, report }, { name: "Sam", pieces: 1, words: 120 }] });
  // One card each: Maya has a report, Sam does not.
  const [maya, sam] = e.text.split(/\nSam\n/);
  assert.match(maya, /Practise next: Modal Verbs\. It is at 38%/);
  assert.match(maya, /2 pieces · 300 words · 1 more piece than last week/);
  assert.match(maya, /Average target mastery: 64%, up 5 points on a week ago/);
  assert.doesNotMatch(sam, /Practise next/);
  assert.match(e.html, /Modal Verbs/);
});

// ------------------------------------------------------------------ the daily job

const MON = NOW;
test("job: a Core parent's Monday email carries the report worked out from the learner's own pieces", async () => {
  const rows = [20, 15, 10, 5, 3, 1].map((d) => ({ profile_id: "p-core", child_id: "c1", ...piece(d, COHESION, MODAL), glow: COHESION, grow: MODAL }));
  const tables = {
    profiles: [{ id: "p-core", email: "core@example.com", plan: "core", created_at: new Date(NOW - 90 * 86400000).toISOString() }],
    email_preferences: [], email_log: [], submissions: rows,
    child_profiles: [{ id: "c1", profile_id: "p-core", display_name: "Maya" }],
  };
  const sent = [];
  const s = await runFreeEmailJob({ supabase: fakeDb(tables), now: MON, send: async (m) => { sent.push(m); return { id: "r1" }; }, address: "x", dryRun: false });
  assert.equal(s.sent, 1);
  assert.match(sent[0].text, /Practise next: Modal Verbs & Relative Clauses/);
  assert.match(sent[0].text, /Going well: Building Cohesion Across Paragraphs/);
});

test("job: if the report cannot be worked out the weekly email still goes, with the plain numbers", async () => {
  const rows = [3, 1].map((d) => ({ profile_id: "p-core", child_id: "c1", ...piece(d, COHESION, MODAL), glow: COHESION, grow: MODAL }));
  const tables = {
    profiles: [{ id: "p-core", email: "core@example.com", plan: "core", created_at: new Date(NOW - 90 * 86400000).toISOString() }],
    email_preferences: [], email_log: [], submissions: rows,
    child_profiles: [{ id: "c1", profile_id: "p-core", display_name: "Maya" }],
  };
  const db = fakeDb(tables);
  // The report's own read (the one filtered by child) fails; the job's own reads work.
  const flaky = { ...db, from(t) { const q = db.from(t); if (t !== "submissions") return q; let byChild = false; const eq = q.eq; q.eq = (c, v) => { if (c === "child_id") byChild = true; return eq.call(q, c, v); }; const orig = q.limit; q.limit = (...a) => { if (byChild) { q.then = (ok) => ok({ data: null, error: { message: "boom" } }); return q; } return orig.apply(q, a); }; return q; } };
  const sent = [];
  const s = await runFreeEmailJob({ supabase: flaky, now: MON, send: async (m) => { sent.push(m); return { id: "r1" }; }, address: "x", dryRun: false });
  assert.equal(s.sent, 1);
  assert.match(sent[0].html, /This week: 2 pieces completed/);
  assert.doesNotMatch(sent[0].html, /Practise next/);
});
