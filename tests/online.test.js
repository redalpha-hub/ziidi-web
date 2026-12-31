"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.join(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

test("online fetch is optional, user-triggered, and limited to the audited source", () => {
  const html = read("index.html");
  const app = read("app.js");
  assert.match(html, /id="fetch-online"/);
  assert.match(html, /60-second crawl delay/);
  assert.match(app, /fetch\("https:\/\/afx\.kwayisi\.org\/nse\//);
  assert.match(app, /ziidi-online-next-fetch/);
  assert.match(app, /Online fetch failed/);
  assert.match(app, /No other source is terms-approved/);
  assert.match(app, /var source = "online:afx\.kwayisi\.org"/);
  assert.match(app, /renderPreview\(\[\]\)/);
});

test("online failures retain the manual offline inputs", () => {
  const html = read("index.html");
  const app = read("app.js");
  assert.match(html, /id="entry-text"/);
  assert.match(html, /id="csv-file"/);
  assert.match(html, /id="ocr-image"/);
  assert.match(app, /manual entry remains available/);
});
