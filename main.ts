// The World in One Day — Thursday 26 November 2026.
// Draws a 1024x1024 newspaper front page summing up the day's world news
// in six panels, using only the Node 22 standard library. No network, no
// clock, no randomness: the same input always produces the same bytes.

import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { createHash } from "node:crypto";
import { join } from "node:path";

const W = 1024;
const H = 1024;

// ---------------------------------------------------------------- palette
type RGB = [number, number, number];
const PAPER: RGB = [246, 241, 227];
const INK: RGB = [26, 26, 26];
const NAVY: RGB = [20, 33, 61];
const RED: RGB = [192, 57, 43];
const WHITE: RGB = [255, 255, 255];
const CARD: RGB = [255, 255, 255];
const MUTED: RGB = [90, 86, 76];

// ------------------------------------------------------- 5x7 bitmap font
// Each glyph is 7 rows of 5 bits, written as strings of 0/1.
const FONT: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  ";": ["00000", "01100", "01100", "00000", "01100", "00100", "01000"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "?": ["01110", "10001", "00001", "00110", "00100", "00000", "00100"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  "+": ["00000", "00100", "00100", "01110", "00100", "00100", "00000"],
  "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"],
  '"': ["01010", "01010", "01010", "00000", "00000", "00000", "00000"],
};

const BLANK = ["00000", "00000", "00000", "00000", "00000", "00000", "00000"];

function glyph(ch: string): string[] {
  return FONT[ch] ?? BLANK;
}

function textWidth(text: string, scale: number): number {
  if (text.length === 0) return 0;
  return text.length * 6 * scale - scale;
}

// Split text into lines that fit maxWidth pixels at the given scale.
function wrap(text: string, maxWidth: number, scale: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const trial = line === "" ? word : line + " " + word;
    if (textWidth(trial, scale) <= maxWidth || line === "") {
      line = trial;
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line !== "") lines.push(line);
  return lines;
}

// ------------------------------------------------------------------ canvas
const pixels = new Uint8Array(W * H * 3);

function setPixel(x: number, y: number, c: RGB): void {
  if (x < 0 || x >= W || y < 0 || y >= H) return;
  const i = (y * W + x) * 3;
  pixels[i] = c[0];
  pixels[i + 1] = c[1];
  pixels[i + 2] = c[2];
}

function fillRect(x: number, y: number, w: number, h: number, c: RGB): void {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) setPixel(xx, yy, c);
  }
}

function drawLine(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  let x = x0;
  let y = y0;
  for (;;) {
    setPixel(x, y, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      x += sx;
    }
    if (e2 < dx) {
      err += dx;
      y += sy;
    }
  }
}

function fillCircle(cx: number, cy: number, r: number, c: RGB): void {
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r * r) setPixel(x, y, c);
    }
  }
}

function fillTriangle(
  x0: number, y0: number,
  x1: number, y1: number,
  x2: number, y2: number,
  c: RGB,
): void {
  const minX = Math.max(0, Math.min(x0, x1, x2));
  const maxX = Math.min(W - 1, Math.max(x0, x1, x2));
  const minY = Math.max(0, Math.min(y0, y1, y2));
  const maxY = Math.min(H - 1, Math.max(y0, y1, y2));
  const d = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0);
  if (d === 0) return;
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const a = ((x1 - x) * (y2 - y) - (y1 - y) * (x2 - x)) / d;
      const b = ((x2 - x) * (y0 - y) - (y2 - y) * (x0 - x)) / d;
      const cc = 1 - a - b;
      if (a >= 0 && b >= 0 && cc >= 0) setPixel(x, y, c);
    }
  }
}

function drawChar(x: number, y: number, ch: string, scale: number, c: RGB): void {
  const g = glyph(ch);
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 5; col++) {
      if (g[row][col] === "1") {
        fillRect(x + col * scale, y + row * scale, scale, scale, c);
      }
    }
  }
}

function drawText(x: number, y: number, text: string, scale: number, c: RGB): void {
  let cx = x;
  for (const ch of text) {
    drawChar(cx, y, ch, scale, c);
    cx += 6 * scale;
  }
}

function drawTextCentered(y: number, text: string, scale: number, c: RGB): void {
  const x = Math.floor((W - textWidth(text, scale)) / 2);
  drawText(x, y, text, scale, c);
}

// ------------------------------------------------------------------- icons
// Each icon draws inside a 96x96 box whose top-left corner is (bx, by).

function iconShip(bx: number, by: number, c: RGB): void {
  // stacked containers
  fillRect(bx + 18, by + 16, 24, 14, [31, 97, 141]);
  fillRect(bx + 46, by + 16, 24, 14, [192, 57, 43]);
  fillRect(bx + 32, by + 32, 24, 14, [185, 119, 14]);
  fillRect(bx + 56, by + 32, 24, 14, [30, 132, 73]);
  // hull
  fillTriangle(bx + 10, by + 48, bx + 86, by + 48, bx + 76, by + 68, c);
  fillTriangle(bx + 10, by + 48, bx + 76, by + 68, bx + 20, by + 68, c);
  // waves
  drawLine(bx + 8, by + 78, bx + 30, by + 78, c);
  drawLine(bx + 40, by + 78, bx + 62, by + 78, c);
  drawLine(bx + 70, by + 78, bx + 88, by + 78, c);
  drawLine(bx + 18, by + 86, bx + 44, by + 86, c);
  drawLine(bx + 54, by + 86, bx + 80, by + 86, c);
}

function iconDrone(bx: number, by: number, c: RGB): void {
  const cx = bx + 48;
  const cy = by + 48;
  drawLine(bx + 18, by + 18, bx + 78, by + 78, c);
  drawLine(bx + 78, by + 18, bx + 18, by + 78, c);
  fillCircle(bx + 18, by + 18, 7, c);
  fillCircle(bx + 78, by + 18, 7, c);
  fillCircle(bx + 18, by + 78, 7, c);
  fillCircle(bx + 78, by + 78, 7, c);
  fillRect(cx - 16, cy - 10, 32, 20, c);
  fillCircle(cx, cy, 5, [255, 255, 255]);
}

function iconFlame(bx: number, by: number, c: RGB): void {
  fillTriangle(bx + 48, by + 8, bx + 18, by + 66, bx + 78, by + 66, [192, 57, 43]);
  fillTriangle(bx + 48, by + 30, bx + 32, by + 66, bx + 64, by + 66, [245, 176, 65]);
  fillRect(bx + 14, by + 74, 68, 5, c);
  fillRect(bx + 24, by + 84, 48, 4, c);
}

function iconBank(bx: number, by: number, c: RGB): void {
  fillTriangle(bx + 48, by + 10, bx + 12, by + 34, bx + 84, by + 34, c);
  fillRect(bx + 18, by + 42, 10, 34, c);
  fillRect(bx + 43, by + 42, 10, 34, c);
  fillRect(bx + 68, by + 42, 10, 34, c);
  fillRect(bx + 12, by + 80, 72, 7, c);
}

function iconBurst(bx: number, by: number, c: RGB): void {
  const cx = bx + 48;
  const cy = by + 48;
  const arms: [number, number][] = [
    [0, -34], [24, -24], [34, 0], [24, 24],
    [0, 34], [-24, 24], [-34, 0], [-24, -24],
  ];
  for (const [dx, dy] of arms) {
    drawLine(cx, cy, cx + dx, cy + dy, c);
    fillCircle(cx + dx, cy + dy, 4, c);
  }
  fillCircle(cx, cy, 12, c);
  fillCircle(cx, cy, 5, [255, 255, 255]);
}

function iconDerrick(bx: number, by: number, c: RGB): void {
  drawLine(bx + 20, by + 84, bx + 48, by + 12, c);
  drawLine(bx + 76, by + 84, bx + 48, by + 12, c);
  drawLine(bx + 30, by + 60, bx + 66, by + 60, c);
  drawLine(bx + 38, by + 40, bx + 58, by + 40, c);
  fillRect(bx + 12, by + 84, 72, 6, c);
  fillTriangle(bx + 48, by + 2, bx + 40, by + 16, bx + 56, by + 16, [192, 57, 43]);
}

// ------------------------------------------------------------------ stories
interface Panel {
  tag: string;
  accent: RGB;
  tint: RGB;
  icon: (bx: number, by: number, c: RGB) => void;
  headline: string;
  detail: string;
}

const PANELS: Panel[] = [
  {
    tag: "TRADE",
    accent: [31, 97, 141],
    tint: [214, 234, 248],
    icon: iconShip,
    headline: "US TARIFFS HIT 14 PARTNERS",
    detail: "WASHINGTON PROPOSES DUTIES ON CHINA, THE EU, INDIA AND 11 MORE. CHINA FACES 20%.",
  },
  {
    tag: "GULF",
    accent: [125, 60, 152],
    tint: [232, 218, 239],
    icon: iconDrone,
    headline: "DRONES KILL TWO IN KUWAIT",
    detail: "ITALIAN TECHNICIANS DIE IN A STRIKE ITALY AND KUWAIT BLAME ON IRAN. TEHRAN DENIES IT.",
  },
  {
    tag: "EGYPT",
    accent: [185, 119, 14],
    tint: [254, 245, 231],
    icon: iconFlame,
    headline: "CAIRO TANKER FIRE KILLS 31",
    detail: "A FUEL TANKER OVERTURNS ON THE RING ROAD. 21 HURT, 27 VEHICLES BURN.",
  },
  {
    tag: "EUROPE",
    accent: [30, 132, 73],
    tint: [213, 245, 227],
    icon: iconBank,
    headline: "DE COS TO LEAD THE ECB",
    detail: "EU LEADERS PICK SPAIN'S PABLO HERNANDEZ DE COS TO SUCCEED CHRISTINE LAGARDE.",
  },
  {
    tag: "UKRAINE",
    accent: [46, 134, 193],
    tint: [212, 230, 241],
    icon: iconBurst,
    headline: "KYIV HIT AS STRIKES TRADE",
    detail: "RUSSIA FIRES MISSILES AT KYIV; UKRAINE SAYS IT HIT REFINERIES IN RUSSIA.",
  },
  {
    tag: "ENERGY",
    accent: [146, 43, 33],
    tint: [250, 219, 216],
    icon: iconDerrick,
    headline: "HOUTHIS HIT SAUDI REFINERY",
    detail: "ATTACK CLAIMED ON RAS TANURA AS GULF TENSIONS RISE. OIL EDGES UP.",
  },
];

// ------------------------------------------------------------------ drawing
function drawPanel(px: number, py: number, index: number, p: Panel): void {
  const PW = 480;
  const PH = 252;
  fillRect(px, py, PW, PH, CARD);
  // border
  fillRect(px, py, PW, 3, INK);
  fillRect(px, py + PH - 3, PW, 3, INK);
  fillRect(px, py, 3, PH, INK);
  fillRect(px + PW - 3, py, 3, PH, INK);
  // header strip
  fillRect(px + 3, py + 3, PW - 6, 40, p.accent);
  drawText(px + 18, py + 13, p.tag, 2, WHITE);
  drawText(px + PW - 34, py + 13, String(index + 1), 2, WHITE);
  // icon box
  fillRect(px + 16, py + 58, 96, 96, p.tint);
  p.icon(px + 16, py + 58, p.accent);
  // headline, wrapped, to the right of the icon
  const headLines = wrap(p.headline, 336, 3);
  let hy = py + 62;
  for (const line of headLines) {
    drawText(px + 128, hy, line, 3, INK);
    hy += 27;
  }
  // detail, wrapped, full width below
  const detailLines = wrap(p.detail, 448, 2);
  let dy = py + 170;
  for (const line of detailLines) {
    drawText(px + 16, dy, line, 2, MUTED);
    dy += 19;
  }
}

function draw(): void {
  fillRect(0, 0, W, H, PAPER);
  // masthead
  fillRect(0, 0, W, 128, NAVY);
  drawTextCentered(26, "THE WORLD IN ONE DAY", 5, WHITE);
  drawTextCentered(78, "THURSDAY 26 NOVEMBER 2026", 3, [214, 210, 196]);
  fillRect(0, 128, W, 6, RED);
  // panels: 2 columns x 3 rows
  const xs = [24, 520];
  const ys = [150, 418, 686];
  for (let i = 0; i < PANELS.length; i++) {
    drawPanel(xs[i % 2], ys[Math.floor(i / 2)], i, PANELS[i]);
  }
  // footer
  drawTextCentered(962, "SOURCES: REUTERS, CNN, AP, EURONEWS", 2, MUTED);
}

// ---------------------------------------------------------------------- PNG
const CRC_TABLE: number[] = (() => {
  const table: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function encodePng(): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    raw.set(pixels.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type: RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([
    signature,
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------------- main
function main(): void {
  draw();
  const png = encodePng();
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "out";
  mkdirSync(outDir, { recursive: true });
  const outPath = join(outDir, "entry.png");
  writeFileSync(outPath, png);
  const sha = createHash("sha256").update(png).digest("hex");
  console.log(`wrote ${outPath} (${png.length} bytes, sha256 ${sha})`);
}

main();
