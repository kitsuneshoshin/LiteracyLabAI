// The week-on-week facts behind the Core and Premium weekly parent email: how this week compares with last, whether average
// target mastery moved, what is going well, and the one skill to practise next. Pure: the caller supplies one learner's
// submissions (newest first or any order), so it is unit-testable without a database.
const { targetsForGrade } = require("./masteryTargets");
const { scoreTargets } = require("./targetScoring");
const { computeTimeline } = require("./progressHistory");
const { pickPracticeNext, strongestSkill } = require("./practiseNext");

const DAY = 86400000;

// Only finished pieces: a row exists as soon as a prompt is generated, but its feedback is null (or _pending) until graded.
const finished = (s) => s && s.feedback && !s.feedback._pending;

// Average target mastery as it stood at a moment (same definition as the 26-week trend); null when there was nothing tagged yet.
function masteryAt(subs, cutoff) {
  const upTo = subs.filter((s) => new Date(s.created_at) <= cutoff);
  const weeks = computeTimeline(upTo).filter((w) => w.masteryPct != null);
  return weeks.length ? weeks[weeks.length - 1].masteryPct : null;
}

// subs: one learner's rows { created_at, kind, tier, country, grade_label, word_count, score, total_questions, feedback }.
function buildWeeklyReport(subs, now = new Date()) {
  const done = (subs || []).filter(finished);
  if (!done.length) return null;
  const inRange = (s, fromDays, toDays) => { const age = now - new Date(s.created_at); return age >= fromDays * DAY && age < toDays * DAY; };
  const thisWeek = done.filter((s) => inRange(s, 0, 7));
  const lastWeek = done.filter((s) => inRange(s, 7, 14));
  const words = (list) => list.reduce((n, s) => n + (s.word_count || 0), 0);

  // Mastery is judged on the learner's current year, exactly as the dashboard does (their latest piece sets the year).
  const latest = done.slice().sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))[0];
  const mine = done.filter((s) => s.tier === latest.tier && s.country === latest.country && (!latest.grade_label || s.grade_label === latest.grade_label));
  const { targets: defs } = targetsForGrade(latest.country, latest.grade_label, latest.tier);
  const targets = scoreTargets(defs, mine.slice().sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))));

  const now100 = masteryAt(done, now);
  const before = masteryAt(done, new Date(now - 7 * DAY));
  return {
    pieces: thisWeek.length, words: words(thisWeek),
    prevPieces: lastWeek.length, prevWords: words(lastWeek),
    masteryPct: now100,
    masteryDelta: now100 != null && before != null ? now100 - before : null,
    going: strongestSkill(targets),
    next: pickPracticeNext(targets, latest.tier),
  };
}

module.exports = { buildWeeklyReport, masteryAt };
