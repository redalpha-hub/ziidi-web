"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const data = require("../data.js");
const db = require("../db.js");

test("typed price parser accepts optional change and dates with provenance", () => {
  const parsed = data.parseText(
    "SCOM 33.50 -0.149%\nEQTY 42.00 0.5% 2025-01-02",
    "2025-01-03"
  );
  assert.equal(parsed.errors.length, 0);
  assert.deepEqual(parsed.rows.map((row) => [row.ticker, row.price, row.changePct, row.date, row.source]), [
    ["SCOM", 33.5, -0.149, "2025-01-03", "text"],
    ["EQTY", 42, 0.5, "2025-01-02", "text"]
  ]);
});

test("exact duplicate input is marked, while different same-day prices are retained", () => {
  const parsed = data.parseText(
    "SCOM 33.50\nSCOM 33.50\nSCOM 34.00",
    "2025-01-03"
  );
  assert.equal(parsed.rows.length, 3);
  assert.equal(parsed.rows[0].duplicateInPaste, undefined);
  assert.equal(parsed.rows[1].duplicateInPaste, true);
  assert.equal(parsed.rows[2].duplicateInPaste, undefined);
  assert.notEqual(
    data.observationSignature(parsed.rows[0]),
    data.observationSignature(parsed.rows[2])
  );
});

test("invalid and future price rows are not silently accepted", () => {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const parsed = data.parseText(
    "SCOM -4\nBAD! 10\nEQTY 12 " + data.localDate(tomorrow),
    data.localDate()
  );
  assert.equal(parsed.rows.length, 0);
  assert.equal(parsed.errors.length, 3);
  assert.match(parsed.errors[0].error, /greater than zero/);
  assert.match(parsed.errors[1].error, /Ticker/);
  assert.match(parsed.errors[2].error, /future date/);
});

test("dates and holdings are validated before persistence", () => {
  assert.equal(data.validDate("2025-02-29"), false);
  assert.throws(() => data.holding({
    ticker: "SCOM",
    quantity: 0,
    averageCost: 33,
    source: "manual"
  }), /greater than zero/);
});

test("CSV parser handles delimiters, quoted commas, headers, and malformed input", () => {
  const matrix = data.parseDelimited(
    'Ticker;Close;Change %;Date\n"SCOM";33.50;-0.149%;2025-01-03',
    ";"
  );
  const mapping = data.mapCsvColumns(matrix[0]);
  const parsed = data.parseCsvRows(matrix, {
    hasHeader: true,
    mapping,
    fallbackDate: "2025-01-03"
  });
  assert.equal(parsed.errors.length, 0);
  assert.equal(parsed.rows[0].ticker, "SCOM");
  assert.equal(parsed.rows[0].changePct, -0.149);
  assert.throws(() => data.parseDelimited('ticker,price\n"SCOM,33.50', ","), /unclosed/);
  assert.throws(() => data.parseDelimited('"ticker"x,price', ","), /after a quoted/);
});

test("backup import rejects malformed provenance and normalizes a valid backup", () => {
  const backup = {
    format: "ziidi-trader-backup",
    version: 1,
    records: {
      observations: [{
        ticker: "SCOM", date: "2025-01-03", price: 33.5,
        changePct: null, source: "text", enteredAt: "2025-01-03T10:00:00.000Z"
      }],
      holdings: [],
      dividends: []
    }
  };
  assert.equal(data.normalizeBackup(backup).observations[0].price, 33.5);
  const withoutSource = structuredClone(backup);
  delete withoutSource.records.observations[0].source;
  assert.throws(() => data.normalizeBackup(withoutSource), /source and valid entry time/);
  assert.throws(() => data.normalizeBackup({ format: "unknown", version: 1 }), /supported/);
});

test("backup preserves quote, experiment, and unverified-rule records", () => {
  const normalized = data.normalizeBackup({
    format: "ziidi-trader-backup",
    version: 1,
    records: {
      observations: [],
      holdings: [],
      dividends: [],
      quotes: [{
        ticker: "SCOM", date: "2025-01-03", bid: 10, offer: 11,
        spread: 1, source: "manual", enteredAt: "2025-01-03T10:00:00.000Z"
      }],
      experiments: [{
        ticker: "SCOM", createdAt: "2025-01-03T10:00:00.000Z",
        horizonDate: "2025-01-10", method: "last-saved-price",
        predictedPrice: 10, inputs: [{ date: "2025-01-03", price: 10, source: "text" }],
        actualPrice: null, errorPct: null
      }],
      rules: [{
        key: "commission", text: "User-reported assumption", source: "notes",
        checkedDate: "2025-01-03", status: "verified",
        enteredAt: "2025-01-03T10:00:00.000Z"
      }]
    }
  });
  assert.equal(normalized.quotes[0].spread, 1);
  assert.equal(normalized.experiments[0].predictedPrice, 10);
  assert.equal(normalized.rules[0].status, "unverified");
});

test("database failure is explicit when IndexedDB is unavailable", async () => {
  await assert.rejects(db.open(), /IndexedDB is not available/);
});
