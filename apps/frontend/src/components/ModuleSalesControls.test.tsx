import test from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import ModuleSalesControls from "./ModuleSalesControls";

test("module sales control exposes a unit price only when sale is enabled", () => {
  const locked = renderToStaticMarkup(<ModuleSalesControls isIndependentlyPurchasable={false} price={null} onChange={() => {}} />);
  assert.match(locked, /إتاحة شراء الوحدة كاملة/);
  assert.doesNotMatch(locked, /سعر الوحدة بالجنيه/);

  const purchasable = renderToStaticMarkup(<ModuleSalesControls isIndependentlyPurchasable price={75} onChange={() => {}} />);
  assert.match(purchasable, /سعر الوحدة بالجنيه/);
  assert.match(purchasable, /value="75"/);
});
