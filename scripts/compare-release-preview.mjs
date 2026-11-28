import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const origin=process.env.TENIO_PREVIEW_URL;
const target=new URL(origin);
assert.equal(target.origin,origin);
assert.equal(target.protocol,'https:');
assert(target.hostname.endsWith('-tenios-projects.vercel.app'),'unexpected preview host');
// Use only for an explicitly approved reachable preview; never disable deployment protection.
const m=JSON.parse(await readFile('release-evidence/manifest.json','utf8'));
const results=[];
for(let i=0;i<m.files.length;i+=5){
 await Promise.all(m.files.slice(i,i+5).map(async f=>{
  const url=origin+'/'+(f.path==='index.html'?'':f.path);
  try{
   const r=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(20000)});
   if(r.status!==200){results.push({path:f.path,status:r.status,match:false});await r.body?.cancel();return;}
   const hash=createHash('sha256');let n=0;
   for await(const chunk of r.body){n+=chunk.length;if(n>f.bytes+100000)throw Error('response exceeds bound');hash.update(chunk);}
   results.push({path:f.path,status:r.status,match:n===f.bytes&&hash.digest('hex')===f.sha256});
  }catch(e){results.push({path:f.path,error:String(e.message),match:false});}
 }));
}
const mismatches=results.filter(x=>!x.match);
console.log('TENIO_PREVIEW_BYTES '+JSON.stringify({origin,matched:results.length-mismatches.length,total:results.length,mismatches}));
assert.equal(mismatches.length,0,'preview file mismatch or unavailable; do not publish');
