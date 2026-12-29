// Content spot-check: generates ONE reading passage or writing prompt through the REAL prompt builders, the real model
// and the real validator, for a chosen country and year, and returns the text with its readability numbers, so a person
// (or Claude) can judge whether it suits that country and year. Admin only (see api/email.js, action=qaContent).
// Nothing is stored and no learner's data is touched. One attempt, no retries, on purpose: the first attempt shows what
// the model does unaided.

const { GRADE_AGE, levelFor, isHardLevel, readability } = require("./gradeLevel");
const { sharpenQuestions } = require("./sharpen");
const { examStyleFor, readingExamStyleFor, examTextTypes } = require("./focus");
const { readingTopic, writingTopic } = require("./topics");
const QT = require("./questionTypes");
const { buildReadingPassagePrompt, buildWritingPromptGenerator } = require("./prompt");
const { validatePassage, validateWritingPrompt } = require("./validate");

const tierForAge = (age) => (age <= 7 ? "early" : age <= 10 ? "elementary" : age <= 13 ? "middle" : "high");

// A fixed plan so every run covers the same ground: for every country, a primary-age year and a senior year, reading and
// writing, plus the exam-style version where that year has an exam.
function samplePlan() {
  const out = [];
  for (const country of Object.keys(GRADE_AGE)) {
    const grades = Object.entries(GRADE_AGE[country]);
    const pick = (target) => grades.reduce((best, g) => (best == null || Math.abs(g[1] - target) < Math.abs(best[1] - target) ? g : best), null);
    for (const target of [9, 15]) {
      const [gradeLabel, age] = pick(target);
      const tier = tierForAge(age);
      out.push({ country, gradeLabel, tier, kind: "reading" });
      out.push({ country, gradeLabel, tier, kind: "writing" });
      if (readingExamStyleFor(country, gradeLabel)) out.push({ country, gradeLabel, tier, kind: "reading", exam: true });
      if (examStyleFor(country, gradeLabel)) out.push({ country, gradeLabel, tier, kind: "writing", exam: true });
    }
  }
  return out;
}

// One reading sample for any country and year (or CEFR level for Global ESL), outside the fixed plan.
function readingSample(country, gradeLabel) {
  const level = levelFor(country, gradeLabel, "elementary");
  const age = level.cefr ? { A1: 7, A2: 9, B1: 12, B2: 15, C1: 17, C2: 17 }[level.cefr] : (GRADE_AGE[country] || {})[gradeLabel];
  return age ? { kind: "reading", country, gradeLabel, tier: tierForAge(age) } : null;
}

// How hard are the multiple choice questions? A second model call answers them with the options shuffled. Without the
// passage it shows how often the wording alone gives the answer away (25% would be pure chance); with the passage, any
// answer that differs from the key is worth reading by eye, because it may be a wrong or debatable key.
async function solve({ passage, visual, questions, generate, withText, rng = Math.random }) {
  const items = (questions || []).filter((q) => q && q.type === "mc" && Array.isArray(q.options)).map((q) => {
    const options = QT.shuffle(q.options, rng);
    return { q: q.q, options, key: options.indexOf(q.options[q.correct]) };
  });
  if (!items.length) return { right: 0, total: 0, missed: [] };
  const source = withText
    ? `Read the text, then answer each question from the text.\n\nTEXT:\n${passage}${visual ? "\n" + JSON.stringify(visual) : ""}`
    : "You have NOT seen the text these questions are about. Using only the wording of the questions and options, make your best guess at each answer.";
  const list = items.map((it, i) => `${i + 1}. ${it.q}\n${it.options.map((o, k) => `   ${k}) ${o}`).join("\n")}`).join("\n");
  const { parsed } = await generate(`${source}\n\nQUESTIONS:\n${list}\n\nRespond with ONLY JSON: { "answers": [the option number for each question, in order] }`, { maxTokens: 800 });
  const answers = (parsed && Array.isArray(parsed.answers) ? parsed.answers : []).map(Number);
  const missed = items.map((it, i) => (answers[i] === it.key ? null : { q: it.q, key: it.options[it.key], chose: it.options[answers[i]] })).filter(Boolean);
  return { right: items.length - missed.length, total: items.length, missed };
}

async function runSample({ kind, country, gradeLabel, tier, exam, generate, measure, sharpen, extra, prose, rng = Math.random }) {
  const level = levelFor(country, gradeLabel, tier);
  const t0 = Date.now();
  if (kind === "reading") {
    const examStyle = exam ? readingExamStyleFor(country, gradeLabel) : null;
    const types = examStyle ? examTextTypes(tier, examStyle.name) : null;
    let textType = types ? types[Math.floor(rng() * types.length)] : QT.pickTextType(tier, rng);
    // To compare reading levels, only ordinary prose is worth measuring.
    for (let i = 0; prose && i < 40 && (textType.lines || textType.visual); i++) textType = QT.pickTextType(tier, rng);
    const template = QT.pickTemplate(tier, rng, textType);
    const topic = readingTopic(tier, rng);
    const prompt = buildReadingPassagePrompt({ tier, country, gradeLabel, textType, template, exam: examStyle || undefined, topic });
    const { parsed } = await generate(extra ? `${prompt}\n\n${extra}` : prompt, { maxTokens: 3800 });
    if (parsed && Array.isArray(parsed.questions)) parsed.questions = QT.normalizeQuestions(parsed.questions, template, rng, tier);
    const check = validatePassage(parsed, { tier, template, textType, country, gradeLabel });
    const onLevel = validatePassage(parsed, { tier, template, textType, country, gradeLabel, strictLevel: true }).ok;
    const text = parsed && parsed.passage ? String(parsed.passage) : "";
    const r = readability(text);
    if (sharpen && parsed && isHardLevel(level)) await sharpenQuestions(parsed, generate, rng);
    let guess = null;
    if (measure && parsed) {
      const args = { passage: text, visual: parsed.visual, questions: parsed.questions, generate, rng };
      const [blind, open] = await Promise.all([solve({ ...args, withText: false }), solve({ ...args, withText: true })]);
      guess = { blind, open };
    }
    return {
      guess, kind, country, gradeLabel, tier, exam: examStyle ? examStyle.name : null, textType: textType.name, topic, title: parsed && parsed.title,
      passage: text, visual: parsed && parsed.visual || null,
      questions: ((parsed && parsed.questions) || []).map((q) => ({ type: q.type, q: q.q || q.prompt || q.text, options: q.options, correct: q.correct, answer: q.answer })),
      measured: { words: r.words, avgSentence: Number(r.avg.toFixed(1)), fk: Number(r.fk.toFixed(1)) },
      target: level.reading ? { words: level.reading.words, avg: level.reading.avg, fk: level.reading.fk } : null,
      valid: check.ok, onLevel, issues: check.issues || [], ms: Date.now() - t0,
    };
  }
  const examStyle = exam ? examStyleFor(country, gradeLabel) : null;
  const topic = writingTopic(tier, undefined, rng);
  const prompt = buildWritingPromptGenerator({ tier, country, gradeLabel, exam: examStyle || undefined, topic });
  const { parsed } = await generate(prompt, { maxTokens: 1200 });
  const check = validateWritingPrompt(parsed, { tier, country, gradeLabel });
  const text = parsed && parsed.prompt ? String(parsed.prompt) : "";
  return {
    kind, country, gradeLabel, tier, exam: examStyle ? examStyle.name : null, topic, title: parsed && parsed.title, prompt: text, genre: parsed && parsed.genre,
    words: text.split(/\s+/).filter(Boolean).length, maxWords: level.writing ? level.writing.maxWords : null,
    valid: check.ok, issues: check.issues || [], ms: Date.now() - t0,
  };
}

module.exports = { samplePlan, readingSample, runSample, tierForAge, solve };
