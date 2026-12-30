// First-party usage events (table usage_events) and the owner's activity report built from them.
// Events say WHAT people did, never what they wrote: a name from the list below and a few short,
// non-personal values. The writing, prompts and feedback themselves already live in `submissions`.

// Anything not on this list is ignored, so a bad client can't fill the table with junk names.
const EVENT_NAMES = [
  "app_open",         // the app loaded for a signed-in person
  "view",             // moved to a page: props.view
  "prompt_generated", // a writing prompt was made: props.kind, tier, interest
  "passage_generated",// a reading passage was made: props.kind, tier, interest
  "generate_failed",  // making a prompt/passage failed: props.kind, tier, status
  "submit_failed",    // marking failed: props.kind, tier, status
  "vocab_cards",      // opened the flashcards
  "vocab_quiz",       // started the vocab quiz
  "vocab_quiz_failed",// the quiz would not load
  "vocab_dash_start", // started a round of Word Dash (the vocabulary game)
  "vocab_dash_round", // finished a round: props.status = stars won (0 to 3)
  "fixit_start",      // started a round of Fix It (the writing game): props.tier
  "fixit_round",      // finished a round of Fix It: props.status = stars won (0 to 3)
  "boss_start",       // opened Boss Battle (fixing the parts of their own piece the feedback flagged): props.tier
  "boss_round",       // finished a Boss Battle: props.status = stars won (0 to 3)
  "feedback_rated",   // thumbs up/down on feedback: props.rating
  "from_try",         // this account was made by someone who used the homepage try box first
];
// The only values an event may carry, each cut to a short string.
const PROP_KEYS = ["view", "kind", "tier", "interest", "status", "rating"];
const MAX_PROP_LEN = 40;
const MAX_EVENTS_PER_MINUTE = 60;

// The one person who may open the activity report. ACTIVITY_OWNER_EMAIL in Vercel overrides the default; the address
// must also be confirmed with Supabase Auth, so nobody can get in by registering it first.
const DEFAULT_OWNER_EMAIL = "kitsune.shoshin@gmail.com";
function isOwner(user) {
  if (!user || !user.email || !user.email_confirmed_at) return false;
  const owner = String(process.env.ACTIVITY_OWNER_EMAIL || DEFAULT_OWNER_EMAIL).trim().toLowerCase();
  return String(user.email).trim().toLowerCase() === owner;
}

function cleanEvent(body) {
  const name = String((body && body.name) || "");
  if (!EVENT_NAMES.includes(name)) return null;
  const props = {};
  const given = (body && body.props && typeof body.props === "object") ? body.props : {};
  for (const k of PROP_KEYS) {
    const v = given[k];
    if (typeof v === "string" || typeof v === "number") props[k] = String(v).slice(0, MAX_PROP_LEN);
  }
  return { name, props };
}

function dayOf(iso) { return String(iso || "").slice(0, 10); }

function countBy(rows, keyFn) {
  const out = {};
  for (const r of rows) {
    const k = keyFn(r);
    if (k == null || k === "") continue;
    out[k] = (out[k] || 0) + 1;
  }
  return out;
}
function sortedPairs(obj) {
  return Object.entries(obj).sort((a, b) => b[1] - a[1]).map(([label, count]) => ({ label, count }));
}

// What the page shows for one submission: the prompt or passage the child was given, what they wrote or
// answered, and the feedback returned. Missing parts are simply null.
function shapeSubmission(s, emailByProfile) {
  const c = s.content && typeof s.content === "object" ? s.content : {};
  const gp = c.generatedPrompt || null;
  const gpass = c.generatedPassage || null;
  const fb = s.feedback && typeof s.feedback === "object" ? s.feedback : null;
  const email = emailByProfile[s.profile_id] || "";
  return {
    id: s.id,
    at: s.created_at,
    kind: s.kind,
    tier: s.tier,
    gradeLabel: s.grade_label || null,
    country: s.country || null,
    interest: s.interest || null,
    user: email ? email.replace(/^(.{2}).*(@.*)$/, "$1…$2") : String(s.profile_id || "").slice(0, 8),
    userId: s.profile_id,
    childId: s.child_id || null,
    wordCount: s.word_count == null ? null : s.word_count,
    score: s.score == null ? null : s.score,
    total: s.total_questions == null ? null : s.total_questions,
    model: s.model_used || null,
    // "stopped" = a prompt/passage was made and billed but nothing was ever submitted for it.
    status: s.kind === "writing" ? (typeof c.text === "string" ? "marked" : "stopped") : (fb ? "marked" : "stopped"),
    prompt: gp ? { genre: gp.genre || null, title: gp.title || null, text: gp.prompt || null } : null,
    passage: gpass ? { title: gpass.title || null, skill: gpass.skill || null, text: gpass.passage || null, textType: gpass.textType || null, questions: Array.isArray(gpass.questions) ? gpass.questions : [] } : null,
    written: typeof c.text === "string" ? c.text : null,
    answers: Array.isArray(c.answers) ? c.answers : null,
    feedback: fb,
  };
}

// The games and what counts as playing one. A "start" is opening a round; a "round" is finishing one and carries the stars won.
const GAMES = [
  { key: "dash", label: "Word Dash", start: "vocab_dash_start", round: "vocab_dash_round" },
  { key: "fixit", label: "Fix It", start: "fixit_start", round: "fixit_round" },
  { key: "boss", label: "Boss Battle", start: "boss_start", round: "boss_round" },
];
const GAME_EVENT_NAMES = GAMES.flatMap((g) => [g.start, g.round]);

// What the owner sees for the games in the window: who plays, how much, how well, and whether Free players (whose
// progress is not saved to the account) show up at all. Built only from usage events, so it covers every plan.
function summariseGames(evs, profiles, now, days) {
  const planOf = {};
  for (const p of profiles) planOf[p.id] = p.plan || "free";
  const active = new Set(evs.filter((e) => e.profile_id).map((e) => e.profile_id));
  const anyPlayers = new Set();
  const flash = new Set();
  const byGame = GAMES.map((g) => ({ key: g.key, label: g.label, starts: 0, rounds: 0, stars: 0, threeStars: 0, zeroStars: 0, players: new Set() }));
  const dayRounds = {};
  for (const e of evs) {
    if (e.name === "vocab_cards" || e.name === "vocab_quiz") { if (e.profile_id) flash.add(e.profile_id); continue; }
    const gi = GAMES.findIndex((g) => g.start === e.name || g.round === e.name);
    if (gi < 0) continue;
    const row = byGame[gi];
    if (e.profile_id) { row.players.add(e.profile_id); anyPlayers.add(e.profile_id); }
    if (GAMES[gi].start === e.name) row.starts += 1;
    else {
      row.rounds += 1;
      const st = Math.max(0, Math.min(3, Number(e.props && e.props.status) || 0));
      row.stars += st;
      if (st === 3) row.threeStars += 1;
      if (st === 0) row.zeroStars += 1;
      const d = dayOf(e.created_at);
      dayRounds[d] = (dayRounds[d] || 0) + 1;
    }
  }
  const planCounts = { free: { accounts: 0, players: 0 }, core: { accounts: 0, players: 0 }, premium: { accounts: 0, players: 0 } };
  for (const p of profiles) { const k = planCounts[p.plan] ? p.plan : "free"; planCounts[k].accounts += 1; }
  for (const id of anyPlayers) { const k = planCounts[planOf[id]] ? planOf[id] : "free"; planCounts[k].players += 1; }
  return {
    windowDays: days,
    activePeople: active.size,
    players: anyPlayers.size,
    flashcardPeople: flash.size,
    playRate: active.size ? Math.round((anyPlayers.size / active.size) * 100) : null,
    byGame: byGame.map((g) => ({
      key: g.key, label: g.label, players: g.players.size, starts: g.starts, rounds: g.rounds,
      finishRate: g.starts ? Math.min(100, Math.round((g.rounds / g.starts) * 100)) : null,
      avgStars: g.rounds ? Math.round((g.stars / g.rounds) * 10) / 10 : null,
      threeStarRate: g.rounds ? Math.round((g.threeStars / g.rounds) * 100) : null,
    })),
    byPlan: planCounts,
    perDay: Object.entries(dayRounds).sort((a, b) => a[0].localeCompare(b[0])).map(([day, rounds]) => ({ day, rounds })),
  };
}

// Weekly league health: for each country and school year, how many learners have earned coins this week and whether the
// board is showing yet (it opens at MIN_LEAGUE learners). rows: [{ league, country, grade_idx }] from vocab_game.
function summariseLeague(rows, nowMs) {
  const { sanitizeLeague, weekOf, weekEndsAt, MIN_LEAGUE } = require("./league");
  let GRADE_AGE = {};
  try { GRADE_AGE = require("./gradeLevel").GRADE_AGE || {}; } catch (e) { /* labels fall back to the number */ }
  const week = weekOf(nowMs);
  const groups = {};
  let optedOut = 0, saved = 0;
  for (const r of rows || []) {
    saved += 1;
    const L = sanitizeLeague(r.league);
    if (L.out) { optedOut += 1; continue; }
    if (L.week !== week || L.coins <= 0) continue;
    const key = `${r.country}|${r.grade_idx}`;
    const g = groups[key] || (groups[key] = { country: r.country || "?", gradeIdx: r.grade_idx, size: 0, top: 0 });
    g.size += 1;
    g.top = Math.max(g.top, L.coins);
  }
  const list = Object.values(groups).map((g) => {
    const names = Object.keys(GRADE_AGE[g.country] || {});
    return { country: g.country, grade: names[g.gradeIdx] || `Year group ${g.gradeIdx}`, size: g.size, top: g.top, status: g.size >= MIN_LEAGUE ? "ranked" : "building" };
  }).sort((a, b) => b.size - a.size);
  return {
    week, endsAt: weekEndsAt(nowMs), min: MIN_LEAGUE,
    savedGames: saved, playersThisWeek: list.reduce((n, g) => n + g.size, 0), optedOut,
    rankedGroups: list.filter((g) => g.status === "ranked").length,
    buildingGroups: list.filter((g) => g.status === "building").length,
    groups: list.slice(0, 20),
  };
}

// Which home languages families have asked for: every translated piece keeps its translations under content.translations.
// rows: [{ profile_id, translations }]. Returns per account the languages used, and the pieces per language.
function summariseLanguages(rows) {
  const { LANGUAGES } = require("./languages");
  const nameOf = {};
  for (const l of LANGUAGES) nameOf[l.code] = l.name;
  const byUser = {}, pieces = {};
  for (const r of rows || []) {
    const t = r && r.translations && typeof r.translations === "object" ? r.translations : null;
    if (!t) continue;
    for (const code of Object.keys(t)) {
      if (!nameOf[code] || code === "en") continue;
      pieces[code] = (pieces[code] || 0) + 1;
      (byUser[r.profile_id] = byUser[r.profile_id] || {})[code] = (byUser[r.profile_id][code] || 0) + 1;
    }
  }
  const usersPer = {};
  for (const id of Object.keys(byUser)) for (const code of Object.keys(byUser[id])) usersPer[code] = (usersPer[code] || 0) + 1;
  return {
    byUser: Object.fromEntries(Object.entries(byUser).map(([id, o]) => [id, Object.entries(o).sort((a, b) => b[1] - a[1]).map(([c]) => nameOf[c])])),
    totals: Object.keys(pieces).map((c) => ({ label: nameOf[c], count: pieces[c], people: usersPer[c] || 0 })).sort((a, b) => b.count - a.count),
  };
}

function buildActivity({ events = [], submissions = [], profiles = [], children = [], cancellations = [], leagueRows = [], translationRows = [], countryRows = [], truncated = false, now = new Date(), days = 30 }) {
  const emailByProfile = {};
  for (const p of profiles) emailByProfile[p.id] = p.email || "";
  const since = new Date(now.getTime() - days * 86400000).toISOString();
  // The sign-up country row is a note about the account, not something the person did.
  events = events.filter((e) => e.name !== "joined_from");
  const evs = events.filter((e) => String(e.created_at) >= since);
  const subs = submissions.map((s) => shapeSubmission(s, emailByProfile));

  const byDay = {};
  for (const e of evs) {
    const d = dayOf(e.created_at);
    (byDay[d] = byDay[d] || { day: d, events: 0, people: new Set() });
    byDay[d].events += 1;
    if (e.profile_id) byDay[d].people.add(e.profile_id);
  }
  const perDay = Object.values(byDay).sort((a, b) => a.day.localeCompare(b.day)).map((d) => ({ day: d.day, events: d.events, people: d.people.size }));

  const viewCounts = countBy(evs.filter((e) => e.name === "view"), (e) => e.props && e.props.view);
  const failures = evs.filter((e) => /_failed$/.test(e.name));

  const perUser = {};
  for (const p of profiles) perUser[p.id] = { userId: p.id, email: p.email || "", plan: p.plan, joined: p.created_at, writing: 0, reading: 0, stopped: 0, events: 0, dash: 0, fixit: 0, boss: 0, lastSeen: null, cancelled: null, languages: [], fromCountry: null, fromAtSignup: false, schoolCountries: [] };
  // Newest cancellation per account: when, and the reason they gave (the webhook's wording)
  for (const c of cancellations) {
    const u = perUser[c.profile_id]; if (!u) continue;
    if (u.cancelled && String(u.cancelled.when) >= String(c.created_at)) continue;
    const planMatch = /^CANCELLED \(([a-z]+) plan\)/i.exec(String(c.message || ""));
    u.cancelled = { when: c.created_at, plan: planMatch ? planMatch[1].toLowerCase() : null, reason: String(c.message || "").replace(/^CANCELLED \([^)]*\)\.\s*/, "").replace(/^Reason:\s*/, "").trim() };
  }
  for (const s of submissions) {
    const u = perUser[s.profile_id]; if (!u) continue;
    u[s.kind === "reading" ? "reading" : "writing"] += 1;
    const sh = shapeSubmission(s, emailByProfile);
    if (sh.status === "stopped") u.stopped += 1;
    if (!u.lastSeen || s.created_at > u.lastSeen) u.lastSeen = s.created_at;
  }
  for (const e of events) {
    const u = perUser[e.profile_id]; if (!u) continue;
    u.events += 1;
    if (e.name === "vocab_dash_round") u.dash += 1;
    else if (e.name === "fixit_round") u.fixit += 1;
    else if (e.name === "boss_round") u.boss += 1;
    if (!u.lastSeen || e.created_at > u.lastSeen) u.lastSeen = e.created_at;
  }
  // Where they connected from. Only counts as where they joined if it was noted within two days of the account being made;
  // older accounts were noted on a later visit.
  for (const r of countryRows) {
    const u = perUser[r.profile_id]; const cc = r.props && r.props.cc;
    if (!u || !cc) continue;
    u.fromCountry = cc;
    u.fromAtSignup = Date.parse(r.created_at) - Date.parse(u.joined) < 2 * 86400000;
  }
  // The country chosen for each learner's schoolwork (without its flag).
  for (const c of children) {
    const u = perUser[c.profile_id];
    const name = String(c.country || "").replace(/^[^A-Za-z]+/, "");
    if (u && name && !u.schoolCountries.includes(name)) u.schoolCountries.push(name);
  }
  const langs = summariseLanguages(translationRows);
  for (const id of Object.keys(langs.byUser)) if (perUser[id]) perUser[id].languages = langs.byUser[id];

  return {
    generatedAt: now.toISOString(),
    windowDays: days,
    totals: {
      accounts: profiles.length,
      paid: profiles.filter((p) => p.plan && p.plan !== "free").length,
      submissions: subs.length,
      marked: subs.filter((s) => s.status === "marked").length,
      stopped: subs.filter((s) => s.status === "stopped").length,
      events: evs.length,
      failures: failures.length,
    },
    perDay,
    eventsTruncated: truncated === true,
    games: summariseGames(evs, profiles, now, days),
    league: summariseLeague(leagueRows, now.getTime()),
    languages: langs.totals,
    eventCounts: sortedPairs(countBy(evs, (e) => e.name)),
    views: sortedPairs(viewCounts),
    failures: sortedPairs(countBy(failures, (e) => `${e.name} (${(e.props && e.props.status) || "?"})`)),
    interests: sortedPairs(countBy(subs, (s) => s.interest)),
    genres: sortedPairs(countBy(subs.filter((s) => s.prompt), (s) => s.prompt.genre)),
    // Every learner profile, so the page can open a learner's Dashboard (see _lib/learnerDashboard.js).
    learners: children.map((c) => ({ childId: c.id, userId: c.profile_id, name: c.display_name || "", country: c.country || "", email: emailByProfile[c.profile_id] || "" })),
    users: Object.values(perUser).sort((a, b) => String(b.lastSeen || "").localeCompare(String(a.lastSeen || ""))),
    submissions: subs,
  };
}

module.exports = { DEFAULT_OWNER_EMAIL, GAMES, GAME_EVENT_NAMES, summariseGames, summariseLeague, summariseLanguages, isOwner, EVENT_NAMES, PROP_KEYS, MAX_EVENTS_PER_MINUTE, cleanEvent, buildActivity, shapeSubmission };
