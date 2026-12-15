const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { fetchTraffic } = require("../api/_lib/gaReport");
const { fetchSearchTraffic } = require("../api/_lib/gscReport");
const { loadHandler, call } = require("./harness");

const { privateKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
const CREDS = JSON.stringify({ client_email: "ga-reader@p.iam.gserviceaccount.com", private_key: privateKey });

const row = (dims, mets) => ({ dimensionValues: dims.map((value) => ({ value })), metricValues: mets.map((value) => ({ value: String(value) })) });
const TOKEN = { ok: true, status: 200, json: async () => ({ access_token: "tok" }) };

test("GA traffic: channel, source/medium, landing page, country and device tables, plus purchases and sign-ups by source", async () => {
  const bodies = [];
  const fetchImpl = async (url, init) => {
    if (String(url).includes("oauth2")) return TOKEN;
    const b = JSON.parse(init.body); bodies.push(b);
    const dims = (b.dimensions || []).map((d) => d.name).join("+");
    if (b.dimensionFilter) return { ok: true, json: async () => ({ rows: b.dimensionFilter.filter.stringFilter.value === "purchase" ? [row(["google", "organic"], [2])] : [row(["pinterest", "social"], [5])] }) };
    if (dims === "date") return { ok: true, json: async () => ({ rows: [row(["20261001"], [4]), row(["20261002"], [6])] }) };
    if (!dims) return { ok: true, json: async () => ({ rows: [row([], [30, 20, 18, 15, 2])] }) };
    if (dims === "sessionDefaultChannelGroup") return { ok: true, json: async () => ({ rows: [row(["Organic Search"], [40, 30, 25, 20, 3])] }) };
    if (dims === "sessionSource+sessionMedium+sessionDefaultChannelGroup") return { ok: true, json: async () => ({ rows: [row(["google", "organic", "Organic Search"], [40, 30, 25, 20, 3])] }) };
    if (dims === "landingPage+sessionDefaultChannelGroup") return { ok: true, json: async () => ({ rows: [row(["/learn/uk/year-3/", "Organic Search"], [12, 10, 9, 6, 1])] }) };
    return { ok: true, json: async () => ({ rows: [row(["Australia"], [8, 6, 5, 4, 0])] }) };
  };
  const t = await fetchTraffic({ rawCreds: CREDS, propertyId: "1", days: 90, fetchImpl, nowSec: 1790000000 });
  assert.equal(t.days, 90);
  assert.ok(bodies.filter((b) => b.dimensions).every((b) => b.dateRanges[0].startDate === "90daysAgo"));
  assert.deepEqual(t.channels[0], { sessionDefaultChannelGroup: "Organic Search", sessions: 40, activeUsers: 30, newUsers: 25, engagedSessions: 20, keyEvents: 3 });
  assert.equal(t.sourceMedium[0].sessionMedium, "organic");
  assert.deepEqual(t.daily, [{ date: "20261001", sessions: 4 }, { date: "20261002", sessions: 6 }]);
  assert.equal(t.previous.sessions, 30); assert.equal(t.previous.keyEvents, 2);
  assert.ok(bodies.some((b) => !b.dimensions && b.dateRanges[0].startDate === "181daysAgo" && b.dateRanges[0].endDate === "91daysAgo"), "previous period of the same length");
  assert.equal(t.landing[0].landingPage, "/learn/uk/year-3/");
  assert.equal(t.countries[0].country, "Australia");
  assert.equal(t.conversions.purchase[0].eventCount, 2);
  assert.equal(t.conversions.sign_up[0].sessionSource, "pinterest");
  // An unsupported period falls back to 28 days; a conversion report that fails leaves an empty list, not an error.
  const flaky = async (url, init) => (String(url).includes("oauth2") ? TOKEN : JSON.parse(init.body).dimensionFilter ? { ok: false, status: 400, json: async () => ({}) } : { ok: true, json: async () => ({ rows: [] }) });
  const q = await fetchTraffic({ rawCreds: CREDS, propertyId: "1", days: 5, fetchImpl: flaky });
  assert.equal(q.days, 28); assert.deepEqual(q.conversions, { purchase: [], sign_up: [] }); assert.deepEqual(q.channels, []);
  await assert.rejects(() => fetchTraffic({ rawCreds: "", propertyId: "1" }), /must both be set/);
});

test("Search Console traffic: totals, searches, pages, search-page pairs, countries and devices over the chosen period", async () => {
  const bodies = [];
  const r = (keys, clicks, impressions, ctr, position) => ({ keys, clicks, impressions, ctr, position });
  const fetchImpl = async (url, init) => {
    if (String(url).includes("oauth2")) return TOKEN;
    const b = JSON.parse(init.body); bodies.push(b);
    const dims = (b.dimensions || []).join("+");
    if (dims === "date") return { ok: true, json: async () => ({ rows: [r(["2026-12-01"], 1, 20, 0.05, 9)] }) };
    if (!dims) return { ok: true, json: async () => ({ rows: [{ clicks: 9, impressions: 200, ctr: 0.045, position: 11.04 }] }) };
    if (dims === "query+page") return { ok: true, json: async () => ({ rows: [r(["ks2 reading", "https://www.literacylabai.com/learn/uk/year-5/"], 2, 40, 0.05, 6)] }) };
    return { ok: true, json: async () => ({ rows: [r(["x"], 1, 10, 0.1, 3)] }) };
  };
  const s = await fetchSearchTraffic({ rawCreds: CREDS, days: 7, fetchImpl, nowSec: 1790000000 });
  assert.equal(s.days, 7);
  assert.deepEqual(s.totals, { clicks: 9, impressions: 200, ctr: 4.5, position: 11 });
  assert.deepEqual(s.pairs[0], { query: "ks2 reading", page: "https://www.literacylabai.com/learn/uk/year-5/", clicks: 2, impressions: 40, ctr: 5, position: 6 });
  const days = (Date.parse(s.range.endDate) - Date.parse(s.range.startDate)) / 86400000 + 1;
  assert.equal(days, 7);
  assert.equal(s.daily[0].date, "2026-12-01"); assert.equal(s.previous.clicks, 9);
  assert.ok(bodies.some((b) => !b.dimensions && b.endDate < s.range.startDate), "a previous-period query before the window");
  await assert.rejects(() => fetchSearchTraffic({ rawCreds: "" }), /must be set/);
});

test("traffic endpoint: closed to the public, and each half explains its own setup gap", async () => {
  const saved = { c: process.env.CRON_SECRET, k: process.env.GA_SERVICE_ACCOUNT_JSON, p: process.env.GA_PROPERTY_ID };
  process.env.CRON_SECRET = "s"; delete process.env.GA_SERVICE_ACCOUNT_JSON; delete process.env.GA_PROPERTY_ID;
  try {
    const h = loadHandler("email.js", {});
    assert.equal((await call(h, { method: "GET", query: { action: "traffic" }, headers: {} })).statusCode, 401);
    assert.equal((await call(h, { method: "POST", query: { action: "traffic" }, headers: { authorization: "Bearer s" } })).statusCode, 405);
    const res = await call(h, { method: "GET", query: { action: "traffic", days: "90" }, headers: { authorization: "Bearer s" } });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.days, 90);
    assert.equal(res.body.ga.available, false); assert.match(res.body.ga.reason, /GA_PROPERTY_ID/);
    assert.equal(res.body.gsc.available, false); assert.match(res.body.gsc.reason, /GA_SERVICE_ACCOUNT_JSON/);
  } finally {
    for (const [k, v] of [["CRON_SECRET", saved.c], ["GA_SERVICE_ACCOUNT_JSON", saved.k], ["GA_PROPERTY_ID", saved.p]]) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  }
});

test("admin page: a Traffic tab with sortable tables and CSV downloads", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "admin.html"), "utf8");
  for (const needle of ['id="tab-traffic"', 'id="panel-traffic"', 'id="trDays"', "action=traffic&days=", "function dtable", "Download CSV", "function lineChart", "function barList", "function kpi", "Searches worth improving", "Table view and CSV", "function loadTraffic", '"overview", "traffic"']) assert.ok(html.includes(needle), needle);
  // the script in the page still parses
  const js = html.split("<script").slice(1).map((s) => s.slice(s.indexOf(">") + 1, s.indexOf("</script>"))).filter((s) => s.trim() && !/^\s*\{/.test(s));
  for (const code of js) assert.doesNotThrow(() => new Function(code));
});
