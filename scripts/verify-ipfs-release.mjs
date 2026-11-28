import assert from 'node:assert/strict';
import {readFile,readdir,lstat,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const [cid,root]=process.argv.slice(2);
assert(/^bafy[a-z2-7]{30,}$/.test(cid));
const manifest=JSON.parse(await readFile('release-evidence/manifest.json','utf8'));
const actual=[];
async function walk(dir,base=''){
 for(const f of await readdir(dir)){
  const p=base?base+'/'+f:f,s=await lstat(join(dir,f));
  assert(!s.isSymbolicLink());if(s.isDirectory())await walk(join(dir,f),p);else{assert(s.isFile());actual.push(p);}
 }
}
await walk(root);
assert.deepEqual(actual.sort(),manifest.files.map(x=>x.path).sort());
const sha=b=>createHash('sha256').update(b).digest('hex');
for(const f of manifest.files){const b=await readFile(join(root,f.path));assert.equal(b.length,f.bytes,f.path);assert.equal(sha(b),f.sha256,f.path);}
const alpha='abcdefghijklmnopqrstuvwxyz234567';
let acc=0,bits=0;const raw=[];
for(const c of cid.slice(1)){const v=alpha.indexOf(c);assert(v>=0);acc=(acc<<5)|v;bits+=5;if(bits>=8){bits-=8;raw.push((acc>>bits)&255);}}
assert.equal(raw[0],1);assert.equal(raw[1],0x70);assert.equal(raw[2],0x12);assert.equal(raw[3],0x20);assert.equal(raw.length,36);
const evidence={status:'OFFLINE_ONLY_NOT_PINNED',cid,proposedEnsContenthash:'0xe301'+Buffer.from(raw).toString('hex'),filesVerified:actual.length,carSha256:sha(await readFile('release-evidence/site.car')),gitCommit:manifest.gitCommit};
await writeFile('release-evidence/ipfs.json',JSON.stringify(evidence,null,2)+'\n');
console.log('TENIO_IPFS_OFFLINE '+JSON.stringify(evidence));
