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
