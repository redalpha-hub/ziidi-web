(function (root) {
  "use strict";

  var DEFAULT_FEE = 0.015;
  var MAX_TRADE = 250000;
  var MAX_DAY = 500000;

  function number(value, name, allowZero) {
    var parsed = Number(value);
    if (!Number.isFinite(parsed) || (allowZero ? parsed < 0 : parsed <= 0)) {
      throw new Error(name + " must be a valid " + (allowZero ? "non-negative" : "positive") + " number.");
    }
    return parsed;
  }

  function portfolio(holding, marketPrice, targetProfit, feeRate) {
    var shares = number(holding.quantity, "Share count", false);
    var averageCost = number(holding.averageCost, "Average cost", false);
    var fee = feeRate == null ? DEFAULT_FEE : number(feeRate, "Fee rate", true);
    var buyCost = shares * averageCost;
    var invested = buyCost * (1 + fee);
    var breakEven = invested / (shares * (1 - fee));
    var goal = number(targetProfit == null || targetProfit === "" ? 0 : targetProfit, "Target profit", true);
    var result = {
      investedIncludingBuyFee: invested,
      breakEvenPrice: breakEven,
      targetProfitPrice: (invested + goal) / (shares * (1 - fee))
    };
    if (marketPrice != null && marketPrice !== "") {
      var price = number(marketPrice, "Market price", false);
      var netProceeds = shares * price * (1 - fee);
      result.netProceeds = netProceeds;
      result.netProfit = netProceeds - invested;
      result.holdNetProfit = result.netProfit;
    } else {
      result.netProceeds = null;
      result.netProfit = null;
      result.holdNetProfit = null;
    }
    return result;
  }

  function order(input) {
    if (input.side !== "buy" && input.side !== "sell") {
      throw new Error("Action must be buy or sell.");
    }
    var shares = number(input.shares, "Share count", false);
    var price = number(input.price, "Price", false);
    var daySpent = number(input.daySpent == null ? 0 : input.daySpent, "Other trade value today", true);
    var fee = input.feeRate == null ? DEFAULT_FEE : number(input.feeRate, "Fee rate", true);
    var gross = shares * price;
    var feeAmount = gross * fee;
    var total = input.side === "sell" ? gross - feeAmount : gross + feeAmount;
    var dailyTotal = daySpent + total;
    return {
      gross: gross,
      fee: feeAmount,
      total: total,
      maxTrade: MAX_TRADE,
      dailyTotal: dailyTotal,
      maxDay: MAX_DAY,
      tradeLimitExceeded: total > MAX_TRADE,
      dailyLimitExceeded: dailyTotal > MAX_DAY,
      side: input.side
    };
  }

  function usableDates(observations) {
    var byTicker = new Map();
    observations.forEach(function (row) {
      if (!byTicker.has(row.ticker)) { byTicker.set(row.ticker, new Map()); }
      var dates = byTicker.get(row.ticker);
      if (!dates.has(row.date)) { dates.set(row.date, new Set()); }
      dates.get(row.date).add(Number(row.price));
    });
    return byTicker;
  }

  function weekendReport(observations) {
    var groups = usableDates(observations);
    var ranked = [];
    var insufficient = [];
    groups.forEach(function (dates, ticker) {
      var usable = [];
      var conflicts = [];
      dates.forEach(function (prices, date) {
        if (prices.size !== 1) { conflicts.push(date); return; }
        usable.push({ date: date, price: Array.from(prices)[0] });
      });
      usable.sort(function (a, b) { return a.date.localeCompare(b.date); });
      if (usable.length < 2) {
        insufficient.push({ ticker: ticker, usableDates: usable.length, conflictingDates: conflicts });
        return;
      }
      var first = usable[0];
      var latest = usable[usable.length - 1];
      ranked.push({
        ticker: ticker,
        first: first,
        latest: latest,
        changePct: ((latest.price - first.price) / first.price) * 100,
        excludedConflictingDates: conflicts
      });
    });
    ranked.sort(function (a, b) { return b.changePct - a.changePct; });
    return {
      ranked: ranked,
      insufficient: insufficient,
      best: ranked.length ? ranked[0] : null,
      worst: ranked.length ? ranked[ranked.length - 1] : null
    };
  }

  function score(predicted, actual) {
    var prediction = number(predicted, "Predicted price", false);
    var observation = number(actual, "Actual price", false);
    return Math.abs(observation - prediction) / observation * 100;
  }

  var api = {
    DEFAULT_FEE: DEFAULT_FEE,
    MAX_TRADE: MAX_TRADE,
    MAX_DAY: MAX_DAY,
    portfolio: portfolio,
    order: order,
    weekendReport: weekendReport,
    score: score
  };
  root.ZiidiCalculations = api;
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
}(typeof window !== "undefined" ? window : globalThis));
