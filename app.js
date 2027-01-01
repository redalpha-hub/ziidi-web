(function () {
  "use strict";

  var status = document.getElementById("offline-status");
  var installButton = document.getElementById("install-app");
  var promptEvent = null;
  var fontSizes = [16, 18, 20, 22, 24];
  var fontSize = 18;
  var previewRows = [];
  var previewSource = "text";
  var requiredCache = "ziidi-trader-shell-v12";
  var dbReady = window.ZiidiDB.open();

  function showOfflineState(message) {
    status.textContent = message;
  }

  function message(text) {
    var box = document.getElementById("app-message");
    box.textContent = text;
    box.hidden = !text;
  }

  function setPage(name) {
    document.querySelectorAll(".page").forEach(function (page) {
      page.hidden = page.id !== "page-" + name;
    });
    document.querySelectorAll('[role="tab"][data-page]').forEach(function (tab) {
      var selected = tab.dataset.page === name;
      tab.setAttribute("aria-selected", selected ? "true" : "false");
      tab.tabIndex = selected ? 0 : -1;
    });
    if (name === "prices" || name === "portfolio") { refreshViews(); }
  }

  document.querySelectorAll('[role="tab"][data-page]').forEach(function (tab) {
    tab.addEventListener("click", function () { setPage(tab.dataset.page); });
    tab.addEventListener("keydown", function (event) {
      if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") { return; }
      event.preventDefault();
      var tabs = Array.from(document.querySelectorAll('[role="tab"][data-page]'));
      var index = tabs.indexOf(tab);
      var direction = event.key === "ArrowRight" ? 1 : -1;
      var next = tabs[(index + direction + tabs.length) % tabs.length];
      setPage(next.dataset.page);
      next.focus();
    });
  });
  document.querySelectorAll("[data-go]").forEach(function (button) {
    button.addEventListener("click", function () { setPage(button.dataset.go); });
  });

  var themeChoice = document.getElementById("theme-choice");
  try {
    var savedTheme = localStorage.getItem("ziidi-theme");
    if (savedTheme === "light" || savedTheme === "dark") {
      document.documentElement.dataset.theme = savedTheme;
      themeChoice.value = savedTheme;
    }
    var savedSize = Number(localStorage.getItem("ziidi-font-size"));
    if (fontSizes.indexOf(savedSize) !== -1) { fontSize = savedSize; }
  } catch (error) {
    message("Appearance preferences could not be loaded; the default theme is active.");
  }
  function applyFontSize() {
    document.documentElement.style.setProperty("--font-size", fontSize + "px");
    document.getElementById("text-size").textContent = fontSize + "px";
  }
  function savePreference(key, value) {
    try { localStorage.setItem(key, value); }
    catch (error) { message("This browser could not save appearance preferences."); }
  }
  applyFontSize();
  themeChoice.addEventListener("change", function () {
    document.documentElement.dataset.theme = themeChoice.value;
    savePreference("ziidi-theme", themeChoice.value);
    document.querySelector('meta[name="theme-color"]').content =
      themeChoice.value === "dark" ? "#202725" : "#315c50";
  });
  document.getElementById("text-smaller").addEventListener("click", function () {
    var index = fontSizes.indexOf(fontSize);
    if (index > 0) { fontSize = fontSizes[index - 1]; }
    applyFontSize();
    savePreference("ziidi-font-size", String(fontSize));
  });
  document.getElementById("text-larger").addEventListener("click", function () {
    var index = fontSizes.indexOf(fontSize);
    if (index < fontSizes.length - 1) { fontSize = fontSizes[index + 1]; }
    applyFontSize();
    savePreference("ziidi-font-size", String(fontSize));
  });

  function checkOfflineCache(worker, attempt) {
    attempt = attempt || 0;
    var requestId = Math.random().toString(36).slice(2);
    var timeout = window.setTimeout(function () {
      navigator.serviceWorker.removeEventListener("message", onMessage);
      if (attempt < 5) {
        window.setTimeout(function () {
          checkOfflineCache(navigator.serviceWorker.controller || worker, attempt + 1);
        }, 700);
      } else {
        showOfflineState("Offline readiness could not be confirmed.");
      }
    }, 3500);
    function onMessage(event) {
      if (!event.data || event.data.type !== "OFFLINE_CACHE_STATUS" ||
          event.data.requestId !== requestId) { return; }
      window.clearTimeout(timeout);
      navigator.serviceWorker.removeEventListener("message", onMessage);
      if (event.data.ready && event.data.cacheName === requiredCache) {
        showOfflineState("Ready offline");
      } else if (attempt < 5) {
        showOfflineState("Updating the offline copy…");
        window.setTimeout(function () {
          checkOfflineCache(navigator.serviceWorker.controller || worker, attempt + 1);
        }, 700);
      } else {
        showOfflineState("Offline setup incomplete.");
      }
    }
    navigator.serviceWorker.addEventListener("message", onMessage);
    worker.postMessage({
      type: "CHECK_OFFLINE_CACHE",
      requestId: requestId,
      expectedCache: requiredCache
    });
  }
  if ("serviceWorker" in navigator && window.isSecureContext) {
    navigator.serviceWorker.addEventListener("controllerchange", function () {
      if (navigator.serviceWorker.controller) {
        checkOfflineCache(navigator.serviceWorker.controller);
      }
    });
    navigator.serviceWorker.register("./sw.js").then(function () {
      return navigator.serviceWorker.ready;
    }).then(function (registration) {
      var worker = navigator.serviceWorker.controller || registration.active;
      if (worker) { checkOfflineCache(worker); }
      else { showOfflineState("Offline setup is still preparing."); }
    }).catch(function () {
      showOfflineState("Offline setup unavailable in this browser or connection.");
    });
  } else {
    showOfflineState("Open this app from a secure local website to enable offline mode.");
  }
  window.addEventListener("beforeinstallprompt", function (event) {
    event.preventDefault();
    promptEvent = event;
    installButton.hidden = false;
  });
  installButton.addEventListener("click", function () {
    if (!promptEvent) {
      message("Use your browser menu to install or add this app to your Home Screen.");
      return;
    }
    promptEvent.prompt();
    promptEvent.userChoice.then(function () {
      promptEvent = null;
      installButton.hidden = true;
    }, function () {
      promptEvent = null;
      installButton.hidden = true;
      message("The install prompt could not be completed.");
    });
  });

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (char) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
    });
  }
  function addTextCell(row, value) {
    var cell = document.createElement("td");
    cell.textContent = value;
    row.appendChild(cell);
    return cell;
  }
  function setEntryDate() {
    document.getElementById("entry-date").value = ZiidiData.localDate();
  }
  setEntryDate();

  function reviewText(source) {
    previewSource = source || "text";
    var text = previewSource === "ocr"
      ? document.getElementById("ocr-text").value
      : document.getElementById("entry-text").value;
    var parsed = ZiidiData.parseText(
      text,
      document.getElementById("entry-date").value
    );
    previewRows = parsed.rows.map(function (row) {
      row.selected = !row.duplicateInPaste;
      row.conflictCount = 0;
      return row;
    });
    var feedback = parsed.errors.map(function (item) {
      return "Line " + item.line + ": " + item.error;
    });
    if (parsed.rows.length === 0 && feedback.length === 0) {
      feedback.push("Enter one or more price rows to review.");
    }
    dbReady.then(function () { return ZiidiDB.all("observations"); }).then(function (saved) {
      previewRows.forEach(function (row) {
        var matches = saved.filter(function (old) {
          return old.ticker === row.ticker && old.date === row.date;
        });
        row.conflictCount = matches.filter(function (old) {
          return Number(old.price) !== Number(row.price);
        }).length;
        if (matches.some(function (old) {
          return old.signature === ZiidiData.observationSignature(row);
        })) {
          row.duplicateInDatabase = true;
          row.selected = false;
        }
      });
      renderPreview(feedback);
    }).catch(function (error) {
      feedback.push("Could not check saved data: " + error.message);
      renderPreview(feedback);
    });
  }

  function renderPreview(feedback) {
    var feedbackElement = document.getElementById("entry-feedback");
    feedbackElement.textContent = feedback.join(" ");
    var target = document.getElementById("entry-preview");
    target.replaceChildren();
    var table = document.createElement("table");
    table.innerHTML = "<thead><tr><th>Save</th><th>Ticker</th><th>Price (KES)</th><th>Change %</th><th>Date</th><th>Source / status</th></tr></thead>";
    var body = document.createElement("tbody");
    previewRows.forEach(function (row, index) {
      var tr = document.createElement("tr");
      var checked = row.selected ? " checked" : "";
      var disabled = row.duplicateInPaste || row.duplicateInDatabase ? " disabled" : "";
      var change = row.changePct == null ? "" : row.changePct;
      var statusText = row.duplicateInPaste || row.duplicateInDatabase
        ? "Duplicate — will not save"
        : row.conflictCount
          ? "Conflicts with " + row.conflictCount + " saved price(s)"
          : previewSource === "ocr" ? "Source: screenshot OCR"
            : previewSource === "online:afx.kwayisi.org" ? "Source: AFX Kwayisi"
              : "Source: typed entry";
      tr.innerHTML =
        '<td><input class="preview-select" type="checkbox" aria-label="Select row ' + (index + 1) + '"' +
        checked + disabled + '></td>' +
        '<td><input class="preview-ticker" value="' + escapeHtml(row.ticker) + '" maxlength="10" aria-label="Ticker row ' + (index + 1) + '"></td>' +
        '<td><input class="preview-price" type="number" min="0.000001" step="any" value="' + escapeHtml(row.price) + '" aria-label="Price row ' + (index + 1) + '"></td>' +
        '<td><input class="preview-change" type="number" step="any" value="' + escapeHtml(change) + '" aria-label="Change percentage row ' + (index + 1) + '"></td>' +
        '<td><input class="preview-date" type="date" value="' + escapeHtml(row.date) + '" aria-label="Date row ' + (index + 1) + '"></td>';
      addTextCell(tr, statusText);
      body.appendChild(tr);
    });
    table.appendChild(body);
    if (previewRows.length) { target.appendChild(table); }
    document.getElementById("save-text").disabled =
      !previewRows.some(function (row) { return row.selected; });
  }

  document.getElementById("preview-text").addEventListener("click", function () {
    reviewText("text");
  });
  document.getElementById("save-text").addEventListener("click", function () {
    var trs = Array.from(document.querySelectorAll("#entry-preview tbody tr"));
    var rows = [];
    var invalid = [];
    trs.forEach(function (tr, index) {
      if (!tr.querySelector(".preview-select").checked) { return; }
      try {
        var row = ZiidiData.priceRow({
          ticker: tr.querySelector(".preview-ticker").value,
          price: tr.querySelector(".preview-price").value,
          changePct: tr.querySelector(".preview-change").value,
          date: tr.querySelector(".preview-date").value,
          source: previewSource
        });
        row.signature = ZiidiData.observationSignature(row);
        row.line = previewRows[index].line;
        rows.push(row);
      } catch (error) {
        invalid.push("Row " + (index + 1) + ": " + error.message);
      }
    });
    if (invalid.length) {
      document.getElementById("entry-feedback").textContent = invalid.join(" ");
      return;
    }
    if (!rows.length) {
      document.getElementById("entry-feedback").textContent = "Select at least one valid row to save.";
      return;
    }
    dbReady.then(function () { return ZiidiDB.addObservations(rows); }).then(function (result) {
      document.getElementById("entry-feedback").textContent =
        result.added + " price row(s) saved; " + result.duplicates + " exact duplicate(s) skipped.";
      document.getElementById("entry-preview").replaceChildren();
      document.getElementById("save-text").disabled = true;
      previewRows = [];
      refreshViews();
    }).catch(function (error) {
      document.getElementById("entry-feedback").textContent = "Save failed: " + error.message;
    });
  });
  document.getElementById("refresh-prices").addEventListener("click", refreshViews);

  function refreshViews() {
    dbReady.then(function () { return ZiidiDB.allRecords(); }).then(function (records) {
      renderPrices(records.observations);
      renderPortfolio(records.holdings, records.observations);
      renderDividends(records.dividends, records.holdings);
      renderQuotes(records.quotes);
      renderWeekend(records.observations);
      renderRules(records.rules);
      renderLearn(records.observations, records.dividends, records.holdings);
      renderExperiments(records.experiments, records.observations);
    }).catch(function (error) { message("Could not load saved records: " + error.message); });
  }
  function dateAge(date) {
    return Math.floor((Date.now() - Date.parse(date + "T00:00:00")) / 86400000);
  }
  function priceGroups(observations) {
    var groups = new Map();
    observations.forEach(function (item) {
      if (!groups.has(item.ticker)) { groups.set(item.ticker, new Map()); }
      var dates = groups.get(item.ticker);
      if (!dates.has(item.date)) { dates.set(item.date, []); }
      dates.get(item.date).push(item);
    });
    return groups;
  }
  function makeCard(title, detail) {
    var card = document.createElement("article");
    card.className = "card";
    var heading = document.createElement("h3");
    heading.textContent = title;
    var text = document.createElement("p");
    text.textContent = detail;
    card.append(heading, text);
    return card;
  }
  function renderPrices(observations) {
    var target = document.getElementById("prices-table");
    var summary = document.getElementById("prices-summary");
    target.replaceChildren();
    summary.replaceChildren();
    var symbols = new Set(observations.map(function (row) { return row.ticker; }));
    [
      [symbols.size, "Tickers with saved prices"],
      [observations.length, "Saved observations"]
    ].forEach(function (item) {
      summary.appendChild(makeCard(String(item[0]), item[1]));
    });
    renderTrends(observations);
    if (!observations.length) {
      target.textContent = "No prices saved yet.";
      return;
    }
    var table = document.createElement("table");
    table.innerHTML = "<thead><tr><th>Ticker</th><th>Date</th><th>Price (KES)</th><th>Change %</th><th>Source</th><th>Status</th></tr></thead>";
    var body = document.createElement("tbody");
    var grouped = priceGroups(observations);
    var sorted = observations.slice().sort(function (a, b) {
      return b.date.localeCompare(a.date) || a.ticker.localeCompare(b.ticker);
    });
    var limit = 500;
    sorted.slice(0, limit).forEach(function (item) {
      var sameDay = grouped.get(item.ticker).get(item.date);
      var different = new Set(sameDay.map(function (row) { return Number(row.price); })).size > 1;
      var age = dateAge(item.date);
      var tr = document.createElement("tr");
      addTextCell(tr, item.ticker);
      addTextCell(tr, item.date);
      addTextCell(tr, "KES " + ZiidiData.money(item.price));
      addTextCell(tr, item.changePct == null ? "Missing" : Number(item.changePct).toFixed(3) + "%");
      addTextCell(tr, item.source || "Missing source");
      addTextCell(tr, different ? "Conflicting" : age > 7 ? "Old" : "Saved");
      body.appendChild(tr);
    });
    table.appendChild(body);
    target.appendChild(table);
    if (sorted.length > limit) {
      target.appendChild(document.createTextNode("Showing the newest " + limit +
        " of " + sorted.length + " saved observations."));
    }
  }

  function renderTrends(observations) {
    var target = document.getElementById("trend-content");
    target.replaceChildren();
    if (!observations.length) { return; }
    var ns = "http://www.w3.org/2000/svg";
    priceGroups(observations).forEach(function (dates, ticker) {
      var series = [];
      var conflicts = 0;
      dates.forEach(function (rows, date) {
        var prices = Array.from(new Set(rows.map(function (row) { return Number(row.price); })));
        if (prices.length !== 1) { conflicts++; return; }
        series.push({ date: date, price: prices[0] });
      });
      series.sort(function (a, b) { return a.date.localeCompare(b.date); });
      var details = document.createElement("details");
      details.className = "card trend-card";
      var summary = document.createElement("summary");
      summary.textContent = ticker + " — " + (series.length > 1
        ? ((series[series.length - 1].price / series[0].price - 1) * 100).toFixed(2) + "% over saved dates"
        : "not enough dates for a trend");
      details.appendChild(summary);
      var note = document.createElement("p");
      note.textContent = conflicts
        ? conflicts + " conflicting date(s) excluded. Missing dates are not filled."
        : "Only saved dates shown; missing dates are not filled.";
      details.appendChild(note);
      if (series.length > 1) {
        var width = 360;
        var height = 120;
        var values = series.map(function (point) { return point.price; });
        var min = Math.min.apply(Math, values);
        var max = Math.max.apply(Math, values);
        var spread = max - min || 1;
        var points = values.map(function (value, index) {
          var x = 12 + index * (width - 24) / (values.length - 1);
          var y = height - 18 - (value - min) * (height - 36) / spread;
          return x.toFixed(1) + "," + y.toFixed(1);
        }).join(" ");
        var svg = document.createElementNS(ns, "svg");
        svg.setAttribute("viewBox", "0 0 " + width + " " + height);
        svg.setAttribute("role", "img");
        svg.setAttribute("aria-label", ticker + " saved price trend");
        var line = document.createElementNS(ns, "polyline");
        line.setAttribute("points", points);
        line.setAttribute("fill", "none");
        line.setAttribute("stroke", "currentColor");
        line.setAttribute("stroke-width", "3");
        svg.appendChild(line);
        details.appendChild(svg);
        var datesLabel = document.createElement("p");
        datesLabel.textContent = series[0].date + " to " + series[series.length - 1].date +
          " · KES " + ZiidiData.money(min) + " to KES " + ZiidiData.money(max);
        details.appendChild(datesLabel);
      }
      target.appendChild(details);
    });
  }

  function renderPortfolio(holdings, observations) {
    var target = document.getElementById("portfolio-table");
    var summary = document.getElementById("portfolio-summary");
    target.replaceChildren();
    summary.replaceChildren();
    if (!holdings.length) {
      target.textContent = "No holdings saved yet.";
      return;
    }
    var totalCost = 0;
    var totalNetProfit = 0;
    var complete = true;
    var grouped = priceGroups(observations);
    var table = document.createElement("table");
    table.innerHTML = "<thead><tr><th>Ticker</th><th>Shares</th><th>Average cost</th><th>Latest saved price</th><th>Net sell profit</th><th>Price for target profit</th><th>Price status</th></tr></thead>";
    var body = document.createElement("tbody");
    holdings.forEach(function (holding) {
      var dates = grouped.get(holding.ticker);
      var latestDate = dates ? Array.from(dates.keys()).sort().pop() : null;
      var latestRows = latestDate ? dates.get(latestDate) : [];
      var latestPrices = Array.from(new Set(latestRows.map(function (item) { return Number(item.price); })));
      var conflict = latestPrices.length > 1;
      var latest = !conflict && latestRows.length ? latestRows[0] : null;
      var cost = holding.quantity * holding.averageCost;
      totalCost += cost;
      var state = "Missing";
      var result = latest ? ZiidiCalculations.portfolio(holding, latest.price, 0) : null;
      var returnText = "Missing price";
      if (conflict) {
        state = "Conflicting";
        returnText = "Not calculated";
        complete = false;
      } else if (latest) {
        var age = dateAge(latest.date);
        state = age > 7 ? "Old" : "Saved";
        returnText = "KES " + ZiidiData.money(result.netProfit);
        totalNetProfit += result.netProfit;
        if (age > 7) { complete = false; }
      } else {
        complete = false;
      }
      var tr = document.createElement("tr");
      addTextCell(tr, holding.ticker);
      addTextCell(tr, String(holding.quantity));
      addTextCell(tr, "KES " + ZiidiData.money(holding.averageCost));
      addTextCell(tr, latest ? "KES " + ZiidiData.money(latest.price) : "Missing");
      addTextCell(tr, returnText);
      var targetCell = document.createElement("td");
      var targetInput = document.createElement("input");
      targetInput.type = "number";
      targetInput.min = "0";
      targetInput.step = "any";
      targetInput.value = "0";
      targetInput.setAttribute("aria-label", holding.ticker + " target net profit in KES");
      targetCell.appendChild(targetInput);
      var targetPrice = document.createElement("span");
      targetPrice.className = "target-price";
      targetPrice.textContent = latest ? "KES " + ZiidiData.money(result.targetProfitPrice) : "Missing price";
      targetCell.appendChild(targetPrice);
      targetInput.addEventListener("change", function () {
        try {
          var calculation = ZiidiCalculations.portfolio(holding, latest && latest.price, targetInput.value);
          targetPrice.textContent = "KES " + ZiidiData.money(calculation.targetProfitPrice);
        } catch (error) { targetPrice.textContent = error.message; }
      });
      tr.appendChild(targetCell);
      addTextCell(tr, state);
      body.appendChild(tr);
    });
    table.appendChild(body);
    target.appendChild(table);
    [
      ["KES " + ZiidiData.money(totalCost), "Recorded cost"],
      [complete ? "KES " + ZiidiData.money(totalNetProfit) : "Partial / stale / conflicting",
        "Net sell profit after estimated 1.5% fees each way (unverified)"]
    ].forEach(function (item) {
      summary.appendChild(makeCard(item[0], item[1]));
    });
  }

  function renderDividends(dividends, holdings) {
    var target = document.getElementById("dividend-table");
    target.replaceChildren();
    if (!dividends.length) {
      target.textContent = "No dividend records saved. Missing dividends are not treated as zero.";
      return;
    }
    var holdingByTicker = new Map(holdings.map(function (row) { return [row.ticker, row]; }));
    var cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 365);
    var cutoffDate = ZiidiData.localDate(cutoff);
    var byTicker = new Map();
    dividends.forEach(function (row) {
      if (row.exDate < cutoffDate) { return; }
      byTicker.set(row.ticker, (byTicker.get(row.ticker) || 0) + Number(row.amountPerShare));
    });
    if (byTicker.size) {
      var yields = document.createElement("table");
      yields.innerHTML = "<thead><tr><th>Ticker</th><th>Dividend/share, trailing 365 days</th><th>Yield on average cost</th></tr></thead>";
      var yieldBody = document.createElement("tbody");
      byTicker.forEach(function (amount, ticker) {
        var holding = holdingByTicker.get(ticker);
        var tr = document.createElement("tr");
        addTextCell(tr, ticker);
        addTextCell(tr, "KES " + ZiidiData.money(amount));
        addTextCell(tr, holding
          ? (amount / holding.averageCost * 100).toFixed(2) + "%"
          : "Missing holding cost");
        yieldBody.appendChild(tr);
      });
      yields.appendChild(yieldBody);
      target.appendChild(yields);
    }
    var table = document.createElement("table");
    table.innerHTML = "<thead><tr><th>Ticker</th><th>Ex-date</th><th>Amount/share</th><th>Source</th></tr></thead>";
    var body = document.createElement("tbody");
    dividends.slice().sort(function (a, b) { return b.exDate.localeCompare(a.exDate); })
      .forEach(function (row) {
        var tr = document.createElement("tr");
        addTextCell(tr, row.ticker);
        addTextCell(tr, row.exDate);
        addTextCell(tr, "KES " + ZiidiData.money(row.amountPerShare));
        addTextCell(tr, row.source || "Missing source");
        body.appendChild(tr);
      });
    table.appendChild(body);
    target.appendChild(table);
  }

  function renderQuotes(quotes) {
    var target = document.getElementById("quote-table");
    target.replaceChildren();
    if (!quotes.length) {
      target.textContent = "No quote evidence saved. Bid, offer, and spread remain missing.";
      return;
    }
    var table = document.createElement("table");
    table.innerHTML = "<thead><tr><th>Ticker</th><th>Date</th><th>Bid (KES)</th><th>Offer (KES)</th><th>Spread (KES)</th><th>Source</th><th>Status</th></tr></thead>";
    var body = document.createElement("tbody");
    quotes.slice().sort(function (a, b) { return b.date.localeCompare(a.date); })
      .forEach(function (quote) {
        var tr = document.createElement("tr");
        addTextCell(tr, quote.ticker);
        addTextCell(tr, quote.date);
        addTextCell(tr, quote.bid == null ? "Missing" : ZiidiData.money(quote.bid));
        addTextCell(tr, quote.offer == null ? "Missing" : ZiidiData.money(quote.offer));
        addTextCell(tr, quote.spread == null ? "Missing" : ZiidiData.money(quote.spread));
        addTextCell(tr, quote.source || "Missing source");
        addTextCell(tr, dateAge(quote.date) > 7 ? "Old" : "Saved");
        body.appendChild(tr);
      });
    table.appendChild(body);
    target.appendChild(table);
  }

  function renderWeekend(observations) {
    var target = document.getElementById("weekend-report");
    target.replaceChildren();
    var report = ZiidiCalculations.weekendReport(observations);
    if (!report.ranked.length) {
      target.appendChild(makeCard("Not enough data", "Need at least two unconflicted saved dates for a ticker."));
    } else {
      target.appendChild(makeCard(
        "Best saved-data performer: " + report.best.ticker,
        report.best.changePct.toFixed(2) + "% from " + report.best.first.date +
          " (KES " + ZiidiData.money(report.best.first.price) + ") to " +
          report.best.latest.date + " (KES " + ZiidiData.money(report.best.latest.price) + ")."
      ));
      target.appendChild(makeCard(
        "Worst saved-data performer: " + report.worst.ticker,
        report.worst.changePct.toFixed(2) + "% from " + report.worst.first.date +
          " (KES " + ZiidiData.money(report.worst.first.price) + ") to " +
          report.worst.latest.date + " (KES " + ZiidiData.money(report.worst.latest.price) + ")."
      ));
    }
    if (report.insufficient.length) {
      target.appendChild(makeCard(
        "Insufficient evidence",
        report.insufficient.map(function (item) {
          return item.ticker + " (" + item.usableDates + " usable date(s)" +
            (item.conflictingDates.length ? ", conflicts: " + item.conflictingDates.join(", ") : "") + ")";
        }).join("; ")
      ));
    }
    target.appendChild(makeCard(
      "Method",
      "Uses first and latest unconflicted saved dates only. No missing day is filled; this is not a forecast."
    ));
  }

  function renderRules(rules) {
    var target = document.getElementById("rules-table");
    target.replaceChildren();
    if (!rules.length) {
      target.textContent = "No rules saved. Add a source and checked date; new entries remain unverified.";
      return;
    }
    var table = document.createElement("table");
    table.innerHTML = "<thead><tr><th>Key</th><th>Rule</th><th>Source</th><th>Date checked</th><th>Status</th></tr></thead>";
    var body = document.createElement("tbody");
    rules.slice().sort(function (a, b) { return a.key.localeCompare(b.key); })
      .forEach(function (rule) {
        var tr = document.createElement("tr");
        addTextCell(tr, rule.key);
        addTextCell(tr, rule.text);
        addTextCell(tr, rule.source);
        addTextCell(tr, rule.checkedDate);
        addTextCell(tr, "Unverified");
        body.appendChild(tr);
      });
    table.appendChild(body);
    target.appendChild(table);
  }

  function renderLearn(observations, dividends, holdings) {
    var target = document.getElementById("learn-content");
    target.replaceChildren();
    var firstExample = null;
    priceGroups(observations).forEach(function (dates, ticker) {
      if (firstExample) { return; }
      var points = [];
      dates.forEach(function (rows, date) {
        var prices = Array.from(new Set(rows.map(function (row) { return Number(row.price); })));
        if (prices.length === 1) { points.push({ date: date, price: prices[0] }); }
      });
      points.sort(function (a, b) { return a.date.localeCompare(b.date); });
      if (points.length > 1) { firstExample = { ticker: ticker, first: points[0], latest: points[points.length - 1] }; }
    });
    if (firstExample) {
      var movement = ((firstExample.latest.price / firstExample.first.price) - 1) * 100;
      target.appendChild(makeCard(
        "Price change — your saved data",
        firstExample.ticker + " moved " + movement.toFixed(2) + "% from " +
          firstExample.first.date + " to " + firstExample.latest.date +
          ". Change compares two saved prices; it does not explain why they changed."
      ));
    } else {
      target.appendChild(makeCard(
        "Price change — sample example, not your data",
        "If a share moved from KES 10 to KES 11, the change is 10%. This example is illustrative only."
      ));
    }
    var holding = holdings[0];
    target.appendChild(makeCard(
      "Return",
      holding
        ? holding.ticker + " has " + holding.quantity + " saved share(s) at KES " +
          ZiidiData.money(holding.averageCost) + " average cost. Return needs a usable saved price and is shown after estimated fees in Portfolio."
        : "Return compares what an investment is worth with what it cost. Add a holding and saved price; sample values are not used in calculations."
    ));
    var dividendRecord = dividends[0];
    target.appendChild(makeCard(
      "Dividend yield",
      dividendRecord
        ? "Saved dividend evidence exists for " + dividendRecord.ticker + " (" +
          dividendRecord.exDate + ", source: " + dividendRecord.source +
          "). Portfolio shows a trailing-365-day yield on saved average cost when available."
        : "Dividend yield relates dividends over a period to a share price. No saved dividend record is not the same as a zero dividend."
    ));
    target.appendChild(makeCard(
      "Old, missing, or conflicting",
      "Old means a saved observation is more than 7 calendar days old. Missing means no saved value. Conflicting means different saved prices share a date; calculations avoid choosing one."
    ));
  }

  function renderExperiments(experiments, observations) {
    var target = document.getElementById("experiment-table");
    target.replaceChildren();
    var table = document.createElement("table");
    table.innerHTML = "<thead><tr><th>Ticker</th><th>Created</th><th>Method / prediction</th><th>Horizon</th><th>Later real price</th><th>Result</th></tr></thead>";
    var body = document.createElement("tbody");
    experiments.slice().sort(function (a, b) { return b.createdAt.localeCompare(a.createdAt); })
      .forEach(function (experiment) {
        var state = "Waiting for horizon";
        if (!experiment.actualPrice && experiment.horizonDate <= ZiidiData.localDate()) {
          var candidates = observations.filter(function (row) {
            return row.ticker === experiment.ticker && row.date >= experiment.horizonDate &&
              row.enteredAt > experiment.createdAt;
          }).sort(function (a, b) { return a.date.localeCompare(b.date); });
          if (candidates.length) {
            var actualDate = candidates[0].date;
            var sameDate = candidates.filter(function (row) { return row.date === actualDate; });
            var actualPrices = Array.from(new Set(sameDate.map(function (row) { return Number(row.price); })));
            if (actualPrices.length === 1) {
              experiment.actualDate = actualDate;
              experiment.actualPrice = actualPrices[0];
              experiment.actualSources = Array.from(new Set(sameDate.map(function (row) {
                return row.source || "missing source";
              }))).sort();
              experiment.errorPct = ZiidiCalculations.score(experiment.predictedPrice, actualPrices[0]);
              experiment.scoredAt = new Date().toISOString();
              state = "Scored against later saved data";
              ZiidiDB.saveExperiment(experiment).catch(function (error) {
                message("Experiment score could not be saved: " + error.message);
              });
            } else {
              state = "Conflicting actuals on " + actualDate + " — not scored";
            }
          } else {
            state = "Horizon passed; waiting for later real data";
          }
        } else if (experiment.actualPrice != null) {
          state = "Scored against later saved data";
        }
        var tr = document.createElement("tr");
        addTextCell(tr, experiment.ticker);
        addTextCell(tr, String(experiment.createdAt).slice(0, 10));
        addTextCell(tr, "Last saved price: KES " + ZiidiData.money(experiment.predictedPrice));
        addTextCell(tr, experiment.horizonDate);
        addTextCell(tr, experiment.actualPrice == null
          ? "Missing" : "KES " + ZiidiData.money(experiment.actualPrice) + " on " +
            experiment.actualDate + " · " + (experiment.actualSources || []).join(", "));
        addTextCell(tr, experiment.errorPct == null
          ? state : "Absolute percentage error " + Number(experiment.errorPct).toFixed(2) + "%");
        body.appendChild(tr);
      });
    if (!experiments.length) {
      target.textContent = "No experiments saved. Experiments never enter the facts or price records.";
      return;
    }
    table.appendChild(body);
    target.appendChild(table);
  }

  function addCurrentDate(id) {
    document.getElementById(id).value = ZiidiData.localDate();
  }
  addCurrentDate("dividend-date");
  addCurrentDate("quote-date");
  addCurrentDate("rule-date");

  document.getElementById("save-dividend").addEventListener("click", function () {
    var feedback = document.getElementById("dividend-feedback");
    try {
      var row = ZiidiData.dividend({
        ticker: document.getElementById("dividend-ticker").value,
        exDate: document.getElementById("dividend-date").value,
        amountPerShare: document.getElementById("dividend-amount").value,
        source: document.getElementById("dividend-source").value
      });
      dbReady.then(function () { return ZiidiDB.addDividends([row]); }).then(function (result) {
        feedback.textContent = result.added ? "Dividend saved locally." : "Exact duplicate dividend skipped.";
        refreshViews();
      }).catch(function (error) { feedback.textContent = "Save failed: " + error.message; });
    } catch (error) { feedback.textContent = error.message; }
  });

  document.getElementById("run-calculator").addEventListener("click", function () {
    var result = document.getElementById("calculator-result");
    try {
      var calculation = ZiidiCalculations.order({
        side: document.getElementById("calc-side").value,
        shares: document.getElementById("calc-shares").value,
        price: document.getElementById("calc-price").value,
        daySpent: document.getElementById("calc-day-spent").value
      });
      var action = calculation.side === "buy" ? "Estimated cost including fee" : "Estimated proceeds after fee";
      result.textContent = action + ": KES " + ZiidiData.money(calculation.total) +
        " (gross KES " + ZiidiData.money(calculation.gross) + ", estimated fee KES " +
        ZiidiData.money(calculation.fee) + "). Fee assumptions are unverified. " +
        (calculation.tradeLimitExceeded ? "Per-trade limit exceeded. " : "") +
        (calculation.dailyLimitExceeded ? "Daily limit exceeded. " : "Within stated fee-inclusive limits.");
    } catch (error) { result.textContent = error.message; }
  });

  document.getElementById("save-quote").addEventListener("click", function () {
    var feedback = document.getElementById("quote-feedback");
    try {
      var quote = ZiidiData.quote({
        ticker: document.getElementById("quote-ticker").value,
        date: document.getElementById("quote-date").value,
        bid: document.getElementById("quote-bid").value,
        offer: document.getElementById("quote-offer").value,
        spread: document.getElementById("quote-spread").value,
        source: document.getElementById("quote-source").value
      });
      dbReady.then(function () { return ZiidiDB.addQuotes([quote]); }).then(function (saved) {
        feedback.textContent = saved.added ? "Quote evidence saved." : "Exact duplicate quote skipped.";
        refreshViews();
      }).catch(function (error) { feedback.textContent = "Save failed: " + error.message; });
    } catch (error) { feedback.textContent = error.message; }
  });

  document.getElementById("save-rule").addEventListener("click", function () {
    var feedback = document.getElementById("rule-feedback");
    try {
      var rule = ZiidiData.rule({
        key: document.getElementById("rule-key").value,
        text: document.getElementById("rule-text").value,
        source: document.getElementById("rule-source").value,
        checkedDate: document.getElementById("rule-date").value
      });
      dbReady.then(function () { return ZiidiDB.all("rules"); }).then(function (rules) {
        if (rules.some(function (item) { return item.key === rule.key; }) &&
            !window.confirm("Replace the existing rule with key " + rule.key + "?")) {
          feedback.textContent = "Existing rule kept unchanged.";
          return null;
        }
        return ZiidiDB.saveRule(rule);
      }).then(function (saved) {
        if (!saved) { return; }
        feedback.textContent = "Rule saved as unverified. Verification is not inferred from the source text.";
        refreshViews();
      }).catch(function (error) { feedback.textContent = "Save failed: " + error.message; });
    } catch (error) { feedback.textContent = error.message; }
  });

  document.getElementById("create-experiment").addEventListener("click", function () {
    var feedback = document.getElementById("experiment-feedback");
    try {
      var ticker = ZiidiData.ticker(document.getElementById("experiment-ticker").value);
      var horizon = document.getElementById("experiment-horizon").value;
      if (!ZiidiData.validDate(horizon) || horizon <= ZiidiData.localDate()) {
        throw new Error("Choose a real future horizon date.");
      }
      dbReady.then(function () { return ZiidiDB.all("observations"); }).then(function (observations) {
        var matching = observations.filter(function (row) { return row.ticker === ticker; });
        if (!matching.length) { throw new Error("No saved prices for " + ticker + "; no prediction created."); }
        matching.sort(function (a, b) { return b.date.localeCompare(a.date); });
        var latestDate = matching[0].date;
        var latestRows = matching.filter(function (row) { return row.date === latestDate; });
        var prices = Array.from(new Set(latestRows.map(function (row) { return Number(row.price); })));
        if (prices.length !== 1) { throw new Error("Latest saved prices conflict; no prediction created."); }
        var experiment = {
          ticker: ticker,
          createdAt: new Date().toISOString(),
          horizonDate: horizon,
          method: "last-saved-price",
          predictedPrice: prices[0],
          inputs: latestRows.map(function (row) {
            return { date: row.date, price: row.price, source: row.source };
          }),
          actualPrice: null,
          errorPct: null
        };
        return ZiidiDB.addExperiments([experiment]).then(function (saved) {
          feedback.textContent = saved.added
            ? "Experiment recorded separately from facts. It will be scored only against later saved real data."
            : "This exact experiment already exists.";
          refreshViews();
        });
      }).catch(function (error) { feedback.textContent = error.message; });
    } catch (error) { feedback.textContent = error.message; }
  });

  document.getElementById("save-holding").addEventListener("click", function () {
    var feedback = document.getElementById("holding-feedback");
    try {
      var holding = ZiidiData.holding({
        ticker: document.getElementById("holding-ticker").value,
        quantity: document.getElementById("holding-quantity").value,
        averageCost: document.getElementById("holding-cost").value,
        source: "manual"
      });

      var ocrFile = document.getElementById("ocr-image");
      var ocrImageUrl = null;
      ocrFile.addEventListener("change", function () {
        var file = ocrFile.files && ocrFile.files[0];
        var preview = document.getElementById("ocr-image-preview");
        if (ocrImageUrl) { URL.revokeObjectURL(ocrImageUrl); ocrImageUrl = null; }
        preview.hidden = true;
        document.getElementById("ocr-text").value = "";
        document.getElementById("ocr-status").textContent = "";
        if (!file) { return; }
        if (["image/png", "image/jpeg", "image/webp"].indexOf(file.type) === -1) {
          document.getElementById("ocr-status").textContent = "Choose a PNG, JPEG, or WebP image.";
          return;
        }
        if (file.size > 8 * 1024 * 1024) {
          document.getElementById("ocr-status").textContent =
            "Image exceeds the 8 MB limit. Resize or crop it, or use typed entry instead.";
          return;
        }
        ocrImageUrl = URL.createObjectURL(file);
        preview.src = ocrImageUrl;
        preview.hidden = false;
      });
      document.getElementById("run-ocr").addEventListener("click", async function () {
        var file = ocrFile.files && ocrFile.files[0];
        var ocrStatus = document.getElementById("ocr-status");
        var button = document.getElementById("run-ocr");
        if (!file || !ocrImageUrl) {
          ocrStatus.textContent = "Choose a screenshot first. Nothing has been saved.";
          return;
        }
        if (!window.Tesseract || typeof window.Tesseract.createWorker !== "function") {
          ocrStatus.textContent = "Local OCR assets are unavailable. Use typed entry instead.";
          return;
        }
        button.disabled = true;
        ocrStatus.textContent = "Checking image size…";
        var worker = null;
        try {
          if (typeof createImageBitmap !== "function") {
            throw new Error("This browser cannot safely inspect the image size.");
          }
          var bitmap = await createImageBitmap(file);
          var pixelCount = bitmap.width * bitmap.height;
          bitmap.close();
          if (pixelCount > 12000000) {
            throw new Error("Image is larger than 12 megapixels. Crop or resize it before OCR.");
          }
          worker = await window.Tesseract.createWorker("eng", 1, {
            workerPath: new URL("./vendor/ocr/worker.min.js", document.baseURI).href,
            corePath: new URL("./vendor/ocr/core/", document.baseURI).href,
            langPath: new URL("./vendor/ocr/lang/4.0.0_best_int/", document.baseURI).href,
            cacheMethod: "none",
            logger: function (progress) {
              var state = progress.status || "Reading screenshot";
              if (Number.isFinite(progress.progress)) {
                state += " (" + Math.round(progress.progress * 100) + "%)";
              }
              ocrStatus.textContent = state + ".";
            }
          });
          var result = await worker.recognize(file);
          var recognized = result && result.data ? String(result.data.text || "").trim() : "";
          document.getElementById("ocr-text").value = recognized;
          ocrStatus.textContent = recognized
            ? "Review and correct the text below, then choose Review OCR values. Nothing is saved yet."
            : "No readable text detected. Type or paste values below instead.";
        } catch (error) {
          ocrStatus.textContent = "OCR failed: " + error.message +
            " The screenshot was not saved; use typed entry or edit the text manually.";
        } finally {
          if (worker) {
            try { await worker.terminate(); }
            catch (error) {
              ocrStatus.textContent += " OCR worker cleanup also failed: " + error.message;
            }
          }
          button.disabled = false;
        }
      });
      document.getElementById("review-ocr").addEventListener("click", function () {
        reviewText("ocr");
      });

      var onlineButton = document.getElementById("fetch-online");
      var onlineStatus = document.getElementById("online-status");
      var onlineCooldownUntil = 0;
      var onlineCooldownPersistent = true;
      document.getElementById("online-date").value = ZiidiData.localDate();
      try {
        var savedCooldown = Number(localStorage.getItem("ziidi-online-next-fetch"));
        onlineCooldownUntil = Number.isFinite(savedCooldown) ? savedCooldown : 0;
      } catch (error) {
        onlineCooldownPersistent = false;
        onlineStatus.textContent = "Could not read the persistent fetch cooldown; online fetching is disabled.";
      }
      function setOnlineCooldown() {
        onlineCooldownUntil = Date.now() + 60000;
        try {
          localStorage.setItem("ziidi-online-next-fetch", String(onlineCooldownUntil));
          return true;
        }
        catch (error) {
          onlineCooldownPersistent = false;
          return false;
        }
      }
      function onlineDateFromPage(text) {
        var candidates = [];
        var iso = /\b(20\d{2}-\d{2}-\d{2})\b/g;
        var match;
        while ((match = iso.exec(text))) {
          if (ZiidiData.validDate(match[1]) && match[1] <= ZiidiData.localDate()) {
            candidates.push(match[1]);
          }
        }
        var months = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
          jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
        var monthPattern = /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+(\d{1,2}),?\s+(20\d{2})\b/gi;
        while ((match = monthPattern.exec(text))) {
          var month = months[match[1].slice(0, 3).toLowerCase()];
          var date = match[3] + "-" + String(month).padStart(2, "0") + "-" +
            String(Number(match[2])).padStart(2, "0");
          if (ZiidiData.validDate(date) && date <= ZiidiData.localDate()) { candidates.push(date); }
        }
        return candidates.sort().pop() || null;
      }
      function parseOnlinePage(html, fallbackDate) {
        var parsed = new DOMParser().parseFromString(html, "text/html");
        var pageText = parsed.documentElement.textContent || "";
        var pageDate = onlineDateFromPage(pageText);
        var date = pageDate || fallbackDate;
        if (!ZiidiData.validDate(date) || date > ZiidiData.localDate()) {
          throw new Error("Choose a valid non-future fallback date before fetching.");
        }
        var source = "online:afx.kwayisi.org";
        var errors = [];
        var rows = [];
        var tables = Array.from(parsed.querySelectorAll("table"));
        var tableRows = null;
        var columns = null;
        tables.some(function (table) {
          var tableRowsFound = Array.from(table.querySelectorAll("tr"));
          if (!tableRowsFound.length) { return false; }
          var headers = Array.from(tableRowsFound[0].querySelectorAll("th,td"))
            .map(function (cell) { return cell.textContent.trim().toLowerCase(); });
          var tickerColumn = headers.indexOf("ticker");
          var priceColumn = headers.indexOf("price");
          if (tickerColumn < 0 || priceColumn < 0) { return false; }
          tableRows = tableRowsFound.slice(1);
          columns = {
            ticker: tickerColumn,
            price: priceColumn,
            change: headers.indexOf("change")
          };
          return true;
        });
        if (!tableRows || !columns) {
          throw new Error("NSE price table was not found; the page may have changed.");
        }
        tableRows.forEach(function (tr, index) {
          var cells = Array.from(tr.querySelectorAll("th,td")).map(function (cell) {
            return cell.textContent.trim();
          });
          var rawTicker = cells[columns.ticker] || "";
          var priceText = (cells[columns.price] || "").replace(/,/g, "").trim();
          try {
            var symbol = ZiidiData.ticker(rawTicker);
            var price = Number(priceText);
            if (!priceText || !Number.isFinite(price) || price <= 0) {
              throw new Error("No usable price on online row " + (index + 1) + ".");
            }
            var changePct = null;
            if (columns.change >= 0 && cells[columns.change]) {
              var changeKes = Number(cells[columns.change].replace(/[,+\s]/g, ""));
              if (Number.isFinite(changeKes)) {
                var previousPrice = price - changeKes;
                if (previousPrice > 0) { changePct = changeKes / previousPrice * 100; }
              }
            }
            var row = ZiidiData.priceRow({
              ticker: symbol,
              price: price,
              changePct: changePct,
              date: date,
              source: source
            });
            row.line = index + 1;
            row.selected = true;
            rows.push(row);
          } catch (error) {
            errors.push("Online row " + (index + 1) + ": " + error.message);
          }
        });
        if (!rows.length) {
          throw new Error(errors.length ? errors.join(" ") : "No usable price rows found.");
        }
        var seen = new Set();
        rows.forEach(function (row) {
          var signature = ZiidiData.observationSignature(row);
          if (seen.has(signature)) { row.duplicateInPaste = true; row.selected = false; }
          seen.add(signature);
        });
        return { rows: rows, errors: errors, date: date, dateFromPage: Boolean(pageDate), source: source };
      }
      onlineButton.addEventListener("click", async function () {
        if (!onlineCooldownPersistent) {
          onlineStatus.textContent =
            "This browser cannot persist the required 60-second source cooldown. Use manual entry instead.";
          return;
        }
        var wait = onlineCooldownUntil - Date.now();
        if (wait > 0) {
          onlineStatus.textContent = "Respecting the source's 60-second crawl delay. Try again in " +
            Math.ceil(wait / 1000) + " seconds; manual entry remains available.";
          return;
        }
        onlineButton.disabled = true;
        if (!setOnlineCooldown()) {
          onlineButton.disabled = false;
          onlineStatus.textContent =
            "Could not persist the required 60-second cooldown. Online fetch is disabled; use manual entry.";
          return;
        }
        onlineStatus.textContent = "Fetching the single terms-checked source…";
        var timer = window.setTimeout(function () { if (controller) { controller.abort(); } }, 12000);
        var controller = typeof AbortController === "function" ? new AbortController() : null;
        try {
          var response = await fetch("https://afx.kwayisi.org/nse/", {
            method: "GET",
            mode: "cors",
            credentials: "omit",
            cache: "no-store",
            signal: controller ? controller.signal : undefined
          });
          if (!response.ok) { throw new Error("Source returned HTTP " + response.status + "."); }
          var result = parseOnlinePage(await response.text(), document.getElementById("online-date").value);
          var saved = await ZiidiDB.all("observations");
          previewRows = result.rows;
          previewSource = result.source;
          previewRows.forEach(function (row) {
            var matches = saved.filter(function (old) { return old.ticker === row.ticker && old.date === row.date; });
            row.conflictCount = matches.filter(function (old) { return Number(old.price) !== Number(row.price); }).length;
            if (matches.some(function (old) {
              return old.signature === ZiidiData.observationSignature(row);
            })) {
              row.duplicateInDatabase = true;
              row.selected = false;
            }
          });
          var sourceDate = result.dateFromPage
            ? "page date " + result.date
            : "chosen fallback date " + result.date;
          onlineStatus.textContent = "Fetched " + result.rows.length + " row(s) from AFX Kwayisi (" +
            sourceDate + "). Check each row in the shared preview before saving. " +
            result.errors.join(" ");
          renderPreview([]);
          setPage("input");
          document.getElementById("entry-preview").scrollIntoView({ block: "nearest" });
        } catch (error) {
          onlineStatus.textContent = "Online fetch failed: " + error.message +
            " No other source is terms-approved. Use typed entry, CSV, or screenshot OCR instead.";
        } finally {
          window.clearTimeout(timer);
          onlineButton.disabled = false;
        }
      });
      dbReady.then(function () { return ZiidiDB.saveHolding(holding); }).then(function () {
        feedback.textContent = "Holding saved locally.";
        refreshViews();
      }).catch(function (error) { feedback.textContent = "Save failed: " + error.message; });
    } catch (error) { feedback.textContent = error.message; }
  });

  var csvState = { text: "", matrix: [], rows: [], mapping: null };
  document.getElementById("csv-date").value = ZiidiData.localDate();
  var csvFileInput = document.getElementById("csv-file");
  function csvError(text) {
    csvState.matrix = [];
    csvState.rows = [];
    csvState.mapping = null;
    document.getElementById("csv-feedback").textContent = text;
    document.getElementById("csv-mapping").replaceChildren();
    document.getElementById("csv-preview").replaceChildren();
    document.getElementById("review-csv").disabled = true;
    document.getElementById("save-csv").disabled = true;
  }
  function csvDelimiter() {
    var selected = document.getElementById("csv-delimiter").value;
    return selected === "auto" ? ZiidiData.detectDelimiter(csvState.text) : selected;
  }
  function csvField(label, key, headers, selectedIndex, optional) {
    var wrapper = document.createElement("label");
    wrapper.className = "field-label";
    wrapper.textContent = label;
    var select = document.createElement("select");
    select.id = "csv-column-" + key;
    if (selectedIndex < 0 && !optional) {
      var choose = document.createElement("option");
      choose.value = "-1";
      choose.textContent = "Choose a column";
      select.appendChild(choose);
    }
    if (optional) {
      var skip = document.createElement("option");
      skip.value = "-1";
      skip.textContent = "Not in file";
      select.appendChild(skip);
    }
    headers.forEach(function (header, index) {
      var option = document.createElement("option");
      option.value = String(index);
      option.textContent = "Column " + (index + 1) + ": " + header;
      select.appendChild(option);
    });
    select.value = String(selectedIndex);
    wrapper.appendChild(select);
    document.getElementById("csv-mapping").appendChild(wrapper);
  }
  function prepareCsvMapping() {
    var hasHeader = document.getElementById("csv-has-header").checked;
    var delimiter = csvDelimiter();
    try { csvState.matrix = ZiidiData.parseDelimited(csvState.text, delimiter); }
    catch (error) { csvError(error.message); return; }
    if (!csvState.matrix.length) { csvError("The selected file has no data rows."); return; }
    var first = csvState.matrix[0];
    var headers = hasHeader
      ? first.map(function (value, index) { return value.trim() || ("Column " + (index + 1)); })
      : first.map(function (_value, index) { return "Column " + (index + 1); });
    var suggested = hasHeader
      ? ZiidiData.mapCsvColumns(first)
      : { ticker: 0, price: first.length > 1 ? 1 : -1, changePct: -1, date: -1 };
    if (suggested.ticker < 0 && headers.length) { suggested.ticker = 0; }
    if (suggested.price < 0 && headers.length > 1) { suggested.price = 1; }
    csvState.mapping = suggested;
    var mapping = document.getElementById("csv-mapping");
    mapping.replaceChildren();
    csvField("Ticker column", "ticker", headers, suggested.ticker, false);
    csvField("Price column", "price", headers, suggested.price, false);
    csvField("Change percentage column", "change", headers, suggested.changePct, true);
    csvField("Date column", "date", headers, suggested.date, true);
    document.getElementById("review-csv").disabled = false;
    document.getElementById("csv-feedback").textContent =
      csvState.matrix.length + " row(s) detected. Check the column mapping, then review.";
    document.getElementById("csv-preview").replaceChildren();
    document.getElementById("save-csv").disabled = true;
  }
  csvFileInput.addEventListener("change", function () {
    csvError("");
    var file = csvFileInput.files && csvFileInput.files[0];
    if (!file) { return; }
    if (file.size > 3 * 1024 * 1024) {
      csvError("CSV file exceeds the 3 MB limit. Choose a smaller file.");
      return;
    }
    file.text().then(function (text) {
      csvState.text = text;
      if (!text.trim()) { csvError("The selected file is empty."); return; }
      prepareCsvMapping();
    }).catch(function () { csvError("Could not read the selected file."); });
  });
  document.getElementById("csv-delimiter").addEventListener("change", function () {
    if (csvState.text) { prepareCsvMapping(); }
  });
  document.getElementById("csv-has-header").addEventListener("change", function () {
    if (csvState.text) { prepareCsvMapping(); }
  });
  document.getElementById("review-csv").addEventListener("click", function () {
    var hasHeader = document.getElementById("csv-has-header").checked;
    var mapping = {
      ticker: Number(document.getElementById("csv-column-ticker").value),
      price: Number(document.getElementById("csv-column-price").value),
      changePct: Number(document.getElementById("csv-column-change").value),
      date: Number(document.getElementById("csv-column-date").value)
    };
    try {
      var parsed = ZiidiData.parseCsvRows(csvState.matrix, {
        hasHeader: hasHeader,
        mapping: mapping,
        fallbackDate: document.getElementById("csv-date").value
      });
      csvState.rows = parsed.rows.map(function (row) {
        row.selected = !row.duplicateInFile;
        row.conflictCount = 0;
        return row;
      });
      var errors = parsed.errors.map(function (item) {
        return "Line " + item.line + ": " + item.error;
      });
      dbReady.then(function () { return ZiidiDB.all("observations"); }).then(function (saved) {
        csvState.rows.forEach(function (row) {
          var matches = saved.filter(function (old) {
            return old.ticker === row.ticker && old.date === row.date;
          });
          row.conflictCount = matches.filter(function (old) {
            return Number(old.price) !== Number(row.price);
          }).length;
          if (matches.some(function (old) {
            return old.signature === ZiidiData.observationSignature(row);
          })) {
            row.duplicateInDatabase = true;
            row.selected = false;
          }
        });
        renderCsvPreview(errors);
      }).catch(function (error) {
        errors.push("Could not check saved data: " + error.message);
        renderCsvPreview(errors);
      });
    } catch (error) { csvError(error.message); }
  });
  function renderCsvPreview(errors) {
    var target = document.getElementById("csv-preview");
    target.replaceChildren();
    var feedback = errors.slice();
    if (!csvState.rows.length && !feedback.length) { feedback.push("No valid CSV price rows found."); }
    document.getElementById("csv-feedback").textContent = feedback.join(" ");
    if (!csvState.rows.length) {
      document.getElementById("save-csv").disabled = true;
      return;
    }
    var table = document.createElement("table");
    table.innerHTML = "<thead><tr><th>Save</th><th>Ticker</th><th>Price (KES)</th><th>Change %</th><th>Date</th><th>Status</th></tr></thead>";
    var body = document.createElement("tbody");
    csvState.rows.forEach(function (row, index) {
      var tr = document.createElement("tr");
      var duplicate = row.duplicateInFile || row.duplicateInDatabase;
      var checked = row.selected ? " checked" : "";
      var disabled = duplicate ? " disabled" : "";
      var statusText = duplicate ? "Duplicate — will not save" :
        row.conflictCount ? "Conflicts with " + row.conflictCount + " saved price(s)" : "Source: CSV";
      tr.innerHTML =
        '<td><input class="csv-select" type="checkbox" aria-label="Select CSV row ' + (index + 1) + '"' + checked + disabled + '></td>' +
        '<td><input class="csv-ticker" value="' + escapeHtml(row.ticker) + '" maxlength="10"></td>' +
        '<td><input class="csv-price" type="number" min="0.000001" step="any" value="' + escapeHtml(row.price) + '"></td>' +
        '<td><input class="csv-change" type="number" step="any" value="' + escapeHtml(row.changePct == null ? "" : row.changePct) + '"></td>' +
        '<td><input class="csv-date" type="date" value="' + escapeHtml(row.date) + '"></td>';
      addTextCell(tr, statusText);
      body.appendChild(tr);
    });
    table.appendChild(body);
    target.appendChild(table);
    document.getElementById("save-csv").disabled =
      !csvState.rows.some(function (row) { return row.selected; });
  }
  document.getElementById("save-csv").addEventListener("click", function () {
    var trs = Array.from(document.querySelectorAll("#csv-preview tbody tr"));
    var rows = [];
    var errors = [];
    trs.forEach(function (tr, index) {
      if (!tr.querySelector(".csv-select").checked) { return; }
      try {
        var row = ZiidiData.priceRow({
          ticker: tr.querySelector(".csv-ticker").value,
          price: tr.querySelector(".csv-price").value,
          changePct: tr.querySelector(".csv-change").value,
          date: tr.querySelector(".csv-date").value,
          source: "csv"
        });
        row.signature = ZiidiData.observationSignature(row);
        rows.push(row);
      } catch (error) { errors.push("Row " + (index + 1) + ": " + error.message); }
    });
    if (errors.length) {
      document.getElementById("csv-feedback").textContent = errors.join(" ");
      return;
    }
    if (!rows.length) {
      document.getElementById("csv-feedback").textContent = "Select at least one valid row to save.";
      return;
    }
    dbReady.then(function () { return ZiidiDB.addObservations(rows); }).then(function (result) {
      document.getElementById("csv-feedback").textContent =
        result.added + " CSV row(s) saved; " + result.duplicates + " exact duplicate(s) skipped.";
      document.getElementById("csv-preview").replaceChildren();
      document.getElementById("save-csv").disabled = true;
      refreshViews();
    }).catch(function (error) {
      document.getElementById("csv-feedback").textContent = "CSV save failed: " + error.message;
    });
  });

  function withoutStorageFields(record) {
    var copy = Object.assign({}, record);
    delete copy.id;
    delete copy.signature;
    return copy;
  }
  document.getElementById("export-backup").addEventListener("click", function () {
    dbReady.then(function () { return ZiidiDB.allRecords(); }).then(function (records) {
      var payload = {
        format: "ziidi-trader-backup",
        version: 1,
        exportedAt: new Date().toISOString(),
        records: {
          observations: records.observations.map(withoutStorageFields),
          holdings: records.holdings.map(withoutStorageFields),
          dividends: records.dividends.map(withoutStorageFields),
          quotes: records.quotes.map(withoutStorageFields),
          experiments: records.experiments.map(withoutStorageFields),
          rules: records.rules.map(withoutStorageFields)
        }
      };
      var blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      var url = URL.createObjectURL(blob);
      var link = document.createElement("a");
      link.href = url;
      link.download = "ziidi-trader-backup-" + ZiidiData.localDate() + ".json";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      document.getElementById("backup-feedback").textContent =
        "Backup exported locally with " + records.observations.length + " price(s), " +
        records.holdings.length + " holding(s), and " + records.dividends.length + " dividend(s).";
    }).catch(function (error) {
      document.getElementById("backup-feedback").textContent = "Backup export failed: " + error.message;
    });
  });

  var backupState = null;
  var backupFile = document.getElementById("backup-file");
  backupFile.addEventListener("change", function () {
    backupState = null;
    document.getElementById("backup-preview").textContent = "";
    document.getElementById("import-backup").disabled = true;
    document.getElementById("backup-feedback").textContent = "";
    var file = backupFile.files && backupFile.files[0];
    if (!file) { return; }
    if (file.size > 5 * 1024 * 1024) {
      document.getElementById("backup-feedback").textContent = "Backup exceeds the 5 MB limit.";
      return;
    }
    file.text().then(function (text) {
      var decoded;
      try { decoded = JSON.parse(text); }
      catch (error) { throw new Error("File is not valid JSON."); }
      var normalized = ZiidiData.normalizeBackup(decoded);
      return dbReady.then(function () { return ZiidiDB.allRecords(); }).then(function (current) {
        backupState = normalized;
        var existingPrices = new Set(current.observations.map(function (row) {
          return ZiidiData.observationSignature(row);
        }));
        var newPrices = normalized.observations.filter(function (row) {
          return !existingPrices.has(ZiidiData.observationSignature(row));
        }).length;
        var existingDividends = new Set(current.dividends.map(function (row) {
          return [row.ticker, row.exDate, Number(row.amountPerShare), row.source].join("|");
        }));
        var newDividends = normalized.dividends.filter(function (row) {
          return !existingDividends.has([row.ticker, row.exDate, row.amountPerShare, row.source].join("|"));
        }).length;
        var existingQuotes = new Set(current.quotes.map(function (row) {
          return [row.ticker, row.date, row.source, row.bid, row.offer, row.spread].join("|");
        }));
        var newQuotes = normalized.quotes.filter(function (row) {
          return !existingQuotes.has([row.ticker, row.date, row.source, row.bid, row.offer, row.spread].join("|"));
        }).length;
        var existingExperiments = new Set(current.experiments.map(function (row) {
          return [row.ticker, row.createdAt, row.horizonDate, row.method].join("|");
        }));
        var newExperiments = normalized.experiments.filter(function (row) {
          return !existingExperiments.has([row.ticker, row.createdAt, row.horizonDate, row.method].join("|"));
        }).length;
        var existingRules = new Set(current.rules.map(function (row) { return row.key; }));
        var newRules = normalized.rules.filter(function (row) { return !existingRules.has(row.key); }).length;
        var currentHoldings = new Map(current.holdings.map(function (row) { return [row.ticker, row]; }));
        var newHoldings = normalized.holdings.filter(function (row) {
          return !currentHoldings.has(row.ticker);
        }).length;
        var conflicts = normalized.holdings.filter(function (row) {
          return currentHoldings.has(row.ticker) &&
            (currentHoldings.get(row.ticker).quantity !== row.quantity ||
             currentHoldings.get(row.ticker).averageCost !== row.averageCost);
        }).length;
        document.getElementById("backup-preview").textContent =
          "Review: " + normalized.observations.length + " price(s) (" + newPrices + " new), " +
          normalized.holdings.length + " holding(s) (" + newHoldings + " new; " + conflicts +
          " existing ticker conflict(s) will be left unchanged), " + normalized.dividends.length +
          " dividend(s) (" + newDividends + " new), " + newQuotes + " new quote(s), " +
          newExperiments + " new experiment(s), and " + newRules + " new rule(s). " +
          "Existing records are not replaced.";
        document.getElementById("import-backup").disabled = false;
      });
    }).catch(function (error) {
      document.getElementById("backup-feedback").textContent =
        "Backup preview failed: " + error.message;
    });
  });
  document.getElementById("import-backup").addEventListener("click", function () {
    if (!backupState) { return; }
    dbReady.then(function () { return ZiidiDB.allRecords(); }).then(function (current) {
      var existingHoldings = new Set(current.holdings.map(function (row) { return row.ticker; }));
      var newHoldings = backupState.holdings.filter(function (row) {
        return !existingHoldings.has(row.ticker);
      });
      return ZiidiDB.addObservations(backupState.observations.map(function (row) {
        row.signature = ZiidiData.observationSignature(row);
        return row;
      })).then(function (prices) {
        return ZiidiDB.addDividends(backupState.dividends).then(function (dividends) {
          return ZiidiDB.addQuotes(backupState.quotes).then(function (quotes) {
            return ZiidiDB.addExperiments(backupState.experiments).then(function (experiments) {
              var chain = Promise.resolve();
              newHoldings.forEach(function (holding) {
                chain = chain.then(function () { return ZiidiDB.saveHolding(holding); });
              });
              return chain.then(function () {
                return ZiidiDB.all("rules").then(function (currentRules) {
                  var keys = new Set(currentRules.map(function (row) { return row.key; }));
                  var newRules = backupState.rules.filter(function (rule) { return !keys.has(rule.key); });
                  var ruleChain = Promise.resolve();
                  newRules.forEach(function (rule) {
                    ruleChain = ruleChain.then(function () { return ZiidiDB.saveRule(rule); });
                  });
                  return ruleChain.then(function () {
                    return {
                      prices: prices,
                      dividends: dividends,
                      quotes: quotes,
                      experiments: experiments,
                      holdings: newHoldings.length,
                      rules: newRules.length
                    };
                  });
                });
              });
            });
          });
        });
      });
    }).then(function (result) {
      document.getElementById("backup-feedback").textContent =
        "Backup merged: " + result.prices.added + " price(s), " +
        result.dividends.added + " dividend(s), and " + result.holdings +
        " holding(s), " + result.quotes.added + " quote(s), " +
        result.experiments.added + " experiment(s), and " + result.rules +
        " rule(s) added. Existing holdings and rules were not replaced.";
      backupState = null;
      document.getElementById("import-backup").disabled = true;
      refreshViews();
    }).catch(function (error) {
      document.getElementById("backup-feedback").textContent =
        "Backup merge failed; some earlier records may already have been added: " + error.message;
    });
  });

  dbReady.then(function () {
    document.getElementById("offline-status").dataset.storage = "available";
    refreshViews();
  }).catch(function (error) {
    message("Local database unavailable: " + error.message + " You can still read the app shell, but data cannot be saved.");
  });

  window.addEventListener("pagehide", function () {
    if (ocrImageUrl) { URL.revokeObjectURL(ocrImageUrl); }
  });
}());
