import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
