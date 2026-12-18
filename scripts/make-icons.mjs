// Generates the home-screen icons in public/icons/ (no dependencies).
// Design "scan plate": a lime camera viewfinder around a plate with a P/F/C donut.
// Run: node scripts/make-icons.mjs
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

const BG = [0x0b, 0x0c, 0x0b];
const LIME = [0xc6, 0xf4, 0x32];
const PLATE_RIM = [0xe7, 0xe1, 0xd3];
const PLATE = [0xf8, 0xf5, 0xee];
// P, F, C donut segments, clockwise from 12 o'clock, as fractions of the circle.
const SEGMENTS = [
  { color: [0xff, 0x2d, 0x55], from: 0, to: 0.2376 },
  { color: [0xff, 0x95, 0x00], from: 0.266, to: 0.4764 },
  { color: [0x32, 0xad, 0xe6], from: 0.5048, to: 0.9709 },
];

const crcTable = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = buf => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
};
const png = (size, rgb) => {
  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0;
    rgb.copy(raw, y * (size * 3 + 1) + 1, y * size * 3, (y + 1) * size * 3);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
};

// Distance from point p to segment a–b (all [x, y]).
const segDist = (p, a, b) => {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
};

// Colour at a point in the 100×100 design (same geometry as the design canvas SVG).
const colourAt = (x, y) => {
  // Viewfinder: one corner shape, mirrored into all four corners. Stroke 5, round caps.
  const u = x < 50 ? x : 100 - x;
  const v = y < 50 ? y : 100 - y;
  let d = Math.min(segDist([u, v], [15, 21], [15, 31]), segDist([u, v], [21, 15], [31, 15]));
  if (u <= 21 && v <= 21) d = Math.min(d, Math.abs(Math.hypot(u - 21, v - 21) - 6));
  if (d <= 2.5) return LIME;

  const r = Math.hypot(x - 50, y - 50);
  if (r > 27) return BG;
  if (r > 22.5) return PLATE_RIM;
  if (r >= 10 && r <= 18) {
    let t = Math.atan2(x - 50, -(y - 50)) / (2 * Math.PI); // clockwise from 12 o'clock
    if (t < 0) t += 1;
    const seg = SEGMENTS.find(s => t >= s.from && t <= s.to);
    if (seg) return seg.color;
  }
  return PLATE;
};

// scale: 1 = the design as drawn; 0.8 keeps it inside the maskable safe zone.
const render = (size, scale) => {
  const out = Buffer.alloc(size * size * 3);
  const SS = 4; // supersampling per axis
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let acc = [0, 0, 0];
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          // pixel → design units, scaled about the centre
          const dx = ((x + (sx + 0.5) / SS) / size) * 100;
          const dy = ((y + (sy + 0.5) / SS) / size) * 100;
          const col = colourAt(50 + (dx - 50) / scale, 50 + (dy - 50) / scale);
          acc = acc.map((v, k) => v + col[k]);
        }
      }
      const o = (y * size + x) * 3;
      for (let k = 0; k < 3; k++) out[o + k] = Math.round(acc[k] / (SS * SS));
    }
  }
  return png(size, out);
};

const dir = new URL('../public/icons/', import.meta.url);
mkdirSync(dir, { recursive: true });
const files = [
  ['icon-192.png', 192, 1],
  ['icon-512.png', 512, 1],
  ['icon-maskable-512.png', 512, 0.8],
  ['apple-touch-icon.png', 180, 1],
  ['favicon-32.png', 32, 1.08],
];
for (const [name, size, scale] of files) {
  writeFileSync(new URL(name, dir), render(size, scale));
  console.log('wrote', name);
}
