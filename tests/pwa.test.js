"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

test("manifest and shell assets use local relative paths", () => {
  const manifest = JSON.parse(read("manifest.webmanifest"));
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.start_url, "./");
  assert.equal(manifest.scope, "./");
  assert.ok(manifest.icons.some((icon) => icon.src === "./assets/icon.svg"));
  for (const [file, size] of [["icon-192.png", 192], ["icon-512.png", 512]]) {
    const png = fs.readFileSync(path.join(root, "assets", file));
    assert.deepEqual(Array.from(png.subarray(0, 8)), [137, 80, 78, 71, 13, 10, 26, 10]);
    assert.equal(png.readUInt32BE(16), size);
    assert.equal(png.readUInt32BE(20), size);
    assert.ok(manifest.icons.some((icon) =>
      icon.src === "./assets/" + file && icon.sizes === size + "x" + size
    ));
  }

  const html = read("index.html");
  for (const asset of [
    "./app.css", "./db.js", "./data.js", "./calculations.js", "./app.js",
    "./manifest.webmanifest", "./assets/icon.svg"
  ]) {
    assert.ok(html.includes(asset), `missing shell asset ${asset}`);
    assert.ok(fs.existsSync(path.join(root, asset.slice(2))));
  }
  assert.match(read("app.js"), /navigator\.serviceWorker\.register\("\.\/sw\.js"\)/);
});

test("offline readiness is shown only after the service worker confirms its cache", () => {
  const script = read("sw.js");
  assert.match(script, /cache\.addAll\(shellUrls\(\)\)/);
  assert.match(script, /CHECK_OFFLINE_CACHE/);
  assert.match(script, /OFFLINE_CACHE_STATUS/);
  assert.match(script, /cacheName: CACHE_NAME/);
  assert.match(read("app.js"), /Ready offline/);
  assert.match(read("app.js"), /Offline readiness could not be confirmed/);
});

test("service worker pre-caches the full shell before activation", async () => {
  const listeners = {};
  const added = [];
  let skippedWaiting = false;
  const cache = { addAll: async (urls) => { added.push(...urls); } };
  const context = {
    URL,
    Promise,
    caches: {
      open: async () => cache,
      keys: async () => [],
      match: async () => undefined
    },
    self: {
      registration: { scope: "https://example.test/app/" },
      location: { origin: "https://example.test" },
      addEventListener: (name, callback) => { listeners[name] = callback; },
      skipWaiting: async () => { skippedWaiting = true; },
      clients: { claim: async () => {} }
    }
  };
  vm.runInNewContext(read("sw.js"), context);

  let installPromise;
  listeners.install({ waitUntil: (promise) => { installPromise = promise; } });
  await installPromise;
  assert.equal(skippedWaiting, true);
  assert.ok(added.includes("https://example.test/app/app.css"));
  assert.ok(added.includes("https://example.test/app/assets/icon.svg"));
  assert.ok(added.includes("https://example.test/app/calculations.js"));
  added.forEach((url) => {
    const pathname = new URL(url).pathname.replace("/app/", "");
    const asset = pathname || "index.html";
    assert.ok(fs.existsSync(path.join(root, asset)), `pre-cached asset ${asset} must exist`);
  });
});

test("service worker install rejects when any required asset fails", async () => {
  const listeners = {};
  const context = {
    URL,
    Promise,
    caches: {
      open: async () => ({
        addAll: async () => { throw new Error("offline asset missing"); }
      })
    },
    self: {
      registration: { scope: "https://example.test/app/" },
      addEventListener: (name, callback) => { listeners[name] = callback; },
      skipWaiting: async () => { throw new Error("must not activate"); }
    }
  };
  vm.runInNewContext(read("sw.js"), context);

  let installPromise;
  listeners.install({ waitUntil: (promise) => { installPromise = promise; } });
  await assert.rejects(installPromise, /offline asset missing/);
});
