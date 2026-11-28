import assert from 'node:assert/strict';
import {validateReserveSnapshot,normalizeTokenId} from '../src/web3/financial-safety.mjs';
const valid={live:2n,price:12n,refund:10n,cap:1000n,reserve:20n,balance:24n,minted:3n};
validateReserveSnapshot(valid);
for(const patch of [{balance:19n},{reserve:0n},{minted:1n},{minted:1001n},{refund:0n},{price:9n},{live:2},{cap:0n},{balance:-1n}])assert.throws(()=>validateReserveSnapshot({...valid,...patch}));
for(const v of ['0','-1','1.1','1e3','NaN','',String(1n<<256n)])assert.throws(()=>normalizeTokenId(v));
assert.equal(normalizeTokenId('1000'),1000n);
console.log('Financial safety: 16 negative cases and positive controls passed.');

import {verifyUmbralMintContext,UMBRAL_ADDRESS,UMBRAL_UPDATE_BLOCK_HASH,UMBRAL_UPDATE_HASH,UMBRAL_UPDATE_BLOCK,MAINNET_MINT_RELEASED} from '../src/web3/umbral-mint-guard.mjs';
import {toQuantity} from 'ethers';
assert.equal(typeof MAINNET_MINT_RELEASED,'boolean');
const header={number:toQuantity(UMBRAL_UPDATE_BLOCK),hash:UMBRAL_UPDATE_BLOCK_HASH};
const receipt={status:'0x1',blockHash:header.hash,transactionHash:UMBRAL_UPDATE_HASH,to:UMBRAL_ADDRESS};
const fake=async(method,args)=>{
 if(method==='eth_chainId')return '0x1';
 if(method==='eth_getBlockByNumber')return header;
 if(method==='eth_getTransactionReceipt')return receipt;
 if(method==='eth_getCode')return '0x';
 if(method==='eth_getStorageAt')return '0x'+'00'.repeat(32);
 throw Error('Unexpected RPC '+method);
};
await assert.rejects(()=>verifyUmbralMintContext(fake,'0x0000000000000000000000000000000000000001'),/Unexpected UMBRAL contract/);
await assert.rejects(()=>verifyUmbralMintContext((m,p)=>m==='eth_chainId'?'0xaa36a7':fake(m,p),UMBRAL_ADDRESS),/Wrong mint network/);
await assert.rejects(()=>verifyUmbralMintContext((m,p)=>m==='eth_getBlockByNumber'&&p[0]==='finalized'?{...header,number:toQuantity(UMBRAL_UPDATE_BLOCK-1n)}:fake(m,p),UMBRAL_ADDRESS),/finality not verified/);
await assert.rejects(()=>verifyUmbralMintContext((m,p)=>m==='eth_getBlockByNumber'&&p[0]===header.number?{...header,hash:'0x'+'11'.repeat(32)}:fake(m,p),UMBRAL_ADDRESS),/block mismatch/);
await assert.rejects(()=>verifyUmbralMintContext((m,p)=>m==='eth_getTransactionReceipt'?{...receipt,status:'0x0'}:fake(m,p),UMBRAL_ADDRESS),/receipt mismatch/);
await assert.rejects(()=>verifyUmbralMintContext(fake,UMBRAL_ADDRESS),/Invalid base URI length/);
console.log('UMBRAL mint guard: six negative controls passed; actual runtime positive evidence remains separate.');
