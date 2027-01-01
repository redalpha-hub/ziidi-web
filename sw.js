"use strict";

var CACHE_NAME = "ziidi-trader-shell-v12";
var SHELL_PATHS = [
  "./",
  "./index.html",
  "./app.css",
  "./db.js",
  "./data.js",
  "./calculations.js",
  "./app.js",
  "./vendor/ocr/tesseract.min.js",
  "./vendor/ocr/worker.min.js",
  "./vendor/ocr/core/tesseract-core.wasm.js",
  "./vendor/ocr/core/tesseract-core-simd.wasm.js",
  "./vendor/ocr/core/tesseract-core-lstm.wasm.js",
  "./vendor/ocr/core/tesseract-core-simd-lstm.wasm.js",
  "./vendor/ocr/core/tesseract-core.wasm",
  "./vendor/ocr/core/tesseract-core-simd.wasm",
  "./vendor/ocr/core/tesseract-core-lstm.wasm",
  "./vendor/ocr/core/tesseract-core-simd-lstm.wasm",
  "./vendor/ocr/core/tesseract-core-relaxedsimd.wasm.js",
  "./vendor/ocr/core/tesseract-core-relaxedsimd-lstm.wasm.js",
  "./vendor/ocr/core/tesseract-core-relaxedsimd.wasm",
  "./vendor/ocr/core/tesseract-core-relaxedsimd-lstm.wasm",
  "./vendor/ocr/lang/4.0.0_best_int/eng.traineddata.gz",
  "./manifest.webmanifest",
  "./assets/icon.svg",
  "./assets/icon-192.png",
  "./assets/icon-512.png"
];

function shellUrls() {
  return SHELL_PATHS.map(function (path) {
    return new URL(path, self.registration.scope).href;
  });
}

self.addEventListener("install", function (event) {
  event.waitUntil(caches.open(CACHE_NAME).then(function (cache) {
    return cache.addAll(shellUrls());
  }).then(function () {
    return self.skipWaiting();
  }));
});

self.addEventListener("activate", function (event) {
  event.waitUntil(caches.keys().then(function (names) {
    return Promise.all(names.filter(function (name) {
      return name.indexOf("ziidi-trader-shell-") === 0 && name !== CACHE_NAME;
    }).map(function (name) { return caches.delete(name); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener("message", function (event) {
  if (!event.data || event.data.type !== "CHECK_OFFLINE_CACHE" || !event.source) { return; }
  var requestId = event.data.requestId;
  event.waitUntil(caches.open(CACHE_NAME).then(function (cache) {
    return Promise.all(shellUrls().map(function (url) { return cache.match(url); }));
  }).then(function (responses) {
    var ready = responses.every(function (response) { return Boolean(response); });
    event.source.postMessage({
      type: "OFFLINE_CACHE_STATUS",
      requestId: requestId,
      cacheName: CACHE_NAME,
      ready: ready
    });
  }));
});

self.addEventListener("fetch", function (event) {
  var request = event.request;
  if (request.method !== "GET") { return; }
  var requestUrl = new URL(request.url);
  if (requestUrl.origin !== self.location.origin) { return; }

  event.respondWith(caches.match(request).then(function (cached) {
    if (cached) { return cached; }
    return fetch(request).catch(function () {
      if (request.mode === "navigate") {
        return caches.match(new URL("./index.html", self.registration.scope).href);
      }
      return new Response("This resource is unavailable offline.", {
        status: 503,
        headers: { "Content-Type": "text/plain; charset=utf-8" }
      });
    });
  }));
});
