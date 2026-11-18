import test from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { MarketingHeader } from "./MarketingHeader";

test("renders public marketing header with semantic navigation and accessible controls", () => {
  const html = renderToStaticMarkup(
    <MarketingHeader
      currentUser={null}
      mobileOpen={false}
      userDropdownOpen={false}
      onToggleMobile={() => {}}
      onToggleUser={() => {}}
      onLogout={() => {}}
    />
  );
  assert.match(html, /riwaq-wordmark/);
  assert.match(html, /<nav[^>]*aria-label="التنقل الرئيسي"/);
  assert.match(html, /href="\/login"/);
  assert.match(html, /href="\/register"/);
  assert.match(html, /aria-expanded="false"/);
  assert.doesNotMatch(html, /glass-card|backdrop-blur/);
});
