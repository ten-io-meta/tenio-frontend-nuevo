import assert from 'node:assert/strict';
import {Interface,keccak256,namehash,formatEther,getAddress} from 'ethers';
import {readFileSync} from 'node:fs';
import {validateReserveSnapshot} from '../src/web3/financial-safety.mjs';
const addresses=Object.fromEntries(readFileSync('.env','utf8').split(/\r?\n/).filter(l=>/^VITE_CONTRACT_(MAINNET|SEPOLIA)=/.test(l)).map(l=>l.split('=').map(x=>x.trim())));
const addr=getAddress(addresses.VITE_CONTRACT_MAINNET.toLowerCase());
const abi=new Interface(JSON.parse(readFileSync('src/web3/UmbralFragment.json','utf8')));
const ensRegistry='0x00000000000c2e074ec69a0dfb2997ba6c7d2e1e';
const registry=new Interface(['function resolver(bytes32) view returns(address)']);
const resolver=new Interface(['function contenthash(bytes32) view returns(bytes)']);
const allowed=new Set(['eth_chainId','eth_getBlockByNumber','eth_getCode','eth_getBalance','eth_call']);
const endpoints=['https://ethereum-rpc.publicnode.com','https://eth.llamarpc.com'];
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
const final=await Promise.all(endpoints.map(async url=>{assert.equal(await rpc(url,'eth_chainId'),'0x1');return rpc(url,'eth_getBlockByNumber',['finalized',false]);}));
const common=final.reduce((a,b)=>BigInt(a.number)<BigInt(b.number)?a:b).number;
const node=namehash('tenio.eth');
async function snapshot(url){
 const block=await rpc(url,'eth_getBlockByNumber',[common,false]);
 const code=await rpc(url,'eth_getCode',[addr,common]);assert.notEqual(code,'0x','no runtime code');
 const [live,price,refund,cap,reserve,minted,balance,owner,strictERC8060]=await Promise.all([
 ...['totalSupply','MINT_PRICE','BURN_REFUND','MAX_SUPPLY','requiredReserve','mintedEver'].map(fn=>call(url,addr,abi,fn,[],common)),
 rpc(url,'eth_getBalance',[addr,common]).then(BigInt),
 call(url,addr,abi,'owner',[],common),call(url,addr,abi,'supportsInterface',['0x88495fe7'],common)]);
 validateReserveSnapshot({live,price,refund,cap,reserve,balance,minted});
 const ensResolver=await call(url,ensRegistry,registry,'resolver',[node],common);
 let contenthash=null;
 if(ensResolver!=='0x0000000000000000000000000000000000000000'){try{contenthash=await call(url,ensResolver,resolver,'contenthash',[node],common);}catch{}}
 return {block:String(BigInt(common)),blockHash:block.hash,runtimeHash:keccak256(code),codeBytes:(code.length-2)/2,live:String(live),minted:String(minted),cap:String(cap),priceEth:formatEther(price),refundEth:formatEther(refund),reserveEth:formatEther(reserve),balanceEth:formatEther(balance),surplusEth:formatEther(balance-reserve),owner,strictERC8060,ensResolver,contenthash};
}
const results=await Promise.all(endpoints.map(snapshot));assert.deepEqual(results[0],results[1],'Independent RPC snapshots differ');console.log('TENIO_CHAIN_EVIDENCE '+JSON.stringify(results[0]));
let verified=null;
try{const res=await fetch('https://sourcify.dev/server/v2/contract/1/'+addr+'?fields=runtimeBytecode.onchainBytecode,compilation,match,runtimeMatch',{signal:AbortSignal.timeout(18000)});if(res.ok){const x=await res.json();const code=x.runtimeBytecode?.onchainBytecode;verified={http:res.status,match:x.match??null,runtimeMatch:x.runtimeMatch??null,compiler:x.compilation?.compilerVersion??null,codeHashMatches:typeof code==='string'&&keccak256(code)===results[0].runtimeHash};}else verified={http:res.status};}
catch{verified={unavailable:true};}
console.log('TENIO_SOURCE_EVIDENCE '+JSON.stringify(verified));
let gateway;
try{const res=await fetch('https://tenio.eth.limo/',{signal:AbortSignal.timeout(18000),redirect:'manual'});gateway={status:res.status,type:res.headers.get('content-type'),redirect:res.status>=300&&res.status<400};await res.body?.cancel();}
catch{gateway={unavailable:true};}
console.log('TENIO_ENS_GATEWAY '+JSON.stringify(gateway));
console.log('Read-only block-pinned snapshot: no signer, no transaction, no ENS mutation. Source correspondence and ENS content review remain independent release gates.');
