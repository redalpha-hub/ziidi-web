"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");
const test = require("node:test");

const root = path.join(__dirname, "..");
const file = (name) => fs.readFileSync(path.join(root, name));

test("all OCR worker, wasm, and English language assets are local and cached", () => {
  const paths = [
    "vendor/ocr/tesseract.min.js",
    "vendor/ocr/worker.min.js",
    "vendor/ocr/core/tesseract-core.wasm.js",
    "vendor/ocr/core/tesseract-core-simd.wasm.js",
    "vendor/ocr/core/tesseract-core-lstm.wasm.js",
    "vendor/ocr/core/tesseract-core-simd-lstm.wasm.js",
    "vendor/ocr/core/tesseract-core-relaxedsimd.wasm.js",
    "vendor/ocr/core/tesseract-core-relaxedsimd-lstm.wasm.js",
    "vendor/ocr/core/tesseract-core.wasm",
    "vendor/ocr/core/tesseract-core-simd.wasm",
    "vendor/ocr/core/tesseract-core-lstm.wasm",
    "vendor/ocr/core/tesseract-core-simd-lstm.wasm",
    "vendor/ocr/core/tesseract-core-relaxedsimd.wasm",
    "vendor/ocr/core/tesseract-core-relaxedsimd-lstm.wasm",
    "vendor/ocr/lang/4.0.0_best_int/eng.traineddata.gz"
  ];
  const serviceWorker = file("sw.js").toString("utf8");
  paths.forEach((name) => {
    assert.ok(fs.statSync(path.join(root, name)).size > 0, `${name} is empty`);
    assert.ok(serviceWorker.includes("./" + name), `${name} is not precached`);
  });
  assert.ok(serviceWorker.includes("ziidi-trader-shell-v12"));
});

test("English data is a valid gzip file and wasm assets have the wasm signature", () => {
  const trainedData = file("vendor/ocr/lang/4.0.0_best_int/eng.traineddata.gz");
  assert.deepEqual(Array.from(trainedData.subarray(0, 2)), [0x1f, 0x8b]);
  assert.ok(zlib.gunzipSync(trainedData).length > 1000000);
  [
    "tesseract-core.wasm",
    "tesseract-core-simd.wasm",
    "tesseract-core-lstm.wasm",
    "tesseract-core-simd-lstm.wasm",
    "tesseract-core-relaxedsimd.wasm",
    "tesseract-core-relaxedsimd-lstm.wasm"
  ].forEach((name) => {
    assert.deepEqual(
      Array.from(file("vendor/ocr/core/" + name).subarray(0, 4)),
      [0x00, 0x61, 0x73, 0x6d]
    );
  });
});

test("OCR loads only local paths and requires a review step", () => {
  const html = file("index.html").toString("utf8");
  const app = file("app.js").toString("utf8");
  assert.ok(html.includes('src="./vendor/ocr/tesseract.min.js"'));
  assert.ok(html.includes('id="review-ocr"'));
  assert.match(app, /workerPath: new URL\("\.\/vendor\/ocr\/worker\.min\.js"/);
  assert.match(app, /corePath: new URL\("\.\/vendor\/ocr\/core\/"/);
  assert.match(app, /langPath: new URL\("\.\/vendor\/ocr\/lang\/4\.0\.0_best_int\/"/);
  assert.match(app, /cacheMethod: "none"/);
  assert.match(app, /Review and correct the text below/);
  assert.match(app, /source: previewSource/);
});
