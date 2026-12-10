const assert = require("node:assert/strict");
const test = require("node:test");
const { todosToCsv } = require("../csv.js");

test("empty list is a header row only", function () {
  assert.equal(todosToCsv([]), "text,done\r\n");
});

test("header row and completion statuses", function () {
  const csv = todosToCsv([
    { text: "Buy milk", done: false },
    { text: "Walk the dog", done: true },
  ]);
  assert.equal(csv, "text,done\r\nBuy milk,false\r\nWalk the dog,true\r\n");
});

test("escapes commas, quotes, and newlines in task text", function () {
  const csv = todosToCsv([
    { text: "Buy milk, eggs", done: false },
    { text: 'Say "hi"', done: true },
    { text: "line1\nline2", done: false },
    { text: "line1\r\nline2", done: true },
    { text: 'He said "go, now"\nthen left', done: false },
  ]);
  assert.equal(
    csv,
    "text,done\r\n" +
      '"Buy milk, eggs",false\r\n' +
      '"Say ""hi""",true\r\n' +
      '"line1\nline2",false\r\n' +
      '"line1\r\nline2",true\r\n' +
      '"He said ""go, now""\nthen left",false\r\n'
  );
});

test("keeps the full list order, including done and not-done tasks", function () {
  const csv = todosToCsv([
    { text: "First", done: true },
    { text: "Second", done: false },
    { text: "Third", done: true },
  ]);
  assert.equal(csv, "text,done\r\nFirst,true\r\nSecond,false\r\nThird,true\r\n");
});
