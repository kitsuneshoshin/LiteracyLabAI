// Boss Battle (the game that turns the parts of a child's own piece that the feedback flagged as a Grow, each with a suggested
// rewrite, into bosses) needs to know which past pieces have any. The activity list carries that as a small count so the Games
// tab can offer only the pieces that can be battled. The page decides the real bosses when a piece is opened (it also needs the
// writing to find each quote); this count follows the same rules without the text, so it can only be at least as high.
// The rules below must match bossNorm / bossList in app.html (tests/boss-pieces.test.js checks).

const BOSS_MAX = 5;

// Compared with spaces collapsed and curly quotes treated like straight ones, but with capitals and punctuation kept.
function norm(s) {
  return String(s == null ? "" : s).replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").trim();
}

// How many bosses a piece's feedback could give (0 to BOSS_MAX), or 0 for anything that is not writing feedback.
function countFixes(feedback) {
  const highlights = feedback && Array.isArray(feedback.highlights) ? feedback.highlights : [];
  let n = 0;
  for (const h of highlights) {
    if (!h || h.type !== "grow" || !h.quote || typeof h.revision !== "string") continue;
    const revision = h.revision.trim();
    if (!revision || norm(revision) === norm(h.quote)) continue;
    if (String(h.quote).length > 220 || revision.length > 300) continue;
    n++;
  }
  return Math.min(BOSS_MAX, n);
}

// The Games tab asks for one light response instead of the whole history: the learner's saved game plus the past writing
// pieces that can be battled, each with its text and flagged sentences so opening one needs no second request. Only the
// newest GAMES_WINDOW pieces are looked at, and never further back than the plan's own recent window (10 on Free), which is
// the same rule the single-piece view uses, so a plan can never reach a piece it could not already open.
const GAMES_WINDOW = 60;
const GAMES_PIECES = 24; // the page shows eight, unbeaten ones first
const clip = (v, n) => (typeof v === "string" ? v.slice(0, n) : "");

function gamePieces(rows, recentLimit, max = GAMES_PIECES) {
  const window = Math.max(0, Math.min(GAMES_WINDOW, Number.isFinite(recentLimit) ? recentLimit : GAMES_WINDOW));
  const out = [];
  for (const r of (Array.isArray(rows) ? rows : []).slice(0, window)) {
    if (out.length >= max) break;
    if (!r || r.kind !== "writing" || !r.id) continue;
    // A row is either the small shape the Games tab asks for ({ text, highlights, pending }) or a whole saved piece
    // ({ content, feedback }); both are read the same way.
    const pending = r.pending != null ? r.pending === true || r.pending === "true" : !!(r.feedback && r.feedback._pending);
    const flagged = r.highlights !== undefined ? r.highlights : r.feedback ? r.feedback.highlights : null;
    const feedback = !pending && Array.isArray(flagged) ? { highlights: flagged } : null;
    const text = typeof r.text === "string" ? r.text : r.content && typeof r.content.text === "string" ? r.content.text : "";
    if (!feedback || !text || countFixes(feedback) === 0) continue;
    out.push({
      id: r.id, createdAt: r.created_at, wordCount: r.word_count == null ? null : r.word_count, text,
      highlights: feedback.highlights.filter((h) => h && h.quote).map((h) => ({ type: h.type === "grow" ? "grow" : "glow", quote: clip(h.quote, 400), revision: clip(h.revision, 400), note: clip(h.note, 400) })),
    });
  }
  return out;
}

module.exports = { BOSS_MAX, GAMES_WINDOW, GAMES_PIECES, norm, countFixes, gamePieces };
