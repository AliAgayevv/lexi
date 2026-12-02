/**
 * Renders the Lexi PWA icons (an "L" on a dark tile, matching public/favicon.svg) as PNGs
 * using only Node built-ins. Run: node scripts/generate-icons.mjs
 */
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const BG = [0x1c, 0x19, 0x17];
const FG = [0xfa, 0xfa, 0xf9];
const SS = 4; // supersampling per axis for anti-aliasing

// Shapes in the 512×512 design space of favicon.svg.
const GLYPH = [
  [176, 128, 232, 384],
  [176, 328, 344, 384],
];

function inRoundedRect(x, y, size, r) {
  if (r === 0) return true;
  const cx = Math.min(Math.max(x, r), size - r);
  const cy = Math.min(Math.max(y, r), size - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}

/** @param {number} size @param {{ rounded: boolean, glyphScale: number }} opts */
function render(size, { rounded, glyphScale }) {
  const rgba = Buffer.alloc(size * size * 4);
  const k = 512 / size;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let bg = 0;
      let fg = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const x = (px + (sx + 0.5) / SS) * k;
          const y = (py + (sy + 0.5) / SS) * k;
          if (!inRoundedRect(x, y, 512, rounded ? 112 : 0)) continue;
          bg++;
          // Scale the glyph around the centre (maskable icons keep it inside the safe zone).
          const gx = 256 + (x - 256) / glyphScale;
          const gy = 256 + (y - 256) / glyphScale;
          if (GLYPH.some(([x0, y0, x1, y1]) => gx >= x0 && gx < x1 && gy >= y0 && gy < y1)) fg++;
        }
      }
      const n = SS * SS;
      const i = (py * size + px) * 4;
      const t = bg === 0 ? 0 : fg / bg;
      for (let c = 0; c < 3; c++) rgba[i + c] = Math.round(BG[c] * (1 - t) + FG[c] * t);
      rgba[i + 3] = Math.round((bg / n) * 255);
    }
  }
  return encodePng(size, rgba);
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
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
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8; // bit depth
  header[9] = 6; // RGBA
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0; // filter: none
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const out = new URL('../public/', import.meta.url);
const icons = [
  ['pwa-64x64.png', 64, { rounded: true, glyphScale: 1 }],
  ['pwa-192x192.png', 192, { rounded: true, glyphScale: 1 }],
  ['pwa-512x512.png', 512, { rounded: true, glyphScale: 1 }],
  ['maskable-icon-512x512.png', 512, { rounded: false, glyphScale: 0.8 }],
  ['apple-touch-icon-180x180.png', 180, { rounded: false, glyphScale: 0.9 }],
];
for (const [name, size, opts] of icons) {
  writeFileSync(new URL(name, out), render(size, opts));
  console.log(`wrote public/${name}`);
}
