import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { renderToStaticMarkup } from "react-dom/server";
import sharp from "sharp";
import RiwaqLogo from "./RiwaqLogo";

test("uses the outlined wordmark asset instead of the legacy JPEG", () => {
  const html = renderToStaticMarkup(<RiwaqLogo showText inverse />);
  assert.match(html, /riwaq-wordmark-inverse\.svg/);
  assert.match(html, /نظام تشغيل الأكاديميات الذكية/);
  assert.doesNotMatch(html, /logo\.jpg/);
});

test("renders the primary wordmark without a tagline by default", () => {
  const html = renderToStaticMarkup(<RiwaqLogo />);
  assert.match(html, /src="\/brand\/riwaq-wordmark\.svg"/);
  assert.match(html, /alt="رِواق"/);
  assert.doesNotMatch(html, /نظام تشغيل الأكاديميات الذكية/);
});

test("preserves the whole wordmark and explicit dimensions at every size", () => {
  for (const size of ["sm", "md", "lg"] as const) {
    const html = renderToStaticMarkup(<RiwaqLogo size={size} className="brand-placement" />);
    const dimensions = html.match(/width="(\d+)" height="(\d+)"/);
    assert.ok(dimensions, `${size} reserves image dimensions`);
    assert.ok(Number(dimensions[1]) >= 72, `${size} meets the minimum wordmark width`);
    assert.ok(Number(dimensions[1]) > Number(dimensions[2]), `${size} uses a landscape wordmark`);
    assert.match(html, /brand-placement/);
    assert.doesNotMatch(html, /object-cover|overflow-hidden|group-hover:scale/);
  }
});

test("packages the native 48px favicon without upscaled bitmap copies", () => {
  const ico = readFileSync(new URL("../../public/favicon.ico", import.meta.url));
  assert.equal(ico.readUInt16LE(2), 1, "the output is an ICO file");
  assert.equal(ico.readUInt16LE(4), 1, "only the requested native resolution is packaged");
  assert.equal(ico[6], 48);
  assert.equal(ico[7], 48);
});

test("uses opaque white canvases and royal blue ink throughout the icon family", async () => {
  for (const file of ["icon.png", "icon-96.png", "apple-touch-icon.png", "icon-192.png", "icon-512.png", "icon-maskable-192.png", "icon-maskable-512.png", "logo.png"]) {
    const { data, info } = await sharp(new URL(`../../public/${file}`, import.meta.url).pathname)
      .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    assert.deepEqual([...data.subarray(0, 4)], [255, 255, 255, 255], `${file} has a white canvas`);
    let bluePixels = 0;
    for (let p = 0; p < data.length; p += 4) {
      assert.equal(data[p + 3], 255, `${file} is opaque`);
      if (data[p] === 37 && data[p + 1] === 99 && data[p + 2] === 235) bluePixels++;
      if (file.includes("maskable") && data[p] < 255) {
        const x = (p / 4) % info.width + 0.5 - info.width / 2;
        const y = Math.floor(p / 4 / info.width) + 0.5 - info.height / 2;
        assert.ok(Math.hypot(x, y) <= info.width * 0.4, `${file} preserves all ink in the maskable safe circle`);
      }
    }
    assert.ok(bluePixels > 0, `${file} retains royal blue wordmark ink`);
  }
  const jpg = await sharp(new URL("../../public/logo.jpg", import.meta.url).pathname).raw().toBuffer();
  assert.deepEqual([...jpg.subarray(0, 3)], [255, 255, 255], "the JPEG logo has a white canvas");
  const ico = readFileSync(new URL("../../public/favicon.ico", import.meta.url));
  const pixelOffset = ico.readUInt32LE(18) + 40;
  assert.deepEqual([...ico.subarray(pixelOffset, pixelOffset + 4)], [255, 255, 255, 255], "the favicon has a white canvas");
});

test("preserves every letter and diacritic of the approved complete wordmark", async () => {
  // Reference silhouettes: original white-on-blue vector generator, rasterized with current sharp.
  // Decoded ink masks ignore PNG encoding and retain the exact approved 72% / 65% fit.
  for (const [file, expected] of [
    ["icon-512.png", "581d7fd71f7eb6cb97f91da2a46ec5b335b19a3c26f814ec17289b1a303b2644"],
    ["icon-maskable-512.png", "9001b95c3e52273a8d883b742da0d160fc2ffb5636356982365d04e60b975ba6"],
  ]) {
    const { data, info } = await sharp(new URL(`../../public/${file}`, import.meta.url).pathname)
      .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const mask = Buffer.alloc(info.width * info.height);
    for (let p = 0; p < mask.length; p++) mask[p] = data[p * 4] < 146 ? 1 : 0;
    assert.equal(createHash("sha256").update(mask).digest("hex"), expected, `${file} retains the complete mark`);
  }
});

test("uses public icon assets without competing App Router icon files", () => {
  for (const file of ["favicon.ico", "icon.png", "apple-icon.png"]) {
    assert.equal(existsSync(new URL(`../app/${file}`, import.meta.url)), false, `${file} must not duplicate metadata icons`);
  }
});

test("uses Cairo for the OG proposition without calligraphic wordmark lettering", async () => {
  const artwork = readFileSync(new URL("../../public/og-image.png", import.meta.url));
  const proposition = await sharp(artwork)
    .extract({ left: 200, top: 400, width: 800, height: 160 })
    .raw()
    .toBuffer();

  // Reference: independently outlined Cairo Regular Arabic (Fontsource 5.3.0).
  // Hash decoded pixels, not PNG encoding, and exclude the KacstQurn wordmark.
  assert.equal(
    createHash("sha256").update(proposition).digest("hex"),
    "a297e4b463c769438cd45b7773abcc04b765b521c0be2870900ff9a3958a22e9",
    "the approved Arabic proposition must retain its Cairo letterforms",
  );
});
