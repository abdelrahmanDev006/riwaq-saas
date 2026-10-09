import assert from "node:assert/strict";
import test from "node:test";
import { JSDOM } from "jsdom";
import { act, type ReactNode } from "react";
import Modal from "./Modal";
import PaginationBar from "../PaginationBar";

async function withDom(run: (dom: JSDOM) => Promise<void>) {
  const dom = new JSDOM('<!doctype html><html><body><button id="trigger">Open</button><div id="root"></div></body></html>', { pretendToBeVisual: true });
  const globals = {
    window: dom.window,
    document: dom.window.document,
    navigator: dom.window.navigator,
    HTMLElement: dom.window.HTMLElement,
    IS_REACT_ACT_ENVIRONMENT: true,
  };
  const previous = new Map(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  for (const [key, value] of Object.entries(globals)) Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  // jsdom has no layout engine. Supply only layout rectangles; real DOM attributes,
  // computed styles, focus, effects and keyboard listeners remain under test.
  Object.defineProperty(dom.window.HTMLElement.prototype, "getClientRects", { value() {
    return this.hasAttribute("data-no-layout") ? [] : [new dom.window.DOMRect(0, 0, 44, 44)];
  } });
  try { await run(dom); } finally {
    dom.window.close();
    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
}

const excludedControls: [string, ReactNode][] = [
  ["hidden input", <input type="hidden" />],
  ["hidden control", <button hidden>Hidden</button>],
  ["hidden ancestor", <div hidden><input /></div>],
  ["negative tabindex input", <input tabIndex={-1} />],
  ["negative tabindex button", <button tabIndex={-1}>Skip</button>],
  ["disabled button", <button disabled>Disabled</button>],
  ["disabled fieldset", <fieldset disabled><input /></fieldset>],
  ["aria-hidden control", <button aria-hidden="true">Hidden</button>],
  ["aria-hidden ancestor", <div aria-hidden="true"><input /></div>],
  ["inert ancestor", <div inert><input /></div>],
  ["display none", <div style={{ display: "none" }}><input /></div>],
  ["invisible control", <button style={{ visibility: "hidden" }}>Invisible</button>],
  ["transparent ancestor", <div style={{ opacity: 0 }}><input /></div>],
  ["no layout rectangle", <button data-no-layout>Collapsed</button>],
];

for (const [name, excluded] of excludedControls) {
  test(`modal wraps both Tab directions past ${name} and restores focus`, async () => {
    await withDom(async ({ window }) => {
      const { createRoot } = await import("react-dom/client");
      const root = createRoot(window.document.getElementById("root")!);
      const trigger = window.document.getElementById("trigger")!;
      trigger.focus();
      try {
        await act(async () => root.render(<Modal open onClose={() => {}} title="Dialog"><button id="last">Last</button>{excluded}</Modal>));
        await act(async () => { await new Promise<void>(resolve => window.requestAnimationFrame(() => resolve())); });
        const close = window.document.querySelector<HTMLButtonElement>('[aria-label="إغلاق"]')!;
        const last = window.document.getElementById("last")!;
        assert.ok(window.document.activeElement === close, "focus starts on close");

        const reverse = new window.KeyboardEvent("keydown", { key: "Tab", shiftKey: true, bubbles: true, cancelable: true });
        close.dispatchEvent(reverse);
        assert.equal(reverse.defaultPrevented, true);
        assert.ok(window.document.activeElement === last, "reverse Tab must reach the last visible enabled control");

        const forward = new window.KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
        last.dispatchEvent(forward);
        assert.equal(forward.defaultPrevented, true);
        assert.ok(window.document.activeElement === close, "forward Tab must wrap to the close button");

        await act(async () => root.render(<Modal open={false} onClose={() => {}}><span /></Modal>));
        assert.ok(window.document.activeElement === trigger, "focus returns to trigger on close");
      } finally { await act(async () => root.unmount()); }
    });
  });
}

test("modal recovers focus from a non-tabbable dialog target and cleans up on unmount", async () => {
  await withDom(async ({ window }) => {
    const { createRoot } = await import("react-dom/client");
    const root = createRoot(window.document.getElementById("root")!);
    const trigger = window.document.getElementById("trigger")!;
    trigger.focus();
    let closes = 0;
    await act(async () => root.render(<Modal open onClose={() => { closes++; }} title="Dialog"><button id="last">Last</button></Modal>));
    const dialog = window.document.querySelector<HTMLElement>('[role="dialog"]')!;
    dialog.focus();
    dialog.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Tab", shiftKey: true, bubbles: true, cancelable: true }));
    assert.equal(window.document.activeElement?.id, "last");
    window.document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    assert.equal(closes, 1);
    await act(async () => root.unmount());
    assert.ok(window.document.activeElement === trigger, "focus returns to trigger on unmount");
    window.document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    assert.equal(closes, 1);
  });
});

test("pagination preserves onPageChange for previous, numbered, and next controls", async () => {
  await withDom(async ({ window }) => {
    const { createRoot } = await import("react-dom/client");
    const root = createRoot(window.document.getElementById("root")!);
    const pages: number[] = [];
    try {
      await act(async () => root.render(<PaginationBar meta={{ page: 10, limit: 10, total: 200 }} onPageChange={page => pages.push(page)} />));
      const buttons = window.document.querySelectorAll<HTMLButtonElement>("nav button");
      buttons[0].click();
      window.document.querySelector<HTMLButtonElement>('[aria-label="الصفحة 20"]')!.click();
      buttons[buttons.length - 1].click();
      assert.deepEqual(pages, [9, 20, 11]);
    } finally { await act(async () => root.unmount()); }
  });
});
