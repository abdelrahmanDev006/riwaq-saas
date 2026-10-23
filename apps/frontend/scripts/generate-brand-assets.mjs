import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as fontkit from "fontkit";
import sharp from "sharp";
import pngToIco from "png-to-ico";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// Approved concept C, including its kasra; lettering is outlined rather than re-typeset.
const master = await fs.readFile(path.join(root, "branding/riwaq-c-master.svg"), "utf8");
const [, masterWidth, masterHeight] = master.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/);
const masterPaths = master.replace(/^.*?<svg[^>]*>/s, "").replace(/<\/svg>\s*$/, "").replace('fill="currentColor"', "");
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

const mark = { paths: masterPaths, bounds: { minX: 0, minY: 0, maxX: Number(masterWidth), maxY: Number(masterHeight) } };

function svg(width, height, content, label = "رِواق") {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}">${content}</svg>\n`;
}

function placed(outlined, fill, x, y, scale) {
  if (outlined === mark) return `<g fill="${fill}" transform="translate(${x} ${y}) scale(${scale})">${mark.paths}</g>`;
  const { paths, bounds } = outlined;
  return `<g fill="${fill}" transform="translate(${x - bounds.minX * scale} ${y + bounds.maxY * scale}) scale(${scale} ${-scale})">${paths}</g>`;
}

function wordmark(fill) {
  const scale = Math.min(440 / mark.bounds.maxX, 240 / mark.bounds.maxY);
  return svg(500, 300, placed(mark, fill, (500 - mark.bounds.maxX * scale) / 2, (300 - mark.bounds.maxY * scale) / 2, scale));
}

function appTileIcon(size, { background = white, foreground = royalBlue, paddingRatio = 0.72 } = {}) {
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

// Public metadata paths are the sole icon source; App Router auto-discovery would
// produce competing icon declarations if its generated files remained present.
for (const file of ["favicon.ico", "icon.png", "apple-icon.png"]) {
  await fs.rm(path.join(root, "src/app", file), { force: true });
}

const faviconFiles = new Map([
  [48, ["public/icon.png"]],
  [96, ["public/icon-96.png"]],
]);

for (const [size, files] of faviconFiles) {
  const png = await sharp(Buffer.from(appTileIcon(size))).png().toBuffer();
  for (const file of files) await write(file, png);
  if (size === 48) {
    // Array input preserves the native 48px PNG instead of upscaling it to 256px.
    const ico = await pngToIco([png]);
    await write("public/favicon.ico", ico);
  }
}

// Complete blue wordmark on opaque white for Desktop PWA / Taskbar / Apple Touch.
const appIconFiles = new Map([
  [180, ["public/apple-touch-icon.png"]],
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

// The approved outlined master supplies the logo; supporting copy uses Cairo.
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

// Social avatars retain the whole wordmark inside circular profile-picture crops.
for (const [name, background, foreground] of [["white", white, royalBlue], ["blue", royalBlue, white]]) {
  await write(`public/brand/riwaq-profile-${name}-2048.png`, await sharp(Buffer.from(appTileIcon(2048, { background, foreground, paddingRatio: 0.65 }))).png().toBuffer());
}
await write("public/brand/riwaq-wordmark-transparent.png", await sharp(Buffer.from(wordmark(royalBlue))).resize(2000, 1200).png().toBuffer());
