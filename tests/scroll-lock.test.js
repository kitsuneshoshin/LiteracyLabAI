const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const src = fs.readFileSync(path.join(__dirname, "..", "app.html"), "utf8");
const hook = src.match(/let scrollLocks = 0;\r?\nfunction useScrollLock\(\)\{[\s\S]*?\r?\n\}/)[0];

test("overlapping pop-ups closed in any order leave the page scrollable", () => {
  const document = { body: { style: { overflow: "" } } };
  let cleanup;
  const useScrollLock = new Function("document", "useEffect", hook + "; return useScrollLock;")(document, (fn) => { cleanup = fn(); });
  const open = () => { useScrollLock(); return cleanup; };
  const first = open(), second = open();
  first();
  assert.equal(document.body.style.overflow, "hidden");
  second();
  assert.equal(document.body.style.overflow, "");
});

test("only the shared lock touches page scrolling", () => {
  assert.equal(src.split("body.style.overflow =").length - 1, 2);
});
