// The Games panel on the owner's learner view: what this learner has done in Word Dash, Fix It and Boss Battle, and where
// they stand in this week's year-group league. Read-only: unlike the parent's league card it never saves anything.
// Rounds come from usage events (every plan sends them); coins, Word Pals, streak and Fix It skills come from the saved
// game, which only exists for Core and Premium (Free keeps its game on the device).

const { sanitizeGame, sanitizeFixit, PAL_IDS, FIXIT_SKILL_IDS } = require("./vocabGame");
const { sanitizeLeague, buildStanding, weekOf, MIN_LEAGUE } = require("./league");
const { GAMES, GAME_EVENT_NAMES } = require("./activity");

async function readLearnerGames(supabase, child, plan, nowMs = Date.now()) {
  const [gameQ, evQ] = await Promise.all([
    supabase.from("vocab_game").select("state, updated_at").eq("child_id", child.id).maybeSingle(),
    supabase.from("usage_events").select("name, props, created_at").eq("child_id", child.id).in("name", GAME_EVENT_NAMES).order("created_at", { ascending: false }).limit(2000),
  ]);
  const row = gameQ.error ? null : gameQ.data;
  const events = evQ.error ? [] : (evQ.data || []);

  const rounds = GAMES.map((g) => {
    const mine = events.filter((e) => e.name === g.round);
    const stars = mine.reduce((n, e) => n + Math.max(0, Math.min(3, Number(e.props && e.props.status) || 0)), 0);
    return {
      key: g.key, label: g.label,
      starts: events.filter((e) => e.name === g.start).length,
      rounds: mine.length,
      avgStars: mine.length ? Math.round((stars / mine.length) * 10) / 10 : null,
      last: mine.length ? mine[0].created_at : null,
    };
  });

  let saved = null, fixit = null, league = null;
  if (row && row.state) {
    const g = sanitizeGame(row.state);
    saved = { coins: g.coins, pals: g.pals.length, palsTotal: PAL_IDS.length, streak: g.streak, rounds: g.rounds, right: g.right, bestCombo: g.bestCombo, perfect: g.perfect, updatedAt: row.updated_at || null };
    const f = sanitizeFixit(row.state.fixit);
    fixit = FIXIT_SKILL_IDS.filter((id) => f.stats[id]).map((id) => ({ skill: id, n: f.stats[id].n, r: f.stats[id].r }));
    const week = weekOf(nowMs);
    const mineLeague = sanitizeLeague(row.state.league);
    if (mineLeague.out) league = { state: "out", min: MIN_LEAGUE };
    else {
      const { data: cohort, error } = await supabase.from("vocab_game").select("child_id, league:state->league, child_profiles!inner(country, grade_idx)")
        .eq("child_profiles.country", child.country).eq("child_profiles.grade_idx", child.grade_idx)
        .filter("state->league->>week", "eq", String(week)).limit(3000);
      if (!error) {
        const entries = (cohort || []).map((r) => { const L = sanitizeLeague(r.league); return { id: r.child_id, coins: L.out || L.week !== week ? 0 : L.coins }; });
        const s = buildStanding(entries, child.id, nowMs);
        league = { state: s.state, size: s.size, min: MIN_LEAGUE, rank: s.rank || null, coins: s.coins || 0, top: s.top || null };
      }
    }
  }
  return { plan, saved, fixit, rounds, league, anyPlay: rounds.some((r) => r.starts + r.rounds > 0) };
}

module.exports = { readLearnerGames };
