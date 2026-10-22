import assert from "node:assert/strict";
import test from "node:test";
import { act } from "react";
import type { JSDOM } from "jsdom";
import api from "../lib/api";
import { withRenderedDom } from "./test-utils/dom";
import AdminRecovery from "./admin/AdminRecovery";
import AdminInvitation from "./admin/AdminInvitation";
import AdminSecurityPanel from "./admin/AdminSecurityPanel";
import { browserCeremonies } from "../lib/adminPasskeys";

async function fill(w: JSDOM["window"], name: string, value: string) {
  const input = w.document.querySelector<HTMLInputElement>(
    `input[name="${name}"]`,
  )!;
  const setter = Object.getOwnPropertyDescriptor(
    w.HTMLInputElement.prototype,
    "value",
  )!.set!;
  await act(async () => {
    setter.call(input, value);
    input.dispatchEvent(new w.Event("input", { bubbles: true }));
  });
}
test("recovery starts on submit, displays codes only in memory and clears after acknowledgment", async () => {
  const post = api.post,
    register = browserCeremonies.register;
  let ceremonies = 0;
  api.post = (async (path: string) => ({
    data: path.endsWith("/options")
      ? { challengeId: "c", options: {} }
      : { recoveryCodes: ["SAVE-ONCE"] },
  })) as typeof api.post;
  browserCeremonies.register = (async () => {
    ceremonies++;
    return {
      id: "credential",
      rawId: "credential",
      response: { clientDataJSON: "data", attestationObject: "data" },
      clientExtensionResults: {},
      type: "public-key" as const,
    };
  }) as typeof register;
  try {
    await withRenderedDom(
      () => <AdminRecovery />,
      async (w) => {
        assert.equal(ceremonies, 0);
        await fill(w, "email", "admin@example.com");
        await fill(w, "password", "password123!");
        await fill(w, "code", "old-code");
        await act(async () =>
          w.document
            .querySelector("form")!
            .dispatchEvent(
              new w.Event("submit", { bubbles: true, cancelable: true }),
            ),
        );
        assert.equal(ceremonies, 1);
        assert.match(w.document.body.textContent!, /SAVE-ONCE/);
        assert.equal(w.localStorage.length, 0);
        await act(async () =>
          Array.from(w.document.querySelectorAll("button"))
            .find((b) => b.textContent?.includes("لقد حفظتها"))!
            .click(),
        );
        assert.doesNotMatch(w.document.body.textContent!, /SAVE-ONCE/);
        assert.match(w.document.body.textContent!, /تسجيل الدخول/);
      },
    );
  } finally {
    api.post = post;
    browserCeremonies.register = register;
  }
});
test("invitation token is read from fragment and invalid invitations cannot register", async () => {
  const post = api.post,
    register = browserCeremonies.register;
  let requested = "";
  let ceremonies = 0;
  api.post = (async (path: string, body: {token:string}) => {
    requested = path;
    assert.equal(body.token,"private-token");
    throw { response: { data: { error: "الدعوة منتهية" } } };
  }) as typeof api.post;
  browserCeremonies.register = (async () => {
    ceremonies++;
    return {
      id: "credential",
      rawId: "credential",
      response: { clientDataJSON: "data", attestationObject: "data" },
      clientExtensionResults: {},
      type: "public-key" as const,
    };
  }) as typeof register;
  try {
    await withRenderedDom(
      () => <AdminInvitation />,
      async (w) => {
        assert.equal(requested, "/admin/invitations/preview");
        assert.equal(w.location.hash, "");
        assert.equal(ceremonies, 0);
        assert.match(
          w.document.querySelector('[role="alert"]')!.textContent!,
          /الدعوة منتهية/,
        );
        assert.equal(w.document.querySelector("form"), null);
      },
      "http://localhost/admin-invite#private-token",
    );
  } finally {
    api.post = post;
    browserCeremonies.register = register;
  }
});
test("security shows server passkeys and sessions; last passkey cannot be removed", async () => {
  const get = api.get;
  api.get = (async (path: string) => ({
    data: path.endsWith("/sessions")
      ? {
          sessions: [
            { id: "s", createdAt: "2026-10-09", expiresAt: "2026-10-10" },
          ],
        }
      : {
          passkeys: [
            { id: "k", name: "مفتاح المكتب", createdAt: "2026-10-09" },
          ],
          enabled: true,
          recoveryCodesRemaining: 10,
        },
  })) as typeof api.get;
  try {
    await withRenderedDom(
      () => <AdminSecurityPanel />,
      async (w) => {
        assert.match(w.document.body.textContent!, /مفتاح المكتب/);
        const remove = Array.from(w.document.querySelectorAll("button")).find(
          (b) => b.textContent?.includes("حذف المفتاح"),
        )!;
        assert.ok(remove.disabled);
        assert.match(w.document.body.textContent!, /2026/);
      },
    );
  } finally {
    api.get = get;
  }
});

test("recovery ceremony cancellation is retryable and exposes no codes or session", async () => {
  const post = api.post,
    register = browserCeremonies.register;
  api.post = (async () => ({
    data: { challengeId: "c", options: {} },
  })) as typeof api.post;
  browserCeremonies.register = (async () => {
    throw new DOMException("cancelled", "NotAllowedError");
  }) as typeof register;
  try {
    await withRenderedDom(
      () => <AdminRecovery />,
      async (w) => {
        await fill(w, "email", "admin@example.com");
        await fill(w, "password", "password123!");
        await fill(w, "code", "old-code");
        await act(async () =>
          w.document
            .querySelector("form")!
            .dispatchEvent(
              new w.Event("submit", { bubbles: true, cancelable: true }),
            ),
        );
        assert.match(
          w.document.querySelector('[role="alert"]')!.textContent!,
          /إلغاء/,
        );
        assert.equal(w.localStorage.length, 0);
        assert.equal(
          w.document.querySelector<HTMLButtonElement>('button[type="submit"]')!
            .disabled,
          false,
        );
      },
    );
  } finally {
    api.post = post;
    browserCeremonies.register = register;
  }
});
test("invitation accepts a key after submit, saves recovery codes before offering login", async () => {
  const get = api.get,
    post = api.post,
    register = browserCeremonies.register;
  let ceremonies = 0;
  api.get = (async () => ({
    data: { email: "member@example.com" },
  })) as typeof api.get;
  api.post = (async (path: string) => ({
    data: path.endsWith("/preview") ? {email:"member@example.com"} : path.endsWith("/options")
      ? { challengeId: "c", options: {} }
      : { message: "activated", recoveryCodes: ["INVITE-CODE"] },
  })) as typeof api.post;
  browserCeremonies.register = (async () => {
    ceremonies++;
    return {
      id: "credential",
      rawId: "credential",
      response: { clientDataJSON: "data", attestationObject: "data" },
      clientExtensionResults: {},
      type: "public-key" as const,
    };
  }) as typeof register;
  try {
    await withRenderedDom(
      () => <AdminInvitation />,
      async (w) => {
        assert.equal(ceremonies, 0);
        assert.match(w.document.body.textContent!, /member@example.com/);
        await fill(w, "password", "newPassword123!");
        await act(async () =>
          w.document
            .querySelector("form")!
            .dispatchEvent(
              new w.Event("submit", { bubbles: true, cancelable: true }),
            ),
        );
        assert.equal(ceremonies, 1);
        assert.match(w.document.body.textContent!, /INVITE-CODE/);
        assert.equal(w.document.querySelector('a[href="/admin"]'), null);
        assert.equal(w.localStorage.length, 0);
        await act(async () =>
          Array.from(w.document.querySelectorAll("button"))
            .find((b) => b.textContent?.includes("لقد حفظتها"))!
            .click(),
        );
        assert.ok(w.document.querySelector('a[href="/admin"]'));
        assert.doesNotMatch(w.document.body.textContent!, /INVITE-CODE/);
      },
      "http://localhost/admin-invite#token=private-token",
    );
  } finally {
    api.get = get;
    api.post = post;
    browserCeremonies.register = register;
  }
});
test("initial enrollment keeps recovery codes visible after server invalidates session", async () => {
  const get = api.get,
    post = api.post,
    register = browserCeremonies.register;
  let reads = 0;
  api.get = (async (path: string) => {
    reads++;
    return {
      data: path.endsWith("/sessions")
        ? { sessions: [] }
        : { enabled: false, passkeys: [], recoveryCodesRemaining: 0 },
    };
  }) as typeof api.get;
  api.post = (async (path: string) => ({
    data: path.endsWith("/options")
      ? { challengeId: "c", options: {} }
      : { recoveryCodes: ["ENROLL-CODE"], requiresLogin: true },
  })) as typeof api.post;
  browserCeremonies.register = (async () => ({
    id: "credential",
    rawId: "credential",
    response: { clientDataJSON: "data", attestationObject: "data" },
    clientExtensionResults: {},
    type: "public-key" as const,
  })) as typeof register;
  try {
    await withRenderedDom(
      () => <AdminSecurityPanel />,
      async (w) => {
        w.localStorage.setItem("riwaq_admin_token", "old-token");
        await fill(w, "password", "password123!");
        await fill(w, "name", "My key");
        await act(async () =>
          w.document
            .querySelector("form")!
            .dispatchEvent(
              new w.Event("submit", { bubbles: true, cancelable: true }),
            ),
        );
        assert.equal(reads, 2);
        assert.equal(w.localStorage.getItem("riwaq_admin_token"), null);
        assert.match(w.document.body.textContent!, /ENROLL-CODE/);
        await act(async () =>
          Array.from(w.document.querySelectorAll("button"))
            .find((b) => b.textContent?.includes("لقد حفظتها"))!
            .click(),
        );
        assert.ok(w.document.querySelector('a[href="/admin"]'));
        assert.doesNotMatch(w.document.body.textContent!, /ENROLL-CODE/);
      },
    );
  } finally {
    api.get = get;
    api.post = post;
    browserCeremonies.register = register;
  }
});
test('removing a compromised passkey clears the revoked session and offers a fresh login',async()=>{
 const get=api.get,remove=api.delete;let reads=0;
 api.get=(async(path:string)=>{reads++;return {data:path.endsWith('/sessions')?{sessions:[]}:{enabled:true,passkeys:[{id:'first',name:'First',createdAt:'2026-10-09'},{id:'second',name:'Second',createdAt:'2026-10-09'}],recoveryCodesRemaining:10}};}) as typeof api.get;
 api.delete=(async()=>({data:{requiresLogin:true}})) as typeof api.delete;
 try{await withRenderedDom(()=> <AdminSecurityPanel/>,async w=>{
 w.localStorage.setItem('riwaq_admin_token','old');await act(async()=>Array.from(w.document.querySelectorAll('button')).find(b=>b.textContent?.includes('حذف المفتاح'))!.click());
 assert.equal(reads,2);assert.equal(w.localStorage.getItem('riwaq_admin_token'),null);assert.ok(w.document.querySelector('a[href="/admin"]'));
 });}finally{api.get=get;api.delete=remove;}
});
test('password change submits both passwords and exits the invalidated session',async()=>{
 const get=api.get,post=api.post;let reads=0;
 api.get=(async(path:string)=>{reads++;return {data:path.endsWith('/sessions')?{sessions:[]}:{enabled:true,passkeys:[],recoveryCodesRemaining:10}};}) as typeof api.get;
 api.post=(async(path:string,body:unknown)=>{assert.equal(path,'/admin/security/password');assert.deepEqual(body,{currentPassword:'currentPassword123!',newPassword:'replacementPassword123!'});return {data:{requiresLogin:true}};}) as typeof api.post;
 try{await withRenderedDom(()=> <AdminSecurityPanel/>,async w=>{
 await fill(w,'currentPassword','currentPassword123!');await fill(w,'newPassword','replacementPassword123!');await fill(w,'confirmPassword','replacementPassword123!');
 await act(async()=>w.document.querySelector('input[name="currentPassword"]')!.closest('form')!.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true})));
 assert.equal(reads,2);assert.ok(w.document.querySelector('a[href="/admin"]'));
 });}finally{api.get=get;api.post=post;}
});
test('recovery code rotation shows codes before sign-in and never reloads a revoked session',async()=>{
 const oldGet=api.get,oldPost=api.post;let gets=0;
 api.get=(async path=>{gets++;return {data:path.endsWith('/sessions')?{sessions:[]}:{enabled:true,passkeys:[{id:'key',name:'Device',createdAt:'2026-10-09'}],recoveryCodesRemaining:9}};}) as typeof api.get;
 api.post=(async()=>({data:{recoveryCodes:['REPLACEMENT-ONCE'],requiresLogin:true}})) as typeof api.post;
 try{await withRenderedDom(()=><AdminSecurityPanel/>,async w=>{
  const before=gets;await act(async()=>Array.from(w.document.querySelectorAll('button')).find(b=>b.textContent?.includes('إنشاء رموز جديدة'))!.click());
  assert.equal(gets,before,'no authenticated request after revocation');assert.match(w.document.body.textContent!,/REPLACEMENT-ONCE/);
  await act(async()=>Array.from(w.document.querySelectorAll('button')).find(b=>b.textContent?.includes('لقد حفظتها'))!.click());
  assert.match(w.document.body.textContent!,/تسجيل الدخول من جديد/);assert.doesNotMatch(w.document.body.textContent!,/REPLACEMENT-ONCE/);
 });}finally{api.get=oldGet;api.post=oldPost;}
});


test('password account does not present optional device setup as mandatory', async()=>{
 const get=api.get;
 api.get=(async(path:string)=>({data:path.endsWith('/sessions')?{sessions:[]}:{enabled:false,passkeys:[],recoveryCodesRemaining:0}})) as typeof api.get;
 try{await withRenderedDom(()=><AdminSecurityPanel/>,async w=>{
  const setup=Array.from(w.document.querySelectorAll('details')).find(d=>d.querySelector('input[name="name"]'));
  assert.ok(setup);assert.equal(setup.open,false);assert.match(setup.querySelector('summary')!.textContent!,/اختياري/);
  assert.match(w.document.body.textContent!,/بصمة|الوجه/);
  assert.match(w.document.body.textContent!,/لا توجد جلسات/);
 });}finally{api.get=get;}
});
