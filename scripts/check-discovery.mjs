import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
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
assert(readFileSync(join(root,'robots.txt'),'utf8').includes('Sitemap: '+base+'/sitemap.xml'),'robots sitemap');
const reached=new Set(['/discover/es/index.html']);const queue=[...reached];while(queue.length){const p=queue.pop();const h=all.find(x=>x.rel===p)?.html||'';for(const m of h.matchAll(/href="(\/discover\/[^"#?]+\.html)"/g)){if(!reached.has(m[1])){reached.add(m[1]);queue.push(m[1]);}}}
assert.equal(reached.size,all.length,'unreachable documentation pages');
console.log('Discovery checks passed:',all.length,'HTML pages;',locations.length,'sitemap URLs; all reachable.');
