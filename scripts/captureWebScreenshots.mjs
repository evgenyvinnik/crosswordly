/**
 * Captures the four store scenes from the built game (`dist/`) for the devices there is no
 * simulator capture for: the Mac app, which shows exactly this page in its window, and both
 * displays of iPhone Duo (whose simulator needs Xcode 27). Writes them to
 * resources/app-store/captures/<device>/, where scripts/generateAppStoreScreenshots.mjs picks them
 * up. Run `npm run build:mac` (or any CAPACITOR_BUILD=true build) first, then
 * `node scripts/captureWebScreenshots.mjs [device...]`.
 *
 * The scenes match the iPhone and iPad captures: a word mid-drag on Apex Peak, a word mid-drag on
 * Celestial Column, the level list at the 5-word puzzles, and the Celestial Column completion
 * dialog. Pages render in Playwright's WebKit, the engine of the Mac and iOS apps, at each
 * device's point size and pixel density, so a capture is the size of the device's screenshots.
 */
import { webkit } from '@playwright/test';
import { mkdir, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, 'dist');
const capturesDir = resolve(root, 'resources/app-store/captures');

const DEVICES = [
  // The Mac window's content at 1440 x 900 points: Retina 2880 x 1800, a Mac App Store size
  { name: 'mac', width: 1440, height: 900, scale: 2 },
  // iPhone Duo outer display, portrait: 1398 x 2034 pixels
  { name: 'duo-outer', width: 466, height: 678, scale: 3, touch: true },
  // iPhone Duo inner display, portrait: 2007 x 2853 pixels
  { name: 'duo-inner', width: 669, height: 951, scale: 3, touch: true },
];

const only = process.argv.slice(2);

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

// A plain static server for dist/; the game routes by the URL hash, so `/` is all it needs
const server = createServer(async (request, response) => {
  const path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  const file = resolve(dist, `.${path === '/' ? '/index.html' : path}`);
  try {
    if (!file.startsWith(dist + sep)) throw new Error('outside dist');
    const body = await readFile(file);
    response.writeHead(200, {
      'Content-Type': CONTENT_TYPES[extname(file)] ?? 'application/octet-stream',
    });
    response.end(body);
  } catch {
    response.writeHead(404);
    response.end();
  }
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const origin = `http://127.0.0.1:${server.address().port}`;

/** Progress as the store persists it (`crossword-progress`, version 3). */
const progress = (completedLevelIds) =>
  JSON.stringify({
    state: { completedLevelIds, stats: {}, settings: {}, levelSelectScrollPosition: 0 },
    version: 3,
  });

const settle = (page, ms = 400) => page.waitForTimeout(ms);

const center = async (locator) => {
  const box = await locator.boundingBox();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

const card = (page, word) =>
  page.getByRole('button', { name: `Select word ${word.toUpperCase()}` });
const cell = (page, row, col) => page.locator(`[data-cell-key="${row}-${col}"]`).first();

/** Must match TOUCH_DRAG_LIFT_PX in src/components/game/DragPreview.tsx. */
const TOUCH_DRAG_LIFT_PX = 64;

/** Taps a word, then a cell of its slot, as a player places a word without dragging. */
const place = async (page, word, [row, col]) => {
  await card(page, word).click();
  await settle(page, 150);
  await cell(page, row, col).click();
  // Clicking a cell also focuses its slot for the keyboard, which shows a keyboard hint
  await page.keyboard.press('Escape');
  await settle(page, 500);
};

/**
 * Picks a word up and holds it over the middle of its slot. With a mouse (Mac) the word follows
 * the pointer as a label. On touch screens (Duo) the word is pressed and held, then floats above
 * the finger as tiles, so the finger stops below the slot. Playwright has no touch drag, so the
 * touch pointer events are sent from the page.
 */
const holdOver = async (page, word, [row, col], touch) => {
  const from = await center(card(page, word));
  const to = await center(cell(page, row, col));
  if (!touch) {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 12 });
    await settle(page, 600);
    return;
  }
  await page.evaluate(
    async ({ from, to, lift }) => {
      const wait = (ms) => new Promise((done) => setTimeout(done, ms));
      const send = (type, x, y) =>
        (document.elementFromPoint(x, y) ?? document.body).dispatchEvent(
          new PointerEvent(type, {
            pointerId: 7,
            pointerType: 'touch',
            isPrimary: true,
            clientX: x,
            clientY: y,
            bubbles: true,
            cancelable: true,
            composed: true,
          }),
        );
      send('pointerdown', from.x, from.y);
      await wait(320);
      for (let step = 1; step <= 12; step += 1) {
        send(
          'pointermove',
          from.x + ((to.x - from.x) * step) / 12,
          from.y + ((to.y + lift - from.y) * step) / 12,
        );
        await wait(16);
      }
    },
    { from, to, lift: TOUCH_DRAG_LIFT_PX },
  );
  await settle(page, 600);
};

const openLevel = async (page, levelId) => {
  await page.goto(`${origin}/#/level/${levelId}`);
  await card(page, 'merit').or(card(page, 'irate')).first().waitFor();
  await page.evaluate(() => document.fonts.ready);
  await settle(page, 800);
};

const SCENES = [
  {
    file: '01-gameplay.png',
    completed: ['tutorial'],
    play: async (page, device) => {
      await openLevel(page, 'apex-peak');
      await place(page, 'irate', [2, 1]);
      await holdOver(page, 'alike', [1, 0], device.touch);
    },
  },
  {
    file: '02-connections.png',
    completed: ['tutorial'],
    play: async (page, device) => {
      await openLevel(page, 'celestial-column');
      await place(page, 'graft', [0, 1]);
      await place(page, 'golem', [2, 0]);
      await holdOver(page, 'arbor', [2, 2], device.touch);
    },
  },
  {
    file: '03-levels.png',
    completed: ['tutorial', 'celestial-column'],
    play: async (page) => {
      await page.goto(`${origin}/#/levels`);
      const heading = page.getByText(/^5 words$/i).first();
      await heading.waitFor();
      await page.evaluate(() => document.fonts.ready);
      // The 5-word shelf a little below the top, with the end of the 4-word shelf above it
      await heading.evaluate((element) => {
        const top = element.getBoundingClientRect().top + window.scrollY;
        window.scrollTo({ top: Math.max(0, top - window.innerHeight * 0.18), behavior: 'instant' });
      });
      await settle(page, 800);
    },
  },
  {
    file: '04-complete.png',
    completed: ['tutorial'],
    play: async (page) => {
      await openLevel(page, 'celestial-column');
      await place(page, 'graft', [0, 1]);
      await place(page, 'golem', [2, 0]);
      await place(page, 'arbor', [2, 2]);
      await place(page, 'tenet', [2, 4]);
      await place(page, 'merit', [4, 1]);
      await page.getByRole('button', { name: /next/i }).first().waitFor();
      // Let the confetti fall away
      await settle(page, 4500);
    },
  },
];

const browser = await webkit.launch();
try {
  for (const device of DEVICES.filter((d) => only.length === 0 || only.includes(d.name))) {
    const outDir = resolve(capturesDir, device.name);
    await mkdir(outDir, { recursive: true });
    for (const scene of SCENES) {
      const context = await browser.newContext({
        viewport: { width: device.width, height: device.height },
        deviceScaleFactor: device.scale,
        locale: 'en-US',
        reducedMotion: 'no-preference',
      });
      await context.addInitScript(
        ([value]) => {
          if (!sessionStorage.getItem('seeded')) {
            localStorage.setItem('crossword-progress', value);
            localStorage.setItem('i18nextLng', 'en');
            sessionStorage.setItem('seeded', '1');
          }
        },
        [progress(scene.completed)],
      );
      const page = await context.newPage();
      await scene.play(page, device);
      const outPath = resolve(outDir, scene.file);
      await page.screenshot({ path: outPath });
      console.log('wrote', outPath);
      await context.close();
    }
  }
} finally {
  await browser.close();
  server.close();
}
