import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,readdirSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {checkStaticDocument} from './discovery-security.mjs';
const root='dist', old='https://ten-io-fragments.vercel.app', base='https://tenio.eth.limo';
const read=p=>readFileSync(join(root,p),'utf8');
const write=(p,s)=>writeFileSync(join(root,p),s);
const orgId=base+'/#tenio',siteId=base+'/#website';
const site={'@type':'WebSite','@id':siteId,url:base+'/',name:'TEN.IO',alternateName:['TEN IO','TEN.IO Meta'],publisher:{'@id':orgId},inLanguage:['es','en']};
const paths=[];let homeOrg;
for(const lang of ['es','en']){
 const names=readdirSync(join(root,'discover',lang)).filter(x=>x.endsWith('.html'));
 assert.equal(names.length,25);
 for(const name of names){
  const p='discover/'+lang+'/'+name,url=base+'/'+p;let html=read(p).replaceAll(old,base);
  const m=html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);assert(m,p);
  let data=JSON.parse(m[1]);const org=data['@graph'].find(x=>x['@type']==='Organization');assert(org,p);
  const prev=org['@id'];org['@id']=orgId;org.url=base+'/';org.alternateName=[...new Set([...(org.alternateName||[]),'TEN IO','TENIO'])];
  if(prev&&prev!==orgId)data=JSON.parse(JSON.stringify(data).replaceAll(JSON.stringify(prev),JSON.stringify(orgId)));
  const page=data['@graph'].find(x=>x['@type']==='WebPage');assert(page,p);page['@id']=url+'#page';page.url=url;page.isPartOf={'@id':siteId};
  data['@graph'].push(site);
  if(p==='discover/es/index.html')homeOrg=data['@graph'].find(x=>x['@type']==='Organization');
  html=html.replace(m[0],'<script type="application/ld+json">'+JSON.stringify(data).replaceAll('<','\\u003c')+'</script>');
  const sources=name==='standards.html'?'<li><a href="https://eips.ethereum.org/EIPS/eip-8060">ERC-8060 · Ethereum Improvement Proposals (Draft)</a></li>':name==='oecl.html'?'<li><a href="https://ethglobal.com/showcase/oecl-re6bv">OECL · ETHGlobal showcase</a></li>':'';
  if(sources){const anchor=name==='standards.html'?'<li><a href="https://github.com/ethereum/ERCs/blob/master/ERCS/erc-8060.md">':'<li><a href="https://github.com/ten-io-meta/open-erc-composition-laboratory">';assert(html.includes(anchor),p+' source anchor');html=html.replace(anchor,sources+anchor);}
  checkStaticDocument(html,p);
  assert(html.includes('rel="canonical" href="'+url+'"'),p+' canonical');
  for(const l of ['es','en'])assert(html.includes('hreflang="'+l+'" href="'+base+'/discover/'+l+'/'+name+'"'),p+' alternate');
  assert(!html.includes(old),p+' old origin');write(p,html);paths.push(url);
 }
}
assert(homeOrg);let shell=read('index.html').replaceAll(old,base).replace('EL UMBRAL — TEN.IO</title>','TEN.IO — Arte, música, UMBRAL e investigación Ethereum</title>').replace('Entrada oficial a EL UMBRAL. 1000 fragmentos en Ethereum: mint, burn con colateral y retorno parcial.','TEN.IO Meta (tenio.eth) es un proyecto independiente de arte, música e investigación Ethereum. Descubre UMBRAL, ERC-8060 y OECL.');
shell=shell.replace('</head>','<script type="application/ld+json">'+JSON.stringify({'@context':'https://schema.org','@graph':[homeOrg,site]})+'</script></head>');
assert(shell.includes('rel="canonical" href="'+base+'/"'));write('index.html',shell);
const sitemap=read('sitemap.xml').replaceAll(old,base);const urls=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);assert.deepEqual(urls.sort(),[base+'/',...paths].sort());write('sitemap.xml',sitemap);
write('robots.txt',read('robots.txt').replaceAll(old,base));
assert(read('robots.txt').includes('Sitemap: '+base+'/sitemap.xml'));
const llms=read('llms.txt');for(const m of llms.matchAll(/https:\/\/tenio\.eth\.limo\/(discover\/[^)\s]+)/g))assert(existsSync(join(root,m[1])),m[1]);
console.log('TENIO_ENS_DISCOVERY '+JSON.stringify({canonical:base,pages:paths.length,sitemap:urls.length,staticSecurity:true,sharedIdentity:true,aiIndex:true}));
