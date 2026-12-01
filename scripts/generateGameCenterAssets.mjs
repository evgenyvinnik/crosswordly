/**
 * Renders the Game Center artwork into resources/game-center: one 1024 x 1024 image per achievement
 * and one for the "Puzzles Solved" leaderboard, in the app icon's tile style. Game Center shows
 * achievement images as circles, so everything sits well inside the inscribed circle. Run after
 * changing the list in GAME_CENTER.md: `node scripts/generateGameCenterAssets.mjs`
 */
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { mkdir, readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(root, 'resources/game-center');

const INK = '#1a1a1b';
const GREEN = '#6aaa64';
const GOLD = '#c9b458';

// File names match the achievement identifiers in src/utils/gameCenter.ts. `tiles` are the big
// letter tiles; `dots` adds a row of small tiles under them (the shelves' word counts).
const IMAGES = [
  { file: 'crosswordly.tutorial', tiles: 'GO', color: GREEN },
  { file: 'crosswordly.solved_1', tiles: '1', color: INK },
  { file: 'crosswordly.solved_10', tiles: '10', color: INK },
  { file: 'crosswordly.solved_25', tiles: '25', color: INK },
  { file: 'crosswordly.solved_50', tiles: '50', color: INK },
  { file: 'crosswordly.solved_all', tiles: 'ALL', color: GREEN },
  ...[2, 3, 4, 5, 6, 7, 8].map((count, index) => ({
    file: `crosswordly.shelf_${['two', 'three', 'four', 'five', 'six', 'seven', 'eight'][index]}_words`,
    tiles: String(count),
    color: GOLD,
    dots: count,
  })),
  { file: 'crosswordly.shared', tiles: 'HI', color: GOLD },
  { file: 'leaderboard.puzzles_solved', tiles: 'TOP', color: GREEN, dots: 3 },
];

const font = (
  await readFile(resolve(root, 'node_modules/@fontsource/karla/files/karla-latin-800-normal.woff2'))
).toString('base64');

const render = ({ tiles, color, dots = 0 }) => {
  const size = tiles.length >= 3 ? 210 : 260;
  const textColor = color === GOLD ? INK : '#fff';
  return `<!doctype html><html><head><style>
  @font-face { font-family: Karla; font-weight: 800; src: url(data:font/woff2;base64,${font}) format('woff2'); }
  * { margin: 0; box-sizing: border-box; }
  body { width: 1024px; height: 1024px; display: flex; flex-direction: column; align-items: center;
    justify-content: center; gap: 56px; font-family: Karla, sans-serif;
    background: radial-gradient(circle at 50% 45%, #fdfcf8 0%, #f6f5f0 55%, #e9e6da 100%); }
  .row { display: flex; gap: ${size * 0.12}px; }
  .tile { width: ${size}px; height: ${size}px; border-radius: ${size * 0.17}px; background: ${color};
    color: ${textColor}; font-size: ${size * 0.62}px; font-weight: 800; display: flex;
    align-items: center; justify-content: center; box-shadow: 0 18px 40px rgba(40, 46, 38, 0.18); }
  .dot { width: 46px; height: 46px; border-radius: 10px; background: ${INK}; }
</style></head><body>
  <div class="row">${[...tiles].map((letter) => `<div class="tile">${letter}</div>`).join('')}</div>
  ${dots ? `<div class="row" style="gap:16px">${'<div class="dot"></div>'.repeat(dots)}</div>` : ''}
</body></html>`;
};

await mkdir(outDir, { recursive: true });
// Playwright's own Chromium (`npx playwright install chromium`), else the installed Google Chrome
const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }));
const page = await browser.newPage({
  viewport: { width: 1024, height: 1024 },
  deviceScaleFactor: 1,
});
for (const image of IMAGES) {
  await page.setContent(render(image), { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const outPath = resolve(outDir, `${image.file}.png`);
  // App Store Connect wants opaque RGB images
  await sharp(await page.screenshot({ type: 'png' }))
    .flatten({ background: '#f6f5f0' })
    .removeAlpha()
    .png()
    .toFile(outPath);
  console.log('wrote', outPath);
}
await browser.close();
