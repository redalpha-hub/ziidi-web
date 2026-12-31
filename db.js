(function (root) {
  "use strict";

  var DB_NAME = "ziidi-trader";
  var DB_VERSION = 1;
  var STORES = ["observations", "holdings", "dividends", "quotes", "experiments", "rules"];

  function open() {
    return new Promise(function (resolve, reject) {
      if (!root.indexedDB) {
        reject(new Error("IndexedDB is not available in this browser."));
        return;
      }
      var request;
      try {
        request = root.indexedDB.open(DB_NAME, DB_VERSION);
      } catch (error) {
        reject(new Error("Could not open the local database: " + error.message));
        return;
      }
      request.onupgradeneeded = function () {
        var db = request.result;
        if (!db.objectStoreNames.contains("observations")) {
          var observations = db.createObjectStore("observations", { keyPath: "id", autoIncrement: true });
          observations.createIndex("signature", "signature", { unique: true });
          observations.createIndex("ticker_date", ["ticker", "date"], { unique: false });
        }
        if (!db.objectStoreNames.contains("holdings")) {
          var holdings = db.createObjectStore("holdings", { keyPath: "ticker" });
          holdings.createIndex("ticker", "ticker", { unique: true });
        }
        ["dividends", "quotes", "experiments"].forEach(function (name) {
          if (db.objectStoreNames.contains(name)) { return; }
          var store = db.createObjectStore(name, { keyPath: "id", autoIncrement: true });
          store.createIndex("signature", "signature", { unique: true });
          store.createIndex("ticker", "ticker", { unique: false });
        });
        if (!db.objectStoreNames.contains("rules")) {
          db.createObjectStore("rules", { keyPath: "key" });
        }
      };
      request.onsuccess = function () { resolve(request.result); };
      request.onerror = function () {
        reject(new Error("Could not open the local database: " +
          (request.error ? request.error.message : "unknown database error")));
      };
      request.onblocked = function () {
        reject(new Error("The local database upgrade is blocked by another open app tab."));
      };
    });
  }

  function readAll(name) {
    return open().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx;
        try { tx = db.transaction(name, "readonly"); }
        catch (error) { reject(error); return; }
        var result;
        var request = tx.objectStore(name).getAll();
        request.onsuccess = function () { result = request.result; };
        request.onerror = function () {
          reject(new Error("Could not read " + name + " from local storage."));
        };
        tx.oncomplete = function () { resolve(result || []); };
        tx.onerror = tx.onabort = function () {
          reject(new Error("Could not read " + name + " from local storage."));
        };
      });
    });
  }

  function putOne(name, value) {
    return open().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(name, "readwrite");
        var request = tx.objectStore(name).put(value);
        request.onerror = function () {
          reject(new Error("Could not save this " + name + " record."));
        };
        tx.oncomplete = function () { resolve(value); };
        tx.onerror = tx.onabort = function () {
          reject(new Error("Could not save this " + name + " record."));
        };
      });
    });
  }

  function addUniqueRows(name, rows) {
    return open().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx;
        try { tx = db.transaction(name, "readwrite"); }
        catch (error) { reject(error); return; }
        var store = tx.objectStore(name);
        var results = { added: 0, duplicates: 0 };
        var index = 0;
        var failed = false;
        function fail(message) {
          if (failed) { return; }
          failed = true;
          reject(new Error(message));
          try { tx.abort(); } catch (error) {}
        }
        function next() {
          if (index >= rows.length || failed) { return; }
          var row = rows[index++];
          var request = store.index("signature").get(row.signature);
          request.onerror = function () { fail("Could not check for duplicate " + name + " records."); };
          request.onsuccess = function () {
            if (request.result) {
              results.duplicates++;
              next();
              return;
            }
            var addRequest = store.add(row);
            addRequest.onerror = function () { fail("Could not save a " + name + " record."); };
            addRequest.onsuccess = function () {
              results.added++;
              next();
            };
          };
        }
        tx.oncomplete = function () { if (!failed) { resolve(results); } };
        tx.onerror = tx.onabort = function () {
          if (!failed) { fail("Could not save " + name + " records."); }
        };
        next();
      });
    });
  }

  function allRecords() {
    return Promise.all(STORES.map(function (name) { return readAll(name); }))
      .then(function (sets) {
        var result = {};
        STORES.forEach(function (name, index) { result[name] = sets[index]; });
        return result;
      });
  }

  function observationWithSignature(row) {
    return Object.assign({}, row, {
      signature: [
        String(row.ticker).trim().toUpperCase(),
        String(row.date),
        String(row.source),
        String(Number(row.price))
      ].join("|")
    });
  }

  function dividendWithSignature(row) {
    return Object.assign({}, row, {
      signature: [
        String(row.ticker).trim().toUpperCase(),
        String(row.exDate),
        String(Number(row.amountPerShare)),
        String(row.source)
      ].join("|")
    });
  }

  function quoteWithSignature(row) {
    return Object.assign({}, row, {
      signature: [
        String(row.ticker).trim().toUpperCase(),
        String(row.date),
        String(row.source),
        row.bid == null ? "" : String(Number(row.bid)),
        row.offer == null ? "" : String(Number(row.offer)),
        row.spread == null ? "" : String(Number(row.spread))
      ].join("|")
    });
  }

  function experimentWithSignature(row) {
    return Object.assign({}, row, {
      signature: [
        String(row.ticker).trim().toUpperCase(),
        String(row.createdAt),
        String(row.horizonDate),
        String(row.method)
      ].join("|")
    });
  }

  var api = {
    open: open,
    all: readAll,
    allRecords: allRecords,
    addObservations: function (rows) {
      return addUniqueRows("observations", rows.map(observationWithSignature));
    },
    addDividends: function (rows) {
      return addUniqueRows("dividends", rows.map(dividendWithSignature));
    },
    addQuotes: function (rows) {
      return addUniqueRows("quotes", rows.map(quoteWithSignature));
    },
    addExperiments: function (rows) {
      return addUniqueRows("experiments", rows.map(experimentWithSignature));
    },
    saveExperiment: function (row) { return putOne("experiments", row); },
    saveHolding: function (row) { return putOne("holdings", row); },
    saveRule: function (row) { return putOne("rules", row); }
  };
  root.ZiidiDB = api;
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
}(typeof window !== "undefined" ? window : globalThis));
