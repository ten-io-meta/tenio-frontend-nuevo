import { useEffect, useMemo, useRef, useState } from "react";
import {discoverWallets,selectWallet,clearWallet,selectedWallet,requireWallet} from "./web3/wallet-session.mjs";
import { normalizeTokenId } from "./web3/financial-safety.mjs";
import {
  ensureNetwork,
  LOCAL_EVM_TEST,
  inferExpectedNetworkFromAddress,
  getChainId,
  getAccounts,
  getActiveAddressFromChain,
  getStats,
  getOwnedFragments,
  inspectOwnedNFT,
  mintNext,
  burn as burnTx,
  addToMetamask,
  withdrawAllSurplus,
  withdrawSurplus,
} from "./web3/TENIOFragmentConnection";
import "./App.css";
import MobileWalletHelp from "./MobileWalletHelp.jsx";
import {readNftMetadata,recoverLegacyUmbralMedia} from "./web3/nft-media.mjs";

/* ---------- i18n ---------- */
const T = {
  es: {
    brand: "TEN.IO Fragment",
    title: "EL UMBRAL – Frontend",
    btnConnect: "Conectar wallet",
    connectedYes: (acc) => `Conectado: ${acc}`,
    connectedNo: "Conectado: No conectado",

    statsTotal: "Total",
    statsMintedHist: "Minteados (histórico)",
    statsBurned: "Quemados",
    statsLive: "Vivos (holders)",
    statsAvail: "Disponibles (sin mintear)",

    mintPrice: "Mint",
    burnRefund: "Colateral (burn)",
    withdrawable: "Excedente retirable",

    loadingStats: "Cargando estadísticas…",
    mintAction: (n) => `Mintear fragmento #${n}`,
    minting: "Minteando…",

    burnInputPH: "ID a quemar / ver",
    burnBtn: "Quemar",
    burning: "Quemando…",
    burnNotePrefix: "Nota: al quemar recibes",
    burnNoteSuffix: "ETH (menos gas).",

    yourFrags: (n) => `🥚 Tus fragmentos (${n}):`,
    noFrags: "No tienes fragmentos.",
    addMM: "Añadir a MetaMask",

    ownerPanel: "🔑 Panel de Owner",
    withdrawAll: "Retirar excedente (todo)",
    withdrawPartialPH: "Monto parcial (ETH)",
    withdrawPartialBtn: "Retirar parcial…",
    ownerExcess: "Excedente disponible",

    lang_es: "ES",
    lang_en: "EN",
  },
  en: {
    brand: "TEN.IO Fragment",
    title: "THE THRESHOLD – Frontend",
    btnConnect: "Connect wallet",
    connectedYes: (acc) => `Connected: ${acc}`,
    connectedNo: "Connected: Not connected",

    statsTotal: "Total",
    statsMintedHist: "Minted (historical)",
    statsBurned: "Burned",
    statsLive: "Alive (holders)",
    statsAvail: "Available (unminted)",

    mintPrice: "Mint",
    burnRefund: "Collateral (burn)",
    withdrawable: "Withdrawable surplus",

    loadingStats: "Loading stats…",
    mintAction: (n) => `Mint fragment #${n}`,
    minting: "Minting…",

    burnInputPH: "ID to burn / view",
    burnBtn: "Burn",
    burning: "Burning…",
    burnNotePrefix: "Note: burning returns",
    burnNoteSuffix: "ETH (minus gas).",

    yourFrags: (n) => `🥚 Your fragments (${n}):`,
    noFrags: "You don't hold any fragments.",
    addMM: "Add to MetaMask",

    ownerPanel: "🔑 Owner Panel",
    withdrawAll: "Withdraw surplus (all)",
    withdrawPartialPH: "Partial amount (ETH)",
    withdrawPartialBtn: "Withdraw partial…",
    ownerExcess: "Available surplus",

    lang_es: "ES",
    lang_en: "EN",
  },
};

// Restore the public artwork locator used by production; NFT metadata is independent.
const defaultHeroPath="bafybeihwpcyqdjs7iw3jdgmtpcn5wtqrzmu4ze2trxvufyg4dicg2i5h3m/umbral.mp4";
const configuredHeroPath=(import.meta.env.VITE_UMBRAL_VIDEO_IPFS || "").trim().replace(/^ipfs:\/\//,"");
const heroPath=/^b[a-z2-7]+\/umbral\.mp4$/.test(configuredHeroPath)?configuredHeroPath:defaultHeroPath;
const heroHosts=["ipfs.io","aquamarine-impossible-yak-800.mypinata.cloud","gateway.pinata.cloud"];
const heroOriginal=(index)=>"https://"+heroHosts[index]+"/ipfs/"+heroPath;
const heroSources=["/umbral-web.mp4",...heroHosts.map((_,index)=>heroOriginal(index))];
const heroSource=index=>heroSources[index];
function UmbralArtwork({es}){
 const [attempt,setAttempt]=useState({index:0,cycle:0});
 const [loaded,setLoaded]=useState(false);
 const [motion,setMotion]=useState(()=>!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
 const {index,cycle}=attempt, exhausted=index>=heroSources.length;
 useEffect(()=>{
  const q=window.matchMedia("(prefers-reduced-motion: reduce)");
  const update=()=>setMotion(!q.matches);q.addEventListener("change",update);
  return ()=>q.removeEventListener("change",update);
 },[]);
 function advance(){
  setLoaded(false);
  setAttempt(old=>old.index===index&&old.cycle===cycle?{index:index+1,cycle}:old);
 }
 useEffect(()=>{
  if(loaded||exhausted)return;
  const timeout=setTimeout(()=>{
   setAttempt(old=>old.index===index&&old.cycle===cycle?{index:index+1,cycle}:old);
  },12000);
  return ()=>clearTimeout(timeout);
 },[loaded,index,cycle,exhausted]);
 return <div className="artwork-player">
  <div className="art-frame">{exhausted?<img className="art-poster" src="/og-tenio.jpg" alt={es?"Imagen de TEN.IO":"TEN.IO artwork"}/>:<video key={index+":"+cycle} className="video" src={heroSource(index)} poster="/og-tenio.jpg" playsInline loop controls muted autoPlay={motion} preload="metadata" onCanPlay={()=>setLoaded(true)} onError={advance}/>}</div>
  <div className="artwork-status" role="status">{exhausted?(es?"No se pudo cargar el vídeo local ni desde IPFS.":"Video unavailable locally and from IPFS.") : loaded?(es?"UMBRAL · activa el sonido si lo deseas.":"UMBRAL artwork · enable sound if desired."):(es?"Cargando la pieza original…":"Loading the original artwork…")}</div>
  <div className="artwork-links"><a className="umbral-link" href={heroOriginal(0)} target="_blank" rel="noopener noreferrer">{es?"Abrir vídeo original ↗":"Open original video ↗"}</a>{exhausted&&<button type="button" onClick={()=>{setLoaded(false);setAttempt(old=>({index:0,cycle:old.cycle+1}));}}>{es?"Reintentar":"Retry"}</button>}</div>
 </div>;
}

/* Deriva métricas coherentes desde on-chain */
function deriveNumbers(s) {
  return {total:s?.maxSupply??"—",burned:s?.burned??"—",live:s?.supplyLive??"—",minted:s?.mintedHistoric??"—",available:s?.availableToMint??"—"};
}

/* 🔁 Esperar a que modals-tenio.js esté cargado */
async function waitForModalsReady() {
  let retries = 30; // ~3s
  while (retries-- > 0) {
    if (
      window.showMintSuccessModal &&
      window.showBurnConfirmModal &&
      window.showBurnCompleteModal
    ) {
      return true;
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  console.warn("TENIO modals not ready");
  return false;
}

export default function App() {
  // ---- idioma ----
  const [lang, setLang] = useState(
    typeof window !== "undefined"
      ? (["es","en"].includes(new URLSearchParams(location.search).get("lang")) ? new URLSearchParams(location.search).get("lang") : localStorage.getItem("lang")) || "es"
      : "es"
  );
  const tr = T[lang] || T.es;
  const es=lang!=="en";
  useEffect(()=>{document.documentElement.lang=es?"es":"en";try{localStorage.setItem("lang",es?"es":"en");}catch{}},[es]);
  useEffect(()=>{const id=location.hash==="#mint"?"mint":location.hash==="#channel"?"channel":location.hash==="#collection"?"collection":null;if(id)requestAnimationFrame(()=>document.getElementById(id)?.scrollIntoView({block:"start"}));},[]);

  function changeLang(newLang) {
    setLang(newLang);
    try {
      localStorage.setItem("lang", newLang);
    } catch {}
  }

  // ---- blockchain state ----
  const [wallets,setWallets]=useState([]);
  const [walletChoice,setWalletChoice]=useState(null);
  const [choosing,setChoosing]=useState(false);
  const [connecting,setConnecting]=useState(false);
  const connectingRef=useRef(false);
  const cleanupWallet=useRef(()=>{});
  const walletEpoch=useRef(0);
  const [connected, setConnected] = useState(false);
  const [account, setAccount] = useState("");
  const [chainId, setChainId] = useState(null);
  const forceNet = LOCAL_EVM_TEST ? "sepolia" : "mainnet";

  const activeContract = useMemo(
    () => getActiveAddressFromChain(chainId, forceNet),
    [chainId, forceNet]
  );


  const [stats, setStats] = useState(null);
  const [refreshEpoch,setRefreshEpoch]=useState(0);
  const [loadingStats, setLoadingStats] = useState(false);
  const [statsError, setStatsError] = useState("");

  const [owned, setOwned] = useState([]);
  const [ownedError, setOwnedError] = useState("");
  const [ownedVerified,setOwnedVerified]=useState(false);
  const [connectError,setConnectError]=useState("");

  const [minting, setMinting] = useState(false);
  const [burning, setBurning] = useState(false);
  const [burnId, setBurnId] = useState("");

  const [withdrawing, setWithdrawing] = useState(false);
  const [withdrawPartialAmt, setWithdrawPartialAmt] = useState("");

  const expectedNetwork=inferExpectedNetworkFromAddress(activeContract);
  const networkMatches=expectedNetwork==="sepolia"?chainId==="0xaa36a7":expectedNetwork==="mainnet"?chainId==="0x1":false;
  const currentStats=networkMatches&&stats?.address===activeContract?stats:null;
  const ready=Boolean(connected&&account&&currentStats&&!statsError&&!loadingStats&&!connecting);
  // A verified current snapshot is required; unavailable RPC evidence never enables mint.
  const mintMetadataReady=Boolean(currentStats?.mintMetadataReady);
  const busy=minting||burning||withdrawing;
  const isOwner=Boolean(ready&&currentStats.owner.toLowerCase()===account.toLowerCase());

  useEffect(()=>{
    const stop=discoverWallets(window,setWallets);
    return ()=>{stop();cleanupWallet.current();clearWallet();};
  },[]);
  function resetWalletData(){
    walletEpoch.current++;setRefreshEpoch(v=>v+1);
    setStats(null);setOwned([]);setOwnedVerified(false);setStatsError("");setOwnedError("");setBurnId("");setWithdrawPartialAmt("");
  }
  function disconnectLocal(session=selectedWallet()){
    if(selectedWallet()!==session)return;
    cleanupWallet.current();cleanupWallet.current=()=>{};
    clearWallet(session);resetWalletData();setAccount("");setChainId(null);
    setConnected(false);setWalletChoice(null);setChoosing(false);setLoadingStats(false);
  }
  function handleDisconnect(){
    disconnectLocal();setConnectError("");
  }
  async function connectChoice(choice){
    if(connectingRef.current||busy)return;
    connectingRef.current=true;setConnecting(true);setChoosing(false);setConnectError("");
    disconnectLocal();const session=selectWallet(choice.provider);
    const onAcc=acc=>{
      if(selectedWallet()!==session)return;
      const next=acc?.[0]||"";
      if(!next){disconnectLocal(session);return;}
      resetWalletData();setAccount(next);setConnected(true);
    };
    const onChain=id=>{if(selectedWallet()===session){resetWalletData();setChainId(id);}};
    const onDisconnect=()=>disconnectLocal(session);
    const raw=choice.provider;
    try{
      const accs=await getAccounts();requireWallet(session);
      if(!accs?.[0])throw Error("No authorized account");
      raw.on?.("accountsChanged",onAcc);raw.on?.("chainChanged",onChain);raw.on?.("disconnect",onDisconnect);
      cleanupWallet.current=()=>{raw.removeListener?.("accountsChanged",onAcc);raw.removeListener?.("chainChanged",onChain);raw.removeListener?.("disconnect",onDisconnect);};
      // Only after an explicit wallet choice, never on page load or in response to a chain event.
      if(!LOCAL_EVM_TEST&&await session.request({method:"eth_chainId"})!=="0x1"){
        try{await session.request({method:"wallet_switchEthereumChain",params:[{chainId:"0x1"}]});}
        catch{requireWallet(session);setConnectError(es?"Acepta el cambio a Ethereum Mainnet en tu cartera para continuar. Puedes reintentarlo.":"Approve the switch to Ethereum Mainnet in your wallet to continue. You can retry.");}
      }
      const [current,network]=await Promise.all([session.request({method:"eth_accounts"}),session.request({method:"eth_chainId"})]);
      requireWallet(session);if(!current?.[0])throw Error("No authorized account");
      setWalletChoice(choice);setChainId(network);onAcc(current);
    }catch(e){
      disconnectLocal(session);
      setConnectError(es?"No se pudo conectar la cartera. Comprueba la extensión o acepta la solicitud.":"Wallet connection failed. Check the extension or approve the request.");
    }finally{connectingRef.current=false;setConnecting(false);}
  }
  function handleConnect(){
    if(wallets.length===1)void connectChoice(wallets[0]);
    else setChoosing(v=>!v);
  }

  /* One polling loop; ignore responses from a superseded network or account. */
  useEffect(()=>{
    let alive=true, pending=false;
    setStats(null);setOwned([]);setOwnedVerified(false);setStatsError("");setOwnedError("");
    if(!connected||!account||!activeContract||!networkMatches){setLoadingStats(false);return;}
    const session=selectedWallet(),epoch=walletEpoch.current;
    const current=()=>alive&&selectedWallet()===session&&walletEpoch.current===epoch;
    async function tick(){
      if(!current()||pending)return;
      pending=true;setLoadingStats(true);
      try{const s=await getStats(activeContract);if(current()){setStats(s);setStatsError("");}}
      catch(e){if(current()){setStats(null);setStatsError(e?.message||"Unverified Ethereum data");}}
      finally{if(current())setLoadingStats(false);}
      if(account){try{const ids=await getOwnedFragments(activeContract,account);if(current()){setOwned(ids);setOwnedVerified(true);setOwnedError("");}}
      catch(e){if(current()){setOwned([]);setOwnedVerified(false);setOwnedError(e?.message||"Unverified holdings");}}}
      pending=false;
    }
    tick();const timer=setInterval(tick,15000);
    return()=>{alive=false;clearInterval(timer);};
  },[activeContract,account,chainId,networkMatches,refreshEpoch,connected,walletChoice]);
  // An independently recorded Mainnet observation, NEVER used for transaction readiness.
  // Do not mix it with the selected test network or call it live data.
  const reference={maxSupply:1000,mintedHistoric:11,supplyLive:7,burned:4,availableToMint:989,mintPrice:"0.012",burnRefund:"0.01",blockTag:26510298};
  const displayStats=currentStats||reference;
  const derived=deriveNumbers(displayStats);
  const hasProvider=wallets.length>0;
  const preferredWallets=wallets.filter(w=>/^(metamask|rabby(?: wallet)?)$/i.test(w.name)).sort((a,b)=>Number(/rabby/i.test(a.name))-Number(/rabby/i.test(b.name)));
  const otherWallets=wallets.filter(w=>!preferredWallets.includes(w));
  const shownNetwork=currentStats?currentNetworkName():"Ethereum Mainnet";
  const formatNum=n=>typeof n==="number"?n.toLocaleString(es?"es-ES":"en-US"):"—";
  const doc="/discover/"+(es?"es":"en")+"/";
  const docHome=es?"/discover/es/index.html":"/discover/en/index.html";
  const verifiedHoldings=Boolean(connected&&account&&currentStats&&ownedVerified&&!ownedError);

  const nextMintNumber=currentStats?currentStats.mintedHistoric+1:"—";
  function refreshAfterTransaction(){
    setStats(null);setOwned([]);setOwnedVerified(false);setRefreshEpoch(v=>v+1);
  }

  async function selectNetwork(network){
    setStats(null);setOwned([]);setOwnedVerified(false);
    try{await ensureNetwork(network);setChainId(await getChainId());setConnectError("");}
    catch(e){setStatsError(e?.message||"Network switch rejected");}
  }
  const handleUseMainnet=()=>selectNetwork("mainnet");

  // Helpers idioma y red para los modales
  function currentNetworkName() {
    if (forceNet === "sepolia") return "Sepolia";
    if (forceNet === "mainnet") return "Ethereum Mainnet";
    // fallback según chainId
    const hex = (chainId || "").toLowerCase();
    if (hex === "0xaa36a7") return "Sepolia";
    if (hex === "0x1") return "Ethereum Mainnet";
    return "Ethereum";
  }

  // ----- MINT -----
  const handleMint=async()=>{
    if(!ready||busy||!mintMetadataReady)return;
    setMinting(true);
    try{
      const {receipt,tokenId}=await mintNext(activeContract,"metadata.json",account);
      if(await waitForModalsReady())openNFTReceipt({tokenId,txHash:receipt.hash,contract:activeContract,wallet:account,networkName:currentNetworkName()});
      await refreshAfterTransaction();
    }catch(e){alert(e?.message||"Mint not confirmed");}
    finally{setMinting(false);}
  };
  const reallyBurn=async(id)=>{
    try{
      const {receipt,refundEth}=await burnTx(activeContract,id,account);
      if(await waitForModalsReady())window.showBurnCompleteModal?.({tokenId:id,txHash:receipt.hash,networkName:currentNetworkName(),wallet:account,refundEth:refundEth??"—",lang});
      await refreshAfterTransaction();
    }catch(e){alert(e?.message||"Burn not confirmed");}
    finally{setBurning(false);}
  };
  const handleBurn=async()=>{
    if(!ready||busy)return;
    let id;try{id=normalizeTokenId(burnId).toString();}catch(e){alert(e.message);return;}
    setBurning(true);
    if(!await waitForModalsReady()){setBurning(false);return;}
    window.showBurnConfirmModal({tokenId:id,networkName:currentNetworkName(),lang,
      onConfirm:async()=>{await reallyBurn(id);setBurnId("");},onCancel:()=>setBurning(false)});
  };

  // ----- metamask add -----
  function openNFTReceipt({tokenId,txHash=null,contract,wallet,networkName}){
    const session=selectedWallet();
    window.showMintSuccessModal?.({tokenId,txHash,contract,wallet,networkName,lang,
      inspect:tokenId?async()=>{requireWallet(session);const info=await inspectOwnedNFT(contract,tokenId,wallet);const recovered=recoverLegacyUmbralMedia({networkName,contract,tokenId,uri:info.uri});return {...info,media:recovered||await readNftMetadata(info.uri).catch(()=>null)};}:null,
      watch:tokenId?()=>{requireWallet(session);return addToMetamask(contract,tokenId,wallet);}:null});
  }
  const handleInspectNFT=async id=>{
    if(!ready||busy||!await waitForModalsReady())return;
    openNFTReceipt({tokenId:id,contract:activeContract,wallet:account,networkName:currentNetworkName()});
  };
  const handleAddToMM = async (id) => {
    if(!ready||busy)return;
    try {const added=await addToMetamask(activeContract,id,account);alert(added===true?(es?"Solicitud aceptada por la cartera. Comprueba la pestaña NFT.":"Wallet accepted the request. Check the NFT tab."):(es?"No se confirmó la importación. Usa la dirección del contrato y el ID para importarlo manualmente.":"Import not confirmed. Use the contract address and ID to import manually."));}
    catch(e){alert(es?"No se pudo importar automáticamente. Abre tu NFT para consultar contrato e ID.":"Automatic import unavailable. Open your NFT for contract and ID.");}
  };

  // OWNER withdrawals
  const handleWithdrawAll = async () => {
    if(!ready||busy||!isOwner)return;
    try {
      setWithdrawing(true);
      await withdrawAllSurplus(activeContract,account);
      await refreshAfterTransaction();
    } catch (e) {
      alert(`Error retirando excedente: ${e?.message || e}`);
    } finally {
      setWithdrawing(false);
    }
  };

  const handleWithdrawPartial = async () => {
    if(!ready||busy||!isOwner)return;
    const amt=withdrawPartialAmt.trim();
    if(!/^(?:0|[1-9][0-9]*)(?:\.[0-9]{1,18})?$/.test(amt))return;
    try {
      setWithdrawing(true);
      await withdrawSurplus(activeContract,amt,account);
      setWithdrawPartialAmt("");
      await refreshAfterTransaction();
    } catch (e) {
      alert(`Error retirando parcial: ${e?.message || e}`);
    } finally {
      setWithdrawing(false);
    }
  };

  return (
    <div className="app umbral-app">
      <header className="header">
        <a className="app-brand" href={docHome}>TEN<span>.</span>IO</a>
        <nav className="app-nav" aria-label={es?"Navegación principal":"Main navigation"}>
          <a href={docHome}>{es?"Explorar TEN.IO":"Explore TEN.IO"}</a>
          <a href="/#/vault">Vault</a>
          <a href="/#/music">{es?"Música":"Music"}</a>
        </nav>
        <div className="langSwitch" aria-label={es?"Idioma":"Language"}>
          <button className={es?"active":""} aria-pressed={es} onClick={()=>changeLang("es")}>ES</button>
          <button className={!es?"active":""} aria-pressed={!es} onClick={()=>changeLang("en")}>EN</button>
        </div>
      </header>
      <main className="umbral-main">
        <section className="umbral-portal" aria-labelledby="portal-title">
          <div className="portal-title">
            <p className="eyebrow">{es?"TEN.IO / CAPÍTULO 00":"TEN.IO / CHAPTER 00"}</p>
            <h1 id="portal-title">UMBRAL</h1>
            <p className="portal-subtitle">{es?"Entre el 1 y el 0":"Between one and zero"}</p>
          </div>
          <section className="left portal-art" aria-label={es?"Obra audiovisual":"Audiovisual work"}>
            <UmbralArtwork es={es}/>
            <p className="portal-caption">{es?"Muestra audiovisual de la colección · 22 s. No es el vídeo íntegro ni acredita el contenido de un NFT individual.":"Collection audiovisual sample · 22 s. Not the full-length video or evidence of an individual NFT’s content."}</p>
          </section>
          <div className="portal-story">
            <p className="portal-line">{es?"Hay una grieta.":"There is a fracture."}<br/>{es?"Y por ahí entra la historia.":"And through it, the story enters."}</p>
            <p>{es?"Una colección de arte audiovisual. Un máximo histórico de 1.000 NFT, no 1.000 obras completas. Cada quema retira su identificador para siempre.":"An audiovisual art collection. A lifetime cap of 1,000 NFTs, not 1,000 complete works. Each burn retires its identifier forever."}</p>
            <a className="umbral-primary portal-cta" href="#mint">{es?"Cruzar el UMBRAL":"Cross the Threshold"} <span aria-hidden="true">→</span></a>
            <div className="portal-links"><a className="umbral-link" href="#channel">{es?"Mi canal":"My channel"} →</a><a className="umbral-link" href="/#/vault">Vault →</a><a className="umbral-link" href="/#/music">{es?"Música":"Music"} →</a></div>
            <aside className="portal-supply" aria-label={es?"Resumen de la colección":"Collection overview"}>
              <div className="portal-supply-heading"><div><p className="eyebrow">{es?"EDICIÓN LIMITADA · UMBRAL":"LIMITED EDITION · UMBRAL"}</p><p className="portal-cap"><strong>{formatNum(derived.total)}</strong> <span>{es?"fragmentos como máximo":"lifetime NFT cap"}</span></p></div><a href="#collection">{es?"Ver colección":"View collection"} →</a></div>
              <dl className="portal-counts">{[[es?"Emitidos":"Minted",derived.minted],[es?"Vivos":"Alive",derived.live],[es?"Quemados":"Burned",derived.burned],[es?"Sin emitir":"Unminted",derived.available]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{formatNum(value)}</dd></div>)}</dl>
              <p className="portal-source">{currentStats?(es?"Lectura verificada · ":"Verified read · ")+shownNetwork+" · "+(es?"bloque ":"block ")+currentStats.blockTag:(es?"Referencia histórica · Mainnet · bloque 26.510.298 · no actualizada en tiempo real.":"Historical reference · Mainnet · block 26,510,298 · not live.")}</p>
            </aside>
            <p className="portal-free">{es?"Explora libremente. No necesitas cartera para escuchar o recorrer el archivo.":"Explore freely. No wallet required to listen or browse the archive."} <a className="umbral-link" href={doc+"umbral.html"}>{es?"Entender la colección":"Understand the collection"} →</a></p>
          </div>
        </section>
        <div className="grid portal-content">
          <section className="right">
            <section className="mint-panel" id="mint">
              <div className="panel-heading"><div><p className="eyebrow">{es?"01 / EL CRUCE":"01 / THE CROSSING"}</p><h2>{es?"Adquiere un NFT de UMBRAL":"Acquire an UMBRAL NFT"}</h2></div></div>
              <p>{es?"Los importes siguientes corresponden a UMBRAL, no a las futuras colecciones.":"These amounts apply to UMBRAL, not future collections."}</p>
              <p className="data-source">{currentStats?(es?"Importes de la red verificada: ":"Amounts from the verified network: ")+shownNetwork:(es?"Importes de referencia de UMBRAL en Mainnet; verifica la red antes de operar.":"Mainnet UMBRAL reference amounts; verify the network before transacting.")}</p>
              <div className="price-grid"><div><span>{es?"Precio de emisión (mint)":"Mint price"}</span><strong>{displayStats.mintPrice} <small>ETH</small></strong><p>{es?"+ comisión de red (gas)":"+ network gas fee"}</p></div><div><span>{es?"ETH recuperable al quemar":"ETH redeemable on burn"}</span><strong>{displayStats.burnRefund} <small>ETH</small></strong><p>{es?"Si la quema se ejecuta correctamente; el gas se paga aparte.":"On successful burn; gas is paid separately."}</p></div></div>
              <p className="note">{es?"La quema es irreversible. No equivale a vender el NFT ni garantiza recuperar el precio de adquisición.":"Burning is irreversible. It is not an NFT sale and does not guarantee recovery of the purchase price."}</p>
              <div className="wallet-panel">
                <div className="connection"><span className={connected?"dot ok":"dot off"}/>{connected?tr.connectedYes(account):tr.connectedNo}</div>
                {connected&&walletChoice&&<p className="note wallet-name">{es?"Cartera: ":"Wallet: "}{walletChoice.name}</p>}
                <p className="note">{LOCAL_EVM_TEST?(es?"Laboratorio local · sin fondos reales.":"Local laboratory · no real funds."):(es?"Ethereum Mainnet · 0,012 ETH de emisión + gas.":"Ethereum Mainnet · 0.012 ETH mint + gas.")}</p>
                {!LOCAL_EVM_TEST&&connected&&chainId!=="0x1"&&<button disabled={busy||connecting} onClick={handleUseMainnet}>{es?"Cambiar a Ethereum Mainnet":"Switch to Ethereum Mainnet"}</button>}
                {connected?<button className="disconnect-button" onClick={handleDisconnect} disabled={busy||connecting}>{es?"Desconectar wallet":"Disconnect wallet"}</button>:<button className="connect-button" onClick={handleConnect} disabled={busy||connecting||!hasProvider}>{connecting?(es?"Conectando…":"Connecting…"):tr.btnConnect}</button>}
                {!connected&&choosing&&<div className="wallet-picker" role="group" aria-label={es?"Elegir cartera":"Choose wallet"}>
                  <div className="wallet-choices">{(preferredWallets.length?preferredWallets:otherWallets).map(w=><button key={w.id} type="button" disabled={connecting||busy} onClick={()=>connectChoice(w)}>{w.name}</button>)}</div>
                  {preferredWallets.length>0&&otherWallets.length>0&&<details className="other-wallets"><summary>{es?"Otras carteras compatibles":"Other compatible wallets"}</summary><div className="wallet-choices">{otherWallets.map(w=><button key={w.id} type="button" disabled={connecting||busy} onClick={()=>connectChoice(w)}>{w.name}</button>)}</div></details>}
                </div>}
                {connected&&<p className="note">{es?"Para cambiar de cartera, desconecta y elige otra. Puedes revocar el permiso del sitio desde tu extensión.":"To change wallets, disconnect and choose another. You can revoke site permission in your extension."}</p>}
                {!hasProvider&&<><p className="warn">{es?"No se detecta una cartera Ethereum en este navegador.":"No Ethereum wallet detected in this browser."}</p>{!LOCAL_EVM_TEST&&<MobileWalletHelp es={es}/>}</>}
                {connectError&&<p className="warn" role="status">{connectError}</p>}
                <details className="contract-details"><summary>{es?"Red y contrato":"Network & contract"}</summary><p className="addr">{activeContract|| (es?"Contrato no disponible.":"Contract unavailable.")}</p>{activeContract&&expectedNetwork&&<a href={(expectedNetwork==="sepolia"?"https://sepolia.etherscan.io/address/":"https://etherscan.io/address/")+activeContract} target="_blank" rel="noopener noreferrer">{es?"Consultar contrato en Etherscan":"View contract on Etherscan"}</a>}</details>
                {loadingStats&&<p className="note">{tr.loadingStats}</p>}{statsError&&<p className="warn">{statsError}</p>}
                {!currentStats&&<p className="warn" role="status">{es?"Datos financieros no verificados; operaciones deshabilitadas.":"Financial data not verified; operations disabled."}</p>}
                {!mintMetadataReady&&<p className="warn" role="status">{es?"Emisión no habilitada: falta verificar la base de metadatos, la red o la finalidad. Tus NFT existentes y su redención no cambian.":"Mint unavailable: metadata base, network or finality verification is pending. Existing NFTs and redemption are unchanged."}</p>}
                <button className="mint-button" onClick={handleMint} disabled={!ready||busy||!mintMetadataReady||currentStats.availableToMint<=0}>{minting?tr.minting:tr.mintAction(nextMintNumber)}</button>
                <p className="note">{es?"Revisa el importe y la red en tu cartera antes de firmar. El identificador definitivo se obtiene del recibo de la transacción.":"Review the amount and network in your wallet before signing. The final identifier comes from the transaction receipt."}</p>
              </div>
            </section>
            <section className="holdings-panel" id="channel">
              <p className="eyebrow">{es?"02 / TU GALERÍA":"02 / YOUR GALLERY"}</p>
              <h2>{es?"Mi canal":"My channel"}</h2>
              <p className="channel-intro">{es?"Tus fragmentos, tu historia. Consulta las piezas que pertenecen a tu cartera.":"Your fragments, your story. Explore the pieces held in your wallet."}</p>
              <div className="owned"><b>{verifiedHoldings?tr.yourFrags(owned.length):(es?"Fragmentos de tu cartera: —":"Your wallet's fragments: —")}</b>
                {!verifiedHoldings?<p className="muted">{es?"Conecta tu cartera y verifica la red para consultar tus NFT.":"Connect your wallet and verify the network to see your NFTs."} <a className="umbral-link" href="#mint">{es?"Ir a conexión":"Go to wallet connection"} →</a></p>:owned.length===0?<p className="muted">{tr.noFrags}</p>:<ul>{owned.map(id=><li key={id} className="owned-artwork">
                  <div className="owned-art-media"><video src="/umbral-web.mp4" poster="/og-tenio.jpg" controls playsInline preload="none" aria-label={es?"Vista audiovisual de la colección UMBRAL":"UMBRAL collection audiovisual preview"}/></div>
                  <div className="owned-art-info">
                    <p className="eyebrow">TEN.IO / 00 · UMBRAL</p>
                    <h3>{es?"Entre el 1 y el 0":"Between 1 and 0"}</h3>
                    <p className="owned-art-number">#{id}<span>{es?"Fragmento de la colección":"Collection fragment"}</span></p>
                    <p className="owned-art-verified">{es?"Propiedad comprobada en la red":"Ownership checked on-chain"}</p>
                    <p className="note">{es?"Capítulo 00 · vista audiovisual de la colección, 22 s.":"Chapter 00 · collection audiovisual preview, 22 s."}</p>
                    <dl className="owned-art-facts"><div><dt>{es?"Red":"Network"}</dt><dd>{shownNetwork}</dd></div><div><dt>{es?"Redención si la quema se completa":"Redemption on successful burn"}</dt><dd>{currentStats.burnRefund} ETH</dd></div></dl>
                    <div className="owned-art-actions"><button className="owned-art-open" disabled={!ready||busy} onClick={()=>handleInspectNFT(id)}>{es?"Ver mi NFT":"View my NFT"}</button><button className="ghost" disabled={!ready||busy} onClick={()=>handleAddToMM(id)}>{es?"Añadir a mi cartera":"Add to my wallet"}</button></div>
                    <details className="owned-art-details"><summary>{es?"Identidad y gestión":"Identity and management"}</summary><p className="note">{es?"Contrato":"Contract"}: {activeContract}</p><a href={(LOCAL_EVM_TEST?"https://sepolia.etherscan.io/nft/":"https://etherscan.io/nft/")+activeContract+"/"+id} target="_blank" rel="noopener noreferrer">{es?"Consultar NFT en Ethereum":"View NFT on Ethereum"}</a><button className="ghost" disabled={!ready||busy} onClick={()=>setBurnId(id)}>{es?"Seleccionar para quema":"Select for burn"}</button></details>
                  </div>
                </li>)}</ul>}
                {ownedError&&<div className="warn">{ownedError}</div>}
              </div>
              <div className="burn-panel"><h3>{es?"Quemar un fragmento":"Burn a fragment"}</h3><p>{es?"Destruye de forma definitiva un NFT que te pertenece y, si la operación se completa, recibe el ETH definido por el contrato.":"Permanently destroy an NFT you own and, if successful, receive the ETH defined by the contract."}</p>
                <div className="row"><label htmlFor="burn-id">{es?"Identificador del NFT":"NFT identifier"}</label><input id="burn-id" inputMode="numeric" placeholder={tr.burnInputPH} value={burnId} onChange={e=>setBurnId(e.target.value)}/><button className="burn-button" onClick={handleBurn} disabled={!ready||busy}>{burning?tr.burning:tr.burnBtn}</button></div>
                <p className="note">{es?"No se reutiliza el identificador. Confirma solo si deseas destruir el NFT.":"The identifier is never reused. Confirm only if you want to destroy the NFT."}</p>
              </div>
            </section>
            <section className="collection-panel" id="collection">
              <div className="panel-heading"><div><p className="eyebrow">{es?"03 / EL CICLO":"03 / THE CYCLE"}</p><h2>{es?"El ciclo de los fragmentos":"The fragment lifecycle"}</h2></div><span className={"snapshot-tag "+(currentStats?"verified":"")}>{shownNetwork}</span></div>
              <p className="data-source">{currentStats?(es?"Lectura verificada · bloque ":"Verified read · block ")+currentStats.blockTag:(es?"Referencia histórica de Mainnet · bloque 26.510.298 (no actualizada en tiempo real).":"Historical Mainnet reference · block 26,510,298 (not live).")}</p>
              <div className="supply-head"><div><strong>{formatNum(derived.minted)}</strong> <span>/ {formatNum(derived.total)}</span><p>{es?"Emitidos a lo largo de la historia":"Minted over the collection lifetime"}</p></div><span>{es?"Límite de emisión":"Lifetime mint cap"}<br/><b>{formatNum(derived.total)}</b></span></div>
              <div className="supply-bar" role="img" aria-label={(es?"Vivos, quemados, sin emitir: ":"Alive, burned, unminted: ")+[derived.live,derived.burned,derived.available].join(", ")}>
                <span className="live-segment" style={{width:(derived.live/derived.total*100)+"%"}}/><span className="burned-segment" style={{width:(derived.burned/derived.total*100)+"%"}}/><span className="available-segment" style={{width:(derived.available/derived.total*100)+"%"}}/>
              </div>
              <div className="metrics">
                <div className="metric live"><span>{es?"Vivos · en circulación":"Alive · in circulation"}</span><strong>{formatNum(derived.live)}</strong><p>{es?"NFT emitidos que todavía existen y pueden pertenecer a una cartera. No es el número de titulares.":"Minted NFTs that still exist and can be held in a wallet. Not a holder count."}</p></div>
                <div className="metric burned"><span>{es?"Quemados · retirados":"Burned · retired"}</span><strong>{formatNum(derived.burned)}</strong><p>{es?"Identificadores destruidos definitivamente. No vuelven a estar disponibles.":"Permanently destroyed identifiers. They cannot become available again."}</p></div>
                <div className="metric available"><span>{es?"Sin emitir · disponibles":"Unminted · available"}</span><strong>{formatNum(derived.available)}</strong><p>{es?"Parte del límite histórico que todavía puede emitirse.":"The unused portion of the lifetime issuance cap."}</p></div>
              </div>
              <p className="equation">{es?"Emitidos = vivos + quemados. Límite = emitidos + sin emitir. La quema reduce los NFT vivos, no aumenta la cantidad disponible para emitir.":"Minted = alive + burned. Cap = minted + unminted. Burning reduces live NFTs; it does not reopen mint capacity."}</p>
              <p>{es?"Al agotarse la emisión, solo las quemas reducen el suministro vivo. Los titulares deciden si conservan, transfieren, venden o queman sus NFT. El precio del mercado lo determinan los participantes y la demanda; el reembolso contractual es otro mecanismo.":"After issuance is exhausted, only burns reduce live supply. Holders decide whether to hold, transfer, sell or burn their NFTs. Market prices depend on participants and demand; the contractual refund is a separate mechanism."}</p><p className="note">{es?"La escasez por sí sola no garantiza demanda, precio ni rentabilidad.":"Scarcity alone does not guarantee demand, price or returns."}</p>
            </section>
            {isOwner&&<section className="owner"><div className="owner-title">{tr.ownerPanel}</div><p className="muted">{es?"Solo excedente, no reserva de los NFT vivos.":"Surplus only, not the live NFT reserve."}</p><p>{tr.ownerExcess}: {currentStats.withdrawableEth} ETH</p><div className="row"><button onClick={handleWithdrawAll} disabled={!ready||busy||!isOwner}>{tr.withdrawAll}</button><input aria-label={tr.withdrawPartialPH} placeholder={tr.withdrawPartialPH} value={withdrawPartialAmt} onChange={e=>setWithdrawPartialAmt(e.target.value)}/><button onClick={handleWithdrawPartial} disabled={!ready||busy||!isOwner}>{tr.withdrawPartialBtn}</button></div></section>}
            <nav className="related-nav" aria-label="TEN.IO documentation"><a className="umbral-link" href={docHome}>{es?"CONOCE TEN.IO":"ABOUT TEN.IO"} →</a><a className="umbral-link" href={doc+"security.html"}>{es?"Seguridad y preguntas frecuentes":"Security & FAQ"} →</a><a className="umbral-link" href={doc+"ashes.html"}>{es?"Archivo de las Cenizas":"Archive of Ashes"} →</a><a className="umbral-link" href={doc+"catalog.html"}>{es?"Catálogo audiovisual":"Audiovisual catalog"} →</a></nav>
          </section>
        </div>
        <footer className="app-footer">TEN.IO · {es?"Arte, música e investigación. No es una promesa de rentabilidad.":"Art, music and research. Not a promise of returns."}</footer>
      </main>
    </div>
  );
}
