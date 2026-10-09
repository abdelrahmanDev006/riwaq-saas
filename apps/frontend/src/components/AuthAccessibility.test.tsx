import assert from "node:assert/strict";
import test from "node:test";
import { JSDOM } from "jsdom";
import { renderToStaticMarkup } from "react-dom/server";
import AuthForm from "./AuthForm";
import PageHeader from "./ui/PageHeader";
for (const mode of ["LOGIN", "REGISTER"] as const) {
  test(`auth ${mode} fields have associated labels and autocomplete`, () => {
    const dom = new JSDOM(renderToStaticMarkup(<AuthForm mode={mode} isTenantDomain={false} />));
    for (const input of dom.window.document.querySelectorAll("input")) {
      assert.ok(input.id, "stable field id"); assert.ok(input.labels?.length, "programmatic label");
      assert.ok(input.autocomplete, "password manager autocomplete");
    }
    dom.window.close();
  });
}
test("PageHeader supports a block description without browser repairing invalid p nesting", () => {
  const dom = new JSDOM(renderToStaticMarkup(<PageHeader title="عنوان" description={<div id="description">وصف</div>} />));
  assert.equal(dom.window.document.querySelector("#description")?.parentElement?.tagName, "DIV");
  assert.equal(dom.window.document.querySelectorAll("p").length, 0);
  dom.window.close();
});
test("auth error is announced and associated with the login fields", async () => {
  const { withRenderedDom } = await import("./test-utils/dom");
  await withRenderedDom(() => <AuthForm mode="LOGIN" isTenantDomain={false} />, async window => {
    const alert = window.document.querySelector('[role="alert"]');
    assert.ok(alert?.id, "announced error must have an association target");
    for (const input of window.document.querySelectorAll("input")) {
      assert.equal(input.getAttribute("aria-describedby"), alert.id);
      assert.equal(input.getAttribute("aria-invalid"), "true");
    }
  }, "http://academy.localhost/login?error=google_denied");
});
