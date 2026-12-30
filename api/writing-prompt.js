const { getSupabaseAdmin } = require("./_lib/supabaseAdmin");
const { requireUser, sendError } = require("./_lib/auth");
const { getMonthlyUsage } = require("./_lib/usage");
const { assertLearnerCanStartWork } = require("./_lib/learnerAccess");
const { checkRateLimit } = require("./_lib/rateLimit");
const { generateFeedbackJSON } = require("./_lib/openai");
const { forCustomer } = require("./_lib/aiUsage");
const { buildWritingPromptGenerator, correctiveAddendum } = require("./_lib/prompt");
const { writingFocusFor } = require("./_lib/focus");
const { writingTopic } = require("./_lib/topics");
const { validateWritingPrompt } = require("./_lib/validate");
const { tipForNewPiece } = require("./_lib/lastTime");

const VALID_TIERS = ["early", "elementary", "middle", "high"];

// Generates a brand-new, original writing prompt instead of reusing the one
// fixed prompt per tier, so a returning student never writes to the same
// prompt twice. Mirrors api/reading-passage.js: this is its own AI call, so
// it inserts the submissions row (and consumes this account's monthly
// credit) immediately - one credit per writing attempt, whether or not the
// student ends up submitting a finished piece.
async function generateAndValidate(prompt, tier, country, gradeLabel) {
  let attempt = await generateFeedbackJSON(prompt);
  let check = validateWritingPrompt(attempt.parsed, { tier, country, gradeLabel });
  if (check.ok) return attempt;

  console.warn("Writing prompt validation failed on attempt 1:", check.issues);
  attempt = await generateFeedbackJSON(prompt + correctiveAddendum(check.issues));
  check = validateWritingPrompt(attempt.parsed, { tier, country, gradeLabel });
  if (check.ok) return attempt;

  console.warn("Writing prompt validation failed on attempt 2:", check.issues);
  const err = new Error("We couldn't generate a writing topic right now. Please try again.");
  err.statusCode = 502;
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

    // Separate from the monthly cap check below - this one exists because
    // Pro/admin accounts have no monthly cap at all, but "unlimited
    // submissions" was never meant to mean "unlimited requests per second".
    // Shared bucket with reading-passage.js and submit.js since all three
    // trigger real OpenAI cost.
    await checkRateLimit(supabase, user.id, "ai_generate");

    const usage = await getMonthlyUsage(supabase, user.id);
    if (usage.used >= usage.cap) {
      return res.status(402).json({ error: "Free monthly submission limit reached.", usage });
    }

    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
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

    // After a downgrade an account can hold more learners than its plan
    // covers; the extras keep their work but can't start new prompts.
    await assertLearnerCanStartWork(supabase, user.id, childProfile.id, usage.capabilities);

    // Reserve the slot with a placeholder row BEFORE calling the AI, then
    // re-check the cap. The check above alone has a real race: two requests
    // fired close together (e.g. a double-tap on a slow connection, or a
    // scripted client) can both read "under cap" before either's insert
    // commits, letting a free account slip one generation past its limit -
    // confirmed live by firing two concurrent requests, which produced two
    // separate billed submissions. Reserving first and re-checking after
    // shrinks that window to just the gap between this insert and the
    // recount, and — since it happens before the OpenAI call — an account
    // that does lose the race isn't charged for a generation it never gets.
    const { data: reserved, error: reserveErr } = await supabase
      .from("submissions")
      .insert({ profile_id: user.id, child_id: childProfile.id, kind: "writing", tier, country, grade_label: gradeLabel, interest, content: {} })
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
    // usage charge for a prompt the student never actually received.
    let parsed;
    let quickPiece = false;
    let lastTip = null;
    try {
      // What the learner chose to practise (checked against fixed lists; the exam style is Premium only).
      const focus = writingFocusFor({ tier, country, gradeLabel, capabilities: usage.capabilities }, body.focus);
      quickPiece = focus.quick;
      const llmPrompt = buildWritingPromptGenerator({ tier, country, gradeLabel, genre: focus.genre || undefined, exam: focus.exam || undefined, topic: writingTopic(tier, focus.genre || undefined), quick: focus.quick });
      ({ parsed } = await generateAndValidate(llmPrompt, tier, country, gradeLabel));
      // The kind of piece decides which technique is taught, so a chosen kind is kept whatever the model tagged.
      if (focus.genre) parsed.genre = focus.genre;
      if (focus.exam) parsed.examStyle = focus.exam.name;
    } catch (genErr) {
      await supabase.from("submissions").delete().eq("id", reserved.id);
      throw genErr;
    }

    // The next step from their last piece, as one tip to use while writing this one. Made after the task so it can be
    // left out when it doesn't fit; never fails the request.
    lastTip = await tipForNewPiece({ supabase, userId: user.id, childId: childProfile.id, gradeLabel, task: parsed, generate: generateFeedbackJSON });
    const content = { generatedPrompt: parsed, ...(quickPiece ? { quick: true } : {}), ...(lastTip ? { lastTip } : {}) };

    const { error: updateErr } = await supabase
      .from("submissions")
      .update({ content })
      .eq("id", reserved.id);
    if (updateErr) throw updateErr;

    const updatedUsage = await getMonthlyUsage(supabase, user.id);
    return res.status(200).json({
      submissionId: reserved.id,
      title: parsed.title,
      prompt: parsed.prompt,
      genre: parsed.genre,
      examStyle: parsed.examStyle || null,
      quick: quickPiece,
      lastTip,
      usage: updatedUsage,
    });
  } catch (err) {
    await sendError(res, err);
  }
};
