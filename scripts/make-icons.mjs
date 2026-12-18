// Generates the home-screen icons in public/icons/ (no dependencies).
// Run: node scripts/make-icons.mjs
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

const BG = [0x0b, 0x0c, 0x0b];
// P, F, C — the app's macro colors, outer to inner, with how far each ring is drawn.
const RINGS = [
  { color: [0xff, 0x2d, 0x55], sweep: 0.78 },
  { color: [0xff, 0x95, 0x00], sweep: 0.62 },
  { color: [0x32, 0xad, 0xe6], sweep: 0.86 },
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

// scale: 1 = rings fill the icon; 0.8 keeps them inside the maskable safe zone.
const render = (size, scale) => {
  const out = Buffer.alloc(size * size * 3);
  const c = size / 2;
  const stroke = 0.085 * size * scale;
  const radii = [0.355, 0.255, 0.155].map(r => r * size * scale);
  const SS = 4; // supersampling per axis
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let acc = [0, 0, 0];
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const px = x + (sx + 0.5) / SS - c;
          const py = y + (sy + 0.5) / SS - c;
          const dist = Math.hypot(px, py);
          // angle clockwise from 12 o'clock, 0..1
          let t = Math.atan2(px, -py) / (2 * Math.PI);
          if (t < 0) t += 1;
          let col = BG;
          RINGS.forEach(({ color, sweep }, i) => {
            const r = radii[i];
            const half = stroke / 2;
            if (Math.abs(dist - r) <= half) {
              // faint track under the whole ring
              col = color.map((v, k) => Math.round(BG[k] + (v - BG[k]) * 0.22));
            }
            // the drawn arc, with round caps
            const onArc = t <= sweep && Math.abs(dist - r) <= half;
            const capEnd = [Math.sin(sweep * 2 * Math.PI) * r, -Math.cos(sweep * 2 * Math.PI) * r];
            const capStart = [0, -r];
            const inCap =
              Math.hypot(px - capEnd[0], py - capEnd[1]) <= half || Math.hypot(px - capStart[0], py - capStart[1]) <= half;
            if (onArc || inCap) col = color;
          });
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
  ['apple-touch-icon.png', 180, 0.92],
  ['favicon-32.png', 32, 1.15],
];
for (const [name, size, scale] of files) {
  writeFileSync(new URL(name, dir), render(size, scale));
  console.log('wrote', name);
}
