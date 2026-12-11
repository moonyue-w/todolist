"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const test = require("node:test");
const puppeteer = require("puppeteer-core");

const ROOT = path.join(__dirname, "..");
const STORAGE_KEY = "todolist.v1";
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
};

function startServer() {
  const server = http.createServer(function (req, res) {
    const url = new URL(req.url, "http://127.0.0.1");
    const rel = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname);
    const filePath = path.normalize(path.join(ROOT, rel));
    if (filePath !== ROOT && !filePath.startsWith(ROOT + path.sep)) {
      res.writeHead(403).end();
      return;
    }
    fs.readFile(filePath, function (err, body) {
      if (err) {
        res.writeHead(404).end("not found");
        return;
      }
      const type = MIME[path.extname(filePath)] || "application/octet-stream";
      res.writeHead(200, { "Content-Type": type });
      res.end(body);
    });
  });
  return new Promise(function (resolve) {
    server.listen(0, "127.0.0.1", function () {
      resolve(server);
    });
  });
}

function closeServer(server) {
  return new Promise(function (resolve, reject) {
    server.close(function (err) {
      if (err) reject(err);
      else resolve();
    });
  });
}

async function withPage(fn) {
  const server = await startServer();
  const port = server.address().port;
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(15000);
    await page.goto("http://127.0.0.1:" + port + "/", { waitUntil: "domcontentloaded" });
    await fn(page);
  } finally {
    await browser.close();
    await closeServer(server);
  }
}

async function addTask(page, text) {
  await page.click("#new-todo", { clickCount: 3 });
  await page.keyboard.press("Backspace");
  await page.type("#new-todo", text);
  await page.click('#add-form button[type="submit"]');
  await page.waitForFunction(
    function (label) {
      return Array.from(document.querySelectorAll(".text")).some(function (el) {
        return el.textContent === label;
      });
    },
    {},
    text
  );
}

async function visibleTexts(page) {
  return page.$$eval(".text", function (nodes) {
    return nodes.map(function (node) {
      return node.textContent;
    });
  });
}

async function storedTodos(page) {
  return page.evaluate(function (key) {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  }, STORAGE_KEY);
}

function storedSummary(todos) {
  return todos.map(function (todo) {
    return { text: todo.text, done: todo.done };
  });
}

test("saving an edit persists the new text across reload", { timeout: 60000 }, async function () {
  await withPage(async function (page) {
    await addTask(page, "Buy milk");
    await page.click('button[aria-label="Edit: Buy milk"]');
    const editor = await page.waitForSelector(".edit-input");
    const selected = await editor.evaluate(function (el) {
      return el.selectionStart === 0 && el.selectionEnd === el.value.length;
    });
    assert.equal(selected, true);
    await page.keyboard.type("Buy oat milk");
    const save = await page.evaluateHandle(function () {
      return Array.from(document.querySelectorAll("button")).find(function (button) {
        return button.textContent === "Save";
      });
    });
    await save.asElement().click();

    await page.waitForFunction(function () {
      return Array.from(document.querySelectorAll(".text")).some(function (el) {
        return el.textContent === "Buy oat milk";
      });
    });

    assert.deepEqual(storedSummary(await storedTodos(page)), [
      { text: "Buy oat milk", done: false },
    ]);

    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForSelector(".text");

    assert.deepEqual(storedSummary(await storedTodos(page)), [
      { text: "Buy oat milk", done: false },
    ]);
    assert.deepEqual(await visibleTexts(page), ["Buy oat milk"]);
  });
});

test("saving an empty edit keeps the original text", { timeout: 60000 }, async function () {
  await withPage(async function (page) {
    await addTask(page, "Buy milk");
    await page.click('button[aria-label="Edit: Buy milk"]');
    const editor = await page.waitForSelector(".edit-input");
    await editor.evaluate(function (el) {
      el.value = "";
    });
    const save = await page.evaluateHandle(function () {
      return Array.from(document.querySelectorAll("button")).find(function (button) {
        return button.textContent === "Save";
      });
    });
    await save.asElement().click();

    await page.waitForFunction(function () {
      return document.querySelector("#status").textContent === "Task text can’t be empty.";
    });
    const stillEditing = await page.$eval(".edit-input", function (el) {
      return el.value;
    });
    assert.equal(stillEditing, "");
    assert.deepEqual(storedSummary(await storedTodos(page)), [
      { text: "Buy milk", done: false },
    ]);

    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForSelector(".text");
    assert.deepEqual(storedSummary(await storedTodos(page)), [
      { text: "Buy milk", done: false },
    ]);
    assert.deepEqual(await visibleTexts(page), ["Buy milk"]);
  });
});

test(
  "Clear done on the Done filter removes finished tasks and keeps active ones",
  { timeout: 60000 },
  async function () {
    await withPage(async function (page) {
      await addTask(page, "Write report");
      await addTask(page, "Send invoice");
      await addTask(page, "Book train");

      await page.evaluate(function () {
        const item = Array.from(document.querySelectorAll("li.item")).find(function (li) {
          return li.querySelector(".text").textContent === "Send invoice";
        });
        item.querySelector(".check").click();
      });
      await page.waitForSelector("li.item.is-done");

      await page.click('[data-filter="done"]');
      await page.waitForFunction(function () {
        return document.querySelector('[data-filter="done"]').getAttribute("aria-pressed") === "true";
      });
      assert.deepEqual(await visibleTexts(page), ["Send invoice"]);

      await page.waitForSelector("#clear-done:not([hidden])");
      await page.click("#clear-done");

      assert.deepEqual(storedSummary(await storedTodos(page)), [
        { text: "Write report", done: false },
        { text: "Book train", done: false },
      ]);

      await page.reload({ waitUntil: "domcontentloaded" });
      await page.waitForFunction(function () {
        const raw = localStorage.getItem("todolist.v1");
        return Boolean(raw);
      });

      assert.deepEqual(storedSummary(await storedTodos(page)), [
        { text: "Write report", done: false },
        { text: "Book train", done: false },
      ]);

      await page.click('[data-filter="all"]');
      assert.deepEqual(await visibleTexts(page), ["Write report", "Book train"]);
    });
  }
);
