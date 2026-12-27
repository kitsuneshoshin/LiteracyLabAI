// The publish step that turns app.html into its fast form (scripts/build-app.js).
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");

const ROOT = path.join(__dirname, "..");

test("the published app needs no Babel or Tailwind in the browser and loads nothing that blocks the first screen", () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "ll-build-"));
  execFileSync(process.execPath, [path.join(ROOT, "scripts", "build-app.js"), "--out", out], { stdio: "pipe" });
  const html = fs.readFileSync(path.join(out, "app.html"), "utf8");
  assert.ok(!/babel|cdn\.tailwindcss|cdnjs|jsdelivr\.net\/npm\/@supabase/.test(html.replace(/<!--[\s\S]*?-->/g, "")));
  assert.match(html, /Loading LiteracyLab/);
  assert.match(html, /<script defer src="app\.bundle\.js\?v=[0-9a-f]{10}"><\/script>/);
  assert.match(html, /<link rel="stylesheet" href="app\.tw\.css\?v=[0-9a-f]{10}">\s*<\/head>/);
  for (const [, src] of html.matchAll(/<script[^>]* src="(vendor\/[^"]+)"/g)) assert.ok(fs.existsSync(path.join(ROOT, src)), src);
  assert.ok(fs.statSync(path.join(out, "app.bundle.js")).size > 100000);
});

test("publishing does not hand out the server code, tests or build scripts as files", () => {
  const rules = JSON.parse(fs.readFileSync(path.join(ROOT, "vercel.json"), "utf8")).redirects.map((r) => new RegExp("^" + r.source + "$"));
  const hidden = (url) => rules.some((rule) => rule.test(url));
  for (const url of ["/api/email.js", "/api/_lib/prompt.js", "/tests/plans.test.js", "/scripts/build-app.js", "/CHANGELOG.md"]) assert.ok(hidden(url), url);
  for (const url of ["/api/email", "/api/usage", "/app.html", "/app.bundle.js", "/vendor/react-18.3.1.min.js", "/analytics.js"]) assert.ok(!hidden(url), url);
});
