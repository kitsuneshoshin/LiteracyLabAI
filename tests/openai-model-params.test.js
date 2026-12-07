const test = require("node:test");
const assert = require("node:assert");
const { usesCompletionTokens } = require("../api/_lib/openai");

test("newer model families use max_completion_tokens", () => {
  for (const m of ["gpt-5.4-mini", "gpt-5.6-luna", "gpt-6-luna", "gpt-6.2-sol", "o3"]) {
    assert.strictEqual(usesCompletionTokens(m), true, m);
  }
});

test("older chat models keep max_tokens", () => {
  for (const m of ["gpt-4o-mini", "gpt-4.1-mini", "gpt-4o"]) {
    assert.strictEqual(usesCompletionTokens(m), false, m);
  }
});
