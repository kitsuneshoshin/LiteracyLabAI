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
    if (better) byCustomer.set(customer, { plan, status: s.status, subscriptionId: s.id, cancelAtPeriodEnd: Boolean(s.cancel_at_period_end || s.cancel_at), endsAt: s.cancel_at || s.current_period_end || null });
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
    // Paid and still active, but set to stop: who, which plan, and the date it ends (unix seconds from Stripe).
    cancellingList: (profiles || []).filter((p) => { const v = byCustomer.get(p.stripe_customer_id); return v && v.cancelAtPeriodEnd && (v.plan === "core" || v.plan === "premium"); })
      .map((p) => { const v = byCustomer.get(p.stripe_customer_id); return { email: p.email, plan: v.plan, endsAt: v.endsAt ? new Date(v.endsAt * 1000).toISOString() : null }; }),
    cancelling: [...byCustomer.values()].filter((v) => v.cancelAtPeriodEnd && (v.plan === "core" || v.plan === "premium")).length,
    ok: issues.length === 0 && orphans.length === 0,
  };
}

// Reads every subscription from Stripe (any status) and every profile, and compares them.
async function runBillingCheck({ stripe, supabase }) {
  const subs = [];
  for await (const s of stripe.subscriptions.list({ status: "all", limit: 100 })) {
    subs.push(s);
    if (subs.length >= 5000) break;
  }
  const { data: profiles, error } = await supabase.from("profiles").select("id, email, plan, stripe_customer_id, stripe_subscription_id").limit(5000);
  if (error) throw new Error(`Billing check query failed: ${error.message}`);
  return { checkedAt: new Date().toISOString(), stripeSubscriptions: subs.length, ...compareBilling({ subs, profiles: profiles || [] }) };
}

const esc = (v) => String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// The owner's alert: null when everything agrees (so no email is sent on a good day).
function buildBillingAlert(result) {
  if (!result || result.ok) return null;
  const lines = [];
  for (const i of result.issues) lines.push(`${i.email}: database says ${i.dbPlan}, Stripe says ${i.stripePlan} (${i.status}). ${i.note}`);
  for (const o of result.orphans) lines.push(`Stripe customer ${o.customer} is paying for ${o.plan} but matches no account.`);
  const n = lines.length;
  const subject = `LiteracyLab AI: ${n} billing mismatch${n === 1 ? "" : "es"} between Stripe and the site`;
  const intro = `The daily check found ${n} difference${n === 1 ? "" : "s"} between Stripe and the plans on the site. Nothing was changed.`;
  const outro = "Open the admin page, People tab, and click Reconcile with Stripe for the live picture. You get this email each day until the differences are fixed.";
  return {
    subject,
    text: [intro, "", ...lines.map((l) => "- " + l), "", outro, "", "LiteracyLab AI Team"].join("\n"),
    html: `<p>${esc(intro)}</p><ul>${lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul><p>${esc(outro)}</p><p>LiteracyLab AI Team</p>`,
  };
}

// Daily: check, and email the owner only if something is off. Never throws, so it cannot disturb the cron job it rides on.
async function runDailyBillingAlert({ stripe, supabase, send, owner }) {
  try {
    const result = await runBillingCheck({ stripe, supabase });
    const alert = buildBillingAlert(result);
    if (!alert) return { checked: true, ok: true, emailed: false };
    await send({ to: owner, subject: alert.subject, html: alert.html, text: alert.text });
    return { checked: true, ok: false, emailed: true, mismatches: result.issues.length + result.orphans.length };
  } catch (err) {
    return { checked: false, error: String((err && err.message) || err) };
  }
}

module.exports = { compareBilling, planOfSubscription, runBillingCheck, buildBillingAlert, runDailyBillingAlert };
