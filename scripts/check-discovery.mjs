import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { checkStaticDocument } from './discovery-security.mjs';
const root='public';
const base='https://ten-io-fragments.vercel.app';
const langs=['es','en'];
const sitemap=readFileSync(join(root,'sitemap.xml'),'utf8');
const locations=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
assert.equal(new Set(locations).size,locations.length,'duplicate sitemap URLs');
const expected=[base+'/'];
const all=[];
for(const lang of langs){
 for(const name of readdirSync(join(root,'discover',lang)).filter(n=>n.endsWith('.html'))){
  const rel='/discover/'+lang+'/'+name;
  const html=readFileSync(join(root,rel),'utf8');
  checkStaticDocument(html,rel);
  expected.push(base+rel);all.push({rel,html});
  assert(html.includes('<html lang="'+lang+'">'),rel+' language');
  assert(html.includes('rel="canonical" href="'+base+rel+'"'),rel+' canonical');
  for(const other of langs){assert(html.includes('hreflang="'+other+'" href="'+base+'/discover/'+other+'/'+name+'"'),rel+' alternate');assert(existsSync(join(root,'discover',other,name)),rel+' translated file');}
  assert(html.includes('<main>')&&html.includes('<h1>'),rel+' readable content');
  const match=html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert(match,rel+' JSON-LD');const json=JSON.parse(match[1]);assert(Array.isArray(json['@graph']),rel+' graph');
  for(const m of html.matchAll(/href="(\/discover\/[^"#?]+)"/g))assert(existsSync(join(root,m[1])),rel+' broken link '+m[1]);
 }
}
assert.deepEqual(locations.sort(),expected.sort(),'sitemap coverage');
assert.equal(all.length,50,'bilingual public pages');
for(const lang of langs){const ash=all.find(x=>x.rel==='/discover/'+lang+'/ashes.html');assert(ash&&ash.html.includes('The network never forgets.'));assert(!/<(?:video|audio|iframe)\b/i.test(ash.html),'ashes must not host playback');}
assert(readFileSync(join(root,'robots.txt'),'utf8').includes('Sitemap: '+base+'/sitemap.xml'),'robots sitemap');
const reached=new Set(['/discover/es/index.html']);const queue=[...reached];while(queue.length){const p=queue.pop();const h=all.find(x=>x.rel===p)?.html||'';for(const m of h.matchAll(/href="(\/discover\/[^"#?]+\.html)"/g)){if(!reached.has(m[1])){reached.add(m[1]);queue.push(m[1]);}}}
assert.equal(reached.size,all.length,'unreachable documentation pages');
console.log('Discovery checks passed:',all.length,'HTML pages;',locations.length,'sitemap URLs; all reachable.');

const config=JSON.parse(readFileSync('vercel.json','utf8'));
assert.deepEqual(config.rewrites,[{source:'/vault',destination:'/index.html'},{source:'/app',destination:'/index.html'}],'unexpected rewrite or SPA fallback');
const docsHeaders=config.headers.find(x=>x.source==='/discover/:path*');
assert(docsHeaders,'missing documentation headers');
const headers=Object.fromEntries(docsHeaders.headers.map(h=>[h.key.toLowerCase(),h.value]));
for(const d of ["default-src 'none'","script-src 'none'","connect-src 'none'","frame-ancestors 'none'","form-action 'none'","base-uri 'none'"])assert(headers['content-security-policy'].split(';').map(s=>s.trim()).includes(d),'missing CSP directive '+d);
assert.equal(headers['x-frame-options'],'DENY');
assert(!config.headers.some(x=>x.source!=='/discover/:path*'&&x.headers.some(h=>h.key.toLowerCase()==='content-security-policy')),'CSP must not apply to wallet app');
const globalHeaders=Object.fromEntries(config.headers.find(x=>x.source==='/(.*)').headers.map(h=>[h.key.toLowerCase(),h.value]));
assert.equal(globalHeaders['x-content-type-options'],'nosniff');
const shell=readFileSync('index.html','utf8');
assert(shell.includes('<div id="root"><nav')&&shell.includes('/discover/es/index.html')&&shell.includes('/discover/en/index.html'),'static navigation fallback missing');
assert(!shell.includes('<footer style='),'unreachable footer regression');
const app=readFileSync('src/App.jsx','utf8');
assert(app.includes('/discover/es/index.html')&&app.includes('/discover/en/index.html'),'hydrated app navigation missing');
const sample='<html><head><script type="application/ld+json">{"@context":"https://schema.org"}</script></head><body><a href="/discover/es/index.html">TEN.IO</a></body></html>';
checkStaticDocument(sample,'positive control');
const negatives=['<script>alert(1)</script>','<iframe src="/"></iframe>','<a href="javascript:alert(1)">bad</a>','<a href="//example.com">bad</a>','<img src="/a" onerror="alert(1)">','<form action="/"></form>','<meta http-equiv="refresh" content="0;url=/">','<base href="/">','<a href="https://example.com">bad</a>','<a href="https://github.com@evil.example/">bad</a>','<a href="https://github.com:444/">bad</a>','<a href="&#106;avascript:alert(1)">bad</a>'];
for(const [i,payload] of negatives.entries())assert.throws(()=>checkStaticDocument(sample.replace('</body>',payload+'</body>'),'negative '+i),'unsafe fixture accepted '+i);
console.log('Discovery security controls passed:',negatives.length,'negative fixtures; CSP and route scope; navigation source checks.');

const {ipfsMediaPath,parseNftMedia}=await import('../src/web3/nft-media.mjs');
const known='bafybeihwpcyqdjs7iw3jdgmtpcn5wtqrzmu4ze2trxvufyg4dicg2i5h3m';
assert.equal(ipfsMediaPath('ipfs://'+known+'/umbral.png'),known+'/umbral.png');
for(const uri of ['javascript:alert(1)','https://evil.example/ipfs/'+known,'ipfs://'+known+'/../a','ipfs://'+known+'/%2e%2e/a','https://ipfs.io@evil.example/ipfs/'+known,'https://ipfs.io/ipfs/'+known+'?x=1'])assert.equal(ipfsMediaPath(uri),null);
assert.deepEqual(parseNftMedia({name:'UMBRAL',image:'ipfs://'+known+'/umbral.png',animation_url:'https://evil.example/video.mp4'}),{name:'UMBRAL',imagePath:known+'/umbral.png',videoPath:null});
console.log('NFT media URL negative controls passed.');

const {recoverLegacyUmbralMedia}=await import('../src/web3/nft-media.mjs');
const legacyContext={networkName:'Ethereum Mainnet',contract:'0x841c6a8e1858fd7daf25824e4d305ff06bd7a525',tokenId:'2',uri:'ipfs://bafybeihwpcyqdjs7iw3jdgmtpcn5wtqrzmu4ze2trxvufyg4dicg2i5h3m/metadata.json'};
assert.equal(recoverLegacyUmbralMedia(legacyContext).videoPath,'bafybeig4e4w6zujs7p3oy76r2lkebmkdau3brj25slsurbrlhas4fugqsu/umbral.mp4');
for(const wrong of [{networkName:'Sepolia'},{contract:'0x0000000000000000000000000000000000000001'},{tokenId:'12'},{uri:'ipfs://bafybeihwpcyqdjs7iw3jdgmtpcn5wtqrzmu4ze2trxvufyg4dicg2i5h3m/0.json'}])assert.equal(recoverLegacyUmbralMedia({...legacyContext,...wrong}),null);
const candidate=JSON.parse(readFileSync('docs/umbral-metadata-v2/metadata.json','utf8'));
assert.equal(candidate.external_url,'https://tenio.eth.limo/');
assert.equal(parseNftMedia(candidate).videoPath,recoverLegacyUmbralMedia(legacyContext).videoPath);
assert.equal(parseNftMedia(candidate).imagePath,recoverLegacyUmbralMedia(legacyContext).imagePath);
console.log('Legacy recovery scope and corrected metadata candidate passed.');

// Coverage must be visible and cited, never asserted as sameAs identity.
const coverageUrls=["https://www.evmgazette.com/p/evm-gazette-november-3-2025","https://news.bacoor.io/erc-8060-native-eth-nfts/"];
for(const lang of langs)for(const name of ['history','standards']){
 const entry=all.find(x=>x.rel==='/discover/'+lang+'/'+name+'.html');assert(entry);
 const m=entry.html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);const nodes=JSON.parse(m[1])['@graph'];
 const page=nodes.find(n=>n['@type']==='WebPage');const org=nodes.find(n=>n['@type']==='Organization');
 for(const url of coverageUrls){assert(entry.html.includes('href="'+url+'"'));assert(page.citation.includes(url));assert(!org.sameAs.includes(url));checkStaticDocument(sample.replace('</body>','<a href="'+url+'">source</a></body>'),'coverage positive');}
}
for(const url of ['https://www.evmgazette.com/other','https://news.bacoor.io/other','https://news.bacoor.io/erc-8060-native-eth-nfts/?tracking=1'])assert.throws(()=>checkStaticDocument(sample.replace('</body>','<a href="'+url+'">bad</a></body>'),'coverage negative'));
console.log('External coverage citations, bilingual visibility and exact URL controls passed.');
