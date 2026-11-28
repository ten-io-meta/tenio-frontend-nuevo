import { useEffect, useMemo, useState } from "react";
import { normalizeTokenId } from "./web3/financial-safety.mjs";
import {
  ensureNetwork,
  inferExpectedNetworkFromAddress,
  getHeroVideoHttp,
  getChainId,
  getAccounts,
  getActiveAddressFromChain,
  getStats,
  getOwnedFragments,
  getTokenURI,
  mintNext,
  burn as burnTx,
  addToMetamask,
  withdrawAllSurplus,
  withdrawSurplus,
  hasWindowEthereum,
} from "./web3/TENIOFragmentConnection";
import "./App.css";

/* ---------- i18n ---------- */
const T = {
  es: {
    brand: "TEN.IO Fragment",
    title: "EL UMBRAL – Frontend",
    btnSepolia: "Usar Sepolia",
    btnMainnet: "Usar Mainnet",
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
    btnSepolia: "Use Sepolia",
    btnMainnet: "Use Mainnet",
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

/* Utilidad ipfs:// -> https://ipfs.io/ipfs/  */
function ipfsToHttp(url) {
  if (!url) return "";
  return url.replace("ipfs://", "https://ipfs.io/ipfs/");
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
      ? localStorage.getItem("lang") || "es"
      : "es"
  );
  const tr = T[lang] || T.es;

  function changeLang(newLang) {
    setLang(newLang);
    try {
      localStorage.setItem("lang", newLang);
    } catch {}
  }

  // ---- blockchain state ----
  const [connected, setConnected] = useState(false);
  const [account, setAccount] = useState("");
  const [chainId, setChainId] = useState(null);
  const [forceNet, setForceNet] = useState(null); // "sepolia" | "mainnet" | null

  const activeContract = useMemo(
    () => getActiveAddressFromChain(chainId, forceNet),
    [chainId, forceNet]
  );


  const [videoUrl, setVideoUrl] = useState("");
  const [stats, setStats] = useState(null);
  const [loadingStats, setLoadingStats] = useState(false);
  const [statsError, setStatsError] = useState("");

  const [owned, setOwned] = useState([]);
  const [ownedError, setOwnedError] = useState("");

  const [minting, setMinting] = useState(false);
  const [burning, setBurning] = useState(false);
  const [burnId, setBurnId] = useState("");

  const [withdrawing, setWithdrawing] = useState(false);
  const [withdrawPartialAmt, setWithdrawPartialAmt] = useState("");

  const expectedNetwork=inferExpectedNetworkFromAddress(activeContract);
  const networkMatches=expectedNetwork==="sepolia"?chainId==="0xaa36a7":expectedNetwork==="mainnet"?chainId==="0x1":false;
  const currentStats=networkMatches&&stats?.address===activeContract?stats:null;
  const ready=Boolean(connected&&account&&currentStats&&!statsError&&!loadingStats);
  const busy=minting||burning||withdrawing;
  const isOwner=Boolean(ready&&currentStats.owner.toLowerCase()===account.toLowerCase());

  /* Cargar URL del vídeo (gateway) */
  useEffect(() => {
    (async () => {
      const raw = await getHeroVideoHttp();
      setVideoUrl(ipfsToHttp(raw));
    })();
  }, []);

  /* Suscripción a cambios de cuenta/red */
  useEffect(() => {
    if (!hasWindowEthereum()) return;

    const onAcc = (acc) => {
      const a = (acc && acc[0]) || "";
      setStats(null); setOwned([]);
      setAccount(a);
      setConnected(!!a);
    };
    const onChain = (id) => {setStats(null);setOwned([]);setChainId(id);};

    window.ethereum
      .request({ method: "eth_accounts" })
      .then(onAcc)
      .catch(() => {});
    window.ethereum.on?.("accountsChanged", onAcc);
    window.ethereum.on?.("chainChanged", onChain);
    getChainId().then(setChainId).catch(() => {});

    return () => {
      window.ethereum?.removeListener?.("accountsChanged", onAcc);
      window.ethereum?.removeListener?.("chainChanged", onChain);
    };
  }, []);

  /* One polling loop; ignore responses from a superseded network or account. */
  useEffect(()=>{
    let alive=true, pending=false;
    setStats(null);setOwned([]);setStatsError("");setOwnedError("");
    if(!activeContract||!networkMatches){setLoadingStats(false);return;}
    async function tick(){
      if(!alive||pending)return;
      pending=true;setLoadingStats(true);
      try{const s=await getStats(activeContract);if(alive){setStats(s);setStatsError("");}}
      catch(e){if(alive){setStats(null);setStatsError(e?.message||"Unverified Ethereum data");}}
      finally{if(alive)setLoadingStats(false);}
      if(account){try{const ids=await getOwnedFragments(activeContract,account);if(alive){setOwned(ids);setOwnedError("");}}
      catch(e){if(alive){setOwned([]);setOwnedError(e?.message||"Unverified holdings");}}}
      pending=false;
    }
    tick();const timer=setInterval(tick,15000);
    return()=>{alive=false;clearInterval(timer);};
  },[activeContract,account,chainId,networkMatches]);
  const derived=deriveNumbers(currentStats);
  const nextMintNumber=currentStats?currentStats.mintedHistoric+1:"—";
  async function refreshAfterTransaction(){
    // Never treat a confirmed receipt as failed because a subsequent refresh failed.
    setStats(null);
    try{const s=await getStats(activeContract);setStats(s);setStatsError("");}
    catch(e){setStatsError(e?.message||"Refresh failed; transaction status is separate");}
  }

  const handleConnect = async () => {
    try {
      const accs = await getAccounts();
      const a = accs?.[0] || "";
      setAccount(a);
      setConnected(!!a);
      setChainId(await getChainId());
    } catch (e) {
      console.warn(e);
    }
  };

  async function selectNetwork(network){
    setStats(null);setOwned([]);setForceNet(network);
    try{await ensureNetwork(network);setChainId(await getChainId());}
    catch(e){setStatsError(e?.message||"Network switch rejected");}
  }
  const handleUseSepolia=()=>selectNetwork("sepolia");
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
    if(!ready||busy)return;
    setMinting(true);
    try{
      const {receipt,tokenId}=await mintNext(activeContract,"metadata.json",account);
      if(await waitForModalsReady())window.showMintSuccessModal?.({tokenId:tokenId??"—",txHash:receipt.hash,networkName:currentNetworkName(),wallet:account,lang});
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
  const handleAddToMM = async (id) => {
    try {
      const uri = await getTokenURI(activeContract, id);
      await addToMetamask(activeContract, id, uri);
    } catch (e) {
      alert(`MetaMask error: ${e?.message || e}`);
    }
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
    <div className="app">
      <header className="header">
        <div className="brand">{tr.brand}</div>
        <h1>{tr.title}</h1>

        {/* selector de idioma */}
        <div className="langSwitch">
          <button
            className={lang === "es" ? "active" : ""}
            onClick={() => changeLang("es")}
          >
            {tr.lang_es}
          </button>
          <button
            className={lang === "en" ? "active" : ""}
            onClick={() => changeLang("en")}
          >
            {tr.lang_en}
          </button>
                </div>

    

      </header>

      <main className="grid">
        {/* IZQUIERDA: vídeo */}
        <section className="left">
          {videoUrl ? (
            <video
              className="video"
              src={videoUrl}
              playsInline
              loop
              autoPlay
              controls
              preload="metadata"
            />
          ) : (
            <div className="no-media">Sin media</div>
          )}
        </section>

        {/* DERECHA: panel */}
        <section className="right">
          <div className="connection">
            <span className={connected ? "dot ok" : "dot off"} />
            {connected ? tr.connectedYes(account) : tr.connectedNo}
          </div>

          <div className="addr">{activeContract || "<sin contrato>"}</div>

                    <div className="row">
            <button onClick={handleUseSepolia}>{tr.btnSepolia}</button>
            <button onClick={handleUseMainnet}>{tr.btnMainnet}</button>
            <button onClick={handleConnect}>{tr.btnConnect}</button>
          </div>

          <div className="row">
  <a className="vaultButton" href="/#/vault">
    ENTER THE VAULT
  </a>
</div>

<div className="row">
  <a className="vaultButton" href="/#/music">
    MUSIC ARCHIVE
  </a>
</div>
          <nav className="row" aria-label="TEN.IO documentation">
            <a className="vaultButton" href={lang === "en" ? "/discover/en/index.html" : "/discover/es/index.html"}>
              {lang === "en" ? "ABOUT TEN.IO" : "CONOCE TEN.IO"}
            </a>
          </nav>
          <div className="stats">
            <div>
              <b>{tr.statsTotal}:</b> {derived.total}
            </div>
            <div>
              🧮 <b>{tr.statsMintedHist}:</b> {derived.minted}
            </div>
            <div>
              ⚰️ <b>{tr.statsBurned}:</b> {derived.burned}
            </div>
            <div>
              💎 <b>{tr.statsLive}:</b> {derived.live}
            </div>
            <div>
              🪙 <b>{tr.statsAvail}:</b> {derived.available}
            </div>

            <div className="mt8">
              <b>{tr.mintPrice}:</b> {currentStats?.mintPrice ?? "—"} ETH + gas
            </div>
            <div>
              <b>{tr.burnRefund}:</b> {currentStats?.burnRefund ?? "—"} ETH
            </div>

            {isOwner && (
              <div>
                <b>{tr.withdrawable}:</b>{" "}
                {currentStats?.withdrawableEth ?? "—"} ETH
              </div>
            )}

            {loadingStats && <div className="note">{tr.loadingStats}</div>}
            {statsError && <div className="warn">{statsError}</div>}
            {!currentStats && <div className="warn">{lang==="en"?"Financial data not verified; operations disabled.":"Datos financieros no verificados; operaciones deshabilitadas."}</div>}
          </div>

          <div className="row">
            <button onClick={handleMint} disabled={!ready || busy || currentStats.availableToMint <= 0}>
              {minting ? tr.minting : tr.mintAction(nextMintNumber)}
            </button>
          </div>

          <div className="row">
            <input
              placeholder={tr.burnInputPH}
              value={burnId}
              onChange={(e) => setBurnId(e.target.value)}
            />
            <button onClick={handleBurn} disabled={!ready || busy}>
              {burning ? tr.burning : tr.burnBtn}
            </button>
          </div>

          <div className="note small">
            {tr.burnNotePrefix} {currentStats?.burnRefund ?? "—"} {tr.burnNoteSuffix}
          </div>

          <div className="owned">
            <div>
              <b>{ownedError ? "—" : tr.yourFrags(owned.length)}</b>
            </div>
            {owned.length === 0 ? (
              <div className="muted">{ownedError ? "—" : tr.noFrags}</div>
            ) : (
              <ul>
                {owned.map((id) => (
                  <li key={id}>
                    #{id}{" "}
                    <button className="ghost" disabled={!ready||busy} onClick={() => handleAddToMM(id)}>
                      {tr.addMM}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {ownedError && <div className="warn">{ownedError}</div>}
          </div>

          {isOwner && (
            <div className="owner">
              <div className="owner-title">{tr.ownerPanel}</div>
              <div className="row">
                <button onClick={handleWithdrawAll} disabled={!ready || busy || !isOwner}>
                  {tr.withdrawAll}
                </button>
                <input
                  placeholder={tr.withdrawPartialPH}
                  value={withdrawPartialAmt}
                  onChange={(e) => setWithdrawPartialAmt(e.target.value)}
                />
                <button
                  onClick={handleWithdrawPartial}
                  disabled={!ready || busy || !isOwner}
                >
                  {tr.withdrawPartialBtn}
                </button>
              </div>
              <div className="muted">
                {tr.ownerExcess}: {currentStats?.withdrawableEth ?? "—"} ETH
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
