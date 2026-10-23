import test from "node:test";
import assert from "node:assert/strict";
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import api from "../lib/api";
import Layout from "../app/admin/layout";
import { withRenderedDom } from "./test-utils/dom";
for (const role of ["SUPPORT", "FINANCE", "ACADEMY", "OWNER"]) test(`admin ${role} navigation reflects server permissions`, async () => {
 const get = api.get;
 api.get = (async path => ({data: path === "/auth/me" ? {user: {id:"admin",role:"SUPER_ADMIN",platformAdminRole:role,adminPasskeysEnabled:true}} : {metrics:{}}})) as typeof api.get;
 try { await withRenderedDom(() => <PathnameContext.Provider value="/admin/security"><Layout><span>security</span></Layout></PathnameContext.Provider>, async window => {
 const hrefs = Array.from(window.document.querySelectorAll("nav a")).map(a=>a.getAttribute("href"));
 assert.ok(hrefs.includes("/admin/security"));
 assert.equal(hrefs.includes("/admin/team"),role==="OWNER");
 assert.equal(hrefs.includes("/admin/finance"),role==="OWNER"||role==="FINANCE");
 assert.equal(hrefs.includes("/admin/settings"),role==="OWNER");
 assert.equal(hrefs.includes("/admin/support"),role==="OWNER"||role==="SUPPORT");
 assert.equal(hrefs.includes("/admin"),role==="OWNER"||role==="ACADEMY");
 }); } finally {api.get=get;}
});

import { act } from "react";
import Academies from "../app/admin/page";
import Tenants from "../app/admin/tenants/page";
import { browserCeremonies } from "../lib/adminPasskeys";
for (const role of ["ACADEMY", "OWNER"]) for (const [path, Page] of [["/admin", Academies], ["/admin/tenants", Tenants]] as const) test(`${role} ${path} exposes only authorized academy actions`, async () => {
 const oldGet = api.get; const paths: string[] = [];
 api.get = (async path => { paths.push(String(path)); return {data: path === "/auth/me" ? {user:{id:"admin",role:"SUPER_ADMIN",platformAdminRole:role}} : path === "/admin/tenants" ? {tenants:[{id:"t",name:"Test Academy",subdomain:"test",status:"ACTIVE",plan:"PRO",createdAt:new Date().toISOString()}]} : {metrics:{}}}; }) as typeof api.get;
 try { await withRenderedDom(() => <PathnameContext.Provider value={path}><Layout><Page /></Layout></PathnameContext.Provider>, async window => {
 assert.equal(Boolean(window.document.querySelector('button[title^="حذف الأكاديمية"]')), role === "OWNER");
 if (path === "/admin") { assert.equal(window.document.body.textContent!.includes("دخول كمعلم"),role==="OWNER"); assert.equal(window.document.body.textContent!.includes("إجمالي الإيرادات المحصلة"),role==="OWNER"); }
 assert.equal(paths.includes("/admin/metrics"),role==="OWNER");
 assert.match(window.document.body.textContent!, /Test Academy/);
 }); } finally {api.get=oldGet;}
});

test("passkey login starts only from click and cancellation retains credentials without storing tokens", async () => {
 const oldGet=api.get, oldPost=api.post, oldAuthenticate=browserCeremonies.authenticate;
 const calls:string[]=[]; let ceremonies=0;
 api.get=(async()=>{throw new Error("unauthorized");}) as typeof api.get;
 api.post=(async path=>{calls.push(String(path));return {data:{options:{},challengeId:"challenge"}};}) as typeof api.post;
 browserCeremonies.authenticate=async()=>{ceremonies++;throw new DOMException("cancelled","NotAllowedError");};
 try {await withRenderedDom(()=> <PathnameContext.Provider value="/admin"><Layout><span>hidden</span></Layout></PathnameContext.Provider>,async window=>{
 assert.equal(ceremonies,0);assert.deepEqual(calls,[]);
 const input=window.document.querySelector<HTMLInputElement>('input[type="email"]')!;
 await act(async()=>{Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,"value")!.set!.call(input,"admin@test.local");input.dispatchEvent(new window.Event("input",{bubbles:true}));});
 const option=window.document.querySelector("details")!; assert.equal(option.open,false);
 await act(async()=>option.querySelector("summary")!.click()); assert.equal(option.open,true);
 const button=Array.from(window.document.querySelectorAll("button")).find(button=>button.textContent?.includes("المتابعة بقفل الجهاز"))!;
 assert.ok(button);await act(async()=>button.click());
 assert.equal(ceremonies,1);assert.deepEqual(calls,["/admin/passkeys/login/options"]);
 assert.equal(input.value,"admin@test.local");assert.ok(window.document.querySelector('input[type="password"]'));assert.ok(window.document.querySelector('[role="alert"]'));
 assert.equal(window.localStorage.getItem("riwaq_admin_token"),null);
 });}finally{api.get=oldGet;api.post=oldPost;browserCeremonies.authenticate=oldAuthenticate;}
});

for (const role of ["SUPPORT", "FINANCE", "ACADEMY", "OWNER"]) test(`${role} starts metrics polling only with owner permission`, async () => {
 const oldGet=api.get,oldInterval=globalThis.setInterval;const delays:number[]=[];
 api.get=(async path=>({data:path==="/auth/me"?{user:{id:"admin",role:"SUPER_ADMIN",platformAdminRole:role}}:{metrics:{}}})) as typeof api.get;
 globalThis.setInterval=((callback:() => void,delay?:number)=>{delays.push(delay!);return oldInterval(callback,delay);}) as typeof setInterval;
 try {await withRenderedDom(()=> <PathnameContext.Provider value="/admin/security"><Layout><span>security</span></Layout></PathnameContext.Provider>,async()=>{assert.equal(delays.includes(45000),role==="OWNER");});}
 finally{api.get=oldGet;globalThis.setInterval=oldInterval;}
});
