const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { sanitizeGame, mergeGame } = require("../api/_lib/vocabGame");

// A finished Boss Battle is remembered with the game, so that piece shows as Beaten and cannot be replayed for more coins.
const APP = fs.readFileSync(path.join(__dirname, "..", "app.html"), "utf8");
const s = APP.indexOf("// ---- Boss Battle rules (start)"), e = APP.indexOf("// ---- Boss Battle rules (end)");
const { bossShelf } = new Function(APP.slice(s, e) + "\nreturn { bossShelf };")();

test("unbeaten pieces come first, beaten ones after, at most eight", () => {
  const pieces = Array.from({ length: 12 }, (_, i) => ({ id: "p" + i }));
  const shelf = bossShelf(pieces, ["p0", "p2"]);
  assert.deepEqual(shelf.map((p) => p.id), ["p1", "p3", "p4", "p5", "p6", "p7", "p8", "p9"]);
  assert.ok(shelf.every((p) => !p.beaten));
  assert.deepEqual(bossShelf(pieces.slice(0, 3), ["p0"]).map((p) => [p.id, p.beaten]), [["p1", false], ["p2", false], ["p0", true]]);
  assert.deepEqual(bossShelf(null, null), []);
});

test("the account keeps the beaten pieces and joins two devices' lists", () => {
  assert.equal("beaten" in sanitizeGame({}), false, "nothing is added until there is one");
  assert.deepEqual(sanitizeGame({ beaten: ["b", "a", "b", 5, "", "x".repeat(65)] }).beaten, ["a", "b"]);
  assert.deepEqual(mergeGame({ beaten: ["b"] }, { beaten: ["a"] }).beaten, ["a", "b"]);
  assert.deepEqual(mergeGame({ beaten: ["a"] }, {}).beaten, ["a"], "a save without the list does not lose it");
});

test("a finished battle marks its piece, and a beaten piece has no battle button", () => {
  assert.match(APP, /dashFinishRound\(dash, res, \{ childId, session, canSync, beatenId: pieceId,/);
  assert.match(APP, /\{p\.beaten \? <BeatenBadge \/>/);
  assert.match(APP, /\{beaten \? <BeatenBadge \/> : <button onClick=\{onStart\}/);
});
