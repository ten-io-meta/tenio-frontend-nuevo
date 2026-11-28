import ArchiveNav,{useArchiveLanguage} from "./ArchiveNav";
import "./Vault.css";
export default function MusicArchive(){
 const [lang,setLang]=useArchiveLanguage(),es=lang==="es";
 return <div className="vault-page archive-page music-page"><ArchiveNav lang={lang} onLanguage={setLang}/><header className="vault-header"><p className="archive-kicker">TEN.IO / SOUND ARCHIVE</p><h1>MUSIC ARCHIVE</h1><p>{es?"Escucha la música de TEN.IO. No necesitas una cartera ni un NFT.":"Listen to TEN.IO music. No wallet or NFT required."}</p><div className="archive-links"><a href={"/discover/"+lang+"/music.html"}>{es?"Universo musical":"Music universe"} →</a><a href="https://open.spotify.com/playlist/2adgrdcBmuMbsYxiDHSRiy" target="_blank" rel="noopener noreferrer">{es?"Abrir Spotify":"Open Spotify"} ↗</a></div></header><div className="music-player"><iframe title="TEN.IO — Spotify Archive" src="https://open.spotify.com/embed/playlist/2adgrdcBmuMbsYxiDHSRiy" width="100%" height="640" frameBorder="0" allow="encrypted-media; fullscreen; picture-in-picture" loading="lazy"/></div></div>;
}
