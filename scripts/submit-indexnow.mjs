// Manual, explicit submission only. No credentials or dependencies required.
import assert from 'node:assert/strict';
const origin='https://ten-io-fragments.vercel.app';
const key='b6c736ab18a146f7bb5d761e721edf68';
const keyLocation=origin+'/'+key+'.txt';
const args=process.argv.slice(2);
assert(args.length<=1&&(!args.length||args[0]==='--submit'),'Use no arguments for verification or --submit for one notification');
const get=async url=>{const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(15000)});assert.equal(r.status,200,'HTTP '+r.status+' '+url);return r.text();};
assert.equal(await get(keyLocation),key,'Published key mismatch');
const sitemap=await get(origin+'/sitemap.xml');
const urls=[...new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]))];
assert(urls.length>0&&urls.length<=10000,'Invalid sitemap count');
for(const url of urls){const u=new URL(url);assert.equal(u.origin,origin,'Foreign URL in sitemap');assert(!u.hash&&!u.username&&!u.password&&!u.search,'Unexpected URL');assert(u.pathname==='/'||/^\/discover\/(?:es|en)\/[a-z0-9-]+\.html$/.test(u.pathname),'Unexpected public path');}
console.log('Verified '+urls.length+' public sitemap URLs for '+origin);
if(args[0]==='--submit'){
 const r=await fetch('https://api.indexnow.org/indexnow',{method:'POST',headers:{'Content-Type':'application/json; charset=utf-8'},body:JSON.stringify({host:new URL(origin).hostname,key,keyLocation,urlList:urls}),redirect:'error',signal:AbortSignal.timeout(20000)});
 console.log('IndexNow HTTP '+r.status);
 assert([200,202].includes(r.status),'Submission rejected; investigate before retrying');
 console.log(r.status===202?'Received; key validation pending.':'Received; indexing is not guaranteed.');
}else console.log('Verification only; no URLs submitted.');
