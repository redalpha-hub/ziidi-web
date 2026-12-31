"use strict";

const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");

const output = path.join(__dirname, "..", "assets");
const palette = {
  background: [49, 92, 80, 255],
  gold: [211, 179, 107, 255],
  cream: [243, 242, 233, 255]
};

function crc32(data) {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(name, data) {
  const type = Buffer.from(name);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([type, data])));
  return Buffer.concat([length, type, data, checksum]);
}

function lineDistance(x, y, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lengthSquared = dx * dx + dy * dy;
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / lengthSquared));
  return Math.hypot(x - (a[0] + t * dx), y - (a[1] + t * dy));
}

function render(size) {
  const scale = size / 512;
  const width = Math.max(1, Math.round(34 * scale));
  const points = [[108, 315], [199, 224], [262, 287], [390, 152]]
    .map(([x, y]) => [x * scale, y * scale]);
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    const row = y * (size * 4 + 1);
    raw[row] = 0;
    for (let x = 0; x < size; x++) {
      let color = palette.background;
      if (x >= 92 * scale && x < 420 * scale && y >= 352 * scale && y < 406 * scale) {
        color = palette.gold;
      }
      if (points.slice(1).some((point, index) =>
        lineDistance(x, y, points[index], point) <= width / 2)) {
        color = palette.cream;
      }
      if (Math.hypot(x - 390 * scale, y - 152 * scale) <= 32 * scale) {
        color = palette.gold;
      }
      const offset = row + 1 + x * 4;
      raw[offset] = color[0];
      raw[offset + 1] = color[1];
      raw[offset + 2] = color[2];
      raw[offset + 3] = color[3];
    }
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8;
  header[9] = 6;
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", zlib.deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0))
  ]);
  fs.writeFileSync(path.join(output, "icon-" + size + ".png"), png);
}

fs.mkdirSync(output, { recursive: true });
render(192);
render(512);
