import test from "node:test";
import assert from "node:assert/strict";
import { act } from "react";
import api from "../lib/api";
import { withRenderedDom } from "./test-utils/dom";
import AdminTeamPanel from "./admin/AdminTeamPanel";

test("team invitations default to least privileged support and expose link only after successful creation", async () => {
  const oldGet = api.get, oldPost = api.post;
  const calls: unknown[] = [];
  api.get = (async () => ({ data: { members: [] } })) as typeof api.get;
  api.post = (async (path: string, body: unknown) => { calls.push({ path, body }); return { data: { invitationUrl: "https://riwaq.test/admin-invite#token=private", expiresAt: new Date().toISOString() } }; }) as typeof api.post;
  try {
    await withRenderedDom(() => <AdminTeamPanel />, async window => {
      assert.equal(window.document.querySelector<HTMLSelectElement>("select")!.value, "SUPPORT");
      assert.equal(window.document.querySelector("[data-invitation]"), null);
      for (const [id, value] of [["team-email", "support@test.local"], ["team-first", "Ahmed"], ["team-last", "Ali"]]) {
        const input = window.document.getElementById(id) as HTMLInputElement;
        assert.ok(input.labels?.length);
        await act(async () => { Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")!.set!.call(input, value); input.dispatchEvent(new window.Event("input", { bubbles: true })); });
      }
      await act(async () => window.document.querySelector("form")!.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true })));
      assert.deepEqual(calls, [{ path: "/admin/team/invitations", body: { email: "support@test.local", firstName: "Ahmed", lastName: "Ali", platformAdminRole: "SUPPORT" } }]);
      assert.match(window.document.querySelector<HTMLInputElement>('[aria-label="رابط الدعوة"]')!.value, /private/);
    });
  } finally { api.get = oldGet; api.post = oldPost; }
});

test("team server denial produces accessible error and cannot fabricate an invitation", async () => {
  const oldGet = api.get;
  api.get = (async () => { throw { response: { data: { error: "غير مسموح" }, status: 403 } }; }) as typeof api.get;
  try { await withRenderedDom(() => <AdminTeamPanel />, async window => {
    assert.match(window.document.querySelector('[role="alert"]')!.textContent!, /غير مسموح/);
    assert.equal(window.document.querySelector("[data-invitation]"), null);
  }); } finally { api.get = oldGet; }
});

for (const outcome of ["cancel", "success", "denied"]) test(`removing team member ${outcome} respects confirmation and server response`, async () => {
 const oldGet=api.get,oldDelete=api.delete; const deleted:string[]=[];let removed=false;
 api.get=(async()=>({data:{members:removed?[]:[{id:"member",email:"member@test.local",firstName:"Team",lastName:"Member",platformAdminRole:"SUPPORT",isSuspended:false,adminPasskeysEnabled:true}]}})) as typeof api.get;
 api.delete=(async path=>{deleted.push(String(path));if(outcome==="denied")throw {response:{data:{error:"لا يمكن حذف آخر مالك"}}};removed=true;return {data:{}};}) as typeof api.delete;
 try {await withRenderedDom(()=> <AdminTeamPanel/>,async window=>{
 let confirmation="";window.confirm=message=>{confirmation=message || "";return outcome!=="cancel";};
 const button=Array.from(window.document.querySelectorAll("button")).find(b=>b.textContent==="إزالة من الفريق");assert.ok(button);
 await act(async()=>button.click());assert.match(confirmation,/member@test.local/);
 assert.deepEqual(deleted,outcome==="cancel"?[]:["/admin/team/member"]);
 assert.equal(window.document.body.textContent!.includes("member@test.local"),outcome!=="success");
 if(outcome==="denied")assert.match(window.document.querySelector('[role="alert"]')!.textContent!,/آخر مالك/);
 });}finally{api.get=oldGet;api.delete=oldDelete;}
});
test('legacy member role controls remain disabled until passkey enrollment',async()=>{
 const oldGet=api.get;api.get=(async()=>({data:{members:[{id:'legacy',email:'legacy@example.test',firstName:'Owner',lastName:'Test',platformAdminRole:null,adminPasskeysEnabled:false,isSuspended:false}]}})) as typeof api.get;
 try{await withRenderedDom(()=><AdminTeamPanel/>,async w=>assert.ok(w.document.querySelector<HTMLSelectElement>('[aria-label="صلاحية legacy@example.test"]')!.disabled));}finally{api.get=oldGet;}
});
