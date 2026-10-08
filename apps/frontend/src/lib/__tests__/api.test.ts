import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { JSDOM } from 'jsdom';
import api, { clearLocalSession } from '../api';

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
    for(const status of [429,500]) {
      mode=String(status); const count: number=writes;
      await assert.rejects(api.post('/write'));
      assert.equal(writes-count,1);
    }
  } finally {server.closeAllConnections(); server.close();}
});
