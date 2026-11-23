import assert from "node:assert/strict";
import test from "node:test";

// Read-only checks against a running deployment; creates no accounts or sessions.
const origin = process.env.RIWAQ_ADMIN_TEST_ORIGIN || "https://admin.riwaq-academy.org";
const rootOrigin = process.env.RIWAQ_ROOT_TEST_ORIGIN || "https://riwaq-academy.org";
const request = (path) => fetch(new URL(path, origin), {
  redirect: "manual",
  signal: AbortSignal.timeout(15000),
});

for (const path of ["/", "/login", "/register", "/pricing", "/dashboard", "/some-academy", "/admin-other", "/login.js", "/admin/login"]) {
  test(`admin host redirects public path ${path} to administration`, async () => {
    const response = await request(path);
    assert.equal(response.status, 302);
    assert.equal(new URL(response.headers.get("location"), origin).pathname, "/admin");
    assert.match(response.headers.get("x-robots-tag") || "", /noindex/);
    await response.body?.cancel();
  });
}

for (const path of ["/admin", "/admin/tenants", "/admin/settings"]) {
  test(`admin route ${path} remains available`, async () => {
    const response = await request(path);
    assert.equal(response.status, 200);
    assert.match(response.headers.get("x-robots-tag") || "", /noindex/);
    assert.doesNotMatch(await response.text(), /تسجيل الدخول بجوجل/);
  });
}

for (const [path, type] of [["/brand/riwaq-wordmark.svg", /image\/svg/], ["/favicon.ico", /image\//], ["/sw.js", /javascript/]]) {
  test(`admin asset ${path} remains available`, async () => {
    const response = await request(path);
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type") || "", type);
    await response.body?.cancel();
  });
}

test("admin JavaScript bundle remains available", async () => {
  const page = await (await request("/admin")).text();
  const src = page.match(/<script[^>]+src="([^" ]*\/_next\/[^" ]+\.js[^" ]*)"/);
  assert.ok(src, "admin HTML includes a Next.js bundle");
  const response = await request(src[1].replaceAll("&amp;", "&"));
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") || "", /javascript/);
  await response.body?.cancel();
});

test("admin host forbids crawling", async () => {
  const response = await request("/robots.txt");
  assert.equal(response.status, 200);
  assert.match(await response.text(), /Disallow:\s*\//);
});

test("admin host exposes no public sitemap", async () => {
  const response = await request("/sitemap.xml");
  assert.equal(response.status, 404);
  await response.body?.cancel();
});

test("main site still serves public login", async () => {
  const response = await fetch(new URL("/login", rootOrigin), { signal: AbortSignal.timeout(15000) });
  assert.equal(response.status, 200);
  assert.match(await response.text(), /تسجيل الدخول بجوجل/);
});
