import assert from 'node:assert/strict';
import {readdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {checkStaticDocument} from './discovery-security.mjs';
const profiles={
 github:'https://github.com/ten-io-meta',
 youtube:'https://youtube.com/@TenIO-t1y',
 tiktok:'https://tiktok.com/@ten.io.metaverse',
 instagram:'https://www.instagram.com/ten.io.metaverse/',
 x:'https://x.com/ten_IO_META',
 spotify:'https://open.spotify.com/artist/2U0v8YfjkZ1iGGvyidiQKu',
 apple:'https://music.apple.com/us/artist/ten-io/1810415573'
};
const official='https://tenio.eth.limo/';
let count=0,visible=0;
for(const lang of ['es','en']){
 const folder=join('dist','discover',lang),es=lang==='es';
 for(const name of readdirSync(folder).filter(n=>n.endsWith('.html'))){
  const path=join(folder,name);
  let html=readFileSync(path,'utf8').replaceAll('https://youtube.com/@TENIO',profiles.youtube);
  const match=html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert(match,path);
  const data=JSON.parse(match[1]);
  const org=data['@graph'].find(n=>n['@type']==='Organization');assert(org,path);
  const canonical=html.match(/rel="canonical" href="([^"]+)"/)?.[1];
  assert(canonical?.startsWith('https://ten-io-fragments.vercel.app/'),path+' canonical must remain unchanged');
  org.alternateName=[...new Set([...(org.alternateName||[]),'Ten IO','TENIO'])];
  org.sameAs=Object.values(profiles);
  // The ENS website is the public identity, not a change to the search canonical.
  html=html.replace(match[0],'<script type="application/ld+json">'+JSON.stringify(data).replaceAll('<','\\u003c')+'</script>');
  if(['index.html','music.html','ecosystem.html'].includes(name)){
   const items=[['TEN.IO · tenio.eth',official],['Spotify · '+(es?'perfil del artista':'artist profile'),profiles.spotify],['Apple Music',profiles.apple],['YouTube',profiles.youtube],['TikTok',profiles.tiktok],['Instagram',profiles.instagram],['X',profiles.x],['GitHub · TEN.IO Meta',profiles.github]];
   const section='<section><h2>'+(es?'Canales oficiales de TEN.IO':'Official TEN.IO channels')+'</h2><p>'+(es?'Ten IO es el nombre artístico de TEN.IO. Su identidad ENS es tenio.eth. La web oficial reúne el universo audiovisual y la investigación pública.':'Ten IO is the artist name of TEN.IO. Its ENS identity is tenio.eth. The official website connects the audiovisual universe and public research.')+'</p><ul>'+items.map(([label,url])=>'<li><a href="'+url+'">'+label+'</a></li>').join('')+'</ul></section>';
   assert(html.includes('</main>'),path);
   html=html.replace('</main>',section+'</main>');visible++;
  }
  checkStaticDocument(html,path);
  assert(html.includes('rel="canonical" href="'+canonical+'"'),path+' canonical changed');
  assert(!html.includes('https://youtube.com/@TENIO'),path+' stale link');
  writeFileSync(path,html);count++;
 }
}
assert.equal(count,50);assert.equal(visible,6);
console.log('TENIO_PUBLIC_IDENTITY '+JSON.stringify({pages:count,visiblePages:visible,profiles:Object.keys(profiles).length,canonicalUnchanged:true}));
