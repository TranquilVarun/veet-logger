// Dependency-free PNG icon generator: ultramarine field-instrument tile with a
// white "V" glyph. Outputs app icons + apple-touch-icon into public/icons/.
import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const outDir = join(here, "..", "public", "icons");
mkdirSync(outDir, { recursive: true });

const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function png(size, pixelFn) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0; // filter: none
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = pixelFn(x, y, size);
      const off = y * (size * 4 + 1) + 1 + x * 4;
      raw[off] = r;
      raw[off + 1] = g;
      raw[off + 2] = b;
      raw[off + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// Distance from point to segment, in normalized [0,1] glyph space.
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(
    0,
    Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy))
  );
  const cx = ax + t * dx;
  const cy = ay + t * dy;
  return Math.hypot(px - cx, py - cy);
}

const BG = [36, 36, 200]; // ultramarine #2424c8
const FG = [246, 244, 236]; // paper

// pad: fraction of the tile reserved as margin around the glyph (maskable
// icons need the art inside the central safe zone).
function makeIcon(size, pad) {
  return png(size, (x, y, s) => {
    const u = (x / (s - 1) - pad) / (1 - 2 * pad);
    const v = (y / (s - 1) - pad) / (1 - 2 * pad);
    const stroke = 0.085;
    const d = Math.min(
      segDist(u, v, 0.3, 0.27, 0.5, 0.73),
      segDist(u, v, 0.5, 0.73, 0.7, 0.27),
      Math.hypot(u - 0.5, v - 0.88) - 0.045 + stroke / 2 // record dot
    );
    const aa = 1.5 / s / (1 - 2 * pad);
    const t = Math.max(0, Math.min(1, (stroke / 2 - d) / aa + 0.5));
    const mix = (i) => Math.round(BG[i] + (FG[i] - BG[i]) * t);
    return [mix(0), mix(1), mix(2), 255];
  });
}

writeFileSync(join(outDir, "icon-192.png"), makeIcon(192, 0.04));
writeFileSync(join(outDir, "icon-512.png"), makeIcon(512, 0.04));
writeFileSync(join(outDir, "maskable-512.png"), makeIcon(512, 0.16));
writeFileSync(join(outDir, "apple-touch-icon.png"), makeIcon(180, 0.04));
console.log("icons written to", outDir);
