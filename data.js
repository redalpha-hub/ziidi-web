(function (root) {
  "use strict";

  function localDate(date) {
    var value = date || new Date();
    return value.getFullYear() + "-" +
      String(value.getMonth() + 1).padStart(2, "0") + "-" +
      String(value.getDate()).padStart(2, "0");
  }

  function validDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))) { return false; }
    var parts = value.split("-").map(Number);
    var date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
    return date.getUTCFullYear() === parts[0] &&
      date.getUTCMonth() === parts[1] - 1 &&
      date.getUTCDate() === parts[2];
  }

  function ticker(value) {
    var normalized = String(value || "").trim().toUpperCase();
    if (!/^[A-Z0-9][A-Z0-9.-]{0,9}$/.test(normalized)) {
      throw new Error("Ticker must be 1–10 letters, numbers, dots, or hyphens.");
    }
    return normalized;
  }

  function positiveNumber(value, label) {
    var number = Number(value);
    if (!Number.isFinite(number) || number <= 0) {
      throw new Error(label + " must be a number greater than zero.");
    }
    return number;
  }

  function priceRow(input) {
    var symbol = ticker(input.ticker);
    var date = String(input.date || "");
    if (!validDate(date)) { throw new Error("Date must be a real date in YYYY-MM-DD format."); }
    if (date > localDate()) { throw new Error("A future date cannot be saved as a real price."); }
    var price = positiveNumber(input.price, "Price");
    var changePct = input.changePct == null || input.changePct === ""
      ? null
      : Number(input.changePct);
    if (changePct != null && !Number.isFinite(changePct)) {
      throw new Error("Change percentage must be a finite number.");
    }
    var source = String(input.source || "").trim();
    if (!source) { throw new Error("Source is required."); }
    return {
      ticker: symbol,
      date: date,
      price: price,
      changePct: changePct,
      source: source,
      enteredAt: input.enteredAt || new Date().toISOString()
    };
  }

  function parseText(text, defaultDate) {
    var rows = [];
    var errors = [];
    String(text || "").split(/\r?\n/).forEach(function (line, index) {
      var sourceLine = line.trim();
      if (!sourceLine) { return; }
      var parts = sourceLine.replace(/,/g, " ").split(/\s+/);
      if (parts.length < 2 || parts.length > 4) {
        errors.push({ line: index + 1, text: sourceLine, error: "Use TICKER PRICE [CHANGE%] [DATE]." });
        return;
      }
      var changePct = null;
      var date = defaultDate;
      if (parts.length >= 3) {
        if (validDate(parts[2])) {
          date = parts[2];
        } else {
          var changeText = parts[2].replace(/%$/, "");
          if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(changeText)) {
            errors.push({ line: index + 1, text: sourceLine, error: "Change percentage must be numeric, or provide a date." });
            return;
          }
          changePct = Number(changeText);
        }
      }
      if (parts.length === 4) {
        if (!validDate(parts[3])) {
          errors.push({ line: index + 1, text: sourceLine, error: "Date must be a real date in YYYY-MM-DD format." });
          return;
        }
        date = parts[3];
      }
      try {
        rows.push(Object.assign(priceRow({
          ticker: parts[0],
          price: parts[1],
          changePct: changePct,
          date: date,
          source: "text"
        }), { line: index + 1 }));
      } catch (error) {
        errors.push({ line: index + 1, text: sourceLine, error: error.message });
      }
    });

    var seen = new Set();
    rows.forEach(function (row) {
      var signature = observationSignature(row);
      if (seen.has(signature)) { row.duplicateInPaste = true; }
      seen.add(signature);
    });
    return { rows: rows, errors: errors };
  }

  function observationSignature(row) {
    return [
      ticker(row.ticker),
      String(row.date),
      String(row.source),
      String(Number(row.price))
    ].join("|");
  }

  function holding(input) {
    return {
      ticker: ticker(input.ticker),
      quantity: positiveNumber(input.quantity, "Share count"),
      averageCost: positiveNumber(input.averageCost, "Average cost"),
      source: String(input.source || "manual"),
      enteredAt: input.enteredAt || new Date().toISOString()
    };
  }

  function dividend(input) {
    var amount = positiveNumber(input.amountPerShare, "Dividend per share");
    var date = String(input.exDate || "");
    if (!validDate(date) || date > localDate()) {
      throw new Error("Dividend date must be a real date no later than today.");
    }
    var source = String(input.source || "").trim();
    if (!source) { throw new Error("Dividend source is required."); }
    return {
      ticker: ticker(input.ticker),
      exDate: date,
      amountPerShare: amount,
      source: source,
      enteredAt: input.enteredAt || new Date().toISOString()
    };
  }

  function quote(input) {
    var date = String(input.date || "");
    if (!validDate(date) || date > localDate()) {
      throw new Error("Quote date must be a real date no later than today.");
    }
    var bid = input.bid == null || input.bid === "" ? null : positiveNumber(input.bid, "Bid");
    var offer = input.offer == null || input.offer === "" ? null : positiveNumber(input.offer, "Offer");
    var spread = null;
    if (input.spread != null && input.spread !== "") {
      spread = Number(input.spread);
      if (!Number.isFinite(spread) || spread < 0) {
        throw new Error("Spread must be a non-negative number.");
      }
    }
    if (bid == null && offer == null && spread == null) {
      throw new Error("Enter at least one of bid, offer, or spread.");
    }
    if (bid != null && offer != null && offer < bid) {
      throw new Error("Offer cannot be below bid.");
    }
    if (bid != null && offer != null && spread != null &&
        Math.abs((offer - bid) - spread) > 0.01) {
      throw new Error("Spread does not match offer minus bid.");
    }
    var source = String(input.source || "").trim();
    if (!source) { throw new Error("Quote source is required."); }
    return {
      ticker: ticker(input.ticker),
      date: date,
      bid: bid,
      offer: offer,
      spread: spread,
      source: source,
      enteredAt: input.enteredAt || new Date().toISOString()
    };
  }

  function rule(input) {
    var key = String(input.key || "").trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9._-]{0,29}$/.test(key)) {
      throw new Error("Rule key must be 1–30 lowercase letters, numbers, dots, or hyphens.");
    }
    var text = String(input.text || "").trim();
    var source = String(input.source || "").trim();
    var checkedDate = String(input.checkedDate || "");
    if (!text || text.length > 500) { throw new Error("Rule text is required (maximum 500 characters)."); }
    if (!source) { throw new Error("Rule source is required."); }
    if (!validDate(checkedDate) || checkedDate > localDate()) {
      throw new Error("Checked date must be a real date no later than today.");
    }
    return {
      key: key,
      text: text,
      source: source,
      checkedDate: checkedDate,
      status: "unverified",
      enteredAt: input.enteredAt || new Date().toISOString()
    };
  }

  function detectDelimiter(text) {
    var firstLine = String(text || "").split(/\r?\n/, 1)[0];
    var candidates = [",", ";", "\t"];
    var counts = candidates.map(function (candidate) {
      var quoted = false;
      var count = 0;
      for (var i = 0; i < firstLine.length; i++) {
        if (firstLine[i] === '"') {
          if (quoted && firstLine[i + 1] === '"') { i++; }
          else { quoted = !quoted; }
        } else if (!quoted && firstLine[i] === candidate) {
          count++;
        }
      }
      return count;
    });
    var best = counts.indexOf(Math.max.apply(Math, counts));
    return counts[best] ? candidates[best] : ",";
  }

  function parseDelimited(text, delimiter) {
    if ([",", ";", "\t"].indexOf(delimiter) === -1) {
      throw new Error("Choose comma, semicolon, or tab as the separator.");
    }
    var rows = [];
    var row = [];
    var cell = "";
    var quoted = false;
    var afterQuote = false;
    var input = String(text || "");
    for (var i = 0; i < input.length; i++) {
      var char = input[i];
      if (char === '"') {
        if (quoted && input[i + 1] === '"') {
          cell += '"';
          i++;
        } else if (!quoted && cell.length === 0) {
          quoted = true;
        } else if (quoted) {
          quoted = false;
          afterQuote = true;
        } else {
          throw new Error("CSV contains a quote in an unquoted field.");
        }
      } else if (!quoted && char === delimiter) {
        row.push(cell);
        cell = "";
        afterQuote = false;
      } else if (!quoted && (char === "\n" || char === "\r")) {
        if (char === "\r" && input[i + 1] === "\n") { i++; }
        row.push(cell);
        if (row.some(function (value) { return value.trim() !== ""; })) { rows.push(row); }
        row = [];
        cell = "";
        afterQuote = false;
      } else {
        if (afterQuote) {
          if (!/\s/.test(char)) { throw new Error("CSV has unexpected text after a quoted field."); }
        } else {
          cell += char;
        }
      }
    }
    if (quoted) { throw new Error("CSV has an unclosed quoted field."); }
    row.push(cell);
    if (row.some(function (value) { return value.trim() !== ""; })) { rows.push(row); }
    return rows;
  }

  function mapCsvColumns(headers) {
    var normalized = headers.map(function (value) {
      return String(value).trim().toLowerCase().replace(/[\s_-]+/g, "");
    });
    function find(names) {
      return normalized.findIndex(function (name) { return names.indexOf(name) !== -1; });
    }
    return {
      ticker: find(["ticker", "symbol", "stock", "code"]),
      price: find(["price", "close", "closingprice", "last", "value"]),
      changePct: find(["changepct", "changepercent", "change%", "percentchange", "change"]),
      date: find(["date", "pricedate", "tradedate", "asof"])
    };
  }

  function parseCsvRows(matrix, options) {
    var hasHeader = Boolean(options.hasHeader);
    var first = matrix[0] || [];
    var start = hasHeader ? 1 : 0;
    var mapping = options.mapping || {};
    if (mapping.ticker == null || mapping.ticker < 0 ||
        mapping.price == null || mapping.price < 0) {
      throw new Error("Select the columns containing ticker and price.");
    }
    var rows = [];
    var errors = [];
    matrix.slice(start).forEach(function (columns, offset) {
      var line = offset + start + 1;
      var suppliedDate = mapping.date >= 0 ? columns[mapping.date] : "";
      var date = String(suppliedDate || options.fallbackDate || "").trim();
      var change = mapping.changePct >= 0 ? columns[mapping.changePct] : "";
      try {
        rows.push(Object.assign(priceRow({
          ticker: columns[mapping.ticker],
          price: columns[mapping.price],
          changePct: String(change || "").replace(/%$/, "").trim(),
          date: date,
          source: "csv"
        }), { line: line }));
      } catch (error) {
        errors.push({ line: line, error: error.message });
      }
    });
    var seen = new Set();
    rows.forEach(function (row) {
      var signature = observationSignature(row);
      if (seen.has(signature)) { row.duplicateInFile = true; }
      seen.add(signature);
    });
    return { rows: rows, errors: errors, headers: first };
  }

  function normalizeBackup(value) {
    if (!value || value.format !== "ziidi-trader-backup" || value.version !== 1 ||
        !value.records || typeof value.records !== "object") {
      throw new Error("This is not a supported Ziidi Trader backup.");
    }
    ["observations", "holdings", "dividends", "quotes", "experiments", "rules"].forEach(function (name) {
      if (value.records[name] != null && !Array.isArray(value.records[name])) {
        throw new Error("Backup section " + name + " is not a list.");
      }
    });
    var observations = (value.records.observations || []).map(function (row) {
      if (!row || typeof row.source !== "string" || !row.source.trim() ||
          typeof row.enteredAt !== "string" || !Number.isFinite(Date.parse(row.enteredAt))) {
        throw new Error("Every backed-up price needs a source and valid entry time.");
      }
      var normalized = priceRow(row);
      normalized.enteredAt = row.enteredAt;
      return normalized;
    });
    var holdings = (value.records.holdings || []).map(function (row) {
      if (!row || typeof row.source !== "string" || !row.source.trim() ||
          typeof row.enteredAt !== "string" || !Number.isFinite(Date.parse(row.enteredAt))) {
        throw new Error("Every backed-up holding needs a source and valid entry time.");
      }
      var normalized = holding(row);
      normalized.enteredAt = row.enteredAt;
      return normalized;
    });
    var dividends = (value.records.dividends || []).map(function (row) {
      if (!row || typeof row.source !== "string" || !row.source.trim() ||
          typeof row.enteredAt !== "string" || !Number.isFinite(Date.parse(row.enteredAt))) {
        throw new Error("Every backed-up dividend needs a source and valid entry time.");
      }
      var normalized = dividend(row);
      normalized.enteredAt = row.enteredAt;
      return normalized;
    });
    var quotes = (value.records.quotes || []).map(function (row) {
      if (!row || typeof row.source !== "string" || !row.source.trim() ||
          typeof row.enteredAt !== "string" || !Number.isFinite(Date.parse(row.enteredAt))) {
        throw new Error("Every backed-up quote needs a source and valid entry time.");
      }
      var normalized = quote(row);
      normalized.enteredAt = row.enteredAt;
      return normalized;
    });
    var experiments = (value.records.experiments || []).map(function (row) {
      if (!row || !validDate(row.horizonDate) || row.method !== "last-saved-price" ||
          typeof row.createdAt !== "string" || !Number.isFinite(Date.parse(row.createdAt))) {
        throw new Error("Backup contains an invalid experiment.");
      }
      var predictedPrice = positiveNumber(row.predictedPrice, "Experiment prediction");
      if (!Array.isArray(row.inputs) || !row.inputs.length) {
        throw new Error("Experiment backup is missing its input snapshot.");
      }
      var inputs = row.inputs.map(function (item) {
        var date = String(item.date || "");
        var price = positiveNumber(item.price, "Experiment input price");
        var source = String(item.source || "").trim();
        if (!validDate(date) || !source) { throw new Error("Experiment input needs a date and source."); }
        return { date: date, price: price, source: source };
      });
      var actualPrice = row.actualPrice == null ? null : positiveNumber(row.actualPrice, "Actual price");
      var actualDate = row.actualDate == null ? null : String(row.actualDate);
      if (actualDate != null && !validDate(actualDate)) { throw new Error("Experiment actual date is invalid."); }
      var errorPct = row.errorPct == null ? null : Number(row.errorPct);
      if (errorPct != null && (!Number.isFinite(errorPct) || errorPct < 0)) {
        throw new Error("Experiment error percentage is invalid.");
      }
      if (actualPrice != null && (actualDate == null || errorPct == null)) {
        throw new Error("A scored experiment needs its actual date and error percentage.");
      }
      var actualSources = row.actualSources == null ? [] : row.actualSources;
      if (!Array.isArray(actualSources) ||
          actualSources.some(function (source) { return typeof source !== "string" || !source.trim(); })) {
        throw new Error("Experiment actual sources are invalid.");
      }
      return {
        ticker: ticker(row.ticker),
        createdAt: row.createdAt,
        horizonDate: row.horizonDate,
        method: row.method,
        predictedPrice: predictedPrice,
        inputs: inputs,
        actualPrice: actualPrice,
        actualDate: actualDate,
        errorPct: errorPct,
        actualSources: actualSources,
        scoredAt: row.scoredAt || null
      };
    });
    var rules = (value.records.rules || []).map(function (row) {
      if (!row || typeof row.enteredAt !== "string" || !Number.isFinite(Date.parse(row.enteredAt))) {
        throw new Error("Every backed-up rule needs a valid entry time.");
      }
      var normalized = rule(row);
      normalized.enteredAt = row.enteredAt;
      return normalized;
    });
    var holdingTickers = new Set();
    holdings.forEach(function (row) {
      if (holdingTickers.has(row.ticker)) {
        throw new Error("Backup contains more than one holding for " + row.ticker + ".");
      }
      holdingTickers.add(row.ticker);
    });
    return {
      observations: observations,
      holdings: holdings,
      dividends: dividends,
      quotes: quotes,
      experiments: experiments,
      rules: rules
    };
  }

  function money(value) {
    return Number(value).toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  var api = {
    localDate: localDate,
    validDate: validDate,
    ticker: ticker,
    priceRow: priceRow,
    parseText: parseText,
    observationSignature: observationSignature,
    holding: holding,
    dividend: dividend,
    quote: quote,
    rule: rule,
    detectDelimiter: detectDelimiter,
    parseDelimited: parseDelimited,
    mapCsvColumns: mapCsvColumns,
    parseCsvRows: parseCsvRows,
    normalizeBackup: normalizeBackup,
    money: money
  };
  root.ZiidiData = api;
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
}(typeof window !== "undefined" ? window : globalThis));
