import assert from 'node:assert/strict';
import {Interface,keccak256,namehash,formatEther,getAddress} from 'ethers';
import {readFileSync} from 'node:fs';
import {validateReserveSnapshot} from '../src/web3/financial-safety.mjs';
const addresses=Object.fromEntries(readFileSync('.env','utf8').split(/\r?\n/).filter(l=>/^VITE_CONTRACT_(MAINNET|SEPOLIA)=/.test(l)).map(l=>l.split('=').map(x=>x.trim())));
const addr=getAddress(addresses.VITE_CONTRACT_SEPOLIA.toLowerCase());
const abi=new Interface(JSON.parse(readFileSync('src/web3/UmbralFragment.json','utf8')));
const ensRegistry='0x00000000000c2e074ec69a0dfb2997ba6c7d2e1e';
const registry=new Interface(['function resolver(bytes32) view returns(address)']);
const resolver=new Interface(['function contenthash(bytes32) view returns(bytes)']);
const allowed=new Set(['eth_chainId','eth_getBlockByNumber','eth_getCode','eth_getBalance','eth_call']);
// One endpoint per named provider; listed candidates are not proof of availability.
const endpoints=['https://ethereum-sepolia-rpc.publicnode.com','https://sepolia.drpc.org','https://ethereum-sepolia.blockpi.network/v1/rpc/public','https://gateway.tenderly.co/public/sepolia','https://public.1rpc.io/sepolia','https://eth-sepolia.api.onfinality.io/public','https://rpc.sepolia.ethpandaops.io','https://ethereum-sepolia-public.nodies.app','https://eth-sepolia-testnet.api.pocket.network'];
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
 for(let attempt=0;attempt<2;attempt++){
  const res=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(10000)});
  if(!res.ok){
   if(attempt===0&&(res.status===429||res.status>=500)){await new Promise(r=>setTimeout(r,1500));continue;}
   throw Error('RPC HTTP '+res.status+' for '+method);
  }
  const j=await res.json();
  if(j.error||j.result===undefined||j.result===null)throw Error('RPC result unavailable for '+method+' (code '+(Number.isInteger(j.error?.code)?j.error.code:'none')+')');
  return j.result;
 }
}
async function call(url,target,iface,fn,args,block){
 return iface.decodeFunctionResult(fn,await rpc(url,'eth_call',[{to:target,data:iface.encodeFunctionData(fn,args)},block]))[0];
}
const final=await collect(endpoints,async url=>{
 assert.equal(await rpc(url,'eth_chainId'),'0xaa36a7','wrong chain');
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
 const values=[];
 for(const fn of ['totalSupply','MINT_PRICE','BURN_REFUND','MAX_SUPPLY','requiredReserve','mintedEver']){
  await new Promise(r=>setTimeout(r,300)); values.push(await call(url,addr,abi,fn,[],common));
 }
 const [live,price,refund,cap,reserve,minted]=values;
 await new Promise(r=>setTimeout(r,300));const balance=BigInt(await rpc(url,'eth_getBalance',[addr,common]));
 await new Promise(r=>setTimeout(r,300));const owner=await call(url,addr,abi,'owner',[],common);
 await new Promise(r=>setTimeout(r,300));const strictERC8060=await call(url,addr,abi,'supportsInterface',['0x88495fe7'],common);
 // Preserve numeric observations even if an invariant fails; validate after comparing providers.
 let ensResolver=null,contenthash=null;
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
console.log('TENIO_SEPOLIA_EVIDENCE '+JSON.stringify({address:addr,chainId:11155111,...core(first),rpcHosts:observed.map(x=>new URL(x.url).hostname)}));
let source=null;
try{const res=await fetch('https://sourcify.dev/server/v2/contract/11155111/'+addr+'?fields=all',{signal:AbortSignal.timeout(20000)});if(res.ok){const x=await res.json();source={status:res.status,match:x.match,runtimeMatch:x.runtimeMatch,compiler:x.metadata?.compiler?.version,settings:x.metadata?.settings?{optimizer:x.metadata.settings.optimizer,evmVersion:x.metadata.settings.evmVersion}:null,runtimeMatches:typeof x.runtimeBytecode?.onchainBytecode==='string'&&keccak256(x.runtimeBytecode.onchainBytecode)===first.runtimeHash};}else source={status:res.status};}catch{source={unavailable:true};}
console.log('TENIO_SEPOLIA_SOURCE '+JSON.stringify(source));
console.log('Read-only Sepolia snapshot; no transactions. Source equivalence not implied by snapshot.');
