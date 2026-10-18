import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { JSDOM } from 'jsdom';
import axios, { AxiosError, type AxiosResponse } from 'axios';
import api, { clearLocalSession, ensureCsrfToken, getCsrfToken, setCsrfToken } from '../api';

const dom = new JSDOM('', { url: 'http://localhost:3000' });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, localStorage: dom.window.localStorage, sessionStorage: dom.window.sessionStorage });

test('browser mutations have bounded singleflight CSRF and safe recovery', { timeout: 30000 }, async () => {
  let issuance=0, writes=0, mode='ok';
  const server=createServer((req,res)=>{
    res.setHeader('Content-Type','application/json');
    if(req.url?.endsWith('/auth/csrf')) {
      issuance++;
      if(mode==='hang') return;
      if(mode==='fail') {res.statusCode=503; res.end('{}'); return;}
      setTimeout(()=>res.end(JSON.stringify({csrfToken:'fresh'})),30); return;
    }
    writes++;
    if(mode==='429' || mode==='500') {res.statusCode=Number(mode); res.end('{}'); return;}
    if(mode==='late') {setTimeout(()=>{res.setHeader('x-csrf-token','previous-session-header'); res.end('{}');},50); return;}
    if(mode==='writehang') return;
    if(mode==='stale' || mode==='business') {
      res.statusCode=403;
      res.end(JSON.stringify({error:mode==='stale' ? 'CSRF token missing or invalid.' : 'Business csrf policy denied'})); return;
    }
    res.end('{}');
  });
  server.listen(0,'127.0.0.1'); await once(server,'listening');
  const address=server.address(); assert.ok(address && typeof address!=='string');
  api.defaults.baseURL=`http://127.0.0.1:${address.port}`;
  api.defaults.adapter='http';
  try {
    clearLocalSession(true);
    await Promise.all([api.post('/write',{input:'retained'}),api.post('/write')]);
    assert.equal(issuance,1,'concurrent writes must share issuance');
    assert.equal(writes,2);
    localStorage.setItem('riwaq_token','previous-session');
    const cachedCount: number=writes;
    const cachedWrite=api.post('/write',{input:'preserved'});
    const clearBetween=Promise.resolve().then(()=>clearLocalSession());
    await clearBetween;
    await assert.rejects(cachedWrite,/تعذر/);
    assert.equal(writes,cachedCount,'session clear during cached CSRF wait prevents dispatch');

    for(const failure of ['fail','hang']) {
      clearLocalSession(); mode=failure; const before: number=writes;
      await assert.rejects(api.post('/write'), /تعذر/);
      assert.equal(writes,before,'failed issuance must prevent dispatch');
    }
    clearLocalSession(); mode='stale'; const before: number=writes;
    await assert.rejects(api.post('/write'));
    assert.equal(writes-before,2,'known rejection retries only once');
    mode='business'; const business=writes;
    await assert.rejects(api.post('/write'));
    assert.equal(writes-business,1);
    mode='writehang'; const ambiguous=writes;
    await assert.rejects(api.post('/write',{}, {timeout:50}));
    assert.equal(writes-ambiguous,1);
    mode='ok'; const previous=issuance;
    dom.reconfigure({url:'http://tenant.localhost:3000'});
    await api.post('/write'); assert.equal(issuance,previous+1,'origin change discards cached token');
    clearLocalSession();
    const oldWrite=api.post('/write');
    await new Promise(resolve=>setTimeout(resolve,10));
    dom.reconfigure({url:'http://third.localhost:3000'});
    const newWrite=api.post('/write');
    await assert.rejects(oldWrite,/تعذر/);
    await newWrite;
    clearLocalSession();
    const waitingWrite=api.post('/write');
    await new Promise(resolve=>setTimeout(resolve,10));
    clearLocalSession();
    await assert.rejects(waitingWrite,/تعذر/);
    await api.post('/write');
    mode='late';
    const received=once(server,'request');
    const dispatchedWrite=api.post('/write');
    await received;
    clearLocalSession();
    await dispatchedWrite;
    assert.equal(getCsrfToken(api.defaults.baseURL),null,'late response cannot seed new session');
    for(const status of [429,500]) {
      mode=String(status); const count: number=writes;
      await assert.rejects(api.post('/write'));
      assert.equal(writes-count,1);
    }
  } finally {server.closeAllConnections(); server.close();}
});


test('session clear after recovery issuance prevents redispatch with the old bearer', async () => {
  const originalApiAdapter = api.defaults.adapter;
  const originalAxiosAdapter = axios.defaults.adapter;
  const originalBase = api.defaults.baseURL;
  const base = 'http://127.0.0.1:4999';
  let resolveIssuance!: () => void;
  let issuanceStarted!: () => void;
  const started = new Promise<void>((resolve) => { issuanceStarted = resolve; });
  let writes = 0;
  let issuance = 0;
  const dispatchedAuthorization: unknown[] = [];
  clearLocalSession(true);
  localStorage.setItem('riwaq_token', 'old-session');
  setCsrfToken('stale', base);
  api.defaults.baseURL = base;
  axios.defaults.adapter = async (config) => {
    issuance++;
    if (issuance > 1) {
      return { data: { csrfToken: 'extra' }, status: 200, statusText: 'OK', headers: {}, config };
    }
    const pending = new Promise<AxiosResponse>((resolve) => {
      resolveIssuance = () => resolve({
        data: { csrfToken: 'fresh' }, status: 200, statusText: 'OK', headers: {}, config,
      });
    });
    issuanceStarted();
    return pending;
  };
  api.defaults.adapter = async (config) => {
    writes++;
    dispatchedAuthorization.push(config.headers.Authorization);
    if (writes === 1) {
      throw new AxiosError('Forbidden', undefined, config, undefined, {
        data: { error: 'CSRF token missing or invalid.' },
        status: 403, statusText: 'Forbidden', headers: {}, config,
      });
    }
    return { data: {}, status: 200, statusText: 'OK', headers: {}, config };
  };
  try {
    const mutation = api.post('/write', { input: 'retained' });
    // Observe the outcome immediately so rejection cannot become unhandled.
    const outcome = mutation.then(() => null, (error: unknown) => error);
    await started;
    // The recovery continuation queues Axios redispatch first. This joined
    // consumer then clears the session before that retry interceptor runs.
    const cleanup = ensureCsrfToken(base).then(() => clearLocalSession());
    resolveIssuance();
    await cleanup;
    const error = await outcome;
    assert.equal(writes, 1, 'old-session mutation must never be redispatched');
    assert.match(String(error), /تعذر/);
    assert.deepEqual(dispatchedAuthorization, ['Bearer old-session']);
    assert.equal(issuance, 1, 'retry must reject before requesting CSRF for a new session');
  } finally {
    api.defaults.adapter = originalApiAdapter;
    axios.defaults.adapter = originalAxiosAdapter;
    api.defaults.baseURL = originalBase;
    clearLocalSession(true);
  }
});


test('401 refresh still retries the mutation with the refreshed bearer', async () => {
  const originalAdapter = api.defaults.adapter;
  const originalBase = api.defaults.baseURL;
  const base = 'http://127.0.0.1:4999';
  let refreshes = 0;
  const mutationAuthorization: unknown[] = [];
  clearLocalSession(true);
  localStorage.setItem('riwaq_token', 'expired-session');
  localStorage.setItem('riwaq_refresh_token', 'valid-refresh');
  setCsrfToken('valid-csrf', base);
  api.defaults.baseURL = base;
  api.defaults.adapter = async (config) => {
    if (config.url === '/auth/refresh') {
      refreshes++;
      assert.equal(config.headers['x-refresh-token'], 'valid-refresh');
      return { data: { token: 'refreshed-session' }, status: 200, statusText: 'OK', headers: {}, config };
    }
    mutationAuthorization.push(config.headers.Authorization);
    if (mutationAuthorization.length === 1) {
      throw new AxiosError('Unauthorized', undefined, config, undefined, {
        data: {}, status: 401, statusText: 'Unauthorized', headers: {}, config,
      });
    }
    return { data: { saved: true }, status: 200, statusText: 'OK', headers: {}, config };
  };
  try {
    const response = await api.post('/write', { input: 'retained' });
    assert.deepEqual(response.data, { saved: true });
    assert.equal(refreshes, 1);
    assert.deepEqual(mutationAuthorization, ['Bearer expired-session', 'Bearer refreshed-session']);
  } finally {
    api.defaults.adapter = originalAdapter;
    api.defaults.baseURL = originalBase;
    clearLocalSession(true);
  }
});

for (const path of ['/admin/verify-pin', '/auth/2fa/verify', '/auth/2fa/resend']) {
  test(`401 from ${path} preserves challenge error without refresh`, async () => {
    const adapter=api.defaults.adapter, base=api.defaults.baseURL;
    clearLocalSession(true); api.defaults.baseURL='http://127.0.0.1:4999/api/v1';
    setCsrfToken('factor-csrf',api.defaults.baseURL);
    const requests: string[]=[];
    api.defaults.adapter=async config=>{
      requests.push(config.url!);
      throw new AxiosError('Unauthorized',undefined,config,undefined,{data:{error:'Invalid challenge code'},status:401,statusText:'Unauthorized',headers:{},config});
    };
    try {
      await assert.rejects(api.post(path,{challengeToken:'challenge',code:'wrong'}),(error: AxiosError<{error:string}>)=>error.response?.data.error==='Invalid challenge code');
      assert.deepEqual(requests,[path],'do not refresh or replay factor submission');
    } finally {api.defaults.adapter=adapter;api.defaults.baseURL=base;clearLocalSession(true);}
  });
}

test('direct upload sends CSRF only to the trusted API upload route', async()=>{
  const {uploadVideoMultipart}=await import('../multipartUpload');
  const base=api.defaults.baseURL,adapter=api.defaults.adapter,rawAdapter=axios.defaults.adapter;
  dom.reconfigure({url:'http://qa.localhost:3000'});
  api.defaults.baseURL='http://localhost:4000/api/v1';
  const transport=axios.getAdapter('http');
  const credentials: unknown[]=[];
  const recordingTransport: typeof transport=async config=>{
    if(config.method==='put') credentials.push(config.withCredentials);
    return transport(config);
  };
  api.defaults.adapter=recordingTransport; axios.defaults.adapter=recordingTransport;
  let target='http://localhost:4000/api/v1/uploads/local-direct-upload?signed=test';
  const uploads: Array<{csrf:unknown;tenant:unknown;authorization:unknown}>=[];
  const server=createServer((req,res)=>{
    res.setHeader('Content-Type','application/json');
    if(req.url==='/api/v1/auth/csrf'){res.end(JSON.stringify({csrfToken:'upload-csrf'}));return;}
    if(req.url==='/api/v1/uploads/presigned-video-url'){req.resume();res.end(JSON.stringify({uploadUrl:target,key:'test-video'}));return;}
    uploads.push({csrf:req.headers['x-csrf-token'],tenant:req.headers['x-tenant-subdomain'],authorization:req.headers.authorization});
    if(req.url?.startsWith('/api/v1/uploads/local-direct-upload')&&req.headers.host?.startsWith('localhost:')&&req.headers['x-csrf-token']!=='upload-csrf'){res.statusCode=403;res.end(JSON.stringify({error:'CSRF token missing or invalid.'}));return;}
    req.resume();res.end('{}');
  });
  server.listen(4000);await once(server,'listening');
  try {
    clearLocalSession(true);
    localStorage.setItem('riwaq_token','upload-session');
    const file=new File(['test-video'],'video.mp4',{type:'video/mp4'});
    await uploadVideoMultipart({courseId:'course',file,fileType:'video/mp4'});
    assert.equal(uploads[0].csrf,'upload-csrf');assert.equal(uploads[0].tenant,'qa');
    assert.equal(uploads[0].authorization,'Bearer upload-session');
    assert.equal(credentials[0],true,'trusted upload uses cookie authentication');
    for(const url of ['http://localhost:4000/storage/video?signature=test','http://127.0.0.1:4000/api/v1/uploads/local-direct-upload?signed=test']){
      target=url;await uploadVideoMultipart({courseId:'course',file,fileType:'video/mp4'});
      assert.equal(uploads.at(-1)?.csrf,undefined,'do not leak CSRF to storage or another origin');
      assert.equal(uploads.at(-1)?.tenant,undefined,'do not leak tenant context');
      assert.equal(uploads.at(-1)?.authorization,undefined,'do not leak API bearer tokens');
      assert.equal(credentials.at(-1),false,'storage uploads must not carry API cookies');
    }
  } finally {server.closeAllConnections();server.close();api.defaults.baseURL=base;api.defaults.adapter=adapter;axios.defaults.adapter=rawAdapter;clearLocalSession(true);}
});

test('admin sensitive mutation confirms a passkey and retries once with a path-bound approval', async () => {
 const { browserCeremonies } = await import('../adminPasskeys');
 const authenticate = browserCeremonies.authenticate;
 const previousConfirm = window.confirm;
 const previousAdapter = api.defaults.adapter, previousBase = api.defaults.baseURL;
 let writes = 0, ceremonies = 0, confirmations = 0, target: unknown;
 window.confirm = () => { confirmations++; return true; };
 browserCeremonies.authenticate = (async () => { ceremonies++; return {id:'synthetic',rawId:'synthetic',response:{clientDataJSON:'',authenticatorData:'',signature:''},clientExtensionResults:{},type:'public-key'}; }) as typeof authenticate;
 const server=createServer((req,res)=>{
   res.setHeader('Content-Type','application/json');
   let data=''; req.on('data',chunk=>data+=chunk);req.on('end',()=>{
     if(req.url==='/admin/security/step-up/options'){target=JSON.parse(data);res.end(JSON.stringify({challengeId:'approval-challenge',options:{}}));return;}
     if(req.url==='/admin/security/step-up/verify'){res.end(JSON.stringify({approvalToken:'single-use-approval'}));return;}
     writes++;
     if(req.headers['x-admin-approval']!=='single-use-approval'){res.statusCode=428;res.end(JSON.stringify({code:'ADMIN_STEP_UP_REQUIRED'}));return;}
     assert.equal(JSON.parse(data).platformAdminRole,'FINANCE');res.end('{}');
   });
 });
 server.listen(0,'127.0.0.1');await once(server,'listening');const addr=server.address();assert.ok(addr&&typeof addr!=='string');
 api.defaults.baseURL=`http://127.0.0.1:${addr.port}`;api.defaults.adapter='http';setCsrfToken('test',api.defaults.baseURL);
 try {await api.patch('/admin/team/member',{platformAdminRole:'FINANCE'});assert.equal(writes,2);assert.equal(ceremonies,1);assert.equal(confirmations,1);assert.deepEqual(target,{method:'PATCH',path:'/api/v1/admin/team/member'});}
 finally {browserCeremonies.authenticate=authenticate;window.confirm=previousConfirm;api.defaults.baseURL=previousBase;api.defaults.adapter=previousAdapter;server.closeAllConnections();server.close();}
});

test('canceling sensitive admin confirmation does not invoke authenticator or repeat mutation',async()=>{
 const previousConfirm=window.confirm,previousAdapter=api.defaults.adapter;let writes=0;
 window.confirm=()=>false;
 api.defaults.adapter=async config=>{writes++;throw new AxiosError('confirm','ERR_BAD_REQUEST',config,undefined,{status:428,statusText:'',data:{code:'ADMIN_STEP_UP_REQUIRED'},headers:{},config});};
 setCsrfToken('test',api.defaults.baseURL);
 try{await assert.rejects(api.delete('/admin/tenants/member'));assert.equal(writes,1);}finally{window.confirm=previousConfirm;api.defaults.adapter=previousAdapter;}
});
