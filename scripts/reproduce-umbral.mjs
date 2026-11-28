import assert from 'node:assert/strict';
import { readFileSync,writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { getAddress,keccak256 } from 'ethers';
const [solc,outputPath]=process.argv.slice(2);
assert(solc&&outputPath);
const addr=getAddress('0x841c6a8e1858fd7daf25824e4d305ff06bd7a525');
const pinned='0x4ea55e352e81d0a52669ec97cc6d7ab871315cf54c0060ba615b30e932d0f74f';
const response=await fetch('https://sourcify.dev/server/v2/contract/1/'+addr+'?fields=all',{redirect:'error',signal:AbortSignal.timeout(30000)});
assert(response.ok,'Sourcify HTTP '+response.status);
let n=0;const chunks=[];
for await(const c of response.body){n+=c.length;assert(n<5000000,'response bound exceeded');chunks.push(c);}
const j=JSON.parse(Buffer.concat(chunks));
const path='UmbralFragmentV2.sol',name='UmbralFragmentV2';
const m=j.metadata;
assert.equal(m.compiler.version,'0.8.30+commit.73712a01');
assert.deepEqual(m.settings.compilationTarget,{[path]:name});
assert.deepEqual(Object.keys(m.sources),[path]);
assert.equal(m.settings.optimizer.enabled,true);assert.equal(m.settings.optimizer.runs,200);
assert.equal(m.settings.evmVersion,'prague');assert.equal(m.settings.viaIR??false,false);
assert.equal(m.settings.metadata.bytecodeHash,'ipfs');
assert.equal(keccak256(j.runtimeBytecode.onchainBytecode),pinned,'Sourcify runtime differs from independent RPC hash');
const src=j.sources?.[path]?.content??j.stdJsonInput?.sources?.[path]?.content;
assert(typeof src==='string'&&src.length>1000&&src.length<500000,'source missing or out of bounds');
assert.equal(keccak256(Buffer.from(src)),m.sources[path].keccak256,'source does not match metadata hash');
assert(!/^\s*import\b/m.test(src),'unexpected imports: no external resolver allowed');
const localRaw=readFileSync('contracts/UmbralFragmentV2_flat.sol');
const enc=localRaw[0]===255&&localRaw[1]===254?'utf-16le':localRaw[0]===254&&localRaw[1]===255?'utf-16be':'utf-8';
const local=new TextDecoder(enc,{fatal:true}).decode(localRaw);
function compile(content){
 const settings={optimizer:m.settings.optimizer,evmVersion:'prague',viaIR:false,metadata:m.settings.metadata,outputSelection:{'*':{'*':['evm.deployedBytecode.object','evm.deployedBytecode.immutableReferences','evm.deployedBytecode.linkReferences','abi']}}};
 const out=spawnSync(solc,['--standard-json'],{input:JSON.stringify({language:'Solidity',sources:{[path]:{content}},settings}),encoding:'utf8',maxBuffer:20000000,timeout:60000});
 assert.equal(out.status,0,'solc failed');
 const result=JSON.parse(out.stdout);const errors=(result.errors||[]).filter(e=>e.severity==='error');assert(!errors.length,JSON.stringify(errors));
 const artifact=result.contracts[path][name].evm.deployedBytecode;
 assert.deepEqual(artifact.immutableReferences||{},{});assert.deepEqual(artifact.linkReferences||{},{});
 return Buffer.from(artifact.object,'hex');
}
function executable(code){
 const len=code.readUInt16BE(code.length-2),start=code.length-2-len;
 assert(start>0&&len>0&&len<512);
 const trailer=code.subarray(start,code.length-2);
 assert((trailer[0]&0xe0)===0xa0,'not CBOR map');
 assert(trailer.includes(Buffer.from('64736f6c634300081e','hex')),'unexpected compiler CBOR tag');
 return code.subarray(0,start);
}
const chain=Buffer.from(j.runtimeBytecode.onchainBytecode.slice(2),'hex');
const verified=compile(src), historical=compile(local);
const sha=b=>createHash('sha256').update(b).digest('hex');
const result={compiler:m.compiler.version,settings:{evmVersion:'prague',optimizerRuns:200,viaIR:false},sourceKeccak:keccak256(Buffer.from(src)),localUtf8SourceKeccak:keccak256(Buffer.from(local)),deployedRuntimeHash:pinned,deployedExecutableSha256:sha(executable(chain)),verifiedFullMatch:verified.equals(chain),verifiedExecutableMatch:executable(verified).equals(executable(chain)),historicalFullMatch:historical.equals(chain),historicalExecutableMatch:executable(historical).equals(executable(chain)),verifiedBytes:verified.length,historicalBytes:historical.length,deployedBytes:chain.length};
console.log('TENIO_REPRODUCTION '+JSON.stringify(result));
assert(result.verifiedExecutableMatch,'verified source executable does not match deployed runtime');
writeFileSync(outputPath,src,{flag:'wx'});
