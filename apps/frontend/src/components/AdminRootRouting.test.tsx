import test from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import middleware from '../middleware';
for(const path of ['/admin-invite','/admin-recover']) test(`administrator onboarding ${path} stays on platform origin and cannot be indexed`,()=>{
 const result=middleware(new NextRequest(`https://riwaq-academy.org${path}`,{headers:{host:'riwaq-academy.org'}}));
 assert.equal(result.status,200);assert.equal(result.headers.get('location'),null);assert.match(result.headers.get('x-robots-tag')!,/noindex/);
});
