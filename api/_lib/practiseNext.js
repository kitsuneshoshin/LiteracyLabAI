// "Practise next": which one skill a learner should work on now, picked from the same per-skill mastery the dashboard shows
// (scoreTargets in targetScoring.js). It is guidance, not marking: no AI is involved and no credit is spent, so the card on the
// dashboard and the line in the weekly email always agree. A Core and Premium feature (capabilities.practiseNext).
//
// The pick: among skills that have been assessed and are not yet Mastered, the one with the lowest mastery, preferring skills
// with at least two pieces of evidence (one strength or next step alone is a thin basis). If everything assessed is Mastered
// it says so and offers the weakest to keep sharp. With nothing assessed yet there is nothing to suggest.
const { targetMode } = require("./masteryTargets");
const { READING_SKILLS_BY_TIER, WRITING_GENRES } = require("./focus");

const READING_SKILL_LABEL = {
  retrieve: "Finding facts and details", infer: "Reading between the lines", evidence: "Finding the evidence", vocab: "Words in context",
  mainidea: "The main idea", purpose: "The writer's purpose", compare: "Comparing ideas",
};
const GENRE_LABEL = { narrative: "a story", descriptive: "a description", persuasive: "a persuasive piece", analytical: "an analytical piece" };

// A reading skill the app can focus a passage on, judged from the curriculum target's own name; null when none fits well.
function readingSkillFor(name) {
  const n = String(name || "");
  if (/compar/i.test(n)) return "compare";
  if (/infer|implicit|between the lines/i.test(n)) return "infer";
  if (/evidence|cit(e|ing)|justif/i.test(n)) return "evidence";
  if (/vocab|word meaning|words? in context|context clues/i.test(n)) return "vocab";
  if (/main idea|central idea|summar|theme/i.test(n)) return "mainidea";
  if (/purpose|viewpoint|perspective|point of view|language for effect|effect/i.test(n)) return "purpose";
  if (/key details|retriev|literal|locat/i.test(n)) return "retrieve";
  return null;
}

// The kind of writing a writing skill is best shown in; null when any kind will do.
function genreFor(name) {
  const n = String(name || "");
  if (/argument|persuas|opinion|claim|rhetor|viewpoint/i.test(n)) return "persuasive";
  if (/narrat|story|plot/i.test(n)) return "narrative";
  if (/descript|figurative|imagery|noun phrase|adverbial/i.test(n)) return "descriptive";
  if (/analy|explain|inform/i.test(n)) return "analytical";
  return null;
}

const plural = (n, one, many) => (n === 1 ? one : many);

// targets: scoreTargets() output. tier: the learner's age band ("early" | "elementary" | "middle" | "high").
// Returns null when nothing has been assessed, otherwise:
//   { skill: { name, standard, pct, status }, evidence: n, mode: "reading"|"writing", focus: { skill }|{ genre }|null,
//     keepSharp: boolean, thin: boolean, why: string, activity: string, also: [{ name, pct }] }
function pickPracticeNext(targets, tier) {
  const assessed = (targets || []).filter((t) => t && t.pct != null && t.assessedCount > 0);
  if (!assessed.length) return null;

  const byLowest = (a, b) => a.pct - b.pct || b.nextSteps - a.nextSteps || a.name.localeCompare(b.name);
  const open = assessed.filter((t) => t.status !== "Mastered");
  const solid = open.filter((t) => t.assessedCount >= 2).sort(byLowest);
  const keepSharp = open.length === 0;
  const pool = keepSharp ? assessed.slice().sort(byLowest) : (solid.length ? solid : open.slice().sort(byLowest));
  const pick = pool[0];
  const thin = !keepSharp && pick.assessedCount < 2;

  const mode = targetMode(pick);
  let focus = null;
  if (mode === "reading") {
    const key = readingSkillFor(pick.name);
    if (key && (READING_SKILLS_BY_TIER[tier] || []).includes(key)) focus = { skill: key };
  } else {
    const genre = genreFor(pick.name);
    if (genre && (WRITING_GENRES[tier] || []).includes(genre)) focus = { genre };
  }

  const seen = pick.strengths + pick.nextSteps;
  const why = keepSharp
    ? `Every skill assessed so far is at 80% or more. ${pick.name} is the lowest, at ${pick.pct}%, so a little practice keeps it secure.`
    : thin
      ? `${pick.name} is at ${pick.pct}%, but it has only come up once so far, so this is an early signal.`
      : `${pick.name} is at ${pick.pct}%: of the last ${seen} ${plural(seen, "time", "times")} it came up, ${pick.nextSteps} ${plural(pick.nextSteps, "was", "were")} a next step and ${pick.strengths} ${plural(pick.strengths, "was", "were")} a strength.`;

  let activity;
  if (mode === "reading") {
    activity = focus
      ? `Do a reading piece with the skill set to "${READING_SKILL_LABEL[focus.skill]}", then read the feedback on the questions that were missed.`
      : "Do a reading piece and look closely at the feedback on any questions that were missed.";
  } else {
    activity = focus
      ? `Write ${GENRE_LABEL[focus.genre]} and aim to use this skill on purpose, then check whether the Grow is still the same.`
      : "Write a piece and aim to use this skill on purpose, then check whether the Grow is still the same.";
  }

  const also = pool.slice(1, 3).map((t) => ({ name: t.name, pct: t.pct }));
  return {
    skill: { name: pick.name, standard: pick.standard || null, pct: pick.pct, status: pick.status },
    evidence: pick.assessedCount, mode, focus, keepSharp, thin, why, activity, also,
  };
}

// The skill the learner is doing best at (needs two pieces of evidence), for "going well" lines. Null when there is none.
function strongestSkill(targets) {
  const list = (targets || []).filter((t) => t && t.pct != null && t.assessedCount >= 2).sort((a, b) => b.pct - a.pct || a.name.localeCompare(b.name));
  return list.length ? { name: list[0].name, pct: list[0].pct } : null;
}

module.exports = { pickPracticeNext, strongestSkill, readingSkillFor, genreFor, READING_SKILL_LABEL };
