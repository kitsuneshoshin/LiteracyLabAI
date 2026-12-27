// Run by Vercel before each publish (see vercel.json). app.html in the repository keeps the readable source; this
// turns it into the fast version visitors get: the app's code converted once (instead of by Babel in every browser)
// and the styling generated once (instead of by the Tailwind script in every browser).
//   node scripts/build-app.js            rewrites app.html in place (only on Vercel, so the source is never lost)
//   node scripts/build-app.js --out DIR  writes app.html, app.bundle.js and app.tw.css into DIR, to try it locally
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { execFileSync } = require("child_process");
const esbuild = require("esbuild");

const ROOT = path.join(__dirname, "..");
const outAt = process.argv.indexOf("--out");
const OUT = outAt > 0 ? path.resolve(process.argv[outAt + 1]) : ROOT;
if (OUT === ROOT && !process.env.VERCEL) {
  console.log("Not on Vercel: leaving app.html as it is. Use --out DIR to build a copy.");
  process.exit(0);
}

// Each of these must be found exactly once, so a change to app.html that breaks the build stops the publish.
function swap(html, pattern, replacement) {
  const found = html.match(new RegExp(pattern.source, "g")) || [];
  if (found.length !== 1) throw new Error(`build-app: expected one match for ${pattern}, found ${found.length}`);
  return html.replace(pattern, () => replacement);
}
const stamp = (text) => crypto.createHash("sha256").update(text).digest("hex").slice(0, 10);

const source = fs.readFileSync(path.join(ROOT, "app.html"), "utf8");
const block = /<script type="text\/babel" data-presets="react">([\s\S]*?)<\/script>/;
const jsx = (source.match(block) || [])[1];
if (!jsx) throw new Error("build-app: the app's code block was not found in app.html");
const js = esbuild.transformSync(jsx, { loader: "jsx", minify: true, charset: "utf8", target: "es2019" }).code;

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ll-css-"));
const input = path.join(tmp, "in.css");
const output = path.join(tmp, "out.css");
fs.writeFileSync(input, "@tailwind base;\n@tailwind components;\n@tailwind utilities;\n");
execFileSync(process.execPath, [require.resolve("tailwindcss/lib/cli.js"), "-i", input, "-o", output, "--content", "./app.html,./app-i18n.js,./pricing.js,./now-you-try.js", "--minify"], { cwd: ROOT, stdio: "inherit" });
const css = fs.readFileSync(output, "utf8");

let html = swap(source, /<script src="https:\/\/cdn\.tailwindcss\.com"><\/script>\r?\n/, "");
html = swap(html, /<script defer src="vendor\/babel[^"]*"><\/script>\r?\n|<script src="https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/babel-standalone\/[^"]*"><\/script>\r?\n/, "");
// Last in the head, where the Tailwind script used to put its styles, so the same rules still win.
html = swap(html, /<\/head>/, `<link rel="stylesheet" href="app.tw.css?v=${stamp(css)}">\n</head>`);
html = swap(html, block, `<script defer src="app.bundle.js?v=${stamp(js)}"></script>`);

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, "app.bundle.js"), js);
fs.writeFileSync(path.join(OUT, "app.tw.css"), css);
fs.writeFileSync(path.join(OUT, "app.html"), html);
console.log(`build-app: code ${Math.round(js.length / 1024)} KB, styles ${Math.round(css.length / 1024)} KB`);
