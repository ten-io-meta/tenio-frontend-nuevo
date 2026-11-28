import assert from 'node:assert/strict';
import {readdir,readFile,lstat,writeFile,mkdir} from 'node:fs/promises';
import {join,relative} from 'node:path';
import {createHash} from 'node:crypto';
const root='dist', origin='https://ten-io-fragments.vercel.app';
const addresses=['0x841c6a8e1858fd7daf25824e4d305ff06bd7a525','0x47c049d0441dae4d06fd7e8d512e4e91b7e92e77'];
const sha=b=>createHash('sha256').update(b).digest('hex');
const entries=[];
async function visit(dir){
 for(const name of (await readdir(dir)).sort()){
  const file=join(dir,name),p=relative(root,file).replaceAll('\\','/'),s=await lstat(file);
  assert(!s.isSymbolicLink(),'symlink '+p);
  if(s.isDirectory()){assert(/^(?:assets|discover|discover\/(?:es|en))$/.test(p),'unexpected directory '+p);await visit(file);continue;}
  assert(s.isFile(),'unexpected file type '+p);
  assert(/^(?:index\.html|modals-tenio\.js|og-tenio\.jpg|umbral-web\.mp4|que-es-tenio\.html|robots\.txt|sitemap\.xml|b6c736ab18a146f7bb5d761e721edf68\.txt|google618dff51bd78fcd0\.html|vite\.svg|assets\/[A-Za-z0-9_.-]+\.(?:js|css)|discover\/style\.css|discover\/(?:es|en)\/[a-z0-9-]+\.html)$/.test(p),'unexpected build file '+p);
  const bytes=await readFile(file);entries.push({path:p,bytes:bytes.length,sha256:sha(bytes)});
  if(p.endsWith('.html')&&p.startsWith('discover/')){
   const html=bytes.toString('utf8');assert(html.includes('rel="canonical" href="'+origin+'/'+p+'"'),'wrong canonical '+p);
  }
 }
}
await visit(root);
assert.equal(await readFile(join(root,'b6c736ab18a146f7bb5d761e721edf68.txt'),'utf8'),'b6c736ab18a146f7bb5d761e721edf68','IndexNow verification key must match exact public file');
assert.equal(await readFile(join(root,'google618dff51bd78fcd0.html'),'utf8'),'google-site-verification: google618dff51bd78fcd0.html','Google verification file must match uploaded bytes');
const video=entries.find(x=>x.path==='umbral-web.mp4');
assert(video,'missing local UMBRAL video');
assert.equal(video.bytes,2448395,'UMBRAL video size mismatch');
assert.equal(video.sha256,'e44691f854c6e6e2a13423033cdc2208dc3d0823db177c37eb5fbcb5424342a3','UMBRAL video SHA-256 mismatch');
entries.sort((a,b)=>a.path.localeCompare(b.path,'en'));
assert.equal(entries.filter(x=>/^discover\/(?:es|en)\/.*\.html$/.test(x.path)).length,50);
const rootHtml=await readFile(join(root,'index.html'),'utf8');
assert(rootHtml.includes('href="'+origin+'/"'));
const js=rootHtml.match(/src="(\/assets\/[^"]+\.js)"/)?.[1];assert(js,'missing entry asset');
const bundle=(await readFile(join(root,js),'utf8')).toLowerCase();
for(const addr of addresses)assert(bundle.includes(addr),'missing expected production address');
assert(!bundle.includes('127.0.0.1:8545'),'local RPC in release bundle');
assert(rootHtml.includes('https://ipfs.io/ipfs/bafybeihwpcyqdjs7iw3jdgmtpcn5wtqrzmu4ze2trxvufyg4dicg2i5h3m/umbral.png'),'expected public social preview missing');
assert(bundle.includes('wallet_watchasset')&&bundle.includes('animation_url'),'NFT inspection/import path missing');
assert(!bundle.includes('bafybeigdqexample'),'placeholder image in release bundle');
const sitemap=await readFile(join(root,'sitemap.xml'),'utf8');
assert.equal([...sitemap.matchAll(/<loc>/g)].length,51);
for(const m of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)){assert(m[1].startsWith(origin+'/'));const p=m[1].slice(origin.length+1)||'index.html';assert(entries.some(e=>e.path===p),'sitemap missing build file '+p);}
const manifest={gitCommit:process.env.GITHUB_SHA??null,canonicalOrigin:origin,files:entries,publicHtmlPages:50,sitemapUrls:51,productionContractAddresses:addresses};
await mkdir('release-evidence',{recursive:true});await writeFile('release-evidence/manifest.json',JSON.stringify(manifest,null,2)+'\n');
console.log('TENIO_RELEASE_ARTIFACT '+JSON.stringify({gitCommit:manifest.gitCommit,files:entries.length,manifestSha256:sha(await readFile('release-evidence/manifest.json')),indexSha256:entries.find(e=>e.path==='index.html').sha256,entryAsset:js,entryAssetSha256:entries.find(e=>e.path===js.slice(1)).sha256}));

// Only the allowlisted public build inventory is logged, never file contents or environment values.
console.log('TENIO_FILE_HASHES '+JSON.stringify(entries));
