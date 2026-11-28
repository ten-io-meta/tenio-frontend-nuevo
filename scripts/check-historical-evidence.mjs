import assert from 'node:assert/strict';
import {keccak256} from 'ethers';
const addresses=['0x8Cfc6b16B01604c83bef1e315d6693d2e7dA43Ad','0x7c88fabe05fd373d56a728f9896f87ede10db789'];
const nodes=['https://eth.drpc.org','https://eth.llamarpc.com','https://ethereum-rpc.publicnode.com','https://ethereum.public.blockpi.network/v1/rpc/public','https://rpc.flashbots.net'];
const json=async (url,options={})=>{const r=await fetch(url,{...options,signal:AbortSignal.timeout(18000),redirect:'error'});if(!r.ok)throw Error('HTTP '+r.status);return r.json()};
const allowed=new Set(['eth_chainId','eth_getBlockByNumber','eth_getTransactionReceipt','eth_getTransactionByHash','eth_getCode']);
async function rpc(url,method,params){assert(allowed.has(method));const j=await json(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})});if(j.error||j.result==null)throw Error(method+' unavailable');return j.result;}
async function consensus(task,label){const results=await Promise.allSettled(nodes.map(async url=>{assert.equal(await rpc(url,'eth_chainId',[]),'0x1');return {host:new URL(url).hostname,value:await task(url)}}));const ok=results.filter(x=>x.status==='fulfilled').map(x=>x.value);for(let i=0;i<results.length;i++)if(results[i].status==='rejected')console.log('HISTORY_RPC_UNAVAILABLE',label,new URL(nodes[i]).hostname,String(results[i].reason?.message));if(ok.length<2)return {status:'INCONCLUSIVE',providers:ok.map(x=>x.host)};for(const x of ok)assert.deepEqual(x.value,ok[0].value,label+' disagreement');return {status:'CONFIRMED',providers:ok.map(x=>x.host),...ok[0].value};}
const timestamp=b=>new Date(Number(BigInt(b.timestamp))*1000).toISOString();
const genesisBlock='0x'+(19884434).toString(16);
const claimed=await consensus(async url=>{const b=await rpc(url,'eth_getBlockByNumber',[genesisBlock,false]);return {block:Number(BigInt(b.number)),blockHash:b.hash,timestamp:timestamp(b)}},'claimed genesis block');
console.log('TENIO_HISTORICAL_BLOCK '+JSON.stringify(claimed));
for(const address of addresses){
 let explorer;
 try{explorer=await json('https://eth.blockscout.com/api/v2/addresses/'+address);}catch(e){console.log('TENIO_HISTORY '+JSON.stringify({address,status:'INCONCLUSIVE',reason:String(e.message)}));continue;}
 const tx=explorer.creation_transaction_hash??explorer.creation_tx_hash;
 if(!/^0x[0-9a-f]{64}$/i.test(tx??'')){console.log('TENIO_HISTORY '+JSON.stringify({address,status:'INCONCLUSIVE',reason:'creation transaction not supplied by explorer'}));continue;}
 const result=await consensus(async url=>{
  const receipt=await rpc(url,'eth_getTransactionReceipt',[tx]);
  const transaction=await rpc(url,'eth_getTransactionByHash',[tx]);
  assert.equal(receipt.contractAddress?.toLowerCase(),address.toLowerCase(),'creation address mismatch');
  assert.equal(receipt.status,'0x1');
  const b=await rpc(url,'eth_getBlockByNumber',[receipt.blockNumber,false]);assert.equal(b.hash,receipt.blockHash);
  return {transactionHash:tx,block:Number(BigInt(b.number)),blockHash:b.hash,timestamp:timestamp(b),deployer:transaction.from};
 },address);
 console.log('TENIO_HISTORY '+JSON.stringify({address,...result}));
}
console.log('Historical evidence is read-only; INCONCLUSIVE results are not treated as proof of deployment or global priority.');
