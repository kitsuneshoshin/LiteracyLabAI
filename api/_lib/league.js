// The weekly year-group league on the Games tab: learners in the same country and school year are ranked by the coins they
// earned this week across Word Dash, Fix It and Boss Battle. Nothing about a learner is ever shown to anyone else: no names,
// no avatars, no writing. The board is only numbers and "you".
//
// The page reports the whole game when it saves, so a score it sent could be made up. The league therefore never trusts a
// total: each save is credited only with the coins the learner's stored total went up by, capped per save and per day, so a
// tampered client can add at most DAILY_CAP coins a day. The week's score lives in the same saved-game row (state.league),
// so there is nothing to migrate.

const DAY_MS = 86400000;
const SAVE_CAP = 200;   // most coins one save can add to the week (a perfect round is well under this)
const DAILY_CAP = 400;  // most coins one day can add to the week
const MIN_LEAGUE = 5;   // no ranking is shown until this many learners in the year have played this week
const BOARD_TOP = 5;    // rows of the board that are listed

const num = (v) => (Number.isFinite(v) && v > 0 ? Math.min(100000, Math.floor(v)) : 0);

// Weeks start on Monday (UTC). 1 January 1970 was a Thursday, so day 4 is the first Monday.
const dayOf = (ms) => Math.floor(ms / DAY_MS);
const weekOf = (ms) => Math.floor((dayOf(ms) + 3) / 7);
const weekEndsAt = (ms) => new Date((weekOf(ms) * 7 + 4) * DAY_MS).toISOString(); // the next Monday 00:00 UTC

function sanitizeLeague(v) {
  const s = v && typeof v === "object" && !Array.isArray(v) ? v : {};
  const k = s.snap && typeof s.snap === "object" ? s.snap : null;
  // The last standing seen, kept so the next week can say where the learner ended up (see readStanding).
  const snap = k && num(k.week) && num(k.rank) && num(k.size) ? { week: num(k.week), rank: num(k.rank), size: num(k.size) } : null;
  return { week: num(s.week), coins: num(s.coins), day: num(s.day), dayCoins: num(s.dayCoins), out: s.out === true, snap };
}

// The league record after a save that raised the learner's coin total by `gained`.
function creditLeague(league, gained, nowMs) {
  const L = sanitizeLeague(league), week = weekOf(nowMs), day = dayOf(nowMs);
  const cur = { week, coins: L.week === week ? L.coins : 0, day, dayCoins: L.day === day ? L.dayCoins : 0, out: L.out, snap: L.snap };
  if (cur.out) return { ...cur, coins: 0, dayCoins: 0 };
  const credit = Math.max(0, Math.min(num(gained), SAVE_CAP, DAILY_CAP - cur.dayCoins));
  return { ...cur, coins: cur.coins + credit, dayCoins: cur.dayCoins + credit };
}

// entries: [{ id, coins }] of every learner in the year who has played this week and has not opted out.
function buildStanding(entries, myId, nowMs) {
  const base = { week: weekOf(nowMs), endsAt: weekEndsAt(nowMs), min: MIN_LEAGUE };
  const list = (entries || []).filter((e) => e && e.coins > 0).sort((a, b) => b.coins - a.coins);
  const me = list.find((e) => e.id === myId);
  const size = list.length;
  if (!me) return { ...base, state: "start", size };
  if (size < MIN_LEAGUE) return { ...base, state: "building", size, coins: me.coins };
  const rankOf = (c) => 1 + list.filter((e) => e.coins > c).length;
  const rank = rankOf(me.coins);
  const board = list.slice(0, BOARD_TOP).map((e) => ({ rank: rankOf(e.coins), coins: e.coins, you: e.id === myId }));
  if (!board.some((r) => r.you)) board.push({ rank, coins: me.coins, you: true });
  const above = list.filter((e) => e.coins > me.coins);
  const next = above.length ? above[above.length - 1].coins : null;
  return { ...base, state: "ranked", size, rank, coins: me.coins, top: list[0].coins, toNext: next == null ? 0 : next - me.coins, board };
}

// The standing for one learner, or a state saying why there is none ("out" when they left the league).
async function readStanding(supabase, profileId, childId, nowMs = Date.now()) {
  const { data: child, error: childErr } = await supabase.from("child_profiles").select("id, country, grade_idx").eq("id", childId).eq("profile_id", profileId).maybeSingle();
  if (childErr) throw childErr;
  if (!child) return null;
  const week = weekOf(nowMs);
  const [mine, cohort] = await Promise.all([
    supabase.from("vocab_game").select("state").eq("child_id", childId).maybeSingle(),
    supabase.from("vocab_game").select("child_id, league:state->league, child_profiles!inner(country, grade_idx)")
      .eq("child_profiles.country", child.country).eq("child_profiles.grade_idx", child.grade_idx)
      .filter("state->league->>week", "eq", String(week)).limit(3000),
  ]);
  if (mine.error) throw mine.error;
  if (cohort.error) throw cohort.error;
  if (sanitizeLeague(mine.data && mine.data.state && mine.data.state.league).out) return { week, endsAt: weekEndsAt(nowMs), min: MIN_LEAGUE, state: "out" };
  const entries = (cohort.data || []).map((r) => ({ id: r.child_id, ...(() => { const L = sanitizeLeague(r.league); return { coins: L.out || L.week !== week ? 0 : L.coins }; })() }));
  const standing = buildStanding(entries, childId, nowMs);
  const mineLeague = sanitizeLeague(mine.data && mine.data.state && mine.data.state.league);
  // Where the learner stood the last time the board was read this week becomes "last week" once the week turns over. Only
  // the saved snap is rewritten (read again just before, so a round saved a moment ago is not undone).
  if (standing.state === "ranked" && !(mineLeague.snap && mineLeague.snap.week === week && mineLeague.snap.rank === standing.rank && mineLeague.snap.size === standing.size)) {
    try {
      const { data: fresh } = await supabase.from("vocab_game").select("state").eq("child_id", childId).maybeSingle();
      if (fresh && fresh.state) {
        const league = { ...sanitizeLeague(fresh.state.league), snap: { week, rank: standing.rank, size: standing.size } };
        await supabase.from("vocab_game").update({ state: { ...fresh.state, league } }).eq("child_id", childId);
      }
    } catch (e) { /* the board still shows; last week's line is a bonus */ }
  }
  const last = mineLeague.snap && mineLeague.snap.week === week - 1 ? { rank: mineLeague.snap.rank, size: mineLeague.snap.size } : null;
  return last ? { ...standing, last } : standing;
}

module.exports = { SAVE_CAP, DAILY_CAP, MIN_LEAGUE, BOARD_TOP, dayOf, weekOf, weekEndsAt, sanitizeLeague, creditLeague, buildStanding, readStanding };
