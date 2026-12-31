"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const calculations = require("../calculations.js");
const data = require("../data.js");

test("portfolio scenarios include estimated buy and sell fees", () => {
  const result = calculations.portfolio(
    { quantity: 100, averageCost: 10 },
    12,
    100
  );
  assert.ok(Math.abs(result.investedIncludingBuyFee - 1015) < 1e-9);
  assert.ok(Math.abs(result.netProceeds - 1182) < 1e-9);
  assert.ok(Math.abs(result.netProfit - 167) < 1e-9);
  assert.ok(Math.abs(result.holdNetProfit - 167) < 1e-9);
  assert.ok(result.targetProfitPrice > result.breakEvenPrice);
});

test("calculator includes fees in trade and daily limits", () => {
  const result = calculations.order({
    side: "buy", shares: 100, price: 1000, daySpent: 399000
  });
  assert.ok(Math.abs(result.total - 101500) < 1e-9);
  assert.equal(result.tradeLimitExceeded, false);
  assert.equal(result.dailyLimitExceeded, true);
  assert.throws(() => calculations.order({ side: "buy", shares: 0, price: 1 }), /Share count/);
});

test("weekend report excludes conflicting dates and requires two usable dates", () => {
  const report = calculations.weekendReport([
    { ticker: "SCOM", date: "2025-01-01", price: 10 },
    { ticker: "SCOM", date: "2025-01-02", price: 11 },
    { ticker: "SCOM", date: "2025-01-02", price: 12 },
    { ticker: "EQTY", date: "2025-01-01", price: 5 }
  ]);
  assert.equal(report.ranked.length, 0);
  assert.deepEqual(report.insufficient.map((item) => item.ticker).sort(), ["EQTY", "SCOM"]);
  const usable = calculations.weekendReport([
    { ticker: "SCOM", date: "2025-01-01", price: 10 },
    { ticker: "SCOM", date: "2025-01-03", price: 12 }
  ]);
  assert.equal(usable.best.changePct, 20);
});

test("quote evidence is validated and rules cannot be marked verified", () => {
  assert.throws(() => data.quote({
    ticker: "SCOM", date: "2025-01-02", bid: 10, offer: 12, spread: 1, source: "manual"
  }), /Spread does not match/);
  const rule = data.rule({
    key: "commission",
    text: "User-reported 1.5% each way",
    source: "user notes",
    checkedDate: "2025-01-02",
    status: "verified"
  });
  assert.equal(rule.status, "unverified");
  assert.equal(data.quote({
    ticker: "SCOM", date: "2025-01-02", bid: 10, offer: 10,
    spread: 0, source: "manual"
  }).spread, 0);
});

test("experiment scoring compares only positive real values", () => {
  assert.equal(calculations.score(10, 12), (2 / 12) * 100);
  assert.throws(() => calculations.score(0, 12), /Predicted price/);
});
