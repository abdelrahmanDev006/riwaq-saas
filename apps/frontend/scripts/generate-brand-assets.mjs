import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as fontkit from "fontkit";
import sharp from "sharp";
import pngToIco from "png-to-ico";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const wordmarkFont = fontkit.openSync(path.join(root, "branding/KacstQurn.ttf"));
// Packaged, version-locked Cairo keeps supporting copy independent of system fonts.
const cairoFont = fontkit.openSync(fileURLToPath(
  import.meta.resolve("@fontsource/cairo/files/cairo-arabic-400-normal.woff2"),
));
const royalBlue = "#2563EB";
const white = "#FFFFFF";
const ink = "#0F172A";
const tagline = "نظام تشغيل الأكاديميات الذكية";

// Shape once and retain the complete ink bounds, including the kasra and descenders.
// Advance widths alone do not contain every positioned Arabic mark in this font.
function outline(text, font) {
  const run = font.layout(text);
  let advance = 0;
  const paths = run.glyphs.map((glyph, index) => {
    const position = run.positions[index];
    const transform = `translate(${advance + position.xOffset} ${position.yOffset})`;
    advance += position.xAdvance;
    return `<path d="${glyph.path.toSVG()}" transform="${transform}"/>`;
  }).join("");
  return { paths, bounds: run.bbox };
}

const mark = outline("رِواق", wordmarkFont);

function svg(width, height, content, label = "رِواق") {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}">${content}</svg>\n`;
}

function placed(outlined, fill, x, y, scale) {
  const { paths, bounds } = outlined;
  return `<g fill="${fill}" transform="translate(${x - bounds.minX * scale} ${y + bounds.maxY * scale}) scale(${scale} ${-scale})">${paths}</g>`;
}

function wordmark(fill) {
  const scale = 220 / wordmarkFont.unitsPerEm;
  const width = Math.ceil((mark.bounds.maxX - mark.bounds.minX) * scale) + 80;
  const height = Math.ceil((mark.bounds.maxY - mark.bounds.minY) * scale) + 80;
  return svg(width, height, placed(mark, fill, 40, 40, scale));
}

function icon(size) {
  const targetWidth = size * 0.92;
  const scale = targetWidth / (mark.bounds.maxX - mark.bounds.minX);
  const markHeight = (mark.bounds.maxY - mark.bounds.minY) * scale;
  const x = (size - targetWidth) / 2;
  const y = (size - markHeight) / 2;
  return svg(size, size, placed(mark, royalBlue, x, y, scale));
}

function appTileIcon(size, { background = royalBlue, foreground = white, paddingRatio = 0.72 } = {}) {
  const targetWidth = size * paddingRatio;
  const scale = targetWidth / (mark.bounds.maxX - mark.bounds.minX);
  const markHeight = (mark.bounds.maxY - mark.bounds.minY) * scale;
  const x = (size - targetWidth) / 2;
  const y = (size - markHeight) / 2;
  const bg = `<rect width="${size}" height="${size}" fill="${background}"/>`;
  return svg(size, size, `${bg}${placed(mark, foreground, x, y, scale)}`);
}

async function write(relativePath, content) {
  await fs.writeFile(path.join(root, relativePath), content);
}

await fs.mkdir(path.join(root, "public/brand"), { recursive: true });
for (const [name, fill] of [
  ["riwaq-wordmark", royalBlue],
  ["riwaq-wordmark-inverse", white],
  ["riwaq-wordmark-mono", ink],
]) {
  await write(`public/brand/${name}.svg`, wordmark(fill));
}

const transparentIconFiles = new Map([
  [48, ["public/icon.png", "src/app/icon.png"]],
  [96, ["public/icon-96.png"]],
]);

for (const [size, files] of transparentIconFiles) {
  const png = await sharp(Buffer.from(icon(size))).png().toBuffer();
  for (const file of files) await write(file, png);
  if (size === 48) {
    // Array input preserves the native 48px PNG instead of upscaling it to 256px.
    const ico = await pngToIco([png]);
    await write("public/favicon.ico", ico);
    await write("src/app/favicon.ico", ico);
  }
}

// App icons with solid brand background for Desktop PWA / Taskbar / Apple Touch
const appIconFiles = new Map([
  [180, ["public/apple-touch-icon.png", "src/app/apple-icon.png"]],
  [192, ["public/icon-192.png"]],
  [512, ["public/icon-512.png"]],
]);

for (const [size, files] of appIconFiles) {
  const png = await sharp(Buffer.from(appTileIcon(size, { paddingRatio: 0.72 }))).png().toBuffer();
  for (const file of files) await write(file, png);
}

// Maskable icons for Android and modern PWA desktop launchers (safe zone ratio 0.65)
const maskable192 = await sharp(Buffer.from(appTileIcon(192, { paddingRatio: 0.65 }))).png().toBuffer();
await write("public/icon-maskable-192.png", maskable192);
const maskable512 = await sharp(Buffer.from(appTileIcon(512, { paddingRatio: 0.65 }))).png().toBuffer();
await write("public/icon-maskable-512.png", maskable512);

// Dedicated logo.png and logo.jpg to ensure no legacy or prompt reference ever 404s
const logoPng = await sharp(Buffer.from(appTileIcon(512, { paddingRatio: 0.72 }))).png().toBuffer();
await write("public/logo.png", logoPng);
const logoJpg = await sharp(logoPng).jpeg({ quality: 95 }).toBuffer();
await write("public/logo.jpg", logoJpg);

// Only the wordmark uses KacstQurn; supporting copy follows the Cairo UI identity.
const proposition = outline(tagline, cairoFont);
const markScale = 320 / (mark.bounds.maxX - mark.bounds.minX);
const propositionScale = 800 / (proposition.bounds.maxX - proposition.bounds.minX);
const artwork = svg(1200, 630,
  `<rect width="1200" height="630" fill="${royalBlue}"/>` +
  placed(mark, white, 440, 100, markScale) +
  placed(proposition, white, 200, 400, propositionScale),
  `رِواق — ${tagline}`);
await write("public/og-image.png", await sharp(Buffer.from(artwork)).png().toBuffer());

console.log("Generated Riwaq wordmarks, 48/96/180/192/512px icons, favicons, and 1200×630 Open Graph artwork.");
