import {useState} from "react";
export function useArchiveLanguage(){
 const [lang,setLang]=useState(()=>{try{return localStorage.getItem("lang")==="en"?"en":"es"}catch{return "es"}});
 return [lang,next=>{setLang(next);document.documentElement.lang=next;try{localStorage.setItem("lang",next)}catch{}}];
}
export default function ArchiveNav({lang,onLanguage}){
 const es=lang!=="en";
 return <nav className="archive-nav" aria-label={es?"Navegación TEN.IO":"TEN.IO navigation"}><a className="archive-brand" href={"/discover/"+lang+"/index.html"}>TEN<span>.</span>IO</a><div className="archive-links"><a href={"/discover/"+lang+"/index.html"}>{es?"Explorar":"Explore"}</a><a href="/#/vault">Vault</a><a href="/#/music">{es?"Música":"Music"}</a><a href={"/discover/"+lang+"/ashes.html"}>{es?"Cenizas":"Ashes"}</a><a className="archive-mint" href={"/?lang="+lang+"#mint"}>{es?"Participar en UMBRAL":"Participate in UMBRAL"}</a></div>{onLanguage&&<div className="archive-langs"><button aria-pressed={es} onClick={()=>onLanguage("es")}>ES</button><button aria-pressed={!es} onClick={()=>onLanguage("en")}>EN</button></div>}</nav>;
}
