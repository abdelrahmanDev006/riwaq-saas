import {it} from 'node:test';
import assert from 'node:assert/strict';
import {safeProfileReturn,profileCompletionUrl} from '../lib/profileCompletion';
it('profile completion preserves a local lesson destination without enabling external redirects',()=>{
 for(const path of ['//evil.example','https://evil.example','/\\evil.example','/account','/login'])assert.equal(safeProfileReturn(path),'/');
 assert.equal(safeProfileReturn('/courses/123/lessons/456?x=1'),'/courses/123/lessons/456?x=1');
 assert.ok(profileCompletionUrl('/academy/courses/1','academy').startsWith('/academy/account?complete=1&'));
 assert.ok(profileCompletionUrl('/courses/1','academy').startsWith('/account?complete=1&'));
});
