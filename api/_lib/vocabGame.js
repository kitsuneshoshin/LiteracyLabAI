// Word Dash (the vocabulary game) progress, kept on the account so coins, Word Pals and the streak follow a learner
// between devices. One row per learner holding the whole game as a small JSON object. The page keeps its own copy too
// (and works without this); the rules below are the same ones the page uses to join two copies, and a test proves they
// agree. Two devices never undo each other: pals are joined, counts take the larger, the streak comes from whichever
// device played most recently. The table is in supabase/schema.sql.

const { creditLeague, sanitizeLeague } = require("./league");

// Must match DASH_PALS in app.html (tests/vocab-game.test.js checks).
const PAL_IDS = ["fox", "penguin", "turtle", "frog", "bee", "hedgehog", "panda", "octopus", "owl", "butterfly", "dolphin", "lion", "trex", "dragon", "unicorn", "peacock"];
const DASH_EGG = 150;
const MAX_COUNT = 10000000;

const count = (v) => (Number.isFinite(v) && v > 0 ? Math.min(MAX_COUNT, Math.floor(v)) : 0);

// The ids of past pieces whose Boss Battle has been finished. Kept only once there is one.
const beatenList = (v) => Array.from(new Set((Array.isArray(v) ? v : []).filter((x) => typeof x === "string" && x && x.length <= 64))).sort().slice(-500);
const withBeaten = (game, list) => (list.length ? { ...game, beaten: list } : game);

// Skill pals (won in Fix It) and the chosen buddy. Must match the same rules in app.html.
const SKILL_PAL_IDS = ["caps", "stop", "question", "comma", "apos", "speech", "homophone", "tense", "agree", "pronoun", "spell", "endings", "splice", "semi", "tone"];
const skillList = (v) => SKILL_PAL_IDS.filter((id) => Array.isArray(v) && v.includes(id));
const buddyId = (v) => (typeof v === "string" && (PAL_IDS.includes(v) || (v.startsWith("skill:") && SKILL_PAL_IDS.includes(v.slice(6)))) ? v : "");
const buddyAt = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
function withExtras(game, from) {
  const out = withBeaten(game, beatenList(from.beaten));
  const skills = skillList(from.skillPals), buddy = buddyId(from.buddy);
  return { ...out, ...(skills.length ? { skillPals: skills } : {}), ...(buddy ? { buddy, buddyAt: buddyAt(from.buddyAt) } : {}) };
}
function newerBuddy(a, b) {
  const at = (x) => (x.buddy ? x.buddyAt || 0 : -1);
  return at(b) > at(a) || (at(b) === at(a) && String(b.buddy || "") > String(a.buddy || "")) ? b : a;
}

// Whatever arrives (or is stored) is cleaned into the one shape, so a bad client can never store junk.
function sanitizeGame(v) {
  const s = v && typeof v === "object" && !Array.isArray(v) ? v : {};
  const pals = Array.isArray(s.pals) ? PAL_IDS.filter((id) => s.pals.includes(id)) : [];
  return withExtras({
    coins: count(s.coins), egg: Math.min(DASH_EGG - 1, count(s.egg)), pals,
    streak: count(s.streak), lastDay: Number.isFinite(s.lastDay) ? Math.min(MAX_COUNT, Math.floor(s.lastDay)) : -1,
    freezes: Math.min(2, count(s.freezes)), rounds: count(s.rounds), right: count(s.right),
    bestCombo: count(s.bestCombo), perfect: count(s.perfect),
  }, s);
}

// Joins two copies of one learner's game. The copy with more rounds played is the base; pals from both are kept;
// counts take the larger; the streak (and its freezes) come from the copy that played most recently.
function mergeGame(a, b) {
  const A = sanitizeGame(a), B = sanitizeGame(b);
  const tie = A.rounds === B.rounds && A.lastDay === B.lastDay;
  const base = B.rounds > A.rounds || (B.rounds === A.rounds && B.lastDay > A.lastDay) ? B : A;
  const live = B.lastDay > A.lastDay || (B.lastDay === A.lastDay && B.streak > A.streak) ? B : A;
  const pals = PAL_IDS.filter((id) => A.pals.includes(id) || B.pals.includes(id));
  const m = Math.max, chosen = newerBuddy(A, B);
  return withExtras({
    coins: m(A.coins, B.coins), egg: pals.length >= PAL_IDS.length ? 0 : tie ? m(A.egg, B.egg) : base.egg, pals,
    streak: live.streak, lastDay: live.lastDay, freezes: live.freezes,
    rounds: m(A.rounds, B.rounds), right: m(A.right, B.right), bestCombo: m(A.bestCombo, B.bestCombo), perfect: m(A.perfect, B.perfect),
  }, { beaten: [...(A.beaten || []), ...(B.beaten || [])], skillPals: [...(A.skillPals || []), ...(B.skillPals || [])], buddy: chosen.buddy, buddyAt: chosen.buddyAt });
}

// Fix It (the writing game) keeps how each skill is going alongside the game, in the same row: for every skill how many
// questions were answered and how many were right, plus the questions seen lately. Must match FIXIT_SKILLS in app.html
// (tests/fixit-sync.test.js checks). The page keeps its own copy too and joins it with this one with the same rules.
const FIXIT_SKILL_IDS = ["caps", "stop", "question", "comma", "apos", "speech", "homophone", "tense", "agree", "pronoun", "spell", "endings", "splice", "semi", "tone"];
const FIXIT_MAX_COUNT = 1000;
const FIXIT_MAX_RECENT = 80;

function sanitizeFixit(v) {
  const s = v && typeof v === "object" && !Array.isArray(v) ? v : {};
  const stats = {};
  for (const k of FIXIT_SKILL_IDS) {
    const x = s.stats && s.stats[k];
    if (x && typeof x === "object") {
      const n = Math.min(FIXIT_MAX_COUNT, count(x.n)), r = Math.min(n, count(x.r));
      if (n > 0) stats[k] = { n, r };
    }
  }
  const recent = Array.isArray(s.recent) ? s.recent.filter((x) => typeof x === "string" && x.length < 16).slice(-FIXIT_MAX_RECENT) : [];
  return { stats, recent };
}

// Joins two copies: for each skill the copy with more answers behind it wins (the larger right count on a tie), and the
// questions seen lately are put together. Nothing a device has learned about a skill is thrown away for less evidence.
function mergeFixit(a, b) {
  const A = sanitizeFixit(a), B = sanitizeFixit(b);
  const stats = {};
  for (const k of FIXIT_SKILL_IDS) {
    const x = A.stats[k], y = B.stats[k];
    if (!x && !y) continue;
    stats[k] = !x ? y : !y ? x : y.n > x.n || (y.n === x.n && y.r > x.r) ? y : x;
  }
  const seen = new Set(), recent = [];
  for (const id of A.recent.concat(B.recent)) if (!seen.has(id)) { seen.add(id); recent.push(id); }
  return { stats, recent: recent.slice(-FIXIT_MAX_RECENT) };
}

// The game plus, only when one was saved, the Fix It skill record.
function withFixit(game, raw) {
  return raw && raw.fixit && typeof raw.fixit === "object" ? { ...game, fixit: sanitizeFixit(raw.fixit) } : game;
}

// The saved game for one learner, or null when there is none (or the table is missing / any read problem): the page
// must keep working from the device's own copy.
async function readVocabGame(supabase, profileId, childId) {
  try {
    const { data, error } = await supabase.from("vocab_game").select("state").eq("profile_id", profileId).eq("child_id", childId).maybeSingle();
    if (error) throw error;
    return data && data.state ? withFixit(sanitizeGame(data.state), data.state) : null;
  } catch (err) {
    console.warn("Word Dash progress could not be read:", err && err.message);
    return null;
  }
}

// Joins what the page sent with what is stored, saves the result and returns it (so the page can show it). Null if it
// could not be saved: the device keeps its copy and tries again next time.
async function writeVocabGame(supabase, profileId, childId, incoming) {
  try {
    const { data: row, error: readErr } = await supabase.from("vocab_game").select("state").eq("profile_id", profileId).eq("child_id", childId).maybeSingle();
    if (readErr) throw readErr;
    const stored = row && row.state ? withFixit(sanitizeGame(row.state), row.state) : null;
    const game = stored ? mergeGame(stored, incoming) : sanitizeGame(incoming);
    // A save that carries no skill record (Word Dash, Boss Battle) leaves the stored one exactly as it was.
    const sent = incoming && typeof incoming === "object" && incoming.fixit && typeof incoming.fixit === "object" ? incoming.fixit : null;
    let merged = stored && stored.fixit ? { ...game, fixit: mergeFixit(stored.fixit, sent) } : sent ? { ...game, fixit: mergeFixit(null, sent) } : game;
    // The weekly league is credited here, from how far the stored coin total went up (never from a total the page sent).
    // The first ever save credits nothing: a device's old coins are not this week's play.
    const league = creditLeague(row && row.state && row.state.league, stored ? game.coins - stored.coins : 0, Date.now());
    const hadLeague = row && row.state && row.state.league;
    const toSave = hadLeague || league.coins > 0 ? { ...merged, league } : merged;
    const { error } = await supabase.from("vocab_game").upsert({ child_id: childId, profile_id: profileId, state: toSave, updated_at: new Date().toISOString() }, { onConflict: "child_id" });
    if (error) throw error;
    return merged;
  } catch (err) {
    console.warn("Word Dash progress could not be saved:", err && err.message);
    return null;
  }
}

// Leaves or rejoins the weekly year-group league (a parent's choice). Leaving clears this week's score and keeps the learner
// out, and off every board, until they rejoin. Returns the new state, or null if it could not be saved.
async function setLeagueOut(supabase, profileId, childId, out) {
  try {
    const { data: row, error: readErr } = await supabase.from("vocab_game").select("state").eq("profile_id", profileId).eq("child_id", childId).maybeSingle();
    if (readErr) throw readErr;
    const state = row && row.state && typeof row.state === "object" ? row.state : sanitizeGame({});
    const league = out ? { ...sanitizeLeague(state.league), out: true, coins: 0, dayCoins: 0 } : { ...sanitizeLeague(state.league), out: false };
    const { error } = await supabase.from("vocab_game").upsert({ child_id: childId, profile_id: profileId, state: { ...state, league }, updated_at: new Date().toISOString() }, { onConflict: "child_id" });
    if (error) throw error;
    return { out: !!out };
  } catch (err) {
    console.warn("League choice could not be saved:", err && err.message);
    return null;
  }
}

module.exports = { setLeagueOut, PAL_IDS, DASH_EGG, FIXIT_SKILL_IDS, sanitizeGame, mergeGame, sanitizeFixit, mergeFixit, readVocabGame, writeVocabGame };
