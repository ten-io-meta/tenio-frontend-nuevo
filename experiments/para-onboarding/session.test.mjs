import test from 'node:test';
import assert from 'node:assert/strict';
import {createSession} from './session.mjs';
const address='0x'+'1'.repeat(40);
const valid={environment:'beta',chainType:'EVM',address};
test('valid beta identity, logout clears address',async()=>{
 const s=createSession({login:async()=>valid,logout:async()=>{}});
 assert.equal((await s.login()).address,address);
 assert.deepEqual(await s.logout(),{status:'idle',address:null});
});
test('invalid address, chain or production environment fail closed',async()=>{
 for(const data of [{...valid,address:'abc'},{...valid,environment:'production'},{...valid,chainType:'SVM'},null]){
  const s=createSession({login:async()=>data,logout:async()=>{}});
  assert.deepEqual(await s.login(),{status:'error',address:null});
 }
});
test('late login cannot restore cleared session',async()=>{
 let resolve;const s=createSession({login:()=>new Promise(r=>resolve=r),logout:async()=>{}});
 const login=s.login();await s.logout();resolve(valid);await login;
 assert.deepEqual(s.snapshot(),{status:'idle',address:null});
});
test('logout failure clears address and blocks login',async()=>{
 let calls=0;const s=createSession({login:async()=>{calls++;return valid},logout:async()=>{throw Error('failed')}});
 await s.login();assert.deepEqual(await s.logout(),{status:'blocked',address:null});await s.login();assert.equal(calls,1);
});
test('duplicate login does not create two sessions',async()=>{
 let resolve,calls=0;const s=createSession({login:()=>{calls++;return new Promise(r=>resolve=r)},logout:async()=>{}});
 const a=s.login();await s.login();resolve(valid);await a;assert.equal(calls,1);
});
