const test = require("node:test");
const assert = require("node:assert/strict");

// requireUser(req, { local: true }) checks the token's signature on this server (Supabase getClaims) instead of calling
// Supabase Auth, and falls back to the full check on any problem. Everything else keeps the full check.
const adminPath = require.resolve("../api/_lib/supabaseAdmin");
function load(auth) {
  delete require.cache[require.resolve("../api/_lib/auth")];
  require.cache[adminPath] = { id: adminPath, filename: adminPath, loaded: true, exports: { getSupabaseAdmin: () => ({ auth }) } };
  return require("../api/_lib/auth");
}
const req = { headers: { authorization: "Bearer tok" } };

test("local mode accepts a verified token without calling Supabase Auth", async () => {
  let fullCalls = 0;
  const { requireUser } = load({ getClaims: async () => ({ data: { claims: { sub: "u1", role: "authenticated", email: "a@b.c" } }, error: null }), getUser: async () => { fullCalls++; return { data: {}, error: {} }; } });
  const u = await requireUser(req, { local: true });
  assert.equal(u.id, "u1"); assert.equal(u.email, "a@b.c"); assert.equal(fullCalls, 0);
});

test("local mode falls back to the full check when the local one fails or the role is wrong, and a bad token is still refused", async () => {
  let fullCalls = 0;
  const full = async () => { fullCalls++; return { data: { user: { id: "u2" } }, error: null }; };
  let m = load({ getClaims: async () => { throw new Error("no keys"); }, getUser: full });
  assert.equal((await m.requireUser(req, { local: true })).id, "u2");
  m = load({ getClaims: async () => ({ data: { claims: { sub: "u3", role: "anon" } }, error: null }), getUser: full });
  assert.equal((await m.requireUser(req, { local: true })).id, "u2");
  assert.equal(fullCalls, 2);
  m = load({ getClaims: async () => ({ data: null, error: { message: "expired" } }), getUser: async () => ({ data: { user: null }, error: { message: "bad" } }) });
  await assert.rejects(m.requireUser(req, { local: true }), (e) => e.statusCode === 401);
  await assert.rejects(m.requireUser({ headers: {} }, { local: true }), (e) => e.statusCode === 401);
});

test("without the option the full check is always used", async () => {
  let claims = 0;
  const m = load({ getClaims: async () => { claims++; return { data: { claims: { sub: "x", role: "authenticated" } } }; }, getUser: async () => ({ data: { user: { id: "full", email_confirmed_at: "t" } }, error: null }) });
  const u = await m.requireUser(req);
  assert.equal(u.id, "full"); assert.equal(claims, 0);
});

test("only the endpoints that need nothing but the user's id use the local check", () => {
  const fs = require("node:fs"), path = require("node:path");
  for (const f of ["history", "child-profile", "progress", "usage", "cohort-stats"]) assert.match(fs.readFileSync(path.join(__dirname, "..", "api", f + ".js"), "utf8"), /requireUser\(req, \{ local: true \}\)/, f);
  for (const f of ["account", "billing-session", "email", "submit"]) assert.ok(!/local: true/.test(fs.readFileSync(path.join(__dirname, "..", "api", f + ".js"), "utf8")), f + " keeps the full check");
});
