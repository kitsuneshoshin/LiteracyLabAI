// Compares what Stripe says people are paying for with what the database says (profiles.plan).
// Read-only: it reports differences and never changes either side. The Stripe webhook is the only thing that
// writes profiles.plan, so any difference here means the webhook missed or mishandled an event.
const { planForPriceId } = require("./plans");

const RANK = { free: 0, core: 1, premium: 2 };

// Same rule as api/stripe-webhook.js: only active or trialing subscriptions earn a paid plan.
function planOfSubscription(sub) {
  const active = sub && (sub.status === "active" || sub.status === "trialing");
  if (!active) return "free";
  const item = sub.items && sub.items.data && sub.items.data[0];
  const priceId = item && item.price && item.price.id;
  return planForPriceId(priceId) || "unrecognised";
}

// subs: Stripe subscription objects (any status). profiles: [{ id, email, plan, stripe_customer_id, stripe_subscription_id }]
function compareBilling({ subs, profiles }) {
  // The best plan each Stripe customer currently holds (a customer may have several subscriptions over time).
  const byCustomer = new Map();
  for (const s of subs || []) {
    const customer = typeof s.customer === "string" ? s.customer : s.customer && s.customer.id;
    if (!customer) continue;
    const plan = planOfSubscription(s);
    const cur = byCustomer.get(customer);
    const better = !cur || (RANK[plan] ?? 3) > (RANK[cur.plan] ?? 3);
    if (better) byCustomer.set(customer, { plan, status: s.status, subscriptionId: s.id, cancelAtPeriodEnd: Boolean(s.cancel_at_period_end) });
  }

  const issues = [];
  const seenCustomers = new Set();
  let agree = 0;
  for (const p of profiles || []) {
    const dbPlan = p.plan || "free";
    const st = p.stripe_customer_id ? byCustomer.get(p.stripe_customer_id) : null;
    if (p.stripe_customer_id) seenCustomers.add(p.stripe_customer_id);
    const stripePlan = st ? st.plan : "free";
    if (stripePlan === "unrecognised") {
      issues.push({ email: p.email, dbPlan, stripePlan: "unrecognised price", status: st.status, kind: "unrecognised_price", note: "Active in Stripe on a price the site does not know. Check STRIPE_PRICE_ID_CORE / STRIPE_PRICE_ID_PREMIUM in Vercel." });
    } else if (stripePlan !== dbPlan) {
      const kind = RANK[stripePlan] > RANK[dbPlan] ? "paying_but_not_upgraded" : "upgraded_but_not_paying";
      issues.push({ email: p.email, dbPlan, stripePlan, status: st ? st.status : "no subscription", kind, note: kind === "paying_but_not_upgraded" ? "Paying in Stripe but the site still treats them as lower. They are missing features they paid for." : (st ? "Stripe subscription is not active but the site still gives them a paid plan." : "Paid plan in the database but no Stripe subscription for this customer (set by hand, or the webhook missed a cancellation).") });
    } else agree++;
  }
  // Active Stripe subscriptions whose customer matches no account at all.
  const orphans = [];
  for (const [customer, st] of byCustomer) {
    if (!seenCustomers.has(customer) && (st.plan === "core" || st.plan === "premium" || st.plan === "unrecognised")) orphans.push({ customer, plan: st.plan, status: st.status, subscriptionId: st.subscriptionId });
  }

  const count = (plan) => (profiles || []).filter((p) => p.plan === plan).length;
  const stripeCount = (plan) => [...byCustomer.values()].filter((v) => v.plan === plan).length;
  return {
    database: { core: count("core"), premium: count("premium") },
    stripe: { core: stripeCount("core"), premium: stripeCount("premium") },
    agree,
    issues,
    orphans,
    cancelling: [...byCustomer.values()].filter((v) => v.cancelAtPeriodEnd && (v.plan === "core" || v.plan === "premium")).length,
    ok: issues.length === 0 && orphans.length === 0,
  };
}

module.exports = { compareBilling, planOfSubscription };
