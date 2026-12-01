/**
 * Renders the App Store creative assets (iOS 27 / iPadOS 27 and later): the product page header,
 * the search results asset and the universal asset that can stand in for both. Run after changing
 * the artwork: `node scripts/generateCreativeAssets.mjs`. Add `--guides=<dir>` to also write
 * copies with the art safe area outlined, for checking the composition.
 *
 * Sizes and safe areas come from App Store Connect Help → Reference → Creative assets
 * specifications. The key art (a board with a word being dropped into place) always sits inside the
 * art safe area, which is all that some devices show; the word bank and the loose tiles around it
 * are background ("auxiliary art") and may be cropped. The art has no text, so it needs no
 * localization, and no alpha channel, which App Store Connect rejects.
 */
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { mkdir, readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(root, 'resources/app-store/creative-assets');
const guidesArg = process.argv.find((arg) => arg.startsWith('--guides='));
const guidesDir = guidesArg ? resolve(guidesArg.slice('--guides='.length)) : null;

const ASSETS = [
  {
    // 21:9, PNG only
    name: 'header-3840x1646',
    width: 3840,
    height: 1646,
    safe: { x: 1097, y: 493, width: 1646, height: 661 },
  },
  {
    // 3:2, the largest allowed size (1920x1280 is the smallest)
    name: 'search-3840x2560',
    width: 3840,
    height: 2560,
    safe: { x: 836, y: 765, width: 2168, height: 1030 },
  },
  {
    // 16:9, PNG only; the one asset App Store Connect lets you use in both placements
    name: 'universal-5244x2950',
    width: 5244,
    height: 2950,
    safe: { x: 1921, y: 660, width: 1402, height: 962 },
  },
];

const COLORS = {
  ink: '#1a1a1b',
  green: '#6aaa64',
  gold: '#c9b458',
  border: '#d3d6da',
  page: '#f6f5f0',
};

// The board, in the shape of the game's 5-word levels: GUESS and RHYME across, GAMER, ENTRY and
// SOLVE down. Every word is in the game's dictionary. ENTRY is the word being dropped into the
// middle column; its first and last letters are already there from GUESS and RHYME.
const BOARD_SIZE = 5;
const ACROSS = { 0: 'GUESS', 4: 'RHYME' };
const DOWN = { 0: 'GAMER', 4: 'SOLVE' };
const DROP_COLUMN = 2;
const DROPPING_WORD = 'ENTRY';

const PLACED = [];
for (const [row, word] of Object.entries(ACROSS)) {
  word.split('').forEach((letter, col) => PLACED.push({ row: Number(row), col, letter }));
}
for (const [col, word] of Object.entries(DOWN)) {
  // Rows 0 and 4 already come from the across words
  word
    .slice(1, -1)
    .split('')
    .forEach((letter, index) => PLACED.push({ row: index + 1, col: Number(col), letter }));
}
const CROSSINGS = new Set(['0,0', '0,2', '0,4', '4,0', '4,2', '4,4']);
const DROP_SLOT = [1, 2, 3].map((row) => ({ row, col: DROP_COLUMN }));

// Word bank columns either side of the board, as on an iPad in landscape. Placed words fade out
// and the dragged word leaves a faded copy behind, as in the game.
const LEFT_BANK = [
  { word: 'WORDS' },
  { word: 'GUESS', used: true },
  { word: 'LOGIC' },
  { word: 'RHYME', used: true },
];
const RIGHT_BANK = [
  { word: 'GAMER', used: true },
  { word: 'SPELL' },
  { word: 'ENTRY', used: true },
  { word: 'SOLVE', used: true },
];

/** Small deterministic PRNG, so every run lays out the loose tiles the same way. */
const mulberry32 = (seed) => () => {
  let t = (seed += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const fontFace = async (family, weight, file) => {
  const data = await readFile(resolve(root, 'node_modules', file));
  return `@font-face { font-family: '${family}'; font-weight: ${weight}; font-display: block;
    src: url(data:font/woff2;base64,${data.toString('base64')}) format('woff2'); }`;
};

const fonts = (
  await Promise.all([
    fontFace('Karla', 700, '@fontsource/karla/files/karla-latin-700-normal.woff2'),
    fontFace('Karla', 800, '@fontsource/karla/files/karla-latin-800-normal.woff2'),
  ])
).join('\n');

const tile = ({ x, y, size, letter, kind, rotate = 0, opacity = 1, blur = 0, z = 1 }) => {
  const styles = [
    `left:${x}px`,
    `top:${y}px`,
    `width:${size}px`,
    `height:${size}px`,
    `font-size:${size * 0.56}px`,
    `border-radius:${size * 0.17}px`,
    `z-index:${z}`,
  ];
  if (rotate) styles.push(`transform:rotate(${rotate}deg)`);
  if (opacity !== 1) styles.push(`opacity:${opacity}`);
  if (blur) styles.push(`filter:blur(${blur}px)`);
  return `<div class="tile ${kind}" style="${styles.join(';')}">${letter}</div>`;
};

/**
 * Lays out one asset. Everything is measured in board cells (`cell`), sized so the board and the
 * dropping word fill the height of the art safe area.
 */
const renderAsset = ({ width, height, safe }) => {
  const cell = Math.min(safe.height / 6.9, safe.width / 7.2);
  const gap = cell * 0.14;
  const pad = cell * 0.42;
  const boardSize = BOARD_SIZE * cell + (BOARD_SIZE - 1) * gap + pad * 2;
  const centerX = safe.x + safe.width / 2;
  const centerY = safe.y + safe.height / 2;
  const boardX = centerX - boardSize / 2;
  const boardY = centerY - boardSize / 2;
  const cellX = (col) => boardX + pad + col * (cell + gap);
  const cellY = (row) => boardY + pad + row * (cell + gap);

  const parts = [];

  // The board card
  parts.push(
    `<div class="board" style="left:${boardX}px;top:${boardY}px;width:${boardSize}px;height:${boardSize}px;border-radius:${cell * 0.42}px;box-shadow:0 ${cell * 0.3}px ${cell * 0.9}px rgba(149,157,165,0.32);border-width:${Math.max(2, cell * 0.02)}px"></div>`,
  );
  for (const { row, col, letter } of PLACED) {
    parts.push(
      tile({
        x: cellX(col),
        y: cellY(row),
        size: cell,
        letter,
        kind: CROSSINGS.has(`${row},${col}`) ? 'green' : 'ink',
        z: 2,
      }),
    );
  }
  for (const { row, col } of DROP_SLOT) {
    parts.push(
      `<div class="tile slot" style="left:${cellX(col)}px;top:${cellY(row)}px;width:${cell}px;height:${cell}px;border-radius:${cell * 0.17}px;border-width:${Math.max(3, cell * 0.035)}px;z-index:2"></div>`,
    );
  }

  // The word being dragged, a moment before it snaps in: lifted just off its column, slightly
  // turned, with a deeper shadow. Its E and Y line up with the letters already on the board.
  const dropX = cellX(DROP_COLUMN) + cell * 0.2;
  const dropY = cellY(0) - cell * 0.14;
  const dropLength = BOARD_SIZE * cell + (BOARD_SIZE - 1) * gap;
  parts.push(
    `<div class="dragged" style="left:${dropX}px;top:${dropY}px;width:${cell}px;height:${dropLength}px;gap:${gap}px;transform:rotate(3deg);filter:drop-shadow(${cell * 0.1}px ${cell * 0.3}px ${cell * 0.28}px rgba(40,46,38,0.3))">${DROPPING_WORD.split(
      '',
    )
      .map(
        (letter) =>
          `<div class="chip gold" style="width:${cell}px;height:${cell}px;font-size:${cell * 0.56}px;border-radius:${cell * 0.17}px">${letter}</div>`,
      )
      .join('')}</div>`,
  );

  // Word banks
  const chip = cell * 0.6;
  const chipGap = cell * 0.1;
  const wordWidth = 5 * chip + 4 * chipGap;
  const rowGap = cell * 0.34;
  const bankHeight = 4 * chip + 3 * rowGap;
  const bankY = boardY + boardSize / 2 - bankHeight / 2;
  const bankOffset = cell * 0.95;
  const banks = [
    { words: LEFT_BANK, x: boardX - bankOffset - wordWidth },
    { words: RIGHT_BANK, x: boardX + boardSize + bankOffset },
  ];
  for (const bank of banks) {
    bank.words.forEach(({ word, used }, index) => {
      word.split('').forEach((letter, i) => {
        parts.push(
          tile({
            x: bank.x + i * (chip + chipGap),
            y: bankY + index * (chip + rowGap),
            size: chip,
            letter,
            kind: used ? 'paper used' : 'paper',
          }),
        );
      });
    });
  }

  // Loose tiles scattered over the rest of the canvas, kept clear of the art safe area, the board
  // and the banks
  const keepOut = {
    left: Math.min(banks[0].x - cell * 0.8, safe.x),
    right: Math.max(banks[1].x + wordWidth + cell * 0.8, safe.x + safe.width),
    top: Math.min(bankY, dropY, boardY) - cell * 0.8,
    bottom: Math.max(
      Math.max(bankY + bankHeight, boardY + boardSize) + cell * 0.8,
      safe.y + safe.height,
    ),
  };
  const random = mulberry32(width * 31 + height);
  const letters = 'CROSSWORDLYGUESSRHYMEGAMERENTRYSOLVE';
  const kinds = ['paper', 'paper', 'paper', 'paper', 'paper', 'green', 'gold', 'ink'];
  const placed = [];
  const target = Math.round((width * height) / (cell * cell * 9));
  for (let attempt = 0; attempt < target * 60 && placed.length < target; attempt += 1) {
    const size = cell * (0.55 + random() * 0.6);
    const x = random() * (width + size) - size * 0.6;
    const y = random() * (height + size) - size * 0.6;
    const cx = x + size / 2;
    const cy = y + size / 2;
    const overlapsKeepOut =
      x + size > keepOut.left && x < keepOut.right && y + size > keepOut.top && y < keepOut.bottom;
    if (overlapsKeepOut) continue;
    const tooClose = placed.some(
      (other) => Math.hypot(other.cx - cx, other.cy - cy) < (other.size + size) * 0.95,
    );
    if (tooClose) continue;
    placed.push({ cx, cy, size });
    // Tiles further from the centre fade back, like the scattered tiles on the screenshots
    const distance = Math.hypot((cx - centerX) / width, (cy - centerY) / height);
    parts.push(
      tile({
        x,
        y,
        size,
        letter: letters[Math.floor(random() * letters.length)],
        kind: `${kinds[Math.floor(random() * kinds.length)]} loose`,
        rotate: (random() - 0.5) * 36,
        opacity: Math.max(0.45, 1 - distance * 0.9),
        blur: size > cell * 1.05 ? cell * 0.035 : 0,
      }),
    );
  }

  return `<!doctype html>
<html><head><style>
  ${fonts}
  * { margin: 0; box-sizing: border-box; }
  body {
    width: ${width}px; height: ${height}px; overflow: hidden; position: relative;
    background: radial-gradient(ellipse at ${(centerX / width) * 100}% ${(centerY / height) * 100}%,
      #fdfcf8 0%, ${COLORS.page} 45%, #ebe8dc 100%);
    font-family: 'Karla', sans-serif;
  }
  .tile, .board, .dragged { position: absolute; }
  .tile, .chip { display: flex; align-items: center; justify-content: center; font-weight: 800;
    line-height: 1; text-transform: uppercase; }
  .board { background: rgba(255, 255, 255, 0.96); border: solid ${COLORS.border}; }
  .ink { background: ${COLORS.ink}; color: #fff; }
  .green { background: ${COLORS.green}; color: #fff; }
  .gold { background: ${COLORS.gold}; color: ${COLORS.ink}; }
  .paper { background: #fff; color: ${COLORS.ink}; border: ${Math.max(2, cell * 0.02)}px solid ${COLORS.border};
    font-weight: 700; }
  .paper.used { color: #b4b8bd; border-color: #e3e5e8; }
  .slot { background: #f3f9f2; border: solid rgba(106, 170, 100, 0.55); }
  .loose { box-shadow: 0 ${cell * 0.12}px ${cell * 0.3}px rgba(60, 64, 52, 0.16); }
  .loose.paper { border-color: #e2e2dc; }
  .dragged { display: flex; flex-direction: column; transform-origin: 50% 40%; z-index: 5; }
</style></head>
<body>${parts.join('')}</body></html>`;
};

const guideOverlay = ({ width, height, safe }) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
      <rect x="${safe.x}" y="${safe.y}" width="${safe.width}" height="${safe.height}"
        fill="none" stroke="#e5484d" stroke-width="${Math.round(width / 600)}" stroke-dasharray="24 16"/>
    </svg>`,
  );

await mkdir(outDir, { recursive: true });
if (guidesDir) await mkdir(guidesDir, { recursive: true });
// Playwright's own Chromium (`npx playwright install chromium`), else the installed Google Chrome
const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }));

for (const asset of ASSETS) {
  const page = await browser.newPage({
    viewport: { width: asset.width, height: asset.height },
    deviceScaleFactor: 1,
  });
  await page.setContent(renderAsset(asset), { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const png = await sharp(await page.screenshot({ type: 'png' }))
    .flatten({ background: COLORS.page })
    .removeAlpha()
    .png({ compressionLevel: 9 })
    .toBuffer();
  const outPath = resolve(outDir, `${asset.name}.png`);
  await sharp(png).toFile(outPath);
  console.log('wrote', outPath);

  if (guidesDir) {
    const guidePath = resolve(guidesDir, `${asset.name}-guides.png`);
    // sharp resizes before it composites, so the overlay goes on at full size first
    const outlined = await sharp(png)
      .composite([{ input: guideOverlay(asset) }])
      .png()
      .toBuffer();
    await sharp(outlined).resize({ width: 1600 }).png().toFile(guidePath);
    console.log('wrote', guidePath);
  }
  await page.close();
}

await browser.close();
