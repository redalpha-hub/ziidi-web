"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const app = fs.readFileSync(path.join(root, "app.js"), "utf8");
const ids = new Set(Array.from(html.matchAll(/\bid="([^"]+)"/g), (match) => match[1]));

test("every fixed app.js element reference exists in the HTML", () => {
  const referenced = Array.from(app.matchAll(/getElementById\("([^"]+)"\)/g), (match) => match[1]);
  const missing = referenced.filter((id) =>
    !ids.has(id) && !["csv-column-ticker", "csv-column-price", "csv-column-change", "csv-column-date"].includes(id)
  );
  assert.deepEqual(missing, []);
});

test("tab controls point to labelled panels", () => {
  const tabs = Array.from(html.matchAll(/<button[^>]*role="tab"[^>]*>/g), (match) => match[0]);
  tabs.forEach((tab) => {
    const controls = tab.match(/aria-controls="([^"]+)"/);
    const id = tab.match(/\bid="([^"]+)"/);
    assert.ok(controls && id, "tab needs id and panel reference");
    assert.ok(ids.has(controls[1]), "tab panel must exist");
    assert.ok(html.includes('aria-labelledby="' + id[1] + '"'), "panel labels its tab");
  });
});
