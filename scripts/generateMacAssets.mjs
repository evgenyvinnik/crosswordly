/**
 * Renders the Mac app icon from resources/app-icon.svg into
 * macos/Crosswordly/Assets.xcassets/AppIcon.appiconset. Run after changing the icon artwork:
 * `node scripts/generateMacAssets.mjs`
 *
 * iOS masks a square icon itself; macOS does not, so the artwork goes into the standard macOS
 * icon shape: an 824 x 824 rounded square centred on the 1024 x 1024 canvas, with a soft shadow
 * and a transparent margin.
 */
import sharp from 'sharp';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const iconSet = resolve(root, 'macos/Crosswordly/Assets.xcassets/AppIcon.appiconset');

const artwork = (await readFile(resolve(root, 'resources/app-icon.svg'), 'utf8'))
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/^[\s\S]*?<svg[^>]*>/, '')
  .replace(/<\/svg>\s*$/, '');

const macIcon =
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <defs>
    <clipPath id="shape"><rect x="100" y="100" width="824" height="824" rx="185.4" /></clipPath>
    <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="10" stdDeviation="10" flood-color="#000" flood-opacity="0.28" />
    </filter>
  </defs>
  <rect x="100" y="100" width="824" height="824" rx="185.4" fill="#f6f5f0" filter="url(#shadow)" />
  <g clip-path="url(#shape)">
    <svg x="100" y="100" width="824" height="824" viewBox="0 0 1024 1024">${artwork}</svg>
  </g>
</svg>`);

const master = await sharp(macIcon).resize(1024, 1024).png().toBuffer();

// Every slot macOS asks for: 16, 32, 128, 256 and 512 points at 1x and 2x
const SLOTS = [16, 32, 128, 256, 512].flatMap((points) => [
  { points, scale: 1 },
  { points, scale: 2 },
]);
const images = [];
for (const { points, scale } of SLOTS) {
  const pixels = points * scale;
  const filename = `icon_${points}x${points}${scale === 2 ? '@2x' : ''}.png`;
  await sharp(master).resize(pixels, pixels).png().toFile(resolve(iconSet, filename));
  images.push({ filename, idiom: 'mac', scale: `${scale}x`, size: `${points}x${points}` });
}
await writeFile(
  resolve(iconSet, 'Contents.json'),
  `${JSON.stringify({ images, info: { author: 'xcode', version: 1 } }, null, 2)}\n`,
);

console.log('Mac icon written to', iconSet);
