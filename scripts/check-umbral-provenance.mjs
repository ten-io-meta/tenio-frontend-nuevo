import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { keccak256, getAddress, encodeBase58, Interface, namehash } from 'ethers';
const address=getAddress('0x841c6a8e1858fd7daf25824e4d305ff06bd7a525');
const block='0x'+(26510298).toString(16);
const expectedHash='0x4ea55e352e81d0a52669ec97cc6d7ab871315cf54c0060ba615b30e932d0f74f';
const endpoints=['https://ethereum-rpc.publicnode.com','https://eth.drpc.org','https://ethereum.public.blockpi.network/v1/rpc/public'];
const sha=b=>createHash('sha256').update(b).digest('hex');
async function get(url,options={},limit=5000000){
  const r=await fetch(url,{...options,redirect:'error',signal:AbortSignal.timeout(20000)});
  if(!r.ok){await r.body?.cancel();return {status:r.status};}
  const chunks=[];let n=0;
  for await(const chunk of r.body){n+=chunk.length;if(n>limit)throw Error('response exceeds bound');chunks.push(chunk);}
  return {status:r.status,body:Buffer.concat(chunks),type:r.headers.get('content-type')};
}
async function rpc(url,method,params){
  assert(['eth_chainId','eth_getCode','eth_getBlockByNumber','eth_call'].includes(method));
  const r=await get(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})});
  if(!r.body)throw Error('RPC HTTP '+r.status);
  const j=JSON.parse(r.body);if(j.error||j.result==null)throw Error('RPC unavailable: '+method);return j.result;
}
const observations=await Promise.allSettled(endpoints.map(async url=>{
  assert.equal(await rpc(url,'eth_chainId',[]),'0x1');
  const header=await rpc(url,'eth_getBlockByNumber',[block,false]);
  const code=await rpc(url,'eth_getCode',[address,block]);
  assert.equal(header.hash,'0x849f2ebbe9b7fa23a692fba64484828e5abf0d96803b6965044f201043697138');
  assert.equal(keccak256(code),expectedHash);
  return code;
}));
for(let i=0;i<observations.length;i++)if(observations[i].status==='rejected')console.log('RPC_UNAVAILABLE',new URL(endpoints[i]).hostname,String(observations[i].reason?.message));
const good=observations.filter(x=>x.status==='fulfilled').map(x=>x.value);
assert(good.length>=2,'need two matching RPCs');assert(good.every(v=>v===good[0]));
const code=Buffer.from(good[0].slice(2),'hex');
const length=code.readUInt16BE(code.length-2);
assert(length>0&&length<512&&length+2<code.length,'invalid metadata length');
const trailer=code.subarray(code.length-2-length,code.length-2);
const compilerTag=Buffer.from('64736f6c6343','hex'), ipfsTag=Buffer.from('64697066735822','hex');
const s=trailer.indexOf(compilerTag), i=trailer.indexOf(ipfsTag);
const compiler=s>=0?[...trailer.subarray(s+6,s+9)].join('.'):null;
const ipfs=i>=0?encodeBase58(trailer.subarray(i+7,i+41)):null;
console.log('TENIO_BYTECODE_METADATA '+JSON.stringify({block:26510298,matchedRPCs:good.length,runtimeHash:expectedHash,compiler,ipfs,metadataLength:length,executableSha256:sha(code.subarray(0,code.length-length-2))}));
const local=readFileSync('contracts/UmbralFragmentV2_flat.sol');
const encoding=local[0]===255&&local[1]===254?'utf-16le':local[0]===254&&local[1]===255?'utf-16be':'utf-8';
const decoded=new TextDecoder(encoding,{fatal:true}).decode(local);
const utf8=Buffer.from(decoded);
const norm=Buffer.from(decoded.replace(/\r\n/g,'\n'));
console.log('TENIO_LOCAL_SOURCE '+JSON.stringify({encoding,rawSha256:sha(local),utf8Sha256:sha(utf8),normalizedSha256:sha(norm)}));
function inspectMetadata(m){
  return {compiler:m?.compiler?.version??null,settings:m?.settings?{optimizer:m.settings.optimizer,evmVersion:m.settings.evmVersion,viaIR:m.settings.viaIR??false,compilationTarget:m.settings.compilationTarget,metadata:m.settings.metadata}:null,sourceCount:Object.keys(m?.sources||{}).length,localFlatExactHash:Object.values(m?.sources||{}).some(x=>x.keccak256===keccak256(local)),localFlatUtf8Hash:Object.values(m?.sources||{}).some(x=>x.keccak256===keccak256(utf8)),localFlatNormalizedHash:Object.values(m?.sources||{}).some(x=>x.keccak256===keccak256(norm))};
}
async function probe(label,url,fn){
 try{const r=await get(url);let value={status:r.status};if(r.body)value={...value,...fn(JSON.parse(r.body))};console.log('TENIO_SOURCE_PROBE '+JSON.stringify({label,...value}));}
 catch(e){console.log('TENIO_SOURCE_PROBE '+JSON.stringify({label,error:String(e?.message).slice(0,180)}));}
}
await Promise.all([
 probe('Sourcify v2 full','https://sourcify.dev/server/v2/contract/1/'+address+'?fields=all',j=>({match:j.match,runtimeMatch:j.runtimeMatch,compiler:j.compilation?.compilerVersion,metadata:inspectMetadata(j.metadata),runtimeMatches:typeof j.runtimeBytecode?.onchainBytecode==='string'&&keccak256(j.runtimeBytecode.onchainBytecode)===expectedHash,sourcePaths:Object.keys(j.sources||{}).slice(0,60)})),
 probe('Blockscout','https://eth.blockscout.com/api/v2/smart-contracts/'+address,j=>({verified:j.is_verified,compiler:j.compiler_version,optimization:j.optimization_enabled,runs:j.optimization_runs,evm:j.evm_version,sourceMatches:typeof j.source_code==='string'&&keccak256(Buffer.from(j.source_code))===keccak256(local),sourceNormalizedMatches:typeof j.source_code==='string'&&keccak256(Buffer.from(j.source_code.replace(/^\uFEFF/,'').replace(/\r\n/g,'\n')))===keccak256(norm)})),
 ...(ipfs&&/^Qm[1-9A-HJ-NP-Za-km-z]{44}$/.test(ipfs)?['https://ipfs.io/ipfs/','https://dweb.link/ipfs/'].map(g=>probe('runtime metadata '+new URL(g).hostname,g+ipfs,inspectMetadata)):[])
]);
function base32(bytes){const alphabet='abcdefghijklmnopqrstuvwxyz234567';let v=0,bits=0,o='';for(const x of bytes){v=(v<<8)|x;bits+=8;while(bits>=5){bits-=5;o+=alphabet[(v>>bits)&31];}}if(bits)o+=alphabet[(v<<(5-bits))&31];return o;}
const contenthash='0xe301017012207b2b267bada73ffd82e6cc4ebc2ccfc1f2ef3be75065d8eb5ec90a167dd5dc5c';
const raw=Buffer.from(contenthash.slice(2),'hex');assert.equal(raw.subarray(0,2).toString('hex'),'e301');
const cid='b'+base32(raw.subarray(2));
const hosts=[['ENS','https://tenio.eth.limo/'],['IPFS','https://ipfs.io/ipfs/'+cid+'/'],['Production','https://ten-io-fragments.vercel.app/']];
const roots=await Promise.all(hosts.map(async ([name,url])=>{
 try{const r=await get(url,{},1000000);if(!r.body)return {name,status:r.status};
 const html=r.body.toString('utf8');return {name,status:r.status,sha256:sha(r.body),type:r.type,title:html.match(/<title[^>]*>([^<]{0,200})<\/title>/i)?.[1]??null,hasTenio:/TEN[.\s-]?IO|UMBRAL/i.test(html),hasDiscovery:html.includes('/discover/es/index.html'),scriptPaths:[...html.matchAll(/<script[^>]*\bsrc=["']([^"']+)["']/gi)].map(x=>x[1]).slice(0,10)};
 }catch(e){return {name,error:String(e?.message).slice(0,150)};}
}));
console.log('TENIO_ENS_CONTENT '+JSON.stringify({cid,roots,ensMatchesIpfs:!!roots[0].sha256&&roots[0].sha256===roots[1].sha256,ensMatchesProduction:!!roots[0].sha256&&roots[0].sha256===roots[2].sha256}));
console.log('Evidence collection only. Metadata lookup, compiler identification or matching HTML do not certify source equivalence or site safety.');
