/**
 * Composes the App Store and Google Play screenshots: a headline over
 * resources/app-store/background.png with a real simulator capture
 * (resources/app-store/captures/<device>/) framed underneath. Also renders the Google Play
 * feature graphic. Run after replacing a capture: `node scripts/generateAppStoreScreenshots.mjs`
 * Pass output names to render only those, e.g. `node scripts/generateAppStoreScreenshots.mjs
 * play-phone play-feature-graphic`.
 *
 * Captures are taken with `xcrun simctl io <device> screenshot <file>.png` in portrait on an
 * iPhone 17 Pro Max (1320x2868, captures/iphone) and an iPad Pro 13-inch (2064x2752,
 * captures/ipad) simulator. Each device renders the same four panels at its store size. The
 * crops cut the iOS status bar, so the Google Play phone set reuses the iPhone captures: the game
 * itself looks the same on Android.
 *
 * The Mac and iPhone Duo captures (captures/mac, captures/duo-outer, captures/duo-inner) come from
 * `node scripts/captureWebScreenshots.mjs`, which plays the same scenes in WebKit at each device's
 * size. The Mac panels are landscape and frame the capture in a Mac window.
 */
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { mkdir, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const assets = resolve(root, 'resources/app-store');

const PANELS = [
  {
    capture: '01-gameplay.png',
    slug: '01-every-word-has-its-place',
    title: ['Every word', 'has its place.'],
    sub: 'Choose from the word bank. Fill the grid.',
  },
  {
    capture: '02-connections.png',
    slug: '02-make-connections',
    title: ['Find the words.', 'Make connections.'],
    sub: 'Fit each answer where the letters meet.',
  },
  {
    capture: '03-levels.png',
    slug: '03-small-grids-big-possibilities',
    title: ['Small grids.', 'Big possibilities.'],
    sub: 'Explore puzzles with different shapes.',
  },
  {
    capture: '04-complete.png',
    slug: '04-that-just-fit-feeling',
    title: ['That just-fit', 'feeling.'],
    sub: 'Complete a puzzle. Share your solve.',
  },
];

// Layout values are in output pixels. `crops` cut the status bar and pick the part of each
// capture that fits the frame: { [capture]: [top, height] }, always full width.
const DEVICES = [
  {
    name: 'iphone-6.9',
    captures: 'iphone',
    width: 1320,
    height: 2868,
    layout: {
      brandY: 108,
      brandSize: 35,
      barY: 201,
      titleY: 262,
      titleSize: 91,
      subY: 534,
      subSize: 33,
      frameY: 690,
      frameWidth: 1120,
      taglineY: 2690,
      taglineSize: 27,
    },
    crops: {
      '01-gameplay.png': [190, 2110],
      '02-connections.png': [190, 2110],
      '03-levels.png': [610, 2110],
      '04-complete.png': [190, 2110],
    },
  },
  {
    name: 'ipad-13',
    captures: 'ipad',
    width: 2064,
    height: 2752,
    layout: {
      brandY: 110,
      brandSize: 44,
      barY: 226,
      titleY: 296,
      titleSize: 116,
      subY: 624,
      subSize: 42,
      frameY: 770,
      frameWidth: 1560,
      taglineY: 2610,
      taglineSize: 32,
    },
    crops: {
      '01-gameplay.png': [80, 2290],
      '02-connections.png': [80, 2290],
      '03-levels.png': [300, 2290],
      '04-complete.png': [80, 2290],
    },
  },
  {
    // iPhone Duo outer display, portrait. Required from April 2027 for builds made with the
    // iOS 27.1 SDK or later.
    name: 'iphone-duo-outer',
    captures: 'duo-outer',
    width: 1398,
    height: 2034,
    layout: {
      brandY: 78,
      brandSize: 30,
      barY: 158,
      titleY: 206,
      titleSize: 74,
      subY: 420,
      subSize: 28,
      frameY: 506,
      frameWidth: 960,
      taglineY: 1962,
      taglineSize: 22,
    },
    crops: {
      '01-gameplay.png': [0, 2034],
      '02-connections.png': [0, 2034],
      '03-levels.png': [0, 2034],
      '04-complete.png': [0, 2034],
    },
  },
  {
    // iPhone Duo inner display, portrait
    name: 'iphone-duo-inner',
    captures: 'duo-inner',
    width: 2007,
    height: 2853,
    layout: {
      brandY: 104,
      brandSize: 42,
      barY: 214,
      titleY: 282,
      titleSize: 110,
      subY: 594,
      subSize: 40,
      frameY: 726,
      frameWidth: 1370,
      taglineY: 2752,
      taglineSize: 30,
    },
    crops: {
      '01-gameplay.png': [0, 2853],
      '02-connections.png': [0, 2853],
      '03-levels.png': [0, 2853],
      '04-complete.png': [0, 2853],
    },
  },
  {
    // Mac App Store: 16:10. The title goes on one line and the capture sits in a Mac window.
    name: 'mac',
    captures: 'mac',
    width: 2880,
    height: 1800,
    layout: {
      window: true,
      brandY: 74,
      brandSize: 32,
      barY: 146,
      titleY: 190,
      titleSize: 92,
      subY: 316,
      subSize: 36,
      frameY: 400,
      frameWidth: 1960,
      taglineY: null,
    },
    crops: {
      '01-gameplay.png': [0, 1800],
      '02-connections.png': [0, 1800],
      '03-levels.png': [0, 1800],
      '04-complete.png': [0, 1800],
    },
  },
  {
    // Google Play phones: 9:16, and the long side may be at most twice the short side, which
    // rules out the iPhone size
    name: 'play-phone',
    captures: 'iphone',
    outDir: resolve(root, 'resources/play-store/screenshots/phone'),
    width: 1440,
    height: 2560,
    layout: {
      brandY: 100,
      brandSize: 36,
      barY: 194,
      titleY: 256,
      titleSize: 92,
      subY: 530,
      subSize: 34,
      frameY: 680,
      frameWidth: 960,
      taglineY: 2392,
      taglineSize: 28,
    },
    crops: {
      '01-gameplay.png': [190, 2110],
      '02-connections.png': [190, 2110],
      '03-levels.png': [610, 2110],
      '04-complete.png': [190, 2110],
    },
  },
];

const FEATURE_GRAPHIC = 'play-feature-graphic';
const only = process.argv.slice(2);
const wants = (name) => only.length === 0 || only.includes(name);

const escapeHtml = (text) =>
  text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const dataUri = (buffer) => `data:image/png;base64,${buffer.toString('base64')}`;

const renderHtml = (device, panel, background, shot) => {
  const { width, height, layout: l } = device;
  return `<!doctype html>
<html><head>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Karla:wght@500;700;800&display=block">
<style>
  * { margin: 0; box-sizing: border-box; }
  body {
    width: ${width}px; height: ${height}px; overflow: hidden; position: relative;
    background: #f6f5f0 url('${background}') center / cover no-repeat;
    font-family: 'Karla', sans-serif; text-align: center;
  }
  .abs { position: absolute; left: 0; right: 0; }
  .brand { top: ${l.brandY}px; font-size: ${l.brandSize}px; font-weight: 700;
    letter-spacing: ${l.brandSize * 0.29}px; color: #30392d; }
  .bar { top: ${l.barY}px; left: 50%; right: auto; width: ${l.brandSize * 2.2}px;
    height: ${l.brandSize * 0.23}px; margin-left: -${l.brandSize * 1.1}px;
    border-radius: 99px; background: #6aaa64; }
  .title { top: ${l.titleY}px; font-size: ${l.titleSize}px; font-weight: 800;
    line-height: 1.2; letter-spacing: -${l.titleSize * 0.02}px; color: #1a1a1b; }
  .title span { color: #4f784a; }
  .sub { top: ${l.subY}px; font-size: ${l.subSize}px; font-weight: 500; color: #50564c; }
  .frame { top: ${l.frameY}px; left: 50%; right: auto; transform: translateX(-50%);
    padding: ${l.frameWidth * 0.011}px; border-radius: ${l.frameWidth * 0.027}px; background: #fff;
    box-shadow: 0 ${l.frameWidth * 0.016}px ${l.frameWidth * 0.04}px rgba(25, 38, 28, 0.13); }
  .frame img { display: block; width: ${l.frameWidth}px; border-radius: ${l.frameWidth * 0.018}px; }
  .tagline { top: ${l.taglineY}px; font-size: ${l.taglineSize}px; font-weight: 500;
    letter-spacing: ${l.taglineSize * 0.22}px; color: #30392d; }
  /* Mac: the capture is the window's content, under a title bar like the app's */
  .frame.window { padding: 0; border-radius: ${l.frameWidth * 0.008}px; overflow: hidden;
    border: 1px solid rgba(0, 0, 0, 0.12); }
  .frame.window img { border-radius: 0; }
  .titlebar { position: relative; height: ${l.frameWidth * 0.02}px; background: #f6f5f0;
    display: flex; align-items: center; gap: ${l.frameWidth * 0.0042}px;
    padding-left: ${l.frameWidth * 0.0068}px; }
  .titlebar i { width: ${l.frameWidth * 0.0062}px; height: ${l.frameWidth * 0.0062}px;
    border-radius: 50%; }
  .titlebar span { position: absolute; left: 0; right: 0; font-size: ${l.frameWidth * 0.0068}px;
    font-weight: 700; color: #4b4e52; }
</style></head>
<body>
  <div class="abs brand">CROSSWORDLY</div>
  <div class="abs bar"></div>
  <div class="abs title">${escapeHtml(panel.title[0])}${l.window ? ' ' : '<br>'}<span>${escapeHtml(panel.title[1])}</span></div>
  <div class="abs sub">${escapeHtml(panel.sub)}</div>
  ${
    l.window
      ? `<div class="abs frame window"><div class="titlebar"><i style="background:#ff5f57"></i><i style="background:#febc2e"></i><i style="background:#28c840"></i><span>Crosswordly</span></div><img src="${shot}"></div>`
      : `<div class="abs frame"><img src="${shot}"></div>`
  }
  ${l.taglineY === null ? '' : '<div class="abs tagline">A FRESH FIT FOR WORD LOVERS</div>'}
</body></html>`;
};

// Google Play's 1024x500 banner, shown above the listing and behind the preview video. Play may
// crop its edges on some layouts, so everything sits well inside them.
const renderFeatureGraphic = (background, tiles) => `<!doctype html>
<html><head>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Karla:wght@500;700;800&display=block">
<style>
  * { margin: 0; box-sizing: border-box; }
  body {
    width: 1024px; height: 500px; overflow: hidden; position: relative; display: flex;
    align-items: center; gap: 56px; padding: 0 96px;
    background: #f6f5f0 url('${background}') center / cover no-repeat;
    font-family: 'Karla', sans-serif;
  }
  .copy { flex: 1; }
  .brand { font-size: 22px; font-weight: 700; letter-spacing: 6.4px; color: #30392d; }
  .bar { width: 48px; height: 5px; margin: 18px 0 22px; border-radius: 99px; background: #6aaa64; }
  .title { font-size: 58px; font-weight: 800; line-height: 1.12; letter-spacing: -1.2px; color: #1a1a1b; }
  .title span { color: #4f784a; }
  .sub { margin-top: 20px; font-size: 22px; font-weight: 500; color: #50564c; }
  img { width: 300px; height: 300px; }
</style></head>
<body>
  <div class="copy">
    <div class="brand">CROSSWORDLY</div>
    <div class="bar"></div>
    <div class="title">Every word<br><span>has its place.</span></div>
    <div class="sub">Drag words into small crossword grids.</div>
  </div>
  <img src="${tiles}">
</body></html>`;

const background = dataUri(await readFile(resolve(assets, 'background.png')));
// Playwright's own Chromium (`npx playwright install chromium`), else the installed Google Chrome
const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }));

for (const device of DEVICES.filter((d) => wants(d.name))) {
  const outDir = device.outDir ?? resolve(assets, 'screenshots', device.name);
  await mkdir(outDir, { recursive: true });
  const page = await browser.newPage({
    viewport: { width: device.width, height: device.height },
    deviceScaleFactor: 1,
  });

  for (const panel of PANELS) {
    const capturePath = resolve(assets, 'captures', device.captures, panel.capture);
    if (!existsSync(capturePath)) {
      console.warn(`skipping ${device.name}/${panel.slug}: no ${capturePath}`);
      continue;
    }
    const [top, height] = device.crops[panel.capture];
    const capture = sharp(capturePath);
    const { width } = await capture.metadata();
    const shot = await capture.extract({ left: 0, top, width, height }).png().toBuffer();

    await page.setContent(renderHtml(device, panel, background, dataUri(shot)), {
      waitUntil: 'networkidle',
    });
    await page.evaluate(() => document.fonts.ready);

    // App Store Connect rejects screenshots with an alpha channel (Google Play wants none either)
    const outPath = resolve(outDir, `${panel.slug}.png`);
    await sharp(await page.screenshot({ type: 'png' }))
      .flatten({ background: '#f6f5f0' })
      .removeAlpha()
      .png()
      .toFile(outPath);
    console.log('wrote', outPath);
  }
  await page.close();
}

if (wants(FEATURE_GRAPHIC)) {
  // The app icon's tile motif, without its background square
  const iconSvg = await readFile(resolve(root, 'resources/app-icon.svg'), 'utf8');
  const tiles = iconSvg.replace(/<rect width="1024" height="1024"[^>]*\/>/, '');
  const page = await browser.newPage({
    viewport: { width: 1024, height: 500 },
    deviceScaleFactor: 1,
  });
  await page.setContent(
    renderFeatureGraphic(
      background,
      `data:image/svg+xml;base64,${Buffer.from(tiles).toString('base64')}`,
    ),
    { waitUntil: 'networkidle' },
  );
  await page.evaluate(() => document.fonts.ready);
  const outDir = resolve(root, 'resources/play-store');
  await mkdir(outDir, { recursive: true });
  const outPath = resolve(outDir, 'feature-graphic.png');
  await sharp(await page.screenshot({ type: 'png' }))
    .flatten({ background: '#f6f5f0' })
    .removeAlpha()
    .png()
    .toFile(outPath);
  console.log('wrote', outPath);
  await page.close();
}

await browser.close();
