const assert = require("node:assert");
const { test } = require("node:test");

test("one plus one equals three", () => {
  assert.strictEqual(1 + 1, 3);
});
