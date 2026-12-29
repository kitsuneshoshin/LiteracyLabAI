const { getSupabaseAdmin } = require("./_lib/supabaseAdmin");
const { requireUser, sendError } = require("./_lib/auth");
const { getMonthlyUsage } = require("./_lib/usage");
const { assertLearnerCanStartWork } = require("./_lib/learnerAccess");
const { checkRateLimit } = require("./_lib/rateLimit");
const { generateFeedbackJSON } = require("./_lib/openai");
const { forCustomer } = require("./_lib/aiUsage");
const { buildReadingPassagePrompt, correctiveAddendum } = require("./_lib/prompt");
const { validatePassage } = require("./_lib/validate");
const { levelFor, isHardLevel } = require("./_lib/gradeLevel");
const { sharpenable, sharpenQuestions } = require("./_lib/sharpen");
const { paragraphise } = require("./_lib/passageFormat");
const { readability } = require("./_lib/gradeLevel");
const QT = require("./_lib/questionTypes");
const { normalizeVisual } = require("./_lib/visualText");
const { readingFocusFor, examTextTypes } = require("./_lib/focus");
const { readingTopic } = require("./_lib/topics");

const VALID_TIERS = ["early", "elementary", "middle", "high"];
// The function is limited to 60s (vercel.json) and long passages take a while to write: another try is only
// started if one as slow as the last would still finish inside this budget.
const TIME_BUDGET_MS = 45000;
// No try is waited for past this: the platform cuts the request off at 60s, which left the learner with an error page and
// a credit used for nothing. Stopping first means a sound earlier draft is served, or the credit is given back.
const HARD_LIMIT_MS = 50000;

// Resolves to null if the work is not done in time.
async function within(promise, ms) {
  let timer;
  try {
    return await Promise.race([promise, new Promise((resolve) => { timer = setTimeout(resolve, ms, null); })]);
  } finally {
    clearTimeout(timer);
  }
}
// Room for a passage of several hundred words and its questions.
const PASSAGE_MAX_TOKENS = 3500;
// The examiner pass over the answer options (sharpen.js) takes several seconds, so nobody waits for it: the passage goes
// to the learner at once, and the app asks for the finished questions while they read (finishQuestions below). It is
// dropped if it is slow, and the questions are then the ones written with the passage.
const SHARPEN_LIMIT_MS = 25000;

async function sharpenWithLimit(bank) {
  const copy = { ...bank, questions: JSON.parse(JSON.stringify(bank.questions)) };
  let timer;
  const done = await Promise.race([
    sharpenQuestions(copy, generateFeedbackJSON).catch(() => false),
    new Promise((resolve) => { timer = setTimeout(resolve, SHARPEN_LIMIT_MS, false); }),
  ]);
  clearTimeout(timer);
  return done ? copy.questions : bank.questions;
}

// The second half of a new passage. What this returns is what api/submit.js will mark, so it always reads the stored row
// back: asking twice gives the same questions. It uses no credit and only ever does the work once.
async function finishQuestions(res, supabase, userId, submissionId) {
  const read = () => supabase.from("submissions").select("id, content, feedback").eq("id", submissionId).eq("profile_id", userId).maybeSingle();
  const { data: row, error } = await read();
  if (error) throw error;
  let bank = row && row.content && row.content.generatedPassage;
  if (!bank) return res.status(404).json({ error: "Reading passage not found for this account." });
  if (bank.sharpenPending && !row.feedback) {
    const { sharpenPending, ...rest } = bank;
    const questions = await sharpenWithLimit(rest);
    const { error: saveErr } = await supabase.from("submissions")
      .update({ content: { ...row.content, generatedPassage: { ...rest, questions } } })
      .eq("id", submissionId).eq("profile_id", userId).is("feedback", null)
      .eq("content->generatedPassage->>sharpenPending", "true");
    if (saveErr) throw saveErr;
    const again = await read();
    if (again.error) throw again.error;
    bank = (again.data && again.data.content && again.data.content.generatedPassage) || bank;
  }
  return res.status(200).json({ submissionId, questions: bank.questions.map(QT.publicQuestion) });
}

// Generates a brand-new, original reading passage + comprehension questions
// instead of picking from a small fixed bank, so no student sees the same
// text twice. This is its own AI call (separate from the feedback one that
// happens later in api/submit.js), so it consumes this account's monthly
// usage credit up front by inserting the submissions row now, with the
// score/feedback filled in later once the student actually answers -
// exactly one credit per reading attempt, matching what a writing
// submission costs, whether or not the student finishes it.
// Up to three tries: the styled questions, the same again with the problems listed, and (only if the
// styled plan keeps failing) a plain multiple-choice version of the same kind of text, so a student
// is never turned away just because a fancier question style was hard to write.
async function generateAndValidate(prompt, tier, opts = {}) {
  const { template, textType, fallbackPrompt, country, gradeLabel } = opts;
  const generate = opts.generate || generateFeedbackJSON;
  const fallbackTemplate = opts.fallbackTemplate || QT.MC_FOUR;
  const rng = opts.rng || Math.random;
  const startedAt = Date.now();
  let lastDuration = 0;
  const timeForAnother = () => Date.now() - startedAt + lastDuration * 1.2 <= TIME_BUDGET_MS;
  const attemptWith = async (p, tpl, strictLevel) => {
    const attemptStarted = Date.now();
    const attempt = await within(generate(p, { maxTokens: PASSAGE_MAX_TOKENS }), Math.max(0, (opts.hardLimitMs || HARD_LIMIT_MS) - (attemptStarted - startedAt)));
    lastDuration = Date.now() - attemptStarted;
    if (!attempt) {
      if (opts.log) opts.log.push({ ms: lastDuration, ok: false, usable: false, issues: ["took too long"] });
      lastDuration = TIME_BUDGET_MS; // no further tries
      return { attempt: { parsed: {} }, check: { ok: false, issues: ["took too long"] }, usable: false };
    }
    if (attempt.parsed && textType && textType.visual && attempt.parsed.visual) attempt.parsed.visual = normalizeVisual(attempt.parsed.visual);
    if (attempt.parsed && Array.isArray(attempt.parsed.questions)) attempt.parsed.questions = QT.normalizeQuestions(attempt.parsed.questions, tpl, rng, tier);
    const check = validatePassage(attempt.parsed, { tier, template: tpl, textType, country, gradeLabel, strictLevel });
    // Passing the usual checks, even if it is easier than we would like.
    const usable = check.ok || (!!strictLevel && validatePassage(attempt.parsed, { tier, template: tpl, textType, country, gradeLabel }).ok);
    if (opts.log) opts.log.push({ ms: lastDuration, ok: check.ok, usable, issues: check.issues });
    return { attempt, check, usable };
  };
  const fkOf = (x) => readability(String(x.attempt.parsed.passage || "")).fk;

  const first = await attemptWith(prompt, template, true);
  if (first.check.ok) return first.attempt;
  console.warn("Passage validation failed on attempt 1:", first.check.issues);

  // No time to rewrite: a sound passage that is only easier than we would like is served as it is.
  if (first.usable && !timeForAnother()) return first.attempt;

  const r = timeForAnother() ? await attemptWith(prompt + correctiveAddendum(first.check.issues), template, true) : first;
  if (r.check.ok) return r.attempt;
  console.warn("Passage validation failed on attempt 2:", r.check.issues);
  // Neither reached the level we aim for: serve the harder of those that are otherwise sound.
  const usable = [first, r].filter((x) => x.usable).sort((a, b) => a.check.issues.length - b.check.issues.length || fkOf(b) - fkOf(a));
  if (usable.length) return usable[0].attempt;

  const lastIssues = r.check.issues;
  if (fallbackPrompt && timeForAnother()) {
    const plain = await attemptWith(fallbackPrompt, fallbackTemplate);
    if (plain.check.ok) { plain.attempt.parsed.questionStyles = fallbackTemplate; return plain.attempt; }
    console.warn("Passage validation failed on the plain fallback:", plain.check.issues);
  }

  const err = new Error("We couldn't generate a reading passage right now. Please try again.");
  err.statusCode = 502;
  // Which checks failed - sent to Sentry alongside the error (never shown to
  // the student) so a bad-passage report says WHY, not just "it failed".
  err.checkIssues = lastIssues;
  throw err;
}

module.exports = async function handler(req, res) {
  try {
    if (req.method !== "POST") {
      res.setHeader("Allow", "POST");
      return res.status(405).json({ error: "Method not allowed." });
    }

    const user = await requireUser(req);
    forCustomer(user.id); // AI calls made for this request count towards this account
    const supabase = getSupabaseAdmin();

    // Separate from the monthly cap check below - see the matching comment
    // in api/writing-prompt.js. Shared bucket across both generation
    // endpoints and api/submit.js since all three trigger real OpenAI cost.
    await checkRateLimit(supabase, user.id, "ai_generate");

    const usage = await getMonthlyUsage(supabase, user.id);
    if (usage.used >= usage.cap) {
      return res.status(402).json({ error: "Free monthly submission limit reached.", usage });
    }

    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
    // Finishing a passage already paid for: before the usage cap, which it must never run into.
    if (body.finish) return await finishQuestions(res, supabase, user.id, String(body.submissionId || ""));
    const { tier, country, gradeLabel, interest, childId } = body;
    if (!VALID_TIERS.includes(tier)) return res.status(400).json({ error: `Invalid tier: ${tier}` });
    if (!country || !gradeLabel) return res.status(400).json({ error: "country and gradeLabel are required." });
    if (!childId) return res.status(400).json({ error: "childId is required." });

    // A household can have more than one learner now (see
    // api/child-profile.js) - this must be the specific child the request
    // is for, not just "the" child, and ownership must be verified rather
    // than trusted from the client.
    const { data: childProfile, error: childErr } = await supabase
      .from("child_profiles").select("id").eq("id", childId).eq("profile_id", user.id).maybeSingle();
    if (childErr) throw childErr;
    if (!childProfile) return res.status(404).json({ error: "Learner not found for this account." });

    // Same rule as api/writing-prompt.js: learners above the plan's limit
    // keep their work but can't start new passages.
    await assertLearnerCanStartWork(supabase, user.id, childProfile.id, usage.capabilities);

    // Reserve the slot with a placeholder row BEFORE calling the AI, then
    // re-check the cap - see the matching comment in api/writing-prompt.js
    // for why: the plain check-then-insert above has a real race between
    // two concurrent requests that a live test actually reproduced (both
    // read "under cap" and both got billed). This shrinks that window and
    // avoids charging for a generation that turns out to lose the race.
    const { data: reserved, error: reserveErr } = await supabase
      .from("submissions")
      .insert({ profile_id: user.id, child_id: childProfile.id, kind: "reading", tier, country, grade_label: gradeLabel, interest, content: {} })
      .select("id")
      .single();
    if (reserveErr) throw reserveErr;

    const recheck = await getMonthlyUsage(supabase, user.id);
    if (recheck.used > recheck.cap) {
      await supabase.from("submissions").delete().eq("id", reserved.id);
      return res.status(402).json({ error: "Free monthly submission limit reached.", usage: { ...recheck, used: recheck.used - 1 } });
    }

    // If generation fails from here, the reserved row must not be left
    // behind - it would silently sit there as a permanent, uncorrectable
    // usage charge for a passage the student never actually received.
    let parsed;
    try {
      // Premium learners from Year 3 or so also get one short written answer, marked by the AI after submitting.
      const withShort = !!(usage.capabilities && usage.capabilities.deepFeedback) && !!QT.SHORT_MARKS[tier];
      // What the learner chose to practise: a kind of text and/or a skill (checked against fixed lists).
      const focus = readingFocusFor({ tier, country, gradeLabel, capabilities: usage.capabilities }, body.focus);
      // An exam-style passage is a kind of text that exam really sets (never a poem for a prose paper).
      const examTypes = focus.exam ? examTextTypes(tier, focus.exam.name) : null;
      const textType = focus.textType || (examTypes ? examTypes[Math.floor(Math.random() * examTypes.length)] : QT.pickTextType(tier));
      const topic = readingTopic(tier);
      const baseTemplate = QT.pickTemplate(tier, Math.random, textType);
      const template = withShort ? [...baseTemplate, "short"] : baseTemplate;
      const strict = !!(usage.capabilities && usage.capabilities.strictStandard);
      const llmPrompt = buildReadingPassagePrompt({ tier, country, gradeLabel, textType, template, skill: focus.skill || undefined, strict, exam: focus.exam || undefined, topic });
      // If the styled plan keeps failing, fall back to plain multiple choice, keeping the written answer for Premium.
      const fallbackTemplate = withShort ? [...QT.MC_FOUR, "short"] : QT.MC_FOUR;
      const fallbackPrompt = buildReadingPassagePrompt({ tier, country, gradeLabel, textType, template: fallbackTemplate, skill: focus.skill || undefined, strict, exam: focus.exam || undefined, topic });
      ({ parsed } = await generateAndValidate(llmPrompt, tier, { template, textType, fallbackPrompt, fallbackTemplate, country, gradeLabel }));
      // A poem keeps its line breaks; prose is regrouped into paragraphs if the model sent one block.
      parsed.passage = (textType.lines || textType.two) ? String(parsed.passage).replace(/\r\n/g, "\n").trim() : paragraphise(parsed.passage);
      parsed.textType = textType.name;
      if (isHardLevel(levelFor(country, gradeLabel, tier)) && sharpenable(parsed).length) parsed.sharpenPending = true;
      if (focus.skill) parsed.focusSkill = focus.skill.key;
      if (focus.exam) parsed.examStyle = focus.exam.name;
      if (textType.visual) parsed.visual = parsed.visual; // checked and tidied in generateAndValidate
      parsed.questionStyles = parsed.questionStyles || template;
    } catch (genErr) {
      await supabase.from("submissions").delete().eq("id", reserved.id);
      throw genErr;
    }

    const { error: updateErr } = await supabase
      .from("submissions")
      .update({ content: { generatedPassage: parsed }, total_questions: QT.autoTotal(parsed.questions) })
      .eq("id", reserved.id);
    if (updateErr) throw updateErr;

    const updatedUsage = await getMonthlyUsage(supabase, user.id);
    return res.status(200).json({
      submissionId: reserved.id,
      title: parsed.title,
      skill: parsed.skill,
      passage: parsed.passage,
      // Strip the answer key before it ever reaches the browser — grading
      // happens server-side in api/submit.js against the stored row.
      questions: parsed.questions.map(QT.publicQuestion),
      textType: parsed.textType,
      examStyle: parsed.examStyle || null,
      visual: parsed.visual || null,
      // The app shows the passage now and asks for the finished questions next. An older open page ignores this and
      // answers the questions above, which are what is stored until that second request.
      finishing: !!parsed.sharpenPending,
      usage: updatedUsage,
    });
  } catch (err) {
    await sendError(res, err);
  }
};
module.exports.generateAndValidate = generateAndValidate;

// For the admin content check: the same work as a paid learner's request, with each attempt's time and problems.
module.exports.timeFullPassage = async function ({ tier, country, gradeLabel, type } = {}) {
  if (!VALID_TIERS.includes(tier)) return { error: "Unknown tier." };
  const textType = (QT.TEXT_TYPES[tier] || []).find((t) => t.name === type) || QT.pickTextType(tier);
  const template = [...QT.pickTemplate(tier, Math.random, textType), ...(QT.SHORT_MARKS[tier] ? ["short"] : [])];
  const args = { tier, country, gradeLabel, textType, strict: true, topic: readingTopic(tier) };
  const log = [];
  const startedAt = Date.now();
  let error = null;
  try {
    await generateAndValidate(buildReadingPassagePrompt({ ...args, template }), tier, { template, textType, fallbackPrompt: buildReadingPassagePrompt({ ...args, template: [...QT.MC_FOUR, "short"] }), fallbackTemplate: [...QT.MC_FOUR, "short"], country, gradeLabel, log });
  } catch (e) { error = e.message; }
  return { textType: textType.name, ms: Date.now() - startedAt, attempts: log, error };
};
