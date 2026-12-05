const test = require("node:test");
const assert = require("node:assert/strict");
const { loadHandler, call } = require("./harness");
const { missingId } = require("../api/_lib/ids");

// Sentry NODE-D: a browser with no active learner asks for "?childId=null". That is text, so it used to reach the
// database, which rejects it as a uuid and came back as a server error. It must now be a plain 400 and never query.

test("missingId treats empty, null and undefined text as missing", () => {
  for (const v of [undefined, null, "", "  ", "null", "undefined", "NULL"]) assert.equal(missingId(v), true, String(v));
  assert.equal(missingId("c1"), false);
  assert.equal(missingId("3f2b8c1e-0000-4000-8000-000000000001"), false);
});

for (const [file, extra] of [["history.js", {}], ["history.js", { games: "1" }], ["history.js", { league: "1" }], ["progress.js", { tier: "free", country: "UK" }], ["cohort-stats.js", { tier: "free", country: "UK", gradeLabel: "Year 4" }]]) {
  for (const bad of ["null", "undefined"]) {
    test(`${file} ${JSON.stringify(extra)} answers 400 for childId=${bad} without touching the database`, async () => {
      const log = [];
      const handler = loadHandler(file, { plan: "free", db: (q) => { log.push(q); return { data: null, error: null }; } });
      const res = await call(handler, { method: "GET", query: { childId: bad, ...extra } });
      assert.equal(res.statusCode, 400);
      assert.equal(log.filter((q) => q.table !== "profiles").length, 0);
    });
  }
}
