import {useMemo,useState,useRef} from "react";
import {fragments} from "./data/fragments";
import ArchiveNav,{useArchiveLanguage} from "./ArchiveNav";
import "./Vault.css";
function slug(s){return String(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/(^-|-$)/g,"")}
function norm(s){return String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase()}
const pageSize=12;
export default function Vault(){
 const [lang,setLang]=useArchiveLanguage(),es=lang==="es";
 const [query,setQuery]=useState(""),[arc,setArc]=useState(""),[page,setPage]=useState(0);
 const grid=useRef(null);
 const arcs=useMemo(()=>[...new Map(fragments.map(f=>[f.fragment,f.arcTitle||f.fragment])).entries()].sort((a,b)=>String(a[0]).localeCompare(String(b[0]))),[]);
 const filtered=useMemo(()=>fragments.filter(f=>(!arc||f.fragment===arc)&&norm([f.title,f.fragment,f.arcTitle,f.character,f.location].join(" ")).includes(norm(query))),[query,arc]);
 const pages=Math.max(1,Math.ceil(filtered.length/pageSize)),current=Math.min(page,pages-1),visible=filtered.slice(current*pageSize,(current+1)*pageSize);
 const changePage=n=>{setPage(n);grid.current?.scrollIntoView({block:"start"})};
 return <div className="vault-page archive-page"><ArchiveNav lang={lang} onLanguage={setLang}/><header className="vault-header"><p className="archive-kicker">TEN.IO / AUDIOVISUAL ARCHIVE</p><h1>Fragment Vault</h1><p>{es?"Explora los registros audiovisuales por arco, título o personaje. Estos registros no son un recuento de NFT emitidos.":"Explore audiovisual records by arc, title or character. These records are not a count of minted NFTs."}</p><a className="back-link" href={"/discover/"+lang+"/catalog.html"}>{es?"Ver catálogo y contexto narrativo":"View catalog & narrative context"} →</a></header>
 <div className="archive-filter"><label>{es?"Buscar fragmentos":"Search fragments"}<input type="search" value={query} placeholder={es?"Título, arco, personaje…":"Title, arc, character…"} onChange={e=>{setQuery(e.target.value);setPage(0)}}/></label><label>{es?"Arco narrativo":"Narrative arc"}<select value={arc} onChange={e=>{setArc(e.target.value);setPage(0)}}><option value="">{es?"Todos los arcos":"All arcs"}</option>{arcs.map(([id,name])=><option key={id} value={id}>{id} · {name}</option>)}</select></label><button onClick={()=>{setQuery("");setArc("");setPage(0)}}>{es?"Limpiar filtros":"Clear filters"}</button></div>
 <div ref={grid} className="archive-results" role="status">{filtered.length} {es?"registros":"records"} · {es?"Página":"Page"} {current+1}/{pages}</div>
 <section className="vault-grid">{visible.map(item=><article className="vault-card" key={item.id}><a className="vault-card-link" href={"/#/fragment/"+item.id+"-"+slug(item.title)} aria-label={(es?"Abrir ":"Open ")+item.title}>{item.videoUrl?<video className="vault-video" src={item.videoUrl} muted loop playsInline preload="none" onMouseEnter={e=>e.currentTarget.play().catch(()=>{})} onMouseLeave={e=>{e.currentTarget.pause();e.currentTarget.currentTime=0}}/>:<div className="vault-placeholder">TEN.IO / {item.fragment}</div>}<div className="vault-info"><span>{item.season} / {item.fragment}</span><h2>{item.title}</h2><span>{es?"Abrir fragmento":"Open fragment"} ↗</span></div></a></article>)}</section>
 {!visible.length&&<p className="archive-results">{es?"No hay resultados con esos filtros.":"No results for those filters."}</p>}
 <div className="archive-pagination"><button disabled={current===0} onClick={()=>changePage(current-1)}>{es?"Anterior":"Previous"}</button><span>{current+1} / {pages}</span><button disabled={current+1>=pages} onClick={()=>changePage(current+1)}>{es?"Siguiente":"Next"}</button></div></div>;
}
