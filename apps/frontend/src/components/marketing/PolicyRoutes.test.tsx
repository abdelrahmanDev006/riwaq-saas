import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import { NextRequest } from "next/server";
import middleware from "../../middleware";

for (const path of ["terms", "privacy", "refund"]) {
  test(`root /${path} is a policy path rather than a fake academy redirect`, () => {
    for (const host of ["localhost:3000", "riwaq-academy.org", "www.riwaq-academy.org"]) {
      const response = middleware(new NextRequest(`http://${host}/${path}`, { headers: { host } }));
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("location"), null);
      assert.equal(response.headers.get("x-middleware-rewrite"), null);
    }
  });
  test(`tenant /${path} rewrites to a renderable Arabic versioned policy`, async () => {
    for (const host of ["academy.localhost:3000", "academy.riwaq-academy.org"]) {
      const response = middleware(new NextRequest(`http://${host}/${path}?from=checkout`, { headers: { host } }));
      assert.equal(new URL(response.headers.get("x-middleware-rewrite")!).pathname, `/academy/${path}`);
      assert.equal(new URL(response.headers.get("x-middleware-rewrite")!).search, "?from=checkout");
    }
    for (const route of [path, `[tenant]/${path}`]) {
      const page = await import(`../../app/${route}/page`).catch(() => null);
      assert.ok(page?.default, `a real page must exist for ${route}`);
      const dom = new JSDOM(renderToStaticMarkup(page.default()));
      assert.ok(dom.window.document.querySelector('main[dir="rtl"] h1'));
      assert.match(dom.window.document.body.textContent!, /الإصدار/);
      assert.ok(dom.window.document.querySelector('time[datetime="2026-10-08"]'));
      for (const linked of ["terms", "privacy", "refund"]) assert.ok(dom.window.document.querySelector(`a[href="/${linked}"]`));
      const rendered = dom.window.document.body.textContent!;
      if (path === "terms") {
        assert.match(rendered, /7 أيام/); assert.match(rendered, /ULTRA/); assert.match(rendered, /20 دورة/); assert.match(rendered, /1000 طالب/);
        assert.match(rendered, /3 أيام/); assert.match(rendered, /التسجيلات الجديدة والمشتريات/); assert.match(rendered, /المحتوى المشترى/);
      }
      if (path === "privacy") { assert.match(rendered, /إيصالات/); assert.match(rendered, /كلمة المرور/); assert.match(rendered, /ملفات تعريف الارتباط/); }
      if (path === "refund") { assert.match(rendered, /مراجعة/); assert.match(rendered, /تحويل الأموال/); assert.match(rendered, /لا تعني/); }
      dom.window.close();
    }
  });
}
