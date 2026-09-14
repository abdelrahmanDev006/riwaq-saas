import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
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
