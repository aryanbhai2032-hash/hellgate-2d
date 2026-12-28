import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { deflateSync } from 'node:zlib';

const root = resolve(import.meta.dirname, '..');

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(size, drawPixel) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filter none
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = drawPixel(x, y, size);
      const p = rowStart + 1 + x * 4;
      raw[p] = r;
      raw[p + 1] = g;
      raw[p + 2] = b;
      raw[p + 3] = a;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0))
  ]);
}

// Retro industrial HELLGATE "H" emblem with molten amber core
function drawEmblem(x, y, s) {
  const u = x / s;
  const v = y / s;

  // Metallic dark obsidian border
  if (u < 0.04 || u > 0.96 || v < 0.04 || v > 0.96) return [12, 9, 8, 255];
  if (u < 0.08 || u > 0.92 || v < 0.08 || v > 0.92) return [105, 92, 84, 255];

  // Diagonal subtle vignette background
  const dist = Math.hypot(u - 0.5, v - 0.5);
  let bgR = Math.max(14, Math.round(46 - dist * 40));
  let bgG = Math.max(8, Math.round(22 - dist * 20));
  let bgB = Math.max(7, Math.round(18 - dist * 16));

  // Corner rivets
  const rivets = [
    [0.14, 0.14],
    [0.86, 0.14],
    [0.14, 0.86],
    [0.86, 0.86]
  ];
  for (const [rx, ry] of rivets) {
    if (Math.hypot(u - rx, v - ry) < 0.032) return [190, 175, 158, 255];
  }

  // Hellgate H silhouette
  const leftPillar = u >= 0.2 && u <= 0.37 && v >= 0.2 && v <= 0.8;
  const rightPillar = u >= 0.63 && u <= 0.8 && v >= 0.2 && v <= 0.8;
  const crossbar = u >= 0.34 && u <= 0.66 && v >= 0.42 && v <= 0.58;
  const core = u >= 0.4 && u <= 0.6 && v >= 0.45 && v <= 0.55;

  if (core) return [255, 204, 34, 255];
  if (leftPillar || rightPillar || crossbar) {
    const shade = Math.round(220 - (v - 0.2) * 110);
    return [shade, Math.round(42 - (v - 0.2) * 18), 24, 255];
  }

  return [bgR, bgG, bgB, 255];
}

function buildIco(pngEntries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // icon type
  header.writeUInt16LE(pngEntries.length, 4);

  const dirEntries = [];
  let offset = 6 + pngEntries.length * 16;
  for (const { size, data } of pngEntries) {
    const entry = Buffer.alloc(16);
    entry[0] = size >= 256 ? 0 : size;
    entry[1] = size >= 256 ? 0 : size;
    entry[2] = 0;
    entry[3] = 0;
    entry.writeUInt16LE(1, 4); // planes
    entry.writeUInt16LE(32, 6); // bpp
    entry.writeUInt32LE(data.length, 8);
    entry.writeUInt32LE(offset, 12);
    dirEntries.push(entry);
    offset += data.length;
  }

  return Buffer.concat([header, ...dirEntries, ...pngEntries.map((e) => e.data)]);
}

async function save(path, buf) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, buf);
}

// Android launcher mipmaps
const androidSizes = [
  ['mipmap-mdpi', 48],
  ['mipmap-hdpi', 72],
  ['mipmap-xhdpi', 96],
  ['mipmap-xxhdpi', 144],
  ['mipmap-xxxhdpi', 192]
];
for (const [folder, size] of androidSizes) {
  const png = encodePng(size, drawEmblem);
  await save(join(root, 'android/app/src/main/res', folder, 'ic_launcher.png'), png);
}

// Desktop Windows ICO (multi-resolution) & PNG
const desktopPngs = [16, 32, 48, 64, 128, 256].map((size) => ({
  size,
  data: encodePng(size, drawEmblem)
}));
await save(join(root, 'desktop/icon.ico'), buildIco(desktopPngs));
await save(join(root, 'desktop/icon.png'), desktopPngs[desktopPngs.length - 1].data);

console.log('Generated Android mipmap icons and Windows multi-res icon.ico.');
