import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { serverApiGet } from '../serverApi';

test('HTTP failure is temporary, 404 alone is missing, with one HTTP request', async () => {
  let calls = 0;
  const server = createServer((req,res) => { calls++; res.statusCode=Number(req.url?.split('/').pop()); res.end('{"ok":true}'); });
  server.listen(0,'127.0.0.1'); await once(server,'listening');
  const address = server.address(); assert.ok(address && typeof address !== 'string');
  process.env.INTERNAL_API_URL=`http://127.0.0.1:${address.port}/api/v1`;
  try {
    assert.equal(await serverApiGet('/public/404'),null);
    assert.deepEqual(await serverApiGet('/public/200'),{ok:true});
    for (const status of [429,500,401]) {
      const before = calls;
      await assert.rejects(serverApiGet(`/public/${status}`), { name:'ServerApiTemporaryError' });
      assert.equal(calls-before,1);
    }
  } finally {server.close();}
});
test('network failure and deadline are typed temporary errors without extra dispatch', {timeout:12000}, async () => {
  let calls=0;
  const server=createServer(()=>{calls++});
  server.listen(0,'127.0.0.1'); await once(server,'listening');
  const addr=server.address(); assert.ok(addr&&typeof addr!=='string');
  process.env.INTERNAL_API_URL=`http://127.0.0.1:${addr.port}/api/v1`;
  try {
    await assert.rejects(serverApiGet('/public/top-teachers'),{name:'ServerApiTemporaryError'});
    assert.equal(calls,1);
  } finally {server.closeAllConnections(); server.close();}
  await assert.rejects(serverApiGet('/public/top-teachers'),{name:'ServerApiTemporaryError'});
  assert.equal(calls,1);
});
