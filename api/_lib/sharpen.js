// A second pass over the multiple choice questions of a passage for older learners. Asking the writer of the passage for
// hard questions was not enough: the right answer stayed the thoughtful, balanced one and the others were crude, so it
// could be picked without reading. This pass acts as an examiner and rewrites only the four options of each question.
// It never fails a passage: anything wrong with its answer leaves the original options in place.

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
- Keep the passage's spelling style, and words a pupil of this level can read.

Respond with ONLY JSON: { "questions": [ { "n": the question number, "right": "the right option", "wrong": [ { "text": "option", "ruledOutBy": "the detail" }, three in all ] } ] }`;
}

const usable = (s) => typeof s === "string" && s.trim().length >= 1 && s.trim().length <= 150;

async function sharpenQuestions(parsed, generate, rng = Math.random) {
  if (!parsed || !Array.isArray(parsed.questions)) return false;
  const items = parsed.questions.map((q, i) => ({ q, n: i + 1 }))
    // Only questions with worded answers: there is nothing to sharpen in a list of numbers or names.
    .filter(({ q }) => q && q.type === "mc" && Array.isArray(q.options) && q.options.length === 4 && Number.isInteger(q.correct) && String(q.options[q.correct] || "").length >= 25);
  if (!items.length) return false;
  let answer;
  try {
    answer = (await generate(sharpenPrompt(parsed.passage, parsed.visual, items), { maxTokens: 1800 })).parsed;
  } catch (e) {
    console.warn("Sharpening the questions failed:", e.message);
    return false;
  }
  let changed = false;
  for (const r of (answer && Array.isArray(answer.questions) ? answer.questions : [])) {
    const item = items.find((x) => x.n === Number(r && r.n));
    const wrong = item && Array.isArray(r.wrong) ? r.wrong.map((w) => w && w.text) : [];
    const options = item ? [r.right, ...wrong] : [];
    if (options.length !== 4 || !options.every(usable)) continue;
    if (new Set(options.map((o) => o.trim().toLowerCase())).size !== 4) continue;
    const mixed = shuffle([0, 1, 2, 3], rng);
    item.q.options = mixed.map((k) => options[k].trim());
    item.q.correct = mixed.indexOf(0);
    changed = true;
  }
  return changed;
}

module.exports = { sharpenQuestions, sharpenPrompt };
