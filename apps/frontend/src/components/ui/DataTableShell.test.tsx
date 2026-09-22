import test from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { DataTableShell } from "./DataTableShell";

test("renders an accessible, horizontally scrollable table region", () => {
  const html = renderToStaticMarkup(
    <DataTableShell label="قائمة الطلاب">
      <table><tbody><tr><td>أحمد</td></tr></tbody></table>
    </DataTableShell>
  );

  assert.match(html, /role="region"/);
  assert.match(html, /aria-label="قائمة الطلاب"/);
  assert.match(html, /tabindex="0"/);
  assert.match(html, /overflow-x-auto/);
  assert.match(html, /w-max/);
});
