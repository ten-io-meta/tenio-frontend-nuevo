import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {checkStaticDocument} from './discovery-security.mjs';
const root='dist';
const groups=[
 {es:'Arte y música',en:'Art & music',items:[['music','Universo musical','Music universe'],['catalog','Catálogo audiovisual','Audiovisual catalog'],['umbral','UMBRAL','UMBRAL'],['ashes','Archivo de las Cenizas','Archive of Ashes']]},
 {es:'Tecnología e investigación',en:'Technology & research',items:[['standards','Estándares ERC','ERC standards'],['research','Investigación pública','Public research'],['oecl','Laboratorio OECL','OECL laboratory'],['adoption','Adopción externa','External adoption']]},
 {es:'Proyecto y transparencia',en:'Project & transparency',items:[['ecosystem','Ecosistema','Ecosystem'],['history','Historia y fuentes','History & sources'],['contracts','Contratos','Contracts'],['security','Seguridad y preguntas','Security & FAQ']]}
];
const css=readFileSync('scripts/discovery-layout.css','utf8');
writeFileSync(join(root,'discover/style.css'),css);
let count=0;
for(const lang of ['es','en']){
 const es=lang==='es',folder=join(root,'discover',lang);
 const names=readdirSync(folder).filter(n=>n.endsWith('.html')).sort();
 assert.equal(names.length,25);
 const url=key=>'/discover/'+lang+'/'+key+'.html';
 for(const name of names){
  const key=name.slice(0,-5),original=readFileSync(join(folder,name),'utf8');
  const head=original.match(/^[\s\S]*?<\/head>/)?.[0],body=original.match(/<main>([\s\S]*?)<\/main>/)?.[1],footer=original.match(/<footer>([\s\S]*?)<\/footer>/)?.[1];
  assert(head&&body&&footer,name+' original structure');
  const intro=body.match(/^<h1>[\s\S]*?<\/h1><p class="lead">[\s\S]*?<\/p>/)?.[0];assert(intro,name+' original intro');
  const rest=body.slice(intro.length);
  const sections=[];
  const rendered=rest.replace(/<section><h2>([\s\S]*?)<\/h2>/g,(_,heading)=>{
   assert(!/<[^>]+>/.test(heading),name+' complex heading');
   const id='section-'+(sections.length+1);sections.push({id,heading});
   return '<section id="'+id+'"><h2>'+heading+'</h2>';
  });
  assert(sections.length>=1);
  assert.equal(rendered.replace(/<section id="section-\d+">/g,'<section>'),rest,name+' content preservation');
  const link=(k,t)=>'<a href="'+url(k)+'"'+(key===k?' aria-current="page"':'')+'>'+t+'</a>';
  const nav=link('index',es?'Inicio':'Home')+groups.map(g=>'<div class="nav-group"><p>'+g[lang]+'</p>'+g.items.map(i=>link(i[0],i[es?1:2])).join('')+'</div>').join('');
  const group=groups.find(g=>g.items.some(i=>i[0]===key))||(key.startsWith('arc-')||key==='osaka'?groups[0]:null);
  const top='<header class="site-header"><div class="header-inner"><a class="brand" href="'+url('index')+'">TEN<span>.</span>IO</a><span class="header-caption">'+(es?'Arte · Ethereum · Investigación':'Art · Ethereum · Research')+'</span><div class="header-actions"><a class="language" href="/discover/'+(es?'en':'es')+'/'+name+'" hreflang="'+(es?'en':'es')+'" lang="'+(es?'en':'es')+'">'+(es?'EN':'ES')+'</a><a class="app-link" href="/?lang='+lang+'#mint">'+(es?'Participar en UMBRAL':'Participate in UMBRAL')+' ↗</a></div><details class="mobile-nav"><summary>'+(es?'Explorar secciones':'Explore sections')+'</summary><nav aria-label="'+(es?'Navegación móvil':'Mobile navigation')+'">'+nav+'</nav></details></div></header>';
  const side='<aside class="sidebar"><nav aria-label="'+(es?'Navegación principal':'Main navigation')+'">'+nav+'</nav></aside>';
  const cards=[
   ['music',es?'01 / Arte y sonido':'01 / Art & sound',es?'Escucha TEN.IO':'Listen to TEN.IO',es?'Música, narrativa y canales audiovisuales.':'Music, storytelling and audiovisual channels.'],
   ['umbral',es?'02 / Capítulo cero':'02 / Chapter zero','UMBRAL',es?'La colección de entrada y su funcionamiento.':'The introductory collection and how it works.'],
   ['catalog',es?'03 / Archivo':'03 / Archive',es?'Explora la saga':'Explore the saga',es?'Arcos narrativos y clips documentados.':'Documented narrative arcs and clips.'],
   ['standards',es?'04 / Ethereum':'04 / Ethereum','ERC-8060 · ERC-8098',es?'Propuestas, interfaces y alcance técnico.':'Proposals, interfaces and technical scope.'],
   ['oecl',es?'05 / Laboratorio':'05 / Laboratory','OECL',es?'Investigación experimental de estándares.':'Experimental research on standards.'],
   ['ashes',es?'06 / Fuego y memoria':'06 / Fire & memory',es?'Archivo de las Cenizas':'Archive of Ashes',es?'El ritual de la quema artística.':'The ritual of artistic burning.']
  ];
  const home=key==='index';
  const cardsHtml=home?'<div class="explore"><h2>'+(es?'Elige tu recorrido':'Choose your path')+'</h2><div class="card-grid">'+cards.map(c=>'<a class="explore-card'+(c[0]==='ashes'?' ashes-card':'')+'" href="'+url(c[0])+'"><span class="eyebrow">'+c[1]+'</span><strong>'+c[2]+'</strong><span>'+c[3]+'</span><span class="card-arrow" aria-hidden="true">↗</span></a>').join('')+'</div></div>':'';
  const toc='<nav class="page-index" aria-label="'+(es?'En esta página':'On this page')+'"><p>'+(es?'En esta página':'On this page')+'</p><ol>'+sections.map(s=>'<li><a href="#'+s.id+'">'+s.heading+'</a></li>').join('')+'</ol></nav>';
  const hero='<div class="page-intro'+(home?' home-intro':key==='ashes'?' ashes-intro':'')+'"><p class="eyebrow">'+(home?'TEN.IO / tenio.eth':group?.[lang]||'TEN.IO')+'</p>'+intro+(home?'<div class="hero-actions"><a class="primary-action" href="'+url('umbral')+'">'+(es?'Descubrir UMBRAL':'Discover UMBRAL')+'</a><a class="secondary-action" href="'+url('music')+'">'+(es?'Explorar música':'Explore music')+'</a></div>':key==='umbral'?'<div class="hero-actions"><a class="primary-action" href="/?lang='+lang+'#mint">'+(es?'Participar en UMBRAL · Mint':'Participate in UMBRAL · Mint')+'</a><a class="secondary-action" href="/?lang='+lang+'">'+(es?'Ver estado de la colección':'View collection status')+'</a></div>':'')+'</div>';
  const crumbs='<nav class="breadcrumbs" aria-label="'+(es?'Ruta de navegación':'Breadcrumb')+'">'+link('index',es?'Inicio':'Home')+(group?'<span aria-hidden="true">/</span><span>'+group[lang]+'</span>':'')+(key.startsWith('arc-')||key==='osaka'?'<span aria-hidden="true">/</span>'+link('catalog',es?'Catálogo':'Catalog'):'')+'</nav>';
  const output=head+'<body><a class="skip-link" href="#content">'+(es?'Saltar al contenido':'Skip to content')+'</a>'+top+'<div class="site-layout">'+side+'<main><div id="content" tabindex="-1">'+crumbs+hero+cardsHtml+'<div class="article-layout"><article>'+rendered+'</article>'+toc+'</div><div class="end-nav"><a href="#content">'+(es?'Volver arriba ↑':'Back to top ↑')+'</a>'+link('index',es?'Explorar TEN.IO':'Explore TEN.IO')+'</div></div><footer>'+footer+'</footer></main></div></body></html>\n';
  checkStaticDocument(output,lang+'/'+name);
  assert(output.includes(intro)&&output.includes(rendered)&&output.startsWith(head));
  writeFileSync(join(folder,name),output);count++;
 }
}
assert.equal(count,50);console.log('TENIO_UX_LAYOUT '+JSON.stringify({pages:count,originalContentPreserved:true,metadataPreserved:true,staticNavigation:true}));
