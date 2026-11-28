import assert from 'node:assert/strict';
import {Interface,keccak256,namehash,formatEther,getAddress,toBeHex,toUtf8String,toQuantity} from 'ethers';
import {readFileSync} from 'node:fs';
import {validateReserveSnapshot} from '../src/web3/financial-safety.mjs';
const addresses=Object.fromEntries(readFileSync('.env','utf8').split(/\r?\n/).filter(l=>/^VITE_CONTRACT_(MAINNET|SEPOLIA)=/.test(l)).map(l=>l.split('=').map(x=>x.trim())));
const addr=getAddress(addresses.VITE_CONTRACT_MAINNET.toLowerCase());
const abi=new Interface(JSON.parse(readFileSync('src/web3/UmbralFragment.json','utf8')));
const ensRegistry='0x00000000000c2e074ec69a0dfb2997ba6c7d2e1e';
const registry=new Interface(['function resolver(bytes32) view returns(address)']);
const resolver=new Interface(['function contenthash(bytes32) view returns(bytes)']);
const allowed=new Set(['eth_chainId','eth_getBlockByNumber','eth_getCode','eth_getBalance','eth_call','eth_getTransactionByHash','eth_getTransactionReceipt','eth_getStorageAt']);
const endpoints=['https://ethereum-rpc.publicnode.com','https://eth.llamarpc.com','https://eth.drpc.org','https://ethereum.public.blockpi.network/v1/rpc/public','https://rpc.flashbots.net'];
async function collect(urls,task,label){
 const settled=await Promise.allSettled(urls.map(async url=>({url,value:await task(url)})));
 const ok=[];
 for(let i=0;i<settled.length;i++){
  const x=settled[i],host=new URL(urls[i]).hostname;
  if(x.status==='fulfilled')ok.push(x.value);
  else console.log('RPC_UNAVAILABLE '+JSON.stringify({stage:label,host,reason:String(x.reason?.message||'unavailable').slice(0,200)}));
 }
 assert(ok.length>=2,label+': fewer than two independent RPC providers available');
 return ok;
}
async function rpc(url,method,params=[]){
 if(!allowed.has(method))throw Error('Read-only RPC policy');
 const res=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(18000)});
 if(!res.ok)throw Error('RPC HTTP '+res.status);const j=await res.json();
 if(j.error||j.result===undefined||j.result===null)throw Error('RPC result unavailable for '+method);
 return j.result;
}
async function call(url,target,iface,fn,args,block){
 return iface.decodeFunctionResult(fn,await rpc(url,'eth_call',[{to:target,data:iface.encodeFunctionData(fn,args)},block]))[0];
}
const final=await collect(endpoints,async url=>{
 assert.equal(await rpc(url,'eth_chainId'),'0x1','wrong chain');
 const b=await rpc(url,'eth_getBlockByNumber',['finalized',false]);
 assert(b.number&&b.hash,'missing finalized header');return b;
},'finalized head');
const newest=final.reduce((a,b)=>BigInt(a.value.number)>BigInt(b.value.number)?a:b);
const eligible=final.filter(x=>BigInt(newest.value.number)-BigInt(x.value.number)<=128n);
assert(eligible.length>=2,'fewer than two recent finalized heads');
const common=eligible.reduce((a,b)=>BigInt(a.value.number)<BigInt(b.value.number)?a:b).value.number;
const node=namehash('tenio.eth');
async function snapshot(url){
 const block=await rpc(url,'eth_getBlockByNumber',[common,false]);
 const code=await rpc(url,'eth_getCode',[addr,common]);assert.notEqual(code,'0x','no runtime code');
 const [live,price,refund,cap,reserve,minted,balance,owner,strictERC8060]=await Promise.all([
 ...['totalSupply','MINT_PRICE','BURN_REFUND','MAX_SUPPLY','requiredReserve','mintedEver'].map(fn=>call(url,addr,abi,fn,[],common)),
 rpc(url,'eth_getBalance',[addr,common]).then(BigInt),
 call(url,addr,abi,'owner',[],common),call(url,addr,abi,'supportsInterface',['0x88495fe7'],common)]);
 // Preserve numeric observations even if an invariant fails; validate after comparing providers.
 let ensResolver=null,contenthash=null;
 try{
  ensResolver=await call(url,ensRegistry,registry,'resolver',[node],common);
  if(ensResolver!=='0x0000000000000000000000000000000000000000')contenthash=await call(url,ensResolver,resolver,'contenthash',[node],common);
 }catch(e){console.log('ENS_READ_UNAVAILABLE '+JSON.stringify({host:new URL(url).hostname,reason:String(e?.message||'unavailable').slice(0,160)}));}
 return {block:String(BigInt(common)),blockHash:block.hash,runtimeHash:keccak256(code),codeBytes:(code.length-2)/2,live:String(live),minted:String(minted),cap:String(cap),priceEth:formatEther(price),refundEth:formatEther(refund),reserveEth:formatEther(reserve),balanceEth:formatEther(balance),surplusEth:formatEther(balance-reserve),owner,strictERC8060,ensResolver,contenthash,raw:{live:String(live),price:String(price),refund:String(refund),cap:String(cap),reserve:String(reserve),balance:String(balance),minted:String(minted)}};
}
const observed=await collect(eligible.map(x=>x.url),snapshot,'block-pinned snapshot');
const core=({ensResolver,contenthash,...rest})=>rest;
for(const x of observed)assert.deepEqual(core(x.value),core(observed[0].value),'Independent RPC contract snapshots disagree');
const results=observed.map(x=>x.value);
const ens=results.filter(x=>x.ensResolver!==null&&x.contenthash!==null);
if(ens.length>=2)for(const x of ens)assert.deepEqual([x.ensResolver,x.contenthash],[ens[0].ensResolver,ens[0].contenthash],'Independent ENS results disagree');
const first=results[0];
validateReserveSnapshot(Object.fromEntries(Object.entries(first.raw).map(([k,v])=>[k,BigInt(v)])));
console.log('TENIO_CHAIN_EVIDENCE '+JSON.stringify({...core(first),rpcHosts:observed.map(x=>new URL(x.url).hostname)}));
console.log('TENIO_ENS_EVIDENCE '+JSON.stringify({confirmedBy:ens.length,resolver:ens[0]?.ensResolver??null,contenthash:ens[0]?.contenthash??null}));
let verified=null;
try{const res=await fetch('https://sourcify.dev/server/v2/contract/1/'+addr+'?fields=runtimeBytecode.onchainBytecode,compilation,match,runtimeMatch',{signal:AbortSignal.timeout(18000)});if(res.ok){const x=await res.json();const code=x.runtimeBytecode?.onchainBytecode;verified={http:res.status,match:x.match??null,runtimeMatch:x.runtimeMatch??null,compiler:x.compilation?.compilerVersion??null,codeHashMatches:typeof code==='string'&&keccak256(code)===results[0].runtimeHash};}else verified={http:res.status};}
catch{verified={unavailable:true};}
console.log('TENIO_SOURCE_EVIDENCE '+JSON.stringify(verified));
let gateway;
try{const res=await fetch('https://tenio.eth.limo/',{signal:AbortSignal.timeout(18000),redirect:'manual'});gateway={status:res.status,type:res.headers.get('content-type'),redirect:res.status>=300&&res.status<400};await res.body?.cancel();}
catch{gateway={unavailable:true};}
console.log('TENIO_ENS_GATEWAY '+JSON.stringify(gateway));
console.log('Read-only block-pinned snapshot: no signer, no transaction, no ENS mutation. Source correspondence and ENS content review remain independent release gates.');

/* Public metadata evidence: no wallet accounts, no transactions, no private files. */
const metadataResults=await Promise.allSettled(observed.slice(0,3).map(async ({url,value})=>{
 const count=Number(value.live);if(count>1000)throw Error('Unexpected live supply');
 const tokens=[];
 for(let i=0;i<count;i++){
  const id=await call(url,addr,abi,'tokenByIndex',[i],common);
  const uri=await call(url,addr,abi,'tokenURI',[id],common);
  tokens.push({id:String(id),uri});
 }
 return tokens.sort((a,b)=>Number(a.id)-Number(b.id));
}));
const readable=metadataResults.filter(x=>x.status==='fulfilled').map(x=>x.value);
if(readable.length>=2&&readable.every(x=>JSON.stringify(x)===JSON.stringify(readable[0]))){
 const tokens=readable[0];console.log('TENIO_TOKEN_URI_EVIDENCE '+JSON.stringify({block:String(BigInt(common)),providers:readable.length,tokens}));
 const {readNftMetadata,ipfsMediaPath}=await import('../src/web3/nft-media.mjs');
 for(const uri of [...new Set(tokens.map(t=>t.uri))]){
  try{
   const meta=await readNftMetadata(uri);
   console.log('TENIO_TOKEN_MEDIA_EVIDENCE '+JSON.stringify({uri,...meta,verifiedDuration:false}));
  }catch(e){console.log('TENIO_TOKEN_MEDIA_EVIDENCE '+JSON.stringify({uri,status:'INCONCLUSIVE',reason:e.message}));}
 }
}else console.log('TENIO_TOKEN_URI_EVIDENCE '+JSON.stringify({status:'INCONCLUSIVE',providers:readable.length}));

/* Verify the author's exact Mainnet update, with no signer or writes. */
const updateHash='0x34e4111aec764e110a5eab80ba4edc8720bd96ab3c093a4017732b4b20214fff';
const updateBlock=26515095n;
const newBase='ipfs://bafybeicxoc6wxedafqgnxf4usunyc4rypye5jjqd4rmlmrvelgxfsnrjou/';
const expectedOwner='0x75DA787FDA32092079dbe113c5c9DBC22CBBC455';
const setter=new Interface(['function setBaseURI(string)']);
const blockAfter=toQuantity(updateBlock), blockBefore=toQuantity(updateBlock-1n);
// Source layout: ERC721 slots 0..5, ERC721Enumerable 6..9, Ownable 10,
// ReentrancyGuard 11, baseURI 12. Confirm against the pinned compiler in local CI.
async function storedBase(url,tag){
 const slot=12n;
 const word=BigInt(await rpc(url,'eth_getStorageAt',[addr,toQuantity(slot),tag]));
 assert.equal(word&1n,1n,'expected long Solidity string');
 const length=(word-1n)/2n;assert(length>31n&&length<=256n,'invalid base string length');
 const start=BigInt(keccak256(toBeHex(slot,32)));
 const words=[];
 for(let i=0n;i<(length+31n)/32n;i++)words.push((await rpc(url,'eth_getStorageAt',[addr,toQuantity(start+i),tag])).slice(2));
 return toUtf8String('0x'+words.join('').slice(0,Number(length)*2));
}
async function updateEvidence(url){
 assert.equal(await rpc(url,'eth_chainId'),'0x1');
 const [tx,receipt,header]=await Promise.all([rpc(url,'eth_getTransactionByHash',[updateHash]),rpc(url,'eth_getTransactionReceipt',[updateHash]),rpc(url,'eth_getBlockByNumber',[blockAfter,false])]);
 assert.equal(tx.hash.toLowerCase(),updateHash);assert.equal(receipt.transactionHash.toLowerCase(),updateHash);
 assert.equal(receipt.status,'0x1');assert.equal(BigInt(receipt.blockNumber),updateBlock);
 assert.equal(receipt.blockHash,header.hash);assert.equal(tx.blockHash,header.hash);
 assert.equal(tx.from.toLowerCase(),expectedOwner.toLowerCase());assert.equal(tx.to.toLowerCase(),addr.toLowerCase());assert.equal(BigInt(tx.value),0n);
 assert.equal(tx.input.toLowerCase(),setter.encodeFunctionData('setBaseURI',[newBase]).toLowerCase());
 const [oldBase,actualBase]=await Promise.all([storedBase(url,blockBefore),storedBase(url,blockAfter)]);
 assert.equal(actualBase,newBase);
 const state=async tag=>{
  const [live,minted,reserve,balance,owner,code]=await Promise.all([
   ...['totalSupply','mintedEver','requiredReserve'].map(fn=>call(url,addr,abi,fn,[],tag)),
   rpc(url,'eth_getBalance',[addr,tag]).then(BigInt),call(url,addr,abi,'owner',[],tag),rpc(url,'eth_getCode',[addr,tag])]);
  return {live:String(live),minted:String(minted),reserve:String(reserve),balance:String(balance),owner,runtimeHash:keccak256(code)};
 };
 const before=await state(blockBefore),after=await state(blockAfter);
 assert.deepEqual(after,before,'financial/ownership state differs across update block');
 assert.equal(after.owner.toLowerCase(),expectedOwner.toLowerCase());
 assert.equal(after.runtimeHash,'0x4ea55e352e81d0a52669ec97cc6d7ab871315cf54c0060ba615b30e932d0f74f');
 const finalized=await rpc(url,'eth_getBlockByNumber',['finalized',false]);
 return {hash:updateHash,block:String(updateBlock),blockHash:header.hash,oldBase,actualBase,before,after,finalizedAtOrBeyond:BigInt(finalized.number)>=updateBlock};
}
const updates=await collect(endpoints,updateEvidence,'base URI update receipt and storage');
const {finalizedAtOrBeyond,...updateCore}=updates[0].value;
for(const x of updates){const {finalizedAtOrBeyond:ignored,...other}=x.value;assert.deepEqual(other,updateCore,'base URI evidence disagreement');}
console.log('TENIO_BASE_URI_UPDATE '+JSON.stringify({...updateCore,finalizedProviders:updates.filter(x=>x.value.finalizedAtOrBeyond).length,rpcHosts:updates.map(x=>new URL(x.url).hostname)}));

/* Release gate: exercise the very same frontend guard against independent real RPCs. */
const {verifyUmbralMintContext,MAINNET_MINT_RELEASED}=await import('../src/web3/umbral-mint-guard.mjs');
if(MAINNET_MINT_RELEASED){
 const finalizedUpdates=updates.filter(x=>x.value.finalizedAtOrBeyond);
 assert(finalizedUpdates.length>=2,'mint release requires independent finality');
 const verified=await collect(finalizedUpdates.map(x=>x.url),async url=>{
  const send=(method,params)=>rpc(url,method,params);
  assert.equal(await verifyUmbralMintContext(send,addr),true);
  // Negative control: substitute a different storage word in the read-only adapter.
  // No transaction or contract mutation takes place.
  const wrongBase=async(method,params)=>{
   const result=await send(method,params);
   if(method==='eth_getStorageAt'&&params[1]!=='0xc')return '0x'+'61'.repeat(32);
   return result;
  };
  await assert.rejects(()=>verifyUmbralMintContext(wrongBase,addr),/metadata base mismatch/);
  return {positive:true,wrongBaseRejected:true};
 },'public mint guard');
 console.log('TENIO_MAINNET_MINT_GUARD '+JSON.stringify({passed:verified.length,rpcHosts:verified.map(x=>new URL(x.url).hostname),positive:true,wrongBaseRejected:true,readOnly:true}));
}
