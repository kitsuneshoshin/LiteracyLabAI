const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

// Every game screen uses the whole width of the workspace like the other tabs, works on a phone, and does not rely on a
// browser feature that older phones, tablets and school computers do not have. The page is one in-browser script, so the
// game code is cut out of app.html and checked as text; the screens themselves are exercised in a real browser by hand.
const APP = fs.readFileSync(path.join(__dirname, "..", "app.html"), "utf8").replace(/\r\n/g, "\n");
const between = (a, b) => { const s = APP.indexOf(a), e = APP.indexOf(b, s); assert.ok(s > 0 && e > s, "found " + a); return APP.slice(s, e); };
const WORD_DASH_SCREENS = between("function DashHome(", "function BossPieces(");
const GAMES_TAB = between("function BossPieces(", "// Tell us what you think: a short form");
const RULES = [
  between("// ---- Word Dash rules (start)", "// ---- Word Dash rules (end)"),
  between("// ---- Fix It rules (start)", "// ---- Fix It rules (end)"),
  between("// ---- Boss Battle rules (start)", "// ---- Boss Battle rules (end)"),
].join("\n");
const ALL = WORD_DASH_SCREENS + "\n" + GAMES_TAB + "\n" + RULES;
const slice = (fn) => { const s = APP.indexOf("function " + fn + "("); assert.ok(s > 0, fn); const m = /\n}\n/.exec(APP.slice(s)); return APP.slice(s, s + m.index + 3); };

test("every game screen runs the full width of the workspace: no narrow centred column is left", () => {
  assert.ok(!/max-w-(xl|2xl|3xl|4xl|5xl)\b[^"]*mx-auto|mx-auto[^"]*max-w-(xl|2xl|3xl|4xl|5xl)\b/.test(WORD_DASH_SCREENS.replace(/<div className="card p-6[^"]*max-w-xl mx-auto w-full">/g, "") + GAMES_TAB.replace(/<div className="card p-6[^"]*max-w-xl mx-auto w-full">/g, "")),
    "a game screen is still a narrow centred column (only the small 'nothing to play' cards may be)");
  for (const fn of ["DashRound", "FixItRound", "BossBattle", "FixItHome", "DashPals"]) {
    assert.match(slice(fn), /<div className="w-full flex flex-col gap-4">/, fn + " is full width");
  }
  assert.ok((APP.match(/<RoundResults res=\{res\} out=\{out\}/g) || []).length === 3, "Word Dash, Fix It and Boss Battle all end on the one shared results screen");
  assert.ok(!/max-w-xl md:max-w-2xl/.test(ALL), "no old narrow results card");
});

test("the shared results screen is two columns from laptop width and one on a phone, with full-width buttons on a phone", () => {
  const r = slice("RoundResults");
  assert.match(r, /grid gap-8 lg:grid-cols-2 lg:gap-12 items-start/);
  assert.match(r, /mt-6 flex flex-col sm:flex-row flex-wrap gap-2 justify-center/);
  assert.match(r, /grid gap-2 sm:grid-cols-2/, "the list to revisit uses the space too");
  for (const label of ["One more round", "My Word Pals", "Done"]) assert.match(ALL, new RegExp("w-full sm:w-auto[^>]*>[^<]*" + label.replace(/ /g, " ")));
});

test("the answers sit side by side from tablet width in every game, and the text grows on big screens", () => {
  assert.match(slice("DashRound"), /grid gap-2 sm:grid-cols-2/);
  assert.match(slice("DashRound"), /md:text-\[16px\] 2xl:text-\[18px\]/);
  assert.match(slice("FixItRound"), /grid gap-2 sm:grid-cols-2/);
  assert.match(slice("FixItRound"), /md:text-\[22px\] 2xl:text-\[26px\]/);
});

test("everything tappable is easy to tap on a phone: no double-tap delay, and at least 44px tall", () => {
  assert.ok((ALL.match(/touch-manipulation/g) || []).length >= 8, "the main buttons switch off the double-tap delay");
  // A button with small vertical padding and no minimum height would be about 36 to 41px tall.
  const small = (ALL.match(/<button[^>]*className=\{?"[^"]*\bpy-(1|1\.5|2|2\.5)\b[^"]*"/g) || []).filter((b) => !/min-h-\[(4[4-9]|5\d)px\]/.test(b));
  assert.deepEqual(small, [], "a game button is under 44px tall");
  for (const fn of ["startDash", "startCards", "startQuiz"]) assert.match(APP, new RegExp("onClick=\\{" + fn + "\\}[^>]*touch-manipulation[^>]*min-h-\\[44px\\]"), "the vocabulary tab's " + fn + " button is 44px tall");
  assert.ok(!/(^|[\s"])(ml|mr|pl|pr)-\d|text-left|text-right|(^|[\s"])(left|right)-\d/.test(WORD_DASH_SCREENS + GAMES_TAB.replace(/-left-1\/2/g, "")), "direction-neutral layout so right-to-left languages flip cleanly");
});

test("right to left: the numbers in the coin counters and scores keep their order", () => {
  const counters = ALL.match(/<span className="tabular"[^>]*>\{(st|dash)\.egg \+ " \/ " \+ DASH_EGG \+ " coins"\}<\/span>/g) || [];
  assert.ok(counters.length >= 3, "the egg counter on Word Dash, Fix It and the results screen");
  assert.ok(counters.every((c) => /dir="ltr"/.test(c)), "each coin counter keeps its numbers in order");
  assert.ok(!/<span className="tabular">\{(st|dash)\.egg/.test(ALL));
});

test("the game code uses no browser feature that older phones, tablets or school computers lack", () => {
  // Safe baseline: Chrome 80, Safari 13.1, Firefox 78 (optional chaining and ?? are fine there). Each pattern below is newer.
  const BANNED = [
    [/\(\?<[=!]/, "regular-expression lookbehind (Safari before 16.4)"],
    [/structuredClone/, "structuredClone (Safari before 15.4)"],
    [/\.at\(/, ".at() (Safari before 15.4)"],
    [/\.replaceAll\(/, "replaceAll (Safari before 13.1, Chrome before 85)"],
    [/Object\.hasOwn\(/, "Object.hasOwn (Safari before 15.4)"],
    [/\.(findLast|findLastIndex|toSorted|toReversed|toSpliced|with)\(/, "newer array methods (2022 and later)"],
    [/\?\?=|\|\|=|&&=/, "logical assignment (Safari before 14)"],
    [/:has\(|@container|:is\(|:where\(/, "newer CSS selectors"],
    [/\b\d*(dvh|svh|lvh|dvw|svw|lvw)\b/, "dynamic viewport units (Safari before 15.4)"],
    [/text-balance|text-pretty|\binset-\d|\baspect-\[|\bsubgrid\b/, "newer layout utilities"],
    [/Intl\.Segmenter|Array\.fromAsync|Promise\.withResolvers|\.groupBy\(/, "newer built-ins"],
    [/\/[^/\n]*\/[a-z]*[dv][a-z]*[,;)\s]/, "regular-expression d or v flag"],
  ];
  for (const [re, what] of BANNED) assert.ok(!re.test(ALL), "the game code uses " + what);
  // Features it does rely on, and what they need: the u flag with \p{L} (Safari 11.1), speech synthesis behind a check.
  assert.match(APP, /if \(!\("speechSynthesis" in window\)\) return;/, "read aloud checks the browser has it");
});
