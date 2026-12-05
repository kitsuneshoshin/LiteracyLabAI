const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

// privacy.html promises a copy of every piece of personal data an account holds. The games added learner data (coins, Word Pals,
// streak, Fix It skills in vocab_game; flashcard boxes in vocab_progress), so the export must carry it and the policy must say so.
const read = (rel) => fs.readFileSync(path.join(__dirname, "..", rel), "utf8");

test("the data export includes game progress and vocabulary progress", () => {
  const src = read("api/account.js");
  assert.match(src, /from\("vocab_game"\)\.select\("\*"\)\.eq\("profile_id", user\.id\)/);
  assert.match(src, /from\("vocab_progress"\)\.select\("\*"\)\.eq\("profile_id", user\.id\)/);
  assert.match(src, /gameProgress: gameProgress \|\| \[\]/);
  assert.match(src, /vocabularyProgress: vocabProgress \|\| \[\]/);
});

test("the privacy policy lists game progress and explains the reading guide", () => {
  const p = read("privacy.html");
  assert.match(p, /Category">Game progress</);
  assert.match(p, /Free plan this stays in the browser on that device/);
  assert.match(p, /reading guide/);
});

test("both game tables are removed with the account (they cascade from the child and the profile)", () => {
  const sql = read("supabase/schema.sql");
  for (const table of ["vocab_game", "vocab_progress"]) {
    const m = sql.match(new RegExp("create table if not exists public\\." + table + "\\s*\\(([\\s\\S]*?)\\r?\\n\\);"));
    assert.ok(m, table + " exists");
    assert.match(m[1], /references public\.child_profiles\(id\) on delete cascade/);
    assert.match(m[1], /references public\.profiles\(id\) on delete cascade/);
  }
});
