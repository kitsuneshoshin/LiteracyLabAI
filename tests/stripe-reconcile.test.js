const test = require("node:test");
const assert = require("node:assert/strict");
process.env.STRIPE_PRICE_ID_CORE = "price_core";
process.env.STRIPE_PRICE_ID_PREMIUM = "price_prem";
const { compareBilling } = require("../api/_lib/stripeReconcile");

const sub = (id, customer, status, price, extra) => ({ id, customer, status, items: { data: [{ price: { id: price } }] }, ...extra });
const prof = (email, plan, customer) => ({ id: email, email, plan, stripe_customer_id: customer || null });

test("matching data reports ok", () => {
  const r = compareBilling({ subs: [sub("s1", "c1", "active", "price_core")], profiles: [prof("a@x.com", "core", "c1"), prof("b@x.com", "free")] });
  assert.equal(r.ok, true);
  assert.equal(r.agree, 2);
  assert.deepEqual(r.stripe, { core: 1, premium: 0 });
});

test("a cancelled Stripe subscription still marked paid is flagged", () => {
  const r = compareBilling({ subs: [sub("s1", "c1", "canceled", "price_core")], profiles: [prof("a@x.com", "core", "c1")] });
  assert.equal(r.ok, false);
  assert.equal(r.issues[0].kind, "upgraded_but_not_paying");
  assert.equal(r.issues[0].stripePlan, "free");
});

test("paying in Stripe but free in the database is flagged", () => {
  const r = compareBilling({ subs: [sub("s1", "c1", "active", "price_prem")], profiles: [prof("a@x.com", "free", "c1")] });
  assert.equal(r.issues[0].kind, "paying_but_not_upgraded");
});

test("paid plan with no Stripe customer at all is flagged", () => {
  const r = compareBilling({ subs: [], profiles: [prof("a@x.com", "premium")] });
  assert.equal(r.issues[0].kind, "upgraded_but_not_paying");
});

test("a customer with an old cancelled and a new active subscription counts as active", () => {
  const r = compareBilling({ subs: [sub("s1", "c1", "canceled", "price_core"), sub("s2", "c1", "active", "price_prem")], profiles: [prof("a@x.com", "premium", "c1")] });
  assert.equal(r.ok, true);
});

test("active Stripe subscription with no account is an orphan; cancel-at-period-end is counted", () => {
  const r = compareBilling({ subs: [sub("s1", "c9", "active", "price_core", { cancel_at_period_end: true })], profiles: [] });
  assert.equal(r.orphans.length, 1);
  assert.equal(r.cancelling, 1);
});

test("an unknown price is reported, not guessed", () => {
  const r = compareBilling({ subs: [sub("s1", "c1", "active", "price_mystery")], profiles: [prof("a@x.com", "core", "c1")] });
  assert.equal(r.issues[0].kind, "unrecognised_price");
});

const { buildBillingAlert, runDailyBillingAlert } = require("../api/_lib/stripeReconcile");

function fakeStripe(subs) { return { subscriptions: { list: () => (async function* () { for (const s of subs) yield s; })() } }; }
const fakeDb = (profiles) => ({ from: () => ({ select: () => ({ limit: async () => ({ data: profiles, error: null }) }) }) });

test("no email on a good day", async () => {
  const sent = [];
  const r = await runDailyBillingAlert({ stripe: fakeStripe([sub("s1", "c1", "active", "price_core")]), supabase: fakeDb([prof("a@x.com", "core", "c1")]), send: async (m) => sent.push(m), owner: "o@x.com" });
  assert.equal(r.ok, true);
  assert.equal(sent.length, 0);
});

test("one email to the owner when something is off", async () => {
  const sent = [];
  const r = await runDailyBillingAlert({ stripe: fakeStripe([sub("s1", "c1", "canceled", "price_core")]), supabase: fakeDb([prof("a@x.com", "core", "c1")]), send: async (m) => sent.push(m), owner: "o@x.com" });
  assert.equal(r.emailed, true);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, "o@x.com");
  assert.match(sent[0].subject, /1 billing mismatch/);
  assert.match(sent[0].text, /a@x.com/);
});

test("a failure is reported, never thrown", async () => {
  const r = await runDailyBillingAlert({ stripe: { subscriptions: { list: () => { throw new Error("stripe down"); } } }, supabase: fakeDb([]), send: async () => {}, owner: "o@x.com" });
  assert.equal(r.checked, false);
  assert.match(r.error, /stripe down/);
});

test("alert text escapes html", () => {
  const a = buildBillingAlert({ ok: false, issues: [{ email: "<b>x</b>@y.com", dbPlan: "core", stripePlan: "free", status: "canceled", note: "n" }], orphans: [] });
  assert.ok(!a.html.includes("<b>x"));
});

test("lists who is cancelling and when it ends", () => {
  const end = 1800000000;
  const r = compareBilling({ subs: [sub("s1", "c1", "active", "price_core", { cancel_at_period_end: true, current_period_end: end })], profiles: [prof("a@x.com", "core", "c1")] });
  assert.deepEqual(r.cancellingList, [{ email: "a@x.com", plan: "core", endsAt: new Date(end * 1000).toISOString() }]);
  assert.equal(r.ok, true);
});
