const crypto = require("node:crypto");
const { getSupabaseAdmin } = require("./_lib/supabaseAdmin");
const { requireUser, sendError } = require("./_lib/auth");
const { sendEmail, REPLY_TO } = require("./_lib/emailSend");
const { runFreeEmailJob } = require("./_lib/emailJob");
const { buildEmail, SITE } = require("./_lib/emailTemplate");
const { buildAnyEmail, ALL_EMAIL_KEYS, sampleContext } = require("./_lib/emailAny");

// One function for everything email- and feedback-related, because the host
// caps a project at 12 serverless functions (api/account.js is merged
// for the same reason). The action is chosen with ?action=:
//   cron         GET   the daily Free-plan email run (called by Vercel Cron)
//   test         GET   send one copy of every Free email to an admin address
//   unsubscribe  POST  stop (or, with resubscribe:true, restart) lifecycle emails
//   feedback     POST  save what a customer tells us: the product backlog
//   rating       POST  a thumbs up/down on a piece of feedback (was api/commit.js)
//   qa           GET   the weekly marking-quality check (called by Vercel Cron)
//   qaContent    GET   admin only: one generated passage or prompt for a chosen country and year, to judge by eye
//   ga           GET   Google Analytics numbers for the dashboard (admin or cron secret)
//   gsc          GET   Google Search Console numbers: the searches that bring people in (admin or cron secret)
//   stats        GET   delivery, open and click numbers per email subject (admin or cron secret)
//   event        POST  record one thing a signed-in person did in the app (usage_events)
//   activity     GET   the owner's activity report: events, users and the latest pieces (owner only)
//   learner      GET   one learner's parent Dashboard as the parent sees it (owner only)
//   feedbackInbox  GET   all customer feedback with who sent it and the piece it was about (owner only)
//   feedbackUpdate POST  set a feedback item's status, priority or notes (owner only)

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CATEGORIES = ["bug", "idea", "praise", "question", "other"];

// A body is normally JSON, but an inbox's one-click unsubscribe posts a plain
// form string; anything unreadable is treated as empty rather than an error.
function parseBody(req) {
  if (typeof req.body === "string") {
    try { return JSON.parse(req.body || "{}"); } catch (e) { return {}; }
  }
  return req.body || {};
}
function httpError(status, message) {
  const err = new Error(message);
  err.statusCode = status;
  return err;
}
function clientIp(req) {
  const fwd = String((req.headers && req.headers["x-forwarded-for"]) || "");
  return fwd.split(",")[0].trim() || "unknown";
}
function hashIp(ip) {
  return crypto.createHash("sha256").update(`${process.env.EMAIL_HASH_SALT || "literacylab"}:${ip}`).digest("hex").slice(0, 32);
}

// ------------------------------------------------------------------ cron
async function handleCron(req, res) {
  if (req.method !== "GET" && req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method not allowed." });
  }
  const secret = process.env.CRON_SECRET;
  if (!secret) return res.status(500).json({ error: "CRON_SECRET is not set." });
  if ((req.headers && req.headers.authorization) !== `Bearer ${secret}`) return res.status(401).json({ error: "Unauthorized." });

  // Real sending needs every one of these; anything missing means a dry run.
  const missing = ["RESEND_API_KEY", "EMAIL_POSTAL_ADDRESS"].filter((k) => !process.env[k]);
  const live = process.env.EMAIL_LIVE === "true" && missing.length === 0 && !(req.query && req.query.dry === "1");
  // Admin addresses are never emailed. EMAIL_SKIP is a second list of addresses to
  // leave out (test accounts, anyone who asked not to be emailed) that does NOT
  // carry admin powers, unlike ADMIN_EMAILS.
  const adminEmails = [process.env.ADMIN_EMAILS || "", process.env.EMAIL_SKIP || ""].join(",").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);

  const summary = await runFreeEmailJob({
    supabase: getSupabaseAdmin(),
    send: sendEmail,
    address: process.env.EMAIL_POSTAL_ADDRESS || "",
    dryRun: !live,
    maxPerRun: Number(process.env.EMAIL_MAX_PER_RUN) || 80,
    pauseMs: 550,
    budgetMs: 45000, // the function may run for 60 s; stop sending well before that
    adminEmails,
  });
  const report = { mode: live ? "live" : "dry-run", missingSettings: missing, emailLiveFlag: process.env.EMAIL_LIVE === "true", ...summary };
  // Also keep the day's Analytics and Search Console numbers for the dashboard (a second cron job is not available).
  // Never lets a Google hiccup affect the email run.
  try {
    const { fetchSummary } = require("./_lib/gaReport");
    const { fetchSearchSummary, DEFAULT_SITE } = require("./_lib/gscReport");
    report.metrics = await require("./_lib/metricsCache").refreshMetricsCache({ supabase: getSupabaseAdmin(), fetchSummary, fetchSearchSummary, defaultSite: DEFAULT_SITE });
  } catch (err) {
    report.metrics = { error: String((err && err.message) || err) };
  }
  // Same daily run: compare Stripe with the database and email the owner only if they disagree (a good day sends nothing).
  try {
    report.billing = await require("./_lib/stripeReconcile").runDailyBillingAlert({
      stripe: require("./_lib/stripe").getStripe(),
      supabase: getSupabaseAdmin(),
      send: (m) => sendEmail({ ...m, noOwnerBcc: true }),
      owner: process.env.ACTIVITY_OWNER_EMAIL || require("./_lib/activity").DEFAULT_OWNER_EMAIL,
    });
  } catch (err) {
    report.billing = { checked: false, error: String((err && err.message) || err) };
  }
  // In the deployment logs too, so a dry run can be checked without calling the endpoint.
  console.log("free-email-run", JSON.stringify(report));
  return res.status(200).json(report);
}

// ------------------------------------------------------------------ weekly marking-quality check
// Runs a fixed set of sample pieces through the real prompt and validator (see
// api/_lib/qaRun.js) and saves one summary row in qa_runs. Called weekly by
// Vercel Cron, which sends the CRON_SECRET; ?save=0 runs it without saving.
async function handleQa(req, res) {
  if (req.method !== "GET" && req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method not allowed." });
  }
  const secret = process.env.CRON_SECRET;
  const bearer = (req.headers && req.headers.authorization) || "";
  // Vercel Cron sends the secret. A signed-in ADMIN (ADMIN_EMAILS) may also run it by hand, and so may the owner
  // from the /admin page, so the owner can run it without ever handling the secret.
  let allowed = Boolean(secret) && bearer === `Bearer ${secret}`;
  if (!allowed && bearer.startsWith("Bearer ")) {
    try {
      const user = await require("./_lib/auth").requireUser(req);
      const admins = (process.env.ADMIN_EMAILS || "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
      allowed = admins.includes(String(user.email || "").toLowerCase()) || require("./_lib/activity").isOwner(user);
    } catch (e) { allowed = false; }
  }
  if (!allowed && !secret) return res.status(500).json({ error: "CRON_SECRET is not set." });
  if (!allowed) return res.status(401).json({ error: "Unauthorized." });

  // POST { remark: submissionId, plan }: mark one saved piece again with today's marking and return it. Nothing is stored.
  const posted = req.method === "POST" ? ((typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body) || {}) : {};
  if (posted.remark) {
    const { data: row, error } = await getSupabaseAdmin().from("submissions").select("tier, country, grade_label, interest, content").eq("id", String(posted.remark)).eq("kind", "writing").single();
    if (error || !row || !row.content || !row.content.text || !row.content.generatedPrompt) return res.status(404).json({ error: "No written piece with that id." });
    const planCaps = require("./_lib/plans").capabilitiesFor(posted.plan || "premium");
    const started = Date.now();
    const out = await require("./submit").markWriting({ row, text: row.content.text, planCaps });
    return res.status(200).json({ ms: Date.now() - started, timings: out.timings, redos: out.redos, feedback: out.parsed });
  }

  const { runQa } = require("./_lib/qaRun");
  const { generateFeedbackJSON } = require("./_lib/openai");
  // ?models=1 lists the models this key can use. ?model=<id> runs the same check on another
  // model (and, like ?save=0, nothing is changed in production), to compare quality and cost.
  if (req.query && req.query.models === "1") return res.status(200).json({ models: await require("./_lib/openai").listModels() });
  const model = req.query && /^[a-z0-9][a-z0-9.\-]{2,40}$/.test(String(req.query.model || "")) ? String(req.query.model) : undefined;
  const summary = await runQa({ generate: (prompt, o = {}) => generateFeedbackJSON(prompt, { model, maxTokens: o.maxTokens || 3800 }) });
  if (model) summary.model = model;
  // ?full=1 (with ?save=0) also returns each sample's feedback so two models can be read side by side.
  const wantFull = Boolean(req.query && req.query.full === "1" && req.query.save === "0");
  if (!wantFull) summary.results.forEach((r) => { delete r.feedback; });
  let saved = false;
  if (!(req.query && req.query.save === "0") && !model) {
    const { error } = await getSupabaseAdmin().from("qa_runs").insert({ passed: summary.passed, total: summary.total, summary });
    if (error) console.error("Saving the quality run failed:", error.message);
    else saved = true;
  }
  console.log("qa-run", JSON.stringify({ passed: summary.passed, delivered: summary.delivered, total: summary.total, avgMs: summary.avgMs, saved }));
  return res.status(200).json({ saved, passedFirstTry: summary.passed, delivered: summary.delivered, total: summary.total, passRate: summary.passRate, deliveredRate: summary.deliveredRate, timedOut: summary.timedOut, avgAttempts: summary.avgAttempts, avgMs: summary.avgMs, results: summary.results.map((r) => ({ name: r.name, firstTry: r.firstTry, outcome: r.outcome, attempts: r.attempts, ms: r.ms, issues: r.issues, ...(wantFull ? { feedback: r.feedback } : {}) })) });
}

// ------------------------------------------------------------------ content spot-check
// Generates one reading passage or writing prompt for a chosen country and year through the real prompt, model and
// validator, so a person can judge whether it suits that country and year. Admin only; nothing is stored.
//   ?action=qaContent&plan=1                                   the fixed list of samples
//   ?action=qaContent&i=<n>[&exam=0]                           run sample n of that list
async function handleQaContent(req, res) {
  let allowed = false;
  const bearer = (req.headers && req.headers.authorization) || "";
  if (bearer.startsWith("Bearer ")) {
    try {
      const user = await require("./_lib/auth").requireUser(req);
      const admins = (process.env.ADMIN_EMAILS || "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
      allowed = admins.includes(String(user.email || "").toLowerCase()) || require("./_lib/activity").isOwner(user);
    } catch (e) { allowed = false; }
  }
  if (!allowed) return res.status(401).json({ error: "Unauthorized." });
  const QC = require("./_lib/qaContent");
  // POST { passage, visual, questions, model, withText }: mark an already generated set with another model, to compare difficulty.
  if (req.method === "POST") {
    const body = (typeof req.body === "string" ? JSON.parse(req.body) : req.body) || {};
    const ask = require("./_lib/openai").generateFeedbackJSON;
    const generate = (prompt, o = {}) => ask(prompt, { maxTokens: o.maxTokens, model: body.model, effort: body.effort });
    // { full: { tier, country, gradeLabel, type } }: the paid-plan passage as a learner gets it, timed, saving nothing.
    if (body.full) return res.status(200).json(await require("./reading-passage").timeFullPassage(body.full));
    // { sample: { country, grade }, extra, effort }: one prose passage with a trial instruction added, to tune the level.
    if (body.sample) {
      const picked = QC.readingSample(body.sample.country, body.sample.grade);
      if (!picked) return res.status(400).json({ error: "Unknown country or grade." });
      const t0 = Date.now();
      const out = await QC.runSample({ ...picked, prose: true, extra: String(body.extra || ""), generate: (prompt, o = {}) => generate(prompt, { maxTokens: o.maxTokens || 3800 }) });
      return res.status(200).json({ ...out, ms: Date.now() - t0 });
    }
    if (body.sharpen) {
      const set = { passage: String(body.passage || ""), visual: body.visual, questions: body.questions };
      const t0 = Date.now();
      await require("./_lib/sharpen").sharpenQuestions(set, generate);
      return res.status(200).json({ questions: set.questions, ms: Date.now() - t0 });
    }
    return res.status(200).json(await QC.solve({ passage: String(body.passage || ""), visual: body.visual, questions: body.questions, withText: !!body.withText, generate }));
  }
  const plan = QC.samplePlan();
  if (req.query && req.query.plan === "1") return res.status(200).json({ count: plan.length, plan });
  // &country=..&grade=.. measures any year's reading passage, not just the fixed list.
  let s = null;
  const { country, grade } = req.query || {};
  if (country || grade) {
    s = QC.readingSample(country, grade);
    if (!s) return res.status(400).json({ error: "Unknown country or grade." });
  }
  const i = Number(req.query && req.query.i);
  if (!s && (!Number.isInteger(i) || i < 0 || i >= plan.length)) return res.status(400).json({ error: "i is out of range." });
  const { generateFeedbackJSON } = require("./_lib/openai");
  s = s || plan[i];
  const result = await QC.runSample({ ...s, measure: req.query && req.query.measure === "1", sharpen: req.query && req.query.sharpen === "1", generate: (prompt, o = {}) => generateFeedbackJSON(prompt, { maxTokens: o.maxTokens || 3800 }) });
  return res.status(200).json({ i, ...result });
}

// ------------------------------------------------------------------ Google Analytics numbers
// The site's visitors, sessions, sources and pages from Google Analytics, for the owner's dashboard.
// Closed to everyone but the cron secret or a signed-in admin. Needs GA_SERVICE_ACCOUNT_JSON (a read-only
// service account's key) and GA_PROPERTY_ID; without them it says how to switch it on.
// The cron secret, or a signed-in admin. Used by the read-only numbers for the dashboard (ga, gsc).
async function isCronOrAdmin(req) {
  const secret = process.env.CRON_SECRET;
  const bearer = (req.headers && req.headers.authorization) || "";
  let allowed = Boolean(secret) && bearer === `Bearer ${secret}`;
  if (!allowed && bearer.startsWith("Bearer ")) {
    try {
      const user = await requireUser(req);
      const admins = (process.env.ADMIN_EMAILS || "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
      allowed = admins.includes(String(user.email || "").toLowerCase());
    } catch (e) { allowed = false; }
  }
  return allowed;
}

// Search Console numbers for the dashboard: the searches that bring people to the site. Same account and key as the
// Analytics feed; the account also needs to be a user on the Search Console property.
async function handleGsc(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed." });
  }
  if (!(await isCronOrAdmin(req))) return res.status(401).json({ error: "Unauthorized." });
  if (!process.env.GA_SERVICE_ACCOUNT_JSON) {
    return res.status(200).json({ available: false, reason: "Add GA_SERVICE_ACCOUNT_JSON (the read-only service account key) in Vercel to see Search Console numbers here." });
  }
  const { fetchSearchSummary, DEFAULT_SITE } = require("./_lib/gscReport");
  try {
    const summary = await fetchSearchSummary({ rawCreds: process.env.GA_SERVICE_ACCOUNT_JSON, siteUrl: process.env.GSC_SITE_URL || DEFAULT_SITE });
    return res.status(200).json({ available: true, ...summary });
  } catch (err) {
    // A setup gap (the account is not yet a user on the property, or the API is off) is explained, not a server error.
    return res.status(200).json({ available: false, reason: String(err && err.message || err) });
  }
}

// The admin Traffic tab: where visitors come from, from Google Analytics (visits, by channel, source, landing page, country,
// device, purchases) and Search Console (searches, pages, countries). Each half reports on its own if it is not set up.
async function handleTraffic(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed." });
  }
  if (!(await isCronOrAdmin(req))) return res.status(401).json({ error: "Unauthorized." });
  const days = [7, 28, 90].includes(Number(req.query && req.query.days)) ? Number(req.query.days) : 28;
  const raw = process.env.GA_SERVICE_ACCOUNT_JSON;
  const half = async (needs, reason, fn) => {
    if (!needs) return { available: false, reason };
    try { return { available: true, ...(await fn()) }; } catch (err) { return { available: false, reason: String((err && err.message) || err) }; }
  };
  const { fetchTraffic } = require("./_lib/gaReport");
  const { fetchSearchTraffic, DEFAULT_SITE } = require("./_lib/gscReport");
  const [ga, gsc] = await Promise.all([
    half(raw && process.env.GA_PROPERTY_ID, "Add GA_SERVICE_ACCOUNT_JSON and GA_PROPERTY_ID in Vercel to see Google Analytics numbers here.", () => fetchTraffic({ rawCreds: raw, propertyId: process.env.GA_PROPERTY_ID, days })),
    half(raw, "Add GA_SERVICE_ACCOUNT_JSON in Vercel to see Search Console numbers here.", () => fetchSearchTraffic({ rawCreds: raw, siteUrl: process.env.GSC_SITE_URL || DEFAULT_SITE, days })),
  ]);
  return res.status(200).json({ days, ga, gsc });
}

async function handleGa(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed." });
  }
  if (!(await isCronOrAdmin(req))) return res.status(401).json({ error: "Unauthorized." });
  if (!process.env.GA_SERVICE_ACCOUNT_JSON || !process.env.GA_PROPERTY_ID) {
    return res.status(200).json({ available: false, reason: "Add GA_SERVICE_ACCOUNT_JSON (the read-only service account key) and GA_PROPERTY_ID in Vercel to see Google Analytics numbers here." });
  }
  const { fetchSummary, fetchEventCounts } = require("./_lib/gaReport");
  if (req.query && req.query.events === "1") {
    const out = await fetchEventCounts({ rawCreds: process.env.GA_SERVICE_ACCOUNT_JSON, propertyId: process.env.GA_PROPERTY_ID });
    return res.status(200).json({ available: true, ...out });
  }
  const summary = await fetchSummary({ rawCreds: process.env.GA_SERVICE_ACCOUNT_JSON, propertyId: process.env.GA_PROPERTY_ID });
  return res.status(200).json({ available: true, ...summary });
}

// ------------------------------------------------------------------ open and click numbers
// What Resend reports for the last 500 emails, grouped by subject, with the subject-line test (emailAb.js)
// pairs lined up. Callable by the cron secret or a signed-in admin, like the quality check.
async function handleStats(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed." });
  }
  const secret = process.env.CRON_SECRET;
  const bearer = (req.headers && req.headers.authorization) || "";
  let allowed = Boolean(secret) && bearer === `Bearer ${secret}`;
  if (!allowed && bearer.startsWith("Bearer ")) {
    try {
      const user = await requireUser(req);
      const admins = (process.env.ADMIN_EMAILS || "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
      allowed = admins.includes(String(user.email || "").toLowerCase());
    } catch (e) { allowed = false; }
  }
  if (!allowed) return res.status(401).json({ error: "Unauthorized." });
  // The sending key is deliberately send-only, so reading needs its own key (RESEND_READ_KEY, full access).
  const readKey = process.env.RESEND_READ_KEY;
  if (!readKey) return res.status(200).json({ available: false, reason: "Add RESEND_READ_KEY (a Resend API key with full access) in Vercel to see open and click numbers. The sending key cannot read them." });

  const { summarise, totals, fetchRecent } = require("./_lib/emailStats");
  const { SUBJECT_B } = require("./_lib/emailAb");
  const rows = summarise(await fetchRecent({ apiKey: readKey, pauseMs: 550 }));
  const none = (s) => ({ subject: s, sent: 0, delivered: 0, opened: 0, clicked: 0, bounced: 0, openRate: null, clickRate: null });
  const find = (s) => rows.find((r) => r.subject === s) || none(s);
  // Each email in the test: A is the original subject, B the alternative.
  const subjectTests = Object.keys(SUBJECT_B).map((k) => ({ email: k, A: find(buildAnyEmail(k, sampleContext(k)).subject), B: find(SUBJECT_B[k]) }));
  return res.status(200).json({ available: true, checkedAt: new Date().toISOString(), totals: totals(rows), bySubject: rows, subjectTests });
}

// ------------------------------------------------------------------ test copies
// Sends one copy of every Free email to an ADMIN address, so the owner can see
// exactly what customers will get in a real inbox, through the real sending
// route. Protected by the cron secret and limited to ADMIN_EMAILS, so it can
// never be used to email anyone else.
async function handleTest(req, res) {
  if (req.method !== "GET" && req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method not allowed." });
  }
  const secret = process.env.CRON_SECRET;
  if (!secret) return res.status(500).json({ error: "CRON_SECRET is not set." });
  if ((req.headers && req.headers.authorization) !== `Bearer ${secret}`) return res.status(401).json({ error: "Unauthorized." });

  const to = String((req.query && req.query.to) || "").trim().toLowerCase();
  const adminEmails = (process.env.ADMIN_EMAILS || "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  if (!to || !adminEmails.includes(to)) return res.status(403).json({ error: "Test emails can only be sent to an admin address." });
  const missing = ["RESEND_API_KEY", "EMAIL_POSTAL_ADDRESS"].filter((k) => !process.env[k]);
  if (missing.length) return res.status(400).json({ error: "Missing settings.", missingSettings: missing });

  // Use this admin's own token when they have an account, so the unsubscribe
  // and feedback links in the test copies really work.
  const supabase = getSupabaseAdmin();
  let token = "00000000-0000-0000-0000-000000000000";
  const { data: profile } = await supabase.from("profiles").select("id").eq("email", to).maybeSingle();
  if (profile) {
    await supabase.from("email_preferences").upsert({ profile_id: profile.id }, { onConflict: "profile_id", ignoreDuplicates: true });
    const { data: pref } = await supabase.from("email_preferences").select("unsubscribe_token").eq("profile_id", profile.id).maybeSingle();
    if (pref && pref.unsubscribe_token) token = pref.unsubscribe_token;
  }

  const pauseMs = process.env.EMAIL_TEST_PAUSE_MS === undefined ? 550 : Number(process.env.EMAIL_TEST_PAUSE_MS);
  const sent = [];
  for (let i = 0; i < ALL_EMAIL_KEYS.length; i++) {
    const key = ALL_EMAIL_KEYS[i];
    const e = buildAnyEmail(key, { token, address: process.env.EMAIL_POSTAL_ADDRESS, ...sampleContext(key) });
    const r = await sendEmail({
      to, noOwnerBcc: true, subject: `[TEST ${i + 1}/${ALL_EMAIL_KEYS.length}] ${e.subject}`, html: e.html, text: e.text,
      // Account emails have no unsubscribe link, so no one-click header either.
      oneClickUrl: e.transactional ? undefined : `${SITE}/api/email?action=unsubscribe&t=${token}`,
    });
    sent.push({ email: key, id: r.id });
    await new Promise((resolve) => setTimeout(resolve, pauseMs)); // stay under the sender's rate limit
  }
  return res.status(200).json({ sent });
}

// ------------------------------------------------------------------ unsubscribe
async function handleUnsubscribe(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }
  const body = parseBody(req);
  const token = String((req.query && req.query.t) || body.token || "");
  if (!UUID.test(token)) return res.status(400).json({ error: "This link isn't valid." });

  const supabase = getSupabaseAdmin();
  const optOut = body.resubscribe !== true;
  const { data, error } = await supabase
    .from("email_preferences")
    .update({ marketing_opt_out: optOut, unsubscribed_at: optOut ? new Date().toISOString() : null })
    .eq("unsubscribe_token", token)
    .select("profile_id");
  if (error) throw error;
  if (!data || data.length === 0) return res.status(404).json({ error: "This link isn't valid." });
  return res.status(200).json({ ok: true, unsubscribed: optOut });
}

// ------------------------------------------------------------------ feedback
async function handleFeedback(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }
  const body = parseBody(req);
  const message = typeof body.message === "string" ? body.message.trim() : "";
  const rating = body.rating === "up" || body.rating === "down" ? body.rating : null;
  const category = CATEGORIES.includes(body.category) ? body.category : "other";
  if (message.length > 2000) return res.status(400).json({ error: "Please keep feedback under 2000 characters." });
  if (!message && !rating) return res.status(400).json({ error: "Please add a rating or a message." });
  const fromApp = body.source === "app";
  const emailKey = typeof body.emailKey === "string" ? body.emailKey.slice(0, 60) : null;
  const contactOk = body.contactOk === true;

  const supabase = getSupabaseAdmin();

  // Feedback sent from inside the app (the dashboard's "Send us feedback" card) comes from a signed-in parent, so it is
  // attached to their account. If the sign-in turns out not to be valid it is simply treated as anonymous feedback.
  let appUser = null;
  if (fromApp && req.headers && req.headers.authorization) {
    try { appUser = await requireUser(req); } catch (e) { appUser = null; }
  }

  // Attribute to a parent only when the link carried a valid token (or they are signed in); anyone
  // else can still leave feedback, anonymously.
  let profileId = appUser ? appUser.id : null;
  if (!profileId && typeof body.token === "string" && UUID.test(body.token)) {
    const { data } = await supabase.from("email_preferences").select("profile_id").eq("unsubscribe_token", body.token).maybeSingle();
    if (data) profileId = data.profile_id;
  }

  // Basic abuse limit for a form that needs no login: 5 an hour per address.
  const ipHash = hashIp(clientIp(req));
  const since = new Date(Date.now() - 3600000).toISOString();
  const { count, error: cErr } = await supabase
    .from("feedback").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("created_at", since);
  if (cErr) throw cErr;
  if ((count || 0) >= 5) return res.status(429).json({ error: "Thanks, we've got plenty from you for now. Please try again later." });

  const { error } = await supabase.from("feedback").insert({
    profile_id: profileId, source: appUser ? "app" : "email", email_key: appUser ? (emailKey || "app-dashboard") : emailKey, rating, category,
    message: message || null, contact_ok: contactOk, ip_hash: ipHash,
  });
  if (error) throw error;

  // A copy to the owner, so feedback is seen the day it arrives. Never allowed
  // to fail the request: the row above is what matters.
  try {
    if (process.env.RESEND_API_KEY) {
      let customerEmail = null;
      if (contactOk && profileId) {
        const { data } = await supabase.from("profiles").select("email").eq("id", profileId).maybeSingle();
        customerEmail = data && data.email;
      }
      const note = buildEmail({
        subject: `New feedback: ${category}${rating ? ` (${rating === "up" ? "thumbs up" : "thumbs down"})` : ""}`,
        preheader: message ? message.slice(0, 90) : "A customer left a rating.",
        heading: "New customer feedback",
        paragraphs: [
          `Type: ${category}`,
          `Rating: ${rating || "none"}`,
          appUser ? "From: the feedback card on the parent dashboard (signed in)" : `From email: ${emailKey || "not from an email"}`,
          `Message: ${message || "(none)"}`,
          customerEmail ? `The customer is happy to be contacted: ${customerEmail}. Reply to this email to reach them.` : "No permission to contact this customer.",
        ],
        reason: "An internal copy of feedback left on the LiteracyLab AI feedback page. It is also saved in the feedback table.",
      });
      await sendEmail({ to: REPLY_TO, subject: note.subject, html: note.html, text: note.text, replyTo: customerEmail || undefined });
    }
  } catch (err) {
    console.error("Feedback copy failed:", err.message);
  }
  return res.status(200).json({ ok: true });
}

// ------------------------------------------------------------------ rating (thumbs on a piece of feedback)
// Logs a thumbs up/down rating (plus optional comment) against a specific
// submission. Kept separate from submissions so ratings can be queried on
// their own without touching the feedback payload itself.
async function handleRating(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }
  const user = await requireUser(req);
  const supabase = getSupabaseAdmin();
  const body = parseBody(req);
  const { submissionId, helpfulRating, feedbackText, mistake } = body;

  if (!submissionId) return res.status(400).json({ error: "submissionId is required." });
  if (helpfulRating && !["up", "down"].includes(helpfulRating)) {
    return res.status(400).json({ error: 'helpfulRating must be "up" or "down".' });
  }
  if (feedbackText != null && (typeof feedbackText !== "string" || feedbackText.length > 1000)) {
    return res.status(400).json({ error: "feedbackText must be a string under 1000 characters." });
  }

  // Confirm the submission actually belongs to this user before attaching a rating to it.
  const { data: submission, error: subErr } = await supabase
    .from("submissions").select("id, kind").eq("id", submissionId).eq("profile_id", user.id).single();
  if (subErr || !submission) return res.status(404).json({ error: "Submission not found." });

  const { data, error } = await supabase
    .from("commitments")
    .insert({ submission_id: submissionId, profile_id: user.id, helpful_rating: helpfulRating || null, feedback_text: feedbackText || null })
    .select("*").single();
  if (error) throw error;

  // A worded comment (or any thumbs-down) is also a piece of product feedback, so
  // it goes into the same backlog table as the email feedback page, where it is
  // triaged and shows up in the owner's Backlog. Never allowed to fail the
  // rating itself: the commitment row above is what the app relies on.
  const text = typeof feedbackText === "string" ? feedbackText.trim() : "";
  // A "report a mistake" is filed as a bug and names its submission, so the feedback
  // being complained about can be found and read.
  if (text || helpfulRating === "down" || mistake === true) {
    try {
      const reportedMistake = mistake === true;
      const message = reportedMistake ? `MISTAKE REPORT: ${text}${text ? " " : ""}[submission ${submissionId}]` : (text || null);
      const { error: fbErr } = await supabase.from("feedback").insert({
        profile_id: user.id, source: "app", email_key: `app-${submission.kind === "reading" ? "reading" : "writing"}`,
        rating: helpfulRating || (reportedMistake ? "down" : null), category: reportedMistake ? "bug" : "other", message, contact_ok: false,
      });
      if (fbErr) console.error("Saving in-app feedback to the backlog failed:", fbErr.message);
    } catch (err) {
      console.error("Saving in-app feedback to the backlog failed:", err.message);
    }
  }

  return res.status(200).json({ commitment: data });
}

// ------------------------------------------------------------------ usage events
// What a signed-in person does in the app (opened a page, made a prompt, started the quiz...), one small row each.
// Names and values are whitelisted in _lib/activity.js; no writing or personal text is ever stored here.
// It must never get in the app's way, so a bad or over-eager request is quietly dropped, not an error.
async function handleEvent(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }
  const user = await requireUser(req);
  const { cleanEvent, MAX_EVENTS_PER_MINUTE } = require("./_lib/activity");
  const body = parseBody(req);
  const ev = cleanEvent(body);
  if (!ev) return res.status(204).end();
  const supabase = getSupabaseAdmin();
  const minuteAgo = new Date(Date.now() - 60000).toISOString();
  const { count } = await supabase.from("usage_events").select("id", { count: "exact", head: true }).eq("profile_id", user.id).gte("created_at", minuteAgo);
  if ((count || 0) >= MAX_EVENTS_PER_MINUTE) return res.status(204).end();
  const childId = UUID.test(String(body.childId || "")) ? String(body.childId) : null;
  const { error } = await supabase.from("usage_events").insert({ profile_id: user.id, child_id: childId, name: ev.name, props: ev.props });
  if (error) console.error("Saving a usage event failed:", error.message);
  if (ev.name === "app_open") await noteCountry(supabase, user.id, req);
  return res.status(204).end();
}

// The country an account first connected from, kept once. Vercel works it out from the connection; only the two-letter
// code is saved, never the network address. Like the events themselves, a failure here is never the app's problem.
async function noteCountry(supabase, userId, req) {
  const cc = String((req.headers && req.headers["x-vercel-ip-country"]) || "").toUpperCase();
  if (!/^[A-Z]{2}$/.test(cc) || cc === "XX") return;
  const { data, error } = await supabase.from("usage_events").select("id").eq("profile_id", userId).eq("name", "joined_from").limit(1);
  if (error || (data && data.length)) return;
  const saved = await supabase.from("usage_events").insert({ profile_id: userId, child_id: null, name: "joined_from", props: { cc } });
  if (saved.error) console.error("Saving the sign-up country failed:", saved.error.message);
}

// ------------------------------------------------------------------ the owner's activity report
// Who did what lately: usage events plus the latest pieces with the prompt given, what was written and the
// feedback returned; shown at /admin.
// Owner only: children's writing is visible here, so this is deliberately narrower than ADMIN_EMAILS (which may list
// other helpers) and does not accept the cron secret. One confirmed, signed-in address and nobody else.
async function requireOwner(req, res, method) {
  if (req.method !== method) {
    res.setHeader("Allow", method);
    res.status(405).json({ error: "Method not allowed." });
    return false;
  }
  let user = null;
  try { user = await requireUser(req); } catch (e) { user = null; }
  if (!require("./_lib/activity").isOwner(user)) {
    res.status(401).json({ error: "Unauthorized." });
    return false;
  }
  return true;
}

async function handleActivity(req, res) {
  if (!(await requireOwner(req, res, "GET"))) return;
  const { buildActivity } = require("./_lib/activity");
  const supabase = getSupabaseAdmin();
  const days = Math.min(90, Math.max(1, Number(req.query && req.query.days) || 30));
  const limit = Math.min(200, Math.max(1, Number(req.query && req.query.limit) || 60));
  const since = new Date(Date.now() - days * 86400000).toISOString();
  // The database hands back at most 1000 rows a request, so the events are read a page at a time (up to 20 pages). If the
  // window holds more than that the report says so, instead of quietly undercounting.
  const PAGE = 1000, MAX_PAGES = 20;
  const readEvents = async () => {
    const all = [];
    for (let i = 0; i < MAX_PAGES; i++) {
      const { data, error } = await supabase.from("usage_events").select("profile_id, name, props, created_at").gte("created_at", since).order("created_at", { ascending: false }).range(i * PAGE, i * PAGE + PAGE - 1);
      if (error) return { data: all, error, truncated: false };
      all.push(...(data || []));
      if (!data || data.length < PAGE) return { data: all, error: null, truncated: false };
    }
    return { data: all, error: null, truncated: true };
  };
  const { weekOf } = require("./_lib/league");
  const [events, submissions, profiles, children, cancellations, leagueQ, transQ, fromQ] = await Promise.all([
    readEvents(),
    supabase.from("submissions").select("id, profile_id, child_id, kind, tier, country, grade_label, interest, content, feedback, word_count, score, total_questions, model_used, created_at").order("created_at", { ascending: false }).limit(limit),
    supabase.from("profiles").select("id, email, plan, created_at").limit(2000),
    supabase.from("child_profiles").select("id, profile_id, display_name, country").limit(2000),
    // Why people cancelled (saved by the Stripe webhook as feedback rows keyed "cancel:<subscription>")
    supabase.from("feedback").select("profile_id, message, created_at").like("email_key", "cancel:%").order("created_at", { ascending: false }).limit(500),
    // Games and languages are extras: if either read fails the rest of the report still loads.
    supabase.from("vocab_game").select("league:state->league, child_profiles!inner(country, grade_idx)").filter("state->league->>week", "eq", String(weekOf(Date.now()))).limit(3000),
    supabase.from("submissions").select("profile_id, translations:content->translations").not("content->translations", "is", null).limit(3000),
    // Where each account connected from, whatever the window: it is recorded once.
    supabase.from("usage_events").select("profile_id, props, created_at").eq("name", "joined_from").limit(3000),
  ]);
  const failed = [events, submissions, profiles, children, cancellations].find((r) => r.error);
  if (failed) throw new Error(`Activity report query failed: ${failed.error.message}`);
  const leagueRows = leagueQ.error ? [] : (leagueQ.data || []).map((r) => ({ league: r.league, country: r.child_profiles && r.child_profiles.country, grade_idx: r.child_profiles && r.child_profiles.grade_idx }));
  const translationRows = transQ.error ? [] : (transQ.data || []);
  const countryRows = fromQ.error ? [] : (fromQ.data || []);
  const report = buildActivity({ countryRows, events: events.data || [], submissions: submissions.data || [], profiles: profiles.data || [], children: children.data || [], cancellations: cancellations.data || [], leagueRows, translationRows, truncated: events.truncated, days });
  // What each account's AI use cost in the same window. An extra: if it cannot be read, the page says so.
  try {
    const { usageByCustomer, utcDay } = require("./_lib/aiUsage");
    const ai = await usageByCustomer(supabase, utcDay(new Date(since)));
    report.users.forEach((u) => { const t = ai[u.userId]; u.aiCalls = t ? t.calls : 0; u.aiCost = t ? t.cost : 0; });
    report.aiByCustomer = true;
  } catch (e) {
    console.error("Reading per-customer AI usage failed:", e && e.message);
  }
  return res.status(200).json(report);
}

// The homepage try box as the owner sees it: tries served in the last few days, and the accounts that came from it.
async function handleTryStats(req, res) {
  if (!(await requireOwner(req, res, "GET"))) return;
  const { buildTryStats } = require("./_lib/tryIt");
  const supabase = getSupabaseAdmin();
  const days = Math.min(90, Math.max(1, Number(req.query && req.query.days) || 28));
  const since = new Date(Date.now() - days * 86400000).toISOString();
  const [uses, ev] = await Promise.all([
    supabase.from("try_uses").select("day, ip_hash").limit(5000),
    supabase.from("usage_events").select("profile_id, created_at").eq("name", "from_try").gte("created_at", since).order("created_at", { ascending: true }).limit(2000),
  ]);
  if (uses.error) throw uses.error;
  if (ev.error) throw ev.error;
  const ids = [...new Set((ev.data || []).map((e) => e.profile_id).filter(Boolean))];
  let profiles = [], finishedIds = [];
  if (ids.length) {
    const [p, subs] = await Promise.all([
      supabase.from("profiles").select("id, plan").in("id", ids),
      // A piece is finished when it was marked: writing has its text saved, reading has its feedback.
      supabase.from("submissions").select("profile_id, kind, feedback, content").in("profile_id", ids).limit(5000),
    ]);
    if (p.error) throw p.error;
    if (subs.error) throw subs.error;
    profiles = p.data || [];
    finishedIds = [...new Set((subs.data || []).filter((s) => {
      const c = s.content && typeof s.content === "object" ? s.content : {};
      return s.kind === "writing" ? typeof c.text === "string" : Boolean(s.feedback);
    }).map((s) => s.profile_id))];
  }
  return res.status(200).json({ generatedAt: new Date().toISOString(), windowDays: days, ...buildTryStats({ uses: uses.data || [], fromTry: ev.data || [], profiles, finishedIds }) });
}

// One learner's Dashboard as their parent sees it: snapshot, target mastery, progress over time, peer comparison and
// the vocabulary bank, plus which of those their plan locks. Owner only, like the report above.
async function handleLearner(req, res) {
  if (!(await requireOwner(req, res, "GET"))) return;
  const childId = String((req.query && req.query.childId) || "");
  if (!UUID.test(childId)) return res.status(400).json({ error: "childId is required." });
  const supabase = getSupabaseAdmin();
  const { data: child, error: childErr } = await supabase.from("child_profiles").select("*").eq("id", childId).maybeSingle();
  if (childErr) throw childErr;
  if (!child) return res.status(404).json({ error: "Learner not found." });
  const { data: subs, error: subErr } = await supabase
    .from("submissions")
    .select("id, kind, tier, country, grade_label, score, total_questions, word_count, feedback, created_at")
    .eq("child_id", childId)
    .order("created_at", { ascending: false })
    .limit(500);
  if (subErr) throw subErr;
  const submissions = subs || [];
  let cohortRows = [];
  const latest = submissions[0];
  if (latest && latest.grade_label) {
    const { data, error } = await supabase.from("submissions").select("child_id, feedback, kind, score, total_questions").eq("country", latest.country).eq("tier", latest.tier).eq("grade_label", latest.grade_label).limit(5000);
    if (error) throw error;
    cohortRows = data || [];
  }
  const { getMonthlyUsage } = require("./_lib/usage");
  const { readVocabProgress } = require("./_lib/vocabProgress");
  const usage = await getMonthlyUsage(supabase, child.profile_id);
  const vocabProgress = await readVocabProgress(supabase, child.profile_id, childId);
  const { buildLearnerDashboard } = require("./_lib/learnerDashboard");
  const dash = buildLearnerDashboard({ child, submissions, cohortRows, capabilities: usage.capabilities || {}, vocabProgress });
  dash.account = { plan: usage.plan, usedThisMonth: usage.used, monthlyCap: usage.cap };
  try { dash.games = await require("./_lib/learnerGames").readLearnerGames(supabase, child, usage.plan); } catch (e) { dash.games = null; }
  return res.status(200).json(dash);
}

// Owner only, read-only: asks Stripe who is actually subscribed and compares it with profiles.plan, so a missed webhook
// shows up as a difference instead of going unnoticed. It changes nothing on either side.
async function handleBillingCheck(req, res) {
  if (!(await requireOwner(req, res, "GET"))) return;
  const { runBillingCheck } = require("./_lib/stripeReconcile");
  return res.status(200).json(await runBillingCheck({ stripe: require("./_lib/stripe").getStripe(), supabase: getSupabaseAdmin() }));
}

// Every piece of customer feedback with who sent it and, for a mistake report, the piece it was about. Owner only:
// it shows children's writing, like the report above.
async function handleFeedbackInbox(req, res) {
  if (!(await requireOwner(req, res, "GET"))) return;
  const { buildInbox, submissionIdOf } = require("./_lib/feedbackInbox");
  const supabase = getSupabaseAdmin();
  const { data: rows, error } = await supabase
    .from("feedback")
    .select("id, created_at, profile_id, source, email_key, rating, category, message, contact_ok, status, priority, owner_notes")
    .order("created_at", { ascending: false })
    .limit(300);
  if (error) throw new Error(`Feedback query failed: ${error.message}`);
  const profileIds = [...new Set((rows || []).map((r) => r.profile_id).filter(Boolean))];
  const subIds = [...new Set((rows || []).map((r) => submissionIdOf(r.message)).filter(Boolean))];
  const [profiles, children, submissions] = await Promise.all([
    profileIds.length ? supabase.from("profiles").select("id, email, plan").in("id", profileIds) : { data: [] },
    profileIds.length ? supabase.from("child_profiles").select("id, profile_id, display_name").in("profile_id", profileIds) : { data: [] },
    subIds.length ? supabase.from("submissions").select("id, child_id, kind, country, grade_label, interest, content, feedback, score, total_questions, created_at").in("id", subIds) : { data: [] },
  ]);
  const failed = [profiles, children, submissions].find((r) => r.error);
  if (failed) throw new Error(`Feedback lookup failed: ${failed.error.message}`);
  return res.status(200).json(buildInbox({ rows: rows || [], profiles: profiles.data || [], children: children.data || [], submissions: submissions.data || [] }));
}

async function handleFeedbackUpdate(req, res) {
  if (!(await requireOwner(req, res, "POST"))) return;
  const { validateUpdate } = require("./_lib/feedbackInbox");
  const body = parseBody(req);
  if (!UUID.test(String(body.id || ""))) return res.status(400).json({ error: "id is required." });
  const { patch, error: bad } = validateUpdate(body);
  if (bad) return res.status(400).json({ error: bad });
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.from("feedback").update(patch).eq("id", body.id).select("id, status, priority, owner_notes");
  if (error) throw error;
  if (!data || !data.length) return res.status(404).json({ error: "Feedback not found." });
  return res.status(200).json({ ok: true, status: data[0].status, priority: data[0].priority, notes: data[0].owner_notes || "" });
}

module.exports = async function handler(req, res) {
  try {
    const action = String((req.query && req.query.action) || "");
    if (action === "feedbackInbox") return await handleFeedbackInbox(req, res);
    if (action === "feedbackUpdate") return await handleFeedbackUpdate(req, res);
    if (action === "try") return await require("./_lib/tryIt").handleTry(req, res);
    if (action === "event") return await handleEvent(req, res);
    if (action === "activity") return await handleActivity(req, res);
    if (action === "tryStats") return await handleTryStats(req, res);
    if (action === "learner") return await handleLearner(req, res);
    if (action === "billingCheck") return await handleBillingCheck(req, res);
    if (action === "cron") return await handleCron(req, res);
    if (action === "qa") return await handleQa(req, res);
    if (action === "qaContent") return await handleQaContent(req, res);
    if (action === "stats") return await handleStats(req, res);
    if (action === "ga") return await handleGa(req, res);
    if (action === "gsc") return await handleGsc(req, res);
    if (action === "traffic") return await handleTraffic(req, res);
    if (action === "test") return await handleTest(req, res);
    if (action === "unsubscribe") return await handleUnsubscribe(req, res);
    if (action === "feedback") return await handleFeedback(req, res);
    if (action === "rating") return await handleRating(req, res);
    return res.status(400).json({ error: "Unknown action." });
  } catch (err) {
    await sendError(res, err);
  }
};
