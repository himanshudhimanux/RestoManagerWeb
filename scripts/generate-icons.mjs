/**
 * Generates the PWA PNG icons in public/icons from the favicon artwork
 * (orange tile with a white fork and knife), with no image libraries:
 * the shapes are flattened to polygons, rasterised with 4×4 supersampling
 * and written as PNG with zlib.
 *
 * Run: node scripts/generate-icons.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons');
const ORANGE = [0xea, 0x58, 0x0c];
const WHITE = [0xff, 0xff, 0xff];

// ---- Artwork in the favicon's 32×32 coordinate space ----
function arc(cx, cy, r, from, to, steps = 16) {
  const pts = [];
  for (let i = 1; i <= steps; i += 1) {
    const a = ((from + ((to - from) * i) / steps) * Math.PI) / 180;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return pts;
}
function cubic(p0, p1, p2, p3, steps = 16) {
  const pts = [];
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    const u = 1 - t;
    pts.push([
      u ** 3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t ** 3 * p3[0],
      u ** 3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t ** 3 * p3[1],
    ]);
  }
  return pts;
}
const lowerLeft = (Math.atan2(2.83, -1) * 180) / Math.PI; // ≈109.5°
const lowerRight = (Math.atan2(2.83, 1) * 180) / Math.PI; // ≈70.5°

const fork = [
  [11, 8], [11, 15],
  ...arc(14, 15, 3, 180, lowerLeft),
  [13, 24], [15, 24], [15, 17.83],
  ...arc(14, 15, 3, lowerRight, 0),
  [17, 8], [15.5, 8], [15.5, 14], [14.5, 14], [14.5, 8], [13.5, 8], [13.5, 14], [12.5, 14], [12.5, 8],
];
const knife = [[21, 8], ...cubic([21, 8], [19.34, 8], [18, 10.24], [18, 13]), [18, 17], [20, 17], [20, 24], [22, 24], [22, 8]];
const SHAPES = [fork, knife];

function inside(poly, x, y) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}
function inRoundedRect(x, y, size, r) {
  const cx = Math.min(Math.max(x, r), size - r);
  const cy = Math.min(Math.max(y, r), size - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}

/**
 * @param size  output pixels
 * @param glyphScale  fraction of the tile the 32-unit artwork occupies
 * @param radius  corner radius as a fraction of size (0 = full-bleed square, opaque)
 */
function render(size, { glyphScale = 1, radius = 0.25 } = {}) {
  const SS = 4;
  const rgba = Buffer.alloc(size * size * 4);
  const unit = (size * glyphScale) / 32;
  const offset = (size - size * glyphScale) / 2;
  for (let py = 0; py < size; py += 1) {
    for (let px = 0; px < size; px += 1) {
      let bg = 0;
      let fg = 0;
      for (let sy = 0; sy < SS; sy += 1) {
        for (let sx = 0; sx < SS; sx += 1) {
          const x = px + (sx + 0.5) / SS;
          const y = py + (sy + 0.5) / SS;
          if (radius === 0 || inRoundedRect(x, y, size, radius * size)) bg += 1;
          const ax = (x - offset) / unit;
          const ay = (y - offset) / unit;
          if (SHAPES.some((s) => inside(s, ax, ay))) fg += 1;
        }
      }
      const n = SS * SS;
      const f = fg / n;
      const i = (py * size + px) * 4;
      for (let c = 0; c < 3; c += 1) rgba[i + c] = Math.round(ORANGE[c] * (1 - f) + WHITE[c] * f);
      rgba[i + 3] = Math.round((Math.max(bg, fg) / n) * 255);
    }
  }
  return encodePng(size, rgba);
}

// ---- Minimal PNG encoder (RGBA, 8-bit) ----
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function encodePng(size, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y += 1) rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync(OUT, { recursive: true });
const icons = {
  'icon-192.png': render(192),
  'icon-512.png': render(512),
  // Maskable: full-bleed background, artwork inside the 80% safe zone.
  'maskable-512.png': render(512, { glyphScale: 0.75, radius: 0 }),
  // iOS applies its own rounded mask and needs an opaque image.
  'apple-touch-icon.png': render(180, { glyphScale: 0.85, radius: 0 }),
};
for (const [name, png] of Object.entries(icons)) {
  writeFileSync(join(OUT, name), png);
  console.log(`public/icons/${name}  ${png.length} bytes`);
}
