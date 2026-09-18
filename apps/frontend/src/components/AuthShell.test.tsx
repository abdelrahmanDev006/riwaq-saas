import test from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import AuthShell from "./AuthShell";

test("auth shell contains one H1, brand home link, and no bg-grid or glass-panel", () => {
  const html = renderToStaticMarkup(
    <AuthShell title="تسجيل الدخول" subtitle="أدخل بيانات حسابك">
      <form>
        <label htmlFor="email">البريد الإلكتروني</label>
        <input id="email" type="email" name="email" autoComplete="email" />
      </form>
    </AuthShell>
  );

  const h1Matches = html.match(/<h1[^>]*>/g);
  assert.equal(h1Matches?.length, 1);
  assert.match(html, /riwaq-wordmark/);
  assert.match(html, /autoComplete="email"/);
  assert.doesNotMatch(html, /glass-panel/);
  assert.doesNotMatch(html, /bg-grid/);
  assert.doesNotMatch(html, /animate-float/);
});
