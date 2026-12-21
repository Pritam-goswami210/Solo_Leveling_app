// ---------------------------------------------------------------------------
// ANDROID ICON + SPLASH GENERATOR
//
// Renders public/logo.svg into the Android launcher / splash resources so the
// APK carries the project logo at every density.
//
// Run:  node scripts/generate-android-icons.mjs
// ---------------------------------------------------------------------------

import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RES = path.join(ROOT, 'android', 'app', 'src', 'main', 'res');
const svg = fs.readFileSync(path.join(ROOT, 'public', 'logo.svg'), 'utf8');
const svgDataUrl = 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');

/** App obsidian canvas — matches theme-color #121318. */
const DARK = '#121318';

// Adaptive-icon safe zone: the visible circle is 66/108 of the foreground
// canvas. The logo diamond spans ~81% of its own canvas, so a 76% scale keeps
// the mark inside the safe zone (0.76 * 0.81 ~= 0.62 < 0.66).
const ICON_SCALE = 0.76;
const FG_SCALE = 0.76;

const densities = {
  mdpi: { icon: 48, fg: 108 },
  hdpi: { icon: 72, fg: 162 },
  xhdpi: { icon: 96, fg: 216 },
  xxhdpi: { icon: 144, fg: 324 },
  xxxhdpi: { icon: 192, fg: 432 },
};

/** Read PNG dimensions from the IHDR chunk (bytes 16..24). */
function pngSize(file) {
  const buf = fs.readFileSync(file);
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

const browser = await chromium.launch({ args: ['--no-sandbox'] });

async function render(outPath, w, h, logoSize, background) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const bgCss = background ? `background:${background};` : '';
  await page.setContent(
    `<!doctype html><html><body style="margin:0;padding:0;${bgCss}width:${w}px;height:${h}px;overflow:hidden;position:relative;">` +
      `<img id="logo" src="${svgDataUrl}" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:${logoSize}px;height:${logoSize}px;" />` +
      `</body></html>`
  );
  await page.locator('#logo').evaluate(img => img.decode());
  await page.screenshot({
    path: outPath,
    omitBackground: !background,
    clip: { x: 0, y: 0, width: w, height: h },
  });
  await page.close();
  const size = fs.statSync(outPath).size;
  if (size < 200) throw new Error(`Rendered PNG suspiciously small: ${outPath} (${size} B)`);
  console.log(`  ${path.relative(ROOT, outPath)} (${w}x${h}, ${size} B)`);
}

console.log('ANDROID LAUNCHER ICONS');
for (const [density, { icon, fg }] of Object.entries(densities)) {
  const dir = path.join(RES, `mipmap-${density}`);
  await render(path.join(dir, 'ic_launcher.png'), icon, icon, Math.round(icon * ICON_SCALE), DARK);
  await render(path.join(dir, 'ic_launcher_round.png'), icon, icon, Math.round(icon * ICON_SCALE), DARK);
  await render(path.join(dir, 'ic_launcher_foreground.png'), fg, fg, Math.round(fg * FG_SCALE), null);
}

console.log('ANDROID SPLASH DRAWABLES');
const splashDirs = fs
  .readdirSync(RES)
  .filter(d => d === 'drawable' || d.startsWith('drawable-land') || d.startsWith('drawable-port'))
  .sort();
for (const d of splashDirs) {
  const f = path.join(RES, d, 'splash.png');
  if (!fs.existsSync(f)) continue;
  const { w, h } = pngSize(f);
  // Logo sized off the shorter edge so it never crowds wide/tall canvases.
  await render(f, w, h, Math.round(Math.min(w, h) * 0.5), DARK);
}

await browser.close();
console.log('DONE');
