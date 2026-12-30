// A second pass over the multiple choice questions of a passage for older learners. Asking the writer of the passage for
// hard questions was not enough: the right answer stayed the thoughtful, balanced one and the others were crude, so it
// could be picked without reading. This pass acts as an examiner and rewrites only the four options of each question.
// A third call then checks fairness without being told the key: a rewritten question is only used when the one option it
// finds defensible is the right one. It never fails a passage: any doubt leaves the original options in place.
// Data texts are left alone, because rewriting comparisons of numbers risks getting the sums wrong.

const { shuffle } = require("./questionTypes");

function sharpenPrompt(passage, visual, items) {
  const list = items.map(({ q, n }) => `${n}. ${q.q}\n${q.options.map((o, i) => `   ${i === q.correct ? "[right]" : "[wrong]"} ${o}`).join("\n")}`).join("\n");
  return `You are a senior examiner. Below are a reading passage and some of its multiple choice questions. As written they are too easy: the right answer can be picked without reading the passage, because it sounds the most sensible and the others sound crude, extreme or unlikely. Rewrite the four options of each question.

PASSAGE:
${passage}${visual ? "\nDATA: " + JSON.stringify(visual) : ""}

QUESTIONS:
${list}

Rules:
- Read only the question and your four options: all four must be equally believable, equally thoughtful and equally likely to be the answer. If one of them hedges ("may", "not simply", "both ... and"), they all hedge in the same way. None may sound extreme, foolish or unkind.
- All four have the same length (within three words), the same grammar and the same tone.
- Each wrong option is a reading that a clever pupil could hold after a quick read, and is ruled out by one specific detail of the passage. Build it from real details of the passage. Give that detail in "ruledOutBy".
- At least one wrong option in each question should sound more subtle or impressive than the right one.
- The right option says the same as before, in the plainest words that are still accurate. It must be fully supported by the passage, and be the only one that is.
- The trap that matters most: imagine a clever pupil who has NOT read the passage and picks whatever sounds wisest, kindest or most balanced. At least two wrong options in each question must be exactly what that pupil would pick, and the passage must show they are wrong. The right option should hang on a particular detail of this passage that nobody could have guessed, and should not be the most attractive-sounding of the four.
- Do not give the four options a shared opening or a shared half with only the ending changed.
- No two options may mean nearly the same thing, and a careful reader must be able to reject each wrong one for certain.
- Keep the passage's spelling style, and words a pupil of this level can read.

Respond with ONLY JSON: { "questions": [ { "n": the question number, "right": "the right option", "wrong": [ { "text": "option", "ruledOutBy": "the detail" }, three in all ] } ] }`;
}

const usable = (s) => typeof s === "string" && s.trim().length >= 1 && s.trim().length <= 150;

function fairnessPrompt(passage, items) {
  const list = items.map((it) => `${it.n}. ${it.q}\n${it.options.map((o, i) => `   ${i}) ${o}`).join("\n")}`).join("\n");
  return `Check these multiple choice questions for fairness. For each question, list the number of EVERY option that a fair examiner would have to accept as correct from the passage. Usually that is one. List more than one if two options say nearly the same thing or both can be defended, and none if no option is supported.

PASSAGE:
${passage}

QUESTIONS:
${list}

Respond with ONLY JSON: { "questions": [ { "n": the question number, "defensible": [option numbers] } ] }`;
}

// Gap-fills. The passage writer is made to copy a sentence, so that the key can be checked, which lets a learner find
// the sentence and copy the missing word. Here the sentence is replaced with one that puts the idea in other words. Several
// are asked for, and the first that passes the checks is used; if none does, the copied sentence stays.
function clozePrompt(passage, items) {
  const list = items.map(({ q, n }) => `${n}. ${q.blanks.length} gap${q.blanks.length > 1 ? "s" : ""}. Too easy, because it is copied from the passage: ${q.text}`).join("\n");
  return `You are a senior examiner. Below are a reading passage and its gap-fill questions. Each one copies a sentence from the passage, so a pupil only has to find it. Replace each with a sentence of your own that can only be completed by understanding the passage.

PASSAGE:
${passage}

QUESTIONS:
${list}

Rules:
- Write a NEW sentence that states something the passage shows but does not say in those words: an inference, a cause, a change, how someone feels or what a detail suggests. Never reuse more than three words in a row from the passage.
- Keep the same number of gaps, written as ___ (three underscores).
- The right word for a gap is a word that does NOT appear anywhere in the passage.
- Each gap has 4 words of the same kind that all fit the grammar. The 3 wrong words are near misses: each is something a pupil who skimmed could really believe about this moment in the passage, close in meaning or mood to what happens, and ruled out only by a particular detail. Never a silly, unrelated or opposite word that can be crossed out without reading (for "confident", use words like "hopeful", "determined" or "resigned", never "hungry" or "sleepy").
- Keep the passage's spelling style, and words a pupil of this level can read.
- Give 4 different versions of each question, each about a different moment or idea in the passage. In each, check every wrong word against the passage: a careful reader must be able to rule it out for certain, so it must never be a near synonym of the right word or also true. Say in the sentence itself enough to point to one moment.

Respond with ONLY JSON: { "questions": [ { "n": the question number, "versions": [ { "text": "the sentence with ___", "blanks": [ { "answer": "right word", "wrong": ["w1", "w2", "w3"] } ] } ] } ] }`;
}

function clozeCheckPrompt(passage, versions) {
  const list = versions.map((v, i) => `${i + 1}. ${v.text}\n${v.blanks.map((opts, b) => `   gap ${b + 1}: ${opts.map((o, k) => `${k}) ${o}`).join("  ")}`).join("\n")}`).join("\n");
  return `Check these gap-fill sentences for fairness. For each sentence and each gap, list the number of EVERY choice that a fair examiner would have to accept from the passage. Usually that is one. List more than one if two choices can be defended, and none if none is supported.

PASSAGE:
${passage}

SENTENCES:
${list}

Respond with ONLY JSON: { "sentences": [ { "n": the sentence number, "gaps": [ [choice numbers for gap 1], [for gap 2] ] } ] }`;
}

const plain = (s) => String(s || "").toLowerCase().replace(/[’']/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const COPIED_RUN = 5;

// True when any run of words in the sentence is lifted from the passage.
function copiesPassage(sentence, passage) {
  const source = ` ${plain(passage)} `;
  return String(sentence).split("___").some((part) => {
    const words = plain(part).split(" ").filter(Boolean);
    for (let i = 0; i + COPIED_RUN <= words.length; i++) {
      if (source.includes(` ${words.slice(i, i + COPIED_RUN).join(" ")} `)) return true;
    }
    return false;
  });
}

// A version in the stored shape, or null if it breaks a rule that can be checked by code.
function clozeVersion(raw, gaps, passage, rng) {
  const text = raw && typeof raw.text === "string" ? raw.text.replace(/_{3,}/g, "___").trim() : "";
  if (text.length < 15 || text.length > 320 || text.split("___").length - 1 !== gaps || copiesPassage(text, passage)) return null;
  if (!Array.isArray(raw.blanks) || raw.blanks.length !== gaps) return null;
  const source = ` ${plain(passage)} `;
  const blanks = [], correct = [];
  for (const b of raw.blanks) {
    const words = b && Array.isArray(b.wrong) ? [b.answer, ...b.wrong].map((w) => String(w || "").trim()) : [];
    if (words.length !== 4 || !words.every((w) => w && w.length <= 40) || new Set(words.map(plain)).size !== 4) return null;
    if (source.includes(` ${plain(words[0])} `)) return null;
    const mixed = shuffle(words, rng);
    blanks.push(mixed);
    correct.push(mixed.indexOf(words[0]));
  }
  return { text, blanks, correct };
}

// The gap-fill has its own, shorter limit, so a slow one is given up without losing the other rewrite.
const GAPS_LIMIT_MS = 20000;

async function rewordGaps(parsed, items, generate, rng, limitMs = GAPS_LIMIT_MS) {
  if (!items.length) return false;
  let timer, late = false;
  const work = (async () => {
    const answer = (await generate(clozePrompt(parsed.passage, items), { maxTokens: 1500 })).parsed;
    const versions = [];
    for (const r of (answer && Array.isArray(answer.questions) ? answer.questions : [])) {
      const item = items.find((x) => x.n === Number(r && r.n));
      for (const raw of (item && Array.isArray(r.versions) ? r.versions.slice(0, 4) : [])) {
        const v = clozeVersion(raw, item.q.blanks.length, parsed.passage, rng);
        if (v) versions.push({ ...v, item });
      }
    }
    if (!versions.length) return false;
    const verdict = (await generate(clozeCheckPrompt(parsed.passage, versions), { maxTokens: 900 })).parsed;
    if (late) return false;
    const done = new Set();
    versions.forEach((v, i) => {
      const found = (verdict && Array.isArray(verdict.sentences) ? verdict.sentences : []).find((x) => Number(x && x.n) === i + 1);
      const fair = found && Array.isArray(found.gaps) && v.correct.every((c, g) => Array.isArray(found.gaps[g]) && found.gaps[g].length === 1 && Number(found.gaps[g][0]) === c);
      if (!fair || done.has(v.item.n)) return;
      done.add(v.item.n);
      Object.assign(v.item.q, { q: "Choose the best word for each gap.", text: v.text, blanks: v.blanks, correct: v.correct });
    });
    return done.size > 0;
  })().catch((e) => {
    console.warn("Rewording the gap-fill failed:", e.message);
    return false;
  });
  const done = await Promise.race([work, new Promise((resolve) => { timer = setTimeout(() => { late = true; resolve(false); }, limitMs); })]);
  clearTimeout(timer);
  return done;
}

// The questions worth rewriting. Multiple choice only with worded answers (there is nothing to sharpen in a list of
// numbers or names), and gap-fills.
function sharpenable(parsed) {
  if (!parsed || !Array.isArray(parsed.questions) || parsed.visual) return [];
  return parsed.questions.map((q, i) => ({ q, n: i + 1 }))
    .filter(({ q }) => q && ((q.type === "mc" && Array.isArray(q.options) && q.options.length === 4 && Number.isInteger(q.correct) && String(q.options[q.correct] || "").length >= 25)
      || (q.type === "cloze" && Array.isArray(q.blanks) && q.blanks.length >= 1 && typeof q.text === "string")));
}

// Both rewrites run side by side, so adding the second did not lengthen the wait.
async function sharpenQuestions(parsed, generate, rng = Math.random) {
  const items = sharpenable(parsed);
  const [mc, gaps] = await Promise.all([
    sharpenChoices(parsed, items.filter((x) => x.q.type === "mc"), generate, rng),
    rewordGaps(parsed, items.filter((x) => x.q.type === "cloze"), generate, rng),
  ]);
  return mc || gaps;
}

async function sharpenChoices(parsed, items, generate, rng) {
  if (!items.length) return false;
  let answer;
  try {
    answer = (await generate(sharpenPrompt(parsed.passage, parsed.visual, items), { maxTokens: 1800 })).parsed;
  } catch (e) {
    console.warn("Sharpening the questions failed:", e.message);
    return false;
  }
  const rewritten = [];
  for (const r of (answer && Array.isArray(answer.questions) ? answer.questions : [])) {
    const item = items.find((x) => x.n === Number(r && r.n));
    const wrong = item && Array.isArray(r.wrong) ? r.wrong.map((w) => w && w.text) : [];
    const options = item ? [r.right, ...wrong] : [];
    if (options.length !== 4 || !options.every(usable)) continue;
    if (new Set(options.map((o) => o.trim().toLowerCase())).size !== 4) continue;
    const mixed = shuffle([0, 1, 2, 3], rng);
    rewritten.push({ item, n: item.n, q: item.q.q, options: mixed.map((k) => options[k].trim()), correct: mixed.indexOf(0) });
  }
  if (!rewritten.length) return false;
  let verdict;
  try {
    verdict = (await generate(fairnessPrompt(parsed.passage, rewritten), { maxTokens: 600 })).parsed;
  } catch (e) {
    console.warn("Checking the sharpened questions failed:", e.message);
    return false;
  }
  let changed = false;
  for (const v of (verdict && Array.isArray(verdict.questions) ? verdict.questions : [])) {
    const r = rewritten.find((x) => x.n === Number(v && v.n));
    if (!r || !Array.isArray(v.defensible) || v.defensible.length !== 1 || Number(v.defensible[0]) !== r.correct) continue;
    r.item.q.options = r.options;
    r.item.q.correct = r.correct;
    changed = true;
  }
  return changed;
}

module.exports = { sharpenable, sharpenQuestions, sharpenPrompt, copiesPassage };
