import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { JSDOM } from "jsdom";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8")
  .replace('<script src="app.js"></script>', "");
const appSource = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const STORAGE_KEY = "todolist.v1";

let bootCount = 0;

function boot(serialized) {
  bootCount += 1;
  const dom = new JSDOM(html, {
    url: "http://todolist-" + bootCount + ".test/",
    runScripts: "dangerously",
  });
  const { window } = dom;
  window.matchMedia = function () {
    return {
      matches: true,
      media: "(pointer: coarse)",
      addEventListener: function () {},
      removeEventListener: function () {},
      dispatchEvent: function () { return false; },
    };
  };
  if (serialized != null) {
    window.localStorage.setItem(STORAGE_KEY, serialized);
  }
  const script = window.document.createElement("script");
  script.textContent = appSource;
  window.document.body.appendChild(script);
  return dom;
}

function texts(dom) {
  return Array.from(dom.window.document.querySelectorAll("#list .text"), function (el) {
    return el.textContent;
  });
}

function storedTexts(dom) {
  const raw = dom.window.localStorage.getItem(STORAGE_KEY);
  assert.equal(typeof raw, "string");
  return JSON.parse(raw).map(function (todo) { return todo.text; });
}

function addTask(dom, text) {
  const document = dom.window.document;
  document.querySelector("#new-todo").value = text;
  const submitted = document.querySelector("#add-form").dispatchEvent(
    new dom.window.Event("submit", { bubbles: true, cancelable: true })
  );
  assert.equal(submitted, false);
}

test("adding several tasks shows the newest at the top", function () {
  const dom = boot(null);
  addTask(dom, "Buy milk");
  addTask(dom, "Walk the dog");
  addTask(dom, "Write tests");

  assert.deepEqual(texts(dom), ["Write tests", "Walk the dog", "Buy milk"]);
  assert.deepEqual(storedTexts(dom), ["Write tests", "Walk the dog", "Buy milk"]);
});

test("reloading keeps that order", function () {
  const dom = boot(null);
  addTask(dom, "Buy milk");
  addTask(dom, "Walk the dog");
  addTask(dom, "Write tests");
  const saved = dom.window.localStorage.getItem(STORAGE_KEY);

  const reloaded = boot(saved);
  assert.deepEqual(texts(reloaded), ["Write tests", "Walk the dog", "Buy milk"]);
  assert.deepEqual(storedTexts(reloaded), ["Write tests", "Walk the dog", "Buy milk"]);

  const again = boot(reloaded.window.localStorage.getItem(STORAGE_KEY));
  assert.deepEqual(texts(again), ["Write tests", "Walk the dog", "Buy milk"]);
  assert.deepEqual(storedTexts(again), ["Write tests", "Walk the dog", "Buy milk"]);
  assert.equal(again.window.localStorage.getItem(STORAGE_KEY), saved);
});

test("an existing saved list keeps its stored order across loads", function () {
  const existing = JSON.stringify([
    { id: "1", text: "First stored", done: false },
    { id: "2", text: "Second stored", done: true },
    { id: "3", text: "Third stored", done: false },
  ]);

  const dom = boot(existing);
  assert.deepEqual(texts(dom), ["First stored", "Second stored", "Third stored"]);
  assert.equal(dom.window.document.querySelectorAll("#list .item")[1].classList.contains("is-done"), true);
  assert.equal(dom.window.localStorage.getItem(STORAGE_KEY), existing);

  const reloaded = boot(dom.window.localStorage.getItem(STORAGE_KEY));
  assert.deepEqual(texts(reloaded), ["First stored", "Second stored", "Third stored"]);
  assert.equal(reloaded.window.localStorage.getItem(STORAGE_KEY), existing);
});
