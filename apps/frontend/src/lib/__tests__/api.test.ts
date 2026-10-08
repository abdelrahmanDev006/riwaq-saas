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
