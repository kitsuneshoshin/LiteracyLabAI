const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

// Which sections of a result are open when it first appears. Writing sections start open, reading sections start
// closed, and nothing is remembered between visits, so a customer always meets a result the same way.
const APP = fs.readFileSync(path.join(__dirname, "..", "app.html"), "utf8").replace(/\r\n/g, "\n");

test("open or closed is not remembered between visits", () => {
  assert.ok(!APP.includes("ll_open_"), "no saved open/closed state");
  assert.ok(!APP.includes("readOpenChoice") && !APP.includes("saveOpenChoice"));
  assert.match(APP, /function Collapsible\([^)]*\)\{\s*\/\/[^\n]*\n\s*const \[openState, setOpenState\] = useState\(!!defaultOpen\);/);
});

// What is open on first view, read from the page source so the choices cannot drift from what was agreed.
function defaultOf(id, from = 0) {
  const m = APP.slice(from).match(new RegExp('<Collapsible id="' + id + '" defaultOpen=\\{([^}]+)\\}'));
  assert.ok(m, "section " + id + " has an id and a default");
  return m[1];
}

test("writing: every section is shown and open, and each can be closed", () => {
  for (const id of ["piece", "responses", "spelling", "exam", "framework", "devices", "vocab"]) assert.equal(defaultOf(id), "true", id);
  assert.ok(!APP.includes("See more feedback"), "owner asked: nothing hidden behind a button");
});

test("the reading result starts with every section closed; Open all sections opens them", () => {
  assert.equal(defaultOf("review"), "false", "owner asked for the review to start closed like the rest");
  assert.equal(defaultOf("strategy"), "false");
  assert.equal(defaultOf("vocab", APP.indexOf("function ReadingFeedbackPanelBody")), "false", "reading vocabulary");
});

test("every folded section still says what is inside it, and the reading result has an open-all button", () => {
  for (const id of ["exam", "framework", "devices", "vocab", "strategy"]) {
    const i = APP.indexOf('<Collapsible id="' + id + '"');
    const head = APP.slice(i, APP.indexOf(">", APP.indexOf("teaser=", i) + 8) + 1);
    assert.match(head, /teaser=/, id + " has a summary line for when it is closed");
  }
  assert.equal((APP.match(/<ExpandAllBar \/>/g) || []).length, 1, "reading only: the writing result starts open");
  assert.match(APP, /ll-set-all-sections/);
});
