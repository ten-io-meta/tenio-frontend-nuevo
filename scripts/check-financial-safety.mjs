import assert from 'node:assert/strict';
import {validateReserveSnapshot,normalizeTokenId} from '../src/web3/financial-safety.mjs';
const valid={live:2n,price:12n,refund:10n,cap:1000n,reserve:20n,balance:24n,minted:3n};
validateReserveSnapshot(valid);
for(const patch of [{balance:19n},{reserve:0n},{minted:1n},{minted:1001n},{refund:0n},{price:9n},{live:2},{cap:0n},{balance:-1n}])assert.throws(()=>validateReserveSnapshot({...valid,...patch}));
for(const v of ['0','-1','1.1','1e3','NaN','',String(1n<<256n)])assert.throws(()=>normalizeTokenId(v));
assert.equal(normalizeTokenId('1000'),1000n);
console.log('Financial safety: 16 negative cases and positive controls passed.');
