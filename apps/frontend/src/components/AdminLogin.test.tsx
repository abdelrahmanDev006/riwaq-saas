import assert from "node:assert/strict";
import test from "node:test";
import { JSDOM, VirtualConsole } from "jsdom";
import { act } from "react";
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import api from "../lib/api";
import SuperAdminLayout from "../app/admin/layout";

type Post = (path: string, body: Record<string, string>) => Promise<{ data: Record<string, unknown> }>;
const session = { token: "verified-access", refreshToken: "verified-refresh", user: { id: "admin", role: "SUPER_ADMIN", name: "Admin" } };
async function flow(post: Post, run: (window: JSDOM["window"], reloads: () => number) => Promise<void>) {
  let reloadCount = 0;
  const console = new VirtualConsole(); console.on("jsdomError", e => { if (e.message.includes("navigation")) reloadCount++; else throw e; });
  const dom = new JSDOM('<div id="root"></div>', { url: "http://localhost/admin", pretendToBeVisual: true, virtualConsole: console });
  const values = { window: dom.window, self: dom.window, document: dom.window.document, localStorage: dom.window.localStorage, sessionStorage: dom.window.sessionStorage, navigator: dom.window.navigator, HTMLElement: dom.window.HTMLElement, IS_REACT_ACT_ENVIRONMENT: true };
  const previous = new Map(Object.keys(values).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  for (const [key, value] of Object.entries(values)) Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  const oldGet = api.get, oldPost = api.post;
  api.get = (async () => { throw { response: { status: 401 } }; }) as typeof api.get;
  api.post = post as typeof api.post;
  const { createRoot } = await import("react-dom/client");
  const root = createRoot(dom.window.document.getElementById("root")!);
  try {
    await act(async () => root.render(<PathnameContext.Provider value="/admin"><SuperAdminLayout><div id="admin-content">dashboard</div></SuperAdminLayout></PathnameContext.Provider>));
    await fill(dom.window, 'input[type="email"]', "admin@test.local");
    await fill(dom.window, 'input[autocomplete="current-password"]', "AdminPassword123!");
    await submit(dom.window);
    await run(dom.window, () => reloadCount);
  } finally {
    await act(async () => root.unmount()); dom.window.close(); api.get = oldGet; api.post = oldPost;
    for (const [key, value] of previous) { if (value) Object.defineProperty(globalThis, key, value); else Reflect.deleteProperty(globalThis, key); }
  }
}
async function fill(window: JSDOM["window"], selector: string, value: string) {
  const input = window.document.querySelector<HTMLInputElement>(selector); assert.ok(input, `input ${selector}`);
  const nativeSet = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")!.set!;
  await act(async () => { nativeSet.call(input, value); input.dispatchEvent(new window.Event("input", { bubbles: true })); });
}
async function submit(window: JSDOM["window"]) { const form = window.document.querySelector("form"); assert.ok(form); await act(async () => { form.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true })); }); }
const button = (window: JSDOM["window"], text: string) => Array.from(window.document.querySelectorAll("button")).find(b => b.textContent?.includes(text))!;
const emailGate = { requires2FA: true, method: "email", challengeToken: "email-challenge", emailMasked: "a***@test.local", cooldownSeconds: 0 };
for (const pin of ["739251", "Longer-PIN_987!"]) test(`admin PIN ${pin.length} characters submits only after manual confirmation`, async () => {
  const calls: Array<{ path: string; body: Record<string, string> }> = [];
  await flow(async (path, body) => { calls.push({ path, body }); return { data: path === "/admin/login" ? { requiresPin: true, challengeToken: "pin-challenge" } : session }; }, async (window, reloads) => {
    const input = window.document.querySelector<HTMLInputElement>('input[type="password"]')!;
    assert.equal(input.maxLength, 32);
    assert.ok(input.labels?.length);
    await fill(window, 'input[type="password"]', pin.slice(0, 6));
    assert.equal(calls.length, 1, "typing six characters must not submit a prefix");
    await fill(window, 'input[type="password"]', pin);
    assert.equal(calls.length, 1);
    assert.equal(window.localStorage.getItem("riwaq_user"), null);
    assert.equal(reloads(), 0);
    await submit(window);
    assert.deepEqual(calls[1], { path: "/admin/verify-pin", body: { challengeToken: "pin-challenge", pin } });
    assert.equal(JSON.parse(window.localStorage.getItem("riwaq_user")!).role, "SUPER_ADMIN");
  });
});
for (const code of ["184293", "ABCD-EFGH"]) test(`admin email challenge accepts ${code.includes("-") ? "backup" : "email"} code without an early session`, async () => {
  await flow(async (path, body) => {
    if (path === "/admin/login") return { data: emailGate };
    assert.equal(path, "/auth/2fa/verify"); assert.deepEqual(body, { challengeToken: "email-challenge", code }); return { data: session };
  }, async (window, reloads) => {
    assert.equal(window.localStorage.getItem("riwaq_user"), null);
    assert.equal(reloads(), 0);
    assert.match(window.document.body.textContent!, /a\*\*\*@test.local/);
    await fill(window, 'input[autocomplete="one-time-code"]', code);
    await submit(window);
    assert.equal(window.localStorage.getItem("riwaq_admin_token"), session.token);
    assert.equal(reloads(), 1);
  });
});
test("admin email resend uses replacement challenge; verification errors remain retryable and busy", async () => {
  let attempts = 0; let release!: () => void;
  await flow(async (path, body) => {
    if (path === "/admin/login") return { data: emailGate };
    if (path === "/auth/2fa/resend") return { data: { ...emailGate, challengeToken: "replacement", cooldownSeconds: 60 } };
    assert.equal(path, "/auth/2fa/verify"); assert.equal(body.challengeToken, "replacement"); attempts++;
    if (attempts === 1) throw { response: { data: { error: "كود غير صحيح" } } };
    await new Promise<void>(resolve => { release = resolve; }); return { data: session };
  }, async (window, reloads) => {
    await act(async () => button(window, "إعادة إرسال").click());
    assert.ok(button(window, "إعادة إرسال").disabled);
    await fill(window, 'input[autocomplete="one-time-code"]', "184293");
    await submit(window);
    assert.match(window.document.querySelector('[role="alert"]')!.textContent!, /كود غير صحيح/);
    assert.equal(window.localStorage.getItem("riwaq_user"), null); assert.equal(reloads(), 0);
    await submit(window);
    assert.ok(window.document.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled);
    await act(async () => release());
    assert.equal(window.localStorage.getItem("riwaq_admin_token"), session.token);
  });
});
test("new backup codes are shown for saving before leaving the verified email flow", async () => {
  await flow(async path => ({ data: path === "/admin/login" ? emailGate : { ...session, backupCodes: ["ABCD-EFGH", "JKLM-NPQR"] } }), async (window, reloads) => {
    await fill(window, 'input[autocomplete="one-time-code"]', "184293"); await submit(window);
    assert.match(window.document.body.textContent!, /ABCD-EFGH/); assert.equal(reloads(), 0);
    await act(async () => button(window, "لقد حفظتها").click()); assert.equal(reloads(), 1);
  });
});

test('invalid PIN remains retryable through the real API interceptor', async () => {
  const { AxiosError } = await import('axios');
  const { clearLocalSession, setCsrfToken } = await import('../lib/api');
  const adapter=api.defaults.adapter, base=api.defaults.baseURL;
  api.defaults.baseURL='http://127.0.0.1:4999/api/v1';
  const requests: string[]=[];
  let pinAttempts=0;
  api.defaults.adapter=async config=>{
    requests.push(config.url!);
    if(config.url==='/admin/login') return {data:{requiresPin:true,challengeToken:'pin-challenge'},status:200,statusText:'OK',headers:{},config};
    if(config.url==='/admin/verify-pin') {
      pinAttempts++;
      if(pinAttempts>1) return {data:session,status:200,statusText:'OK',headers:{},config};
    }
    throw new AxiosError('Unauthorized',undefined,config,undefined,{data:{error:'رمز غير صحيح'},status:401,statusText:'Unauthorized',headers:{},config});
  };
  const realPost=api.post.bind(api);
  try {
    await flow(async (path,body)=>{
      setCsrfToken('pin-csrf',api.defaults.baseURL);
      return realPost(path,body);
    },async (window,reloads)=>{
      await fill(window,'input[type="password"]','000000');await submit(window);
      assert.match(window.document.querySelector('[role="alert"]')!.textContent!,/رمز غير صحيح/);
      assert.ok(window.document.querySelector('input[type="password"]'),'PIN field remains visible');
      assert.equal(reloads(),0);
      await fill(window,'input[type="password"]','739251');await submit(window);
      assert.equal(window.localStorage.getItem('riwaq_admin_token'),session.token);
      assert.equal(reloads(),1);
      assert.deepEqual(requests,['/admin/login','/admin/verify-pin','/admin/verify-pin']);
      clearLocalSession(true);
    });
  } finally {api.defaults.adapter=adapter;api.defaults.baseURL=base;}
});
