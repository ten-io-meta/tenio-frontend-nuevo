import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const cid='bafybeiaciqydu4qfho5cl4n2zzvyjdnbbtb5wamdtgtlmbcjkp2lalniiu';
const manifest=JSON.parse(await readFile('release-evidence/manifest.json','utf8'));
assert.equal(manifest.files.length,58);
const sha=b=>createHash('sha256').update(b).digest('hex');
const bases=['https://ipfs.io/ipfs/'+cid+'/','https://'+cid+'.ipfs.dweb.link/','https://gateway.pinata.cloud/ipfs/'+cid+'/','https://'+cid+'.ipfs.inbrowser.link/'];
async function probe(base,f){
  try{
    const url=base+(f.path==='index.html'?'':f.path);
    const r=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(20000)});
    if(r.status!==200){await r.body?.cancel();return {path:f.path,status:r.status,match:false};}
    const hash=createHash('sha256');let n=0;
    for await(const chunk of r.body){n+=chunk.length;if(n>f.bytes+65536)throw Error('body exceeds bound');hash.update(chunk);}
    return {path:f.path,status:r.status,match:n===f.bytes&&hash.digest('hex')===f.sha256,bytes:n,type:r.headers.get('content-type'),csp:r.headers.get('content-security-policy'),robots:r.headers.get('x-robots-tag')};
  }catch(e){return {path:f.path,match:false,error:String(e.message)};}
}
const root=manifest.files.find(f=>f.path==='index.html');
assert.equal(root.sha256,'70dbb5e89dbefd425e0a588a52423a577e6d8fcc434c34054b1c2af93f23b59c');
const candidates=await Promise.all(bases.map(async base=>({base,result:await probe(base,root)})));
console.log('TENIO_GATEWAY_ROOT '+JSON.stringify(candidates));
const usable=candidates.filter(x=>x.result.match);
if(!usable.length){console.log('TENIO_GATEWAY_RESULT INCONCLUSIVE: no public gateway returned matching root bytes');process.exitCode=1;}
else{
  const base=usable[0].base;
  const results=[];
  for(let i=0;i<manifest.files.length;i+=8){results.push(...await Promise.all(manifest.files.slice(i,i+8).map(f=>probe(base,f))));}
  const mismatches=results.filter(x=>!x.match);
  console.log('TENIO_GATEWAY_RESULT '+JSON.stringify({cid,base,verified:results.length-mismatches.length,total:results.length,mismatches,selectedHeaders:results.filter(x=>['index.html','discover/es/umbral.html','og-tenio.jpg','robots.txt'].includes(x.path))}));
  assert.equal(mismatches.length,0,'gateway did not return exact package; release gate remains blocked');
}
