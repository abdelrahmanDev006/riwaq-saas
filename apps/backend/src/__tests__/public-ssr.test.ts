import './env';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHmac } from 'node:crypto';
import express from 'express';
import request from 'supertest';
import { publicRateLimiter, authRateLimiter, apiRateLimiter } from '../middlewares/rateLimit.middleware';
import { signAccessToken } from '../utils/authTokens';

const secret = 'a-dedicated-ssr-secret-at-least-32-bytes';
const path = '/api/v1/public/tenants/academy?preview=1';
function signed(ip: string, target = path, timestamp = Math.floor(Date.now()/1000), key = secret) {
  return { 'x-riwaq-ssr-ip': ip, 'x-riwaq-ssr-timestamp': String(timestamp),
    'x-riwaq-ssr-signature': createHmac('sha256', key).update(`GET\n${target}\n${ip}\n${timestamp}`).digest('hex') };
}
function appFor(limiter = publicRateLimiter) {
  const app = express();
  app.use(limiter);
  app.use((_req, res) => res.json({ ok: true }));
  return app;
}
test('authenticated visitors on one IP have independent public budgets', async () => {
  const app = appFor();
  for (const id of ['public-user-a', 'public-user-b']) {
    const token = signAccessToken({id, role: 'STUDENT', tenantId: null});
    for (let i=0;i<101;i++) {
      assert.equal((await request(app).get(path).set('Authorization', `Bearer ${token}`)).status, 200);
    }
  }
});
test('signed public visitors have separate anonymous budgets and keep the 100 ceiling', async () => {
  process.env.SSR_PROXY_SECRET = secret;
  const app = appFor();
  for (const ip of ['192.0.2.1','192.0.2.2']) {
    for (let i=0;i<100;i++) assert.equal((await request(app).get(path).set(signed(ip))).status, 200);
    assert.equal((await request(app).get(path).set(signed(ip))).status, 429);
  }
});
test('verification binds route, method, single IP, secret, timestamp and full query', async () => {
  const { verifiedSSRVisitorIP } = await import('../utils/ssrProxy');
  process.env.SSR_PROXY_SECRET = secret;
  const verify = (hdrs: Record<string,string>, url = path, method = 'GET') => verifiedSSRVisitorIP({headers: hdrs, originalUrl:url, method} as never);
  assert.equal(verify(signed('192.0.2.3')), '192.0.2.3');
  assert.equal(verify(signed('2001:db8::1')), '2001:db8::1');
  for (const ip of ['192.0.2.3,192.0.2.4', 'garbage', '192.0.2.3\n']) assert.equal(verify(signed(ip)),null);
  assert.equal(verify(signed('192.0.2.3'), path+'x'), null);
  assert.equal(verify(signed('192.0.2.3'), path, 'POST'), null);
  for (const target of ['/api/v1/auth/login','/api/v1/courses/a','/api/v1/public/tenants/a/courses/b/lessons/c','/api/v1/public/../auth/login']) assert.equal(verify(signed('192.0.2.3',target),target),null);
  assert.equal(verify(signed('192.0.2.3',path,Math.floor(Date.now()/1000)-31)),null);
  assert.equal(verify(signed('192.0.2.3',path,Math.floor(Date.now()/1000)+1)),null);
  assert.equal(verify(signed('192.0.2.3',path,Math.floor(Date.now()/1000),'wrong-secret')),null);
  process.env.SSR_PROXY_SECRET='weak';
  assert.equal(verify(signed('192.0.2.3')),null);
});
test('unsigned and forged SSR headers retain the normal IP bucket; credential limiter ignores valid signatures', async () => {
  process.env.SSR_PROXY_SECRET=secret;
  const publicApp=appFor();
  for(let i=0;i<100;i++) assert.equal((await request(publicApp).get(path).set('x-test-client-id','spoof-group').set('x-riwaq-ssr-ip',`192.0.2.${i+1}`)).status,200);
  assert.equal((await request(publicApp).get(path).set('x-test-client-id','spoof-group').set(signed('192.0.2.99',path,Math.floor(Date.now()/1000),'bad-key'))).status,429);
  const credentialApp=appFor(authRateLimiter);
  for(let i=0;i<10;i++) assert.equal((await request(credentialApp).get(path).set('x-test-client-id','credential-group').set(signed(`192.0.2.${i+1}`))).status,200);
  assert.equal((await request(credentialApp).get(path).set('x-test-client-id','credential-group').set(signed('192.0.2.111'))).status,429);
});
test('general limiter accepts signed public IP but protected routes retain their IP budget', async () => {
  process.env.SSR_PROXY_SECRET=secret;
  const app=appFor(apiRateLimiter);
  for (let i=0;i<200;i++) assert.equal((await request(app).get(path).set(signed('192.0.2.220'))).status,200);
  assert.equal((await request(app).get(path).set(signed('192.0.2.220'))).status,429);
  assert.equal((await request(app).get(path).set(signed('192.0.2.221'))).status,200);
  for (let i=0;i<200;i++) assert.equal((await request(app).get('/api/v1/courses').set('x-test-client-id','protected-group').set(signed(`192.0.2.${i+1}`,'/api/v1/courses'))).status,200);
  assert.equal((await request(app).get('/api/v1/courses').set('x-test-client-id','protected-group').set(signed('192.0.2.222','/api/v1/courses'))).status,429);
});
