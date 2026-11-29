// public/modals-tenio.js
// TEN.IO modals: mint success, burn confirm, burn complete
// Inserta elementos flotantes sobre la página. No depende de React.

/* ---------- helpers comunes ---------- */

function shorten(addr = "", left = 6, right = 4) {
  if (!addr) return "—";
  if (addr.length <= left + right) return addr;
  return addr.slice(0, left) + "…" + addr.slice(-right);
}

function openEtherscanTx(txHash, networkName) {
  if (!txHash) return "#";
  // mainnet vs sepolia
  const isSepolia =
    /sepolia/i.test(networkName || "") ||
    /testnet/i.test(networkName || "") ||
    /sep/i.test(networkName || "");
  const base = isSepolia
    ? "https://sepolia.etherscan.io/tx/"
    : "https://etherscan.io/tx/";
  return base + txHash;
}

function nowISO() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mi = String(d.getMinutes()).padStart(2, "0");
  const ss = String(d.getSeconds()).padStart(2, "0");
  return `${dd}/${mm}/${yyyy}, ${hh}:${mi}:${ss}`;
}

// descarga .txt
function downloadTextFile(filename, text) {
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 1000);
}

// crea overlay + caja base estilada
function closeModal(dialog){if(dialog.open)dialog.close();dialog.remove();}
function createBaseModal(kind="ritual",onCancel){
 const overlay=document.createElement("dialog");overlay.className="tenio-dialog "+kind;overlay.setAttribute("aria-labelledby","tenio-dialog-title");
 const card=document.createElement("div");card.className="tenio-dialog-card";overlay.appendChild(card);document.body.appendChild(overlay);
 overlay.addEventListener("cancel",event=>{event.preventDefault();closeModal(overlay);onCancel?.();});
 overlay.showModal();return {overlay,card};
}

// estilos pequeños reutilizables
function pillBtn(text, onClick) {
  const b = document.createElement("button");
  b.textContent = text;
  b.style.background =
    "linear-gradient(90deg, rgba(98,90,255,1) 0%, rgba(150,103,255,1) 100%)";
  b.style.border = "0";
  b.style.borderRadius = "8px";
  b.style.padding = "10px 16px";
  b.style.fontSize = "14px";
  b.style.color = "#fff";
  b.style.cursor = "pointer";
  b.style.fontWeight = "600";
  b.style.whiteSpace = "nowrap";
  b.addEventListener("click", onClick);
  return b;
}
function ghostBtn(text, onClick) {
  const b = document.createElement("button");
  b.textContent = text;
  b.style.background = "rgba(0,0,0,0.4)";
  b.style.border = "1px solid rgba(255,255,255,0.2)";
  b.style.color = "#fff";
  b.style.borderRadius = "8px";
  b.style.padding = "10px 16px";
  b.style.fontSize = "14px";
  b.style.cursor = "pointer";
  b.style.fontWeight = "600";
  b.addEventListener("click", onClick);
  return b;
}

// texto multilinea helper
function addP(parent, txt, opts = {}) {
  const p = document.createElement("p");
  p.textContent = txt;
  p.style.margin = opts.margin || "0 0 12px";
  p.style.fontSize = opts.fontSize || "15px";
  p.style.lineHeight = opts.lineHeight || "1.4";
  p.style.color = opts.color || "rgba(255,255,255,0.9)";
  p.style.textAlign = opts.textAlign || "center";
  if (opts.fontWeight) p.style.fontWeight = opts.fontWeight;
  parent.appendChild(p);
  return p;
}

function addSmallRowBox(parent, rowsArr) {
  const box = document.createElement("div");
  box.style.background = "rgba(0,0,0,0.3)";
  box.style.border = "1px solid rgba(255,255,255,0.15)";
  box.style.borderRadius = "8px";
  box.style.padding = "16px";
  box.style.margin = "0 auto 16px";
  box.style.width = "100%";
  box.style.maxWidth = "520px";
  box.style.fontSize = "14px";
  box.style.lineHeight = "1.5";
  box.style.color = "#fff";
  box.style.wordBreak = "break-word";

  rowsArr.forEach((row) => {
    const line = document.createElement("div");
    line.style.marginBottom = "6px";

    const label = document.createElement("div");
    label.style.fontWeight = "600";
    label.style.display = "inline";
    label.textContent = row.label + " ";
    line.appendChild(label);

    if (row.valueLink) {
      const a = document.createElement("a");
      a.href = row.valueLink;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = row.valueText;
      a.style.color = "#7aa5ff";
      a.style.textDecoration = "none";
      a.style.wordBreak = "break-all";
      line.appendChild(a);
    } else {
      const span = document.createElement("span");
      span.textContent = row.valueText;
      span.style.wordBreak = "break-all";
      line.appendChild(span);
    }

    box.appendChild(line);
  });

  parent.appendChild(box);
  return box;
}

/* ---------- i18n strings ---------- */

function getStrings(lang) {
  const L = (lang === "en") ? "en" : "es";

  const dict = {
    es: {
      // Mint success (Mainnet)
      mintTitle: "Has cruzado el Umbral.",
      mintSubtitle: "Tu fragmento ya forma parte de TEN.IO.",
      mintFrag: "Fragmento:",
      mintNet: "Red:",
      mintTx: "Tx:",
      mintWallet: "Wallet:",
      mintStatus: "Estado:",
      mintStatusOk: "Confirmado ✅",

      // Texto Mainnet (real)
      mintBody1:
        "Esta pieza es uno de los 1.000 fragmentos originales de EL UMBRAL. " +
        "Contiene ETH embebido y vive como contrato dentro de Ethereum. " +
        "Desde ahora eres custodio, no espectador.",
      mintBody2a: "Fragmento #",
      mintBody2b: "/ 1000",
      mintBody3:
        "Este número no se repite. Si algún día se quema, desaparece del total " +
        "y la tensión se concentra en los que quedan.",
      tagline: "La tensión es lo único que necesitas.",

      // Texto Sepolia (simulación)
      mintBodySepolia1:
        "Esta es una simulación en una red pública de pruebas (Sepolia).",
      mintBodySepolia2:
        "Reproduce el proceso real de mint / colateral / quema " +
        "sin poner ETH real en riesgo.",
      mintBodySepolia3:
        "Si estás listo, ahora puedes hacerlo de verdad en Ethereum Mainnet.",
      mintBodySepoliaHeader: "Simulación completada.",

      btnDownloadCert: "Descargar certificado",
      btnSeeOnchain: "Ver on-chain",
      btnShareX: "Compartir en X",
      btnClose: "Cerrar",
      networkPrefix: "Red:",

      // burn confirm (mainnet vs sepolia)
      burnConfirmTitleMainnet: "Vas a quemar este fragmento",
      burnConfirmTitleSepolia: "Vas a simular la quema de este fragmento",

      burnConfirmIntroMainnet: (id) => `Vas a quemar el fragmento #${id}.`,
      burnConfirmIntroSepolia: (id) =>
        `Vas a ejecutar la simulación de quema del fragmento #${id} en red de prueba.`,

      burnConfirmLabelFrag: "Fragmento:",
      burnConfirmLabelNet: "Red:",
      burnConfirmLabelAction: "Acción:",
      burnConfirmActionFinalMainnet: "Quema definitiva",
      burnConfirmActionFinalSepolia: "Simulación de quema",

      // épico mainnet
      burnConfirmWarningMainnet1: "Esta acción es irreversible. La obra artística permanece; se destruye únicamente este NFT.",
      burnConfirmWarningMainnet2:
        "El fragmento saldrá del suministro del Capítulo 0 para siempre.",
      burnConfirmWarningMainnet3:
        "Si la operación se ejecuta correctamente, recibirás el ETH definido por el contrato. El gas se paga aparte.",
      burnConfirmWarningMainnet4:
        "Nadie podrá volver a mintear este fragmento.",

      // educativo sepolia
      burnConfirmWarningSepolia1:
        "Esto es una simulación en una red pública de pruebas (Sepolia).",
      burnConfirmWarningSepolia2:
        "Nada aquí afecta al suministro real ni mueve ETH real.",
      burnConfirmWarningSepolia3:
        "Esta prueba existe para que entiendas cómo funciona la quema y la recuperación de colateral.",
      burnConfirmWarningSepolia4:
        "Completar esta prueba no garantiza el resultado en Mainnet. Revisa allí el contrato, la red y los importes.",

      burnConfirmQuestion: "¿Quieres continuar?",
      burnConfirmYes: "Sí, quemar",
      burnConfirmCancel: "Cancelar",

      // burn complete
      burnDoneTitleSepolia: "Simulación de quema completada",
      burnDoneIntroSepolia: "Esto se ha ejecutado en red de prueba (Sepolia).",
      burnDoneExplainSepolia:
        "Esta prueba muestra el proceso con ETH de prueba, no con ETH de Mainnet.",
      burnDoneTitleMainnet: "Quema confirmada",
      burnDoneIntroMainnet:
        "Tu NFT ha sido quemado y retirado del suministro vivo. Su obra artística permanece.",
      burnDoneExplainMainnet:
        "La transacción se ha confirmado. Consulta el importe acreditado por el evento y el recibo.",
      burnBoxFrag: "Fragmento:",
      burnBoxNet: "Red:",
      burnBoxTx: "Tx:",
      burnBoxWallet: "Wallet:",
      burnBoxRefund: "Colateral devuelto:",
      burnShareTextSepolia: (id, refund, url) =>
        `Probando la quema en TEN.IO (Sepolia).\nFragmento #${id} · Refund ${refund ?? "—"} ETH\n${url}`,
      burnShareTextMainnet: (id, refund, url) =>
        `He quemado el fragmento #${id} de EL UMBRAL (TEN.IO).\nRefund ${refund ?? "—"} ETH\n${url}`,
      burnBodySepolia:
        "Esta simulación reproduce la lógica real de mint, colateral " +
        "y quema, sin poner ETH en riesgo.",
      burnBodyMainnet:
        "Este fragmento contenía ETH embebido y vivía como contrato dentro de Ethereum.",

      txtCertHeaderSepolia:
        "TEN.IO — Simulación en red de prueba (Sepolia)",
      txtCertHeaderMainnet:
        "TEN.IO / Capítulo 0 • EL UMBRAL",
      txtCertLinesMainnet1:
        "Este fragmento contiene ETH embebido y vive como contrato dentro de Ethereum.",
      txtCertLinesMainnet2:
        "Si se quema, desaparece para siempre y reduce el suministro total.",
    },

    en: {
      // Mint success (Mainnet)
      mintTitle: "You have crossed the Threshold.",
      mintSubtitle: "Your fragment is now part of TEN.IO.",
      mintFrag: "Fragment:",
      mintNet: "Network:",
      mintTx: "Tx:",
      mintWallet: "Wallet:",
      mintStatus: "Status:",
      mintStatusOk: "Confirmed ✅",

      // Texto Mainnet (real)
      mintBody1:
        "This piece is one of the 1,000 original fragments of THE THRESHOLD. " +
        "It embeds ETH and lives as a contract inside Ethereum. " +
        "From now on you are a custodian, not a spectator.",
      mintBody2a: "Fragment #",
      mintBody2b: "/ 1000",
      mintBody3:
        "This number does not repeat. If one day it is burned, it disappears " +
        "from the total and tension concentrates in the ones that remain.",
      tagline: "Tension is all you need.",

      // Texto Sepolia (simulación)
      mintBodySepolia1:
        "This is a simulation on a public test network (Sepolia).",
      mintBodySepolia2:
        "It mimics the real mint / collateral / burn process " +
        "without putting real ETH at risk.",
      mintBodySepolia3:
        "If you’re ready, you can now do it for real on Ethereum Mainnet.",
      mintBodySepoliaHeader: "Simulation complete.",

      btnDownloadCert: "Download certificate",
      btnSeeOnchain: "View on-chain",
      btnShareX: "Share on X",
      btnClose: "Close",
      networkPrefix: "Network:",

      // burn confirm
      burnConfirmTitleMainnet: "You are about to burn this fragment",
      burnConfirmTitleSepolia: "You are about to simulate a burn",

      burnConfirmIntroMainnet: (id) => `You are about to burn fragment #${id}.`,
      burnConfirmIntroSepolia: (id) =>
        `You are about to run a burn simulation for fragment #${id} on a test network.`,

      burnConfirmLabelFrag: "Fragment:",
      burnConfirmLabelNet: "Network:",
      burnConfirmLabelAction: "Action:",
      burnConfirmActionFinalMainnet: "Final burn",
      burnConfirmActionFinalSepolia: "Burn simulation",

      // mainnet = irreversible, solemn
      burnConfirmWarningMainnet1: "This action is irreversible.",
      burnConfirmWarningMainnet2:
        "The fragment will be removed from Chapter 0 supply forever.",
      burnConfirmWarningMainnet3:
        "You will receive the defined collateral from the contract " +
        "directly in your wallet.",
      burnConfirmWarningMainnet4:
        "No one will be able to mint this fragment again.",

      // sepolia = educational, not final
      burnConfirmWarningSepolia1:
        "This is a simulation on a public test network (Sepolia).",
      burnConfirmWarningSepolia2:
        "Nothing here touches real supply or moves real ETH.",
      burnConfirmWarningSepolia3:
        "This run exists so you understand burn + collateral recovery.",
      burnConfirmWarningSepolia4:
        "Completing this test does not guarantee the result on Mainnet. Review the contract, network and amounts there.",

      burnConfirmQuestion: "Do you want to continue?",
      burnConfirmYes: "Yes, burn",
      burnConfirmCancel: "Cancel",

      // burn complete
      burnDoneTitleSepolia: "Burn simulation complete",
      burnDoneIntroSepolia: "This was executed on a test network (Sepolia).",
      burnDoneExplainSepolia:
        "This test demonstrates the process with test ETH, not Mainnet ETH.",
      burnDoneTitleMainnet: "Burn confirmed",
      burnDoneIntroMainnet:
        "Your fragment has been burned and removed from supply.",
      burnDoneExplainMainnet:
        "You recovered the collateral directly in your wallet.",
      burnBoxFrag: "Fragment:",
      burnBoxNet: "Network:",
      burnBoxTx: "Tx:",
      burnBoxWallet: "Wallet:",
      burnBoxRefund: "Collateral returned:",
      burnShareTextSepolia: (id, refund, url) =>
        `Testing burn on TEN.IO (Sepolia).\nFragment #${id} · Refund ${refund ?? "—"} ETH\n${url}`,
      burnShareTextMainnet: (id, refund, url) =>
        `I burned fragment #${id} from THE THRESHOLD (TEN.IO).\nRefund ${refund ?? "—"} ETH\n${url}`,
      burnBodySepolia:
        "This simulation reproduces the real mint / collateral / burn logic " +
        "without putting ETH at risk.",
      burnBodyMainnet:
        "This fragment contained embedded ETH and lived as a contract inside Ethereum.",

      txtCertHeaderSepolia:
        "TEN.IO — Testnet simulation (Sepolia)",
      txtCertHeaderMainnet:
        "TEN.IO / Chapter 0 • THE THRESHOLD",
      txtCertLinesMainnet1:
        "This fragment contains embedded ETH and lives as a contract inside Ethereum.",
      txtCertLinesMainnet2:
        "If it is burned, it disappears forever and reduces total supply.",
    },
  };

  return dict[L];
}

/* ---------- MINT SUCCESS MODAL ---------- */

function showMintSuccessModal({tokenId,txHash,networkName,wallet,contract,lang,inspect,watch}) {
 const es=lang!=="en",test=networkName==="Sepolia",mint=Boolean(txHash),valid=/^[1-9][0-9]*$/.test(String(tokenId)),S=getStrings(lang);
 const {overlay,card}=createBaseModal("mint-receipt");
 const el=(tag,cls,text)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(text)x.textContent=text;return x;};
 const top=el("div","receipt-top"),brand=el("span","receipt-brand","TEN.IO / 00"),close=el("button","receipt-close","×");
 close.type="button";close.setAttribute("aria-label",S.btnClose);close.addEventListener("click",()=>closeModal(overlay));top.append(brand,close);card.append(top);
 const label=el("p","receipt-kicker",test?(es?"SEPOLIA · RED DE PRUEBAS":"SEPOLIA · TEST NETWORK"):(es?"UMBRAL · ETHEREUM MAINNET":"UMBRAL · ETHEREUM MAINNET"));
 const h=el("h2","receipt-title",mint?(test?(es?"Simulación completada.":"Simulation complete."):(valid?(es?"Has cruzado el Umbral.":"You have crossed the Threshold."):(es?"Transacción confirmada":"Transaction confirmed"))):(es?"Tu fragmento de UMBRAL":"Your UMBRAL fragment"));h.id="tenio-dialog-title";
 card.append(label,h,el("p","receipt-intro",test?(es?"Esta pieza pertenece a la red de pruebas. No es un NFT de Mainnet.":"This piece belongs to the test network, not Mainnet."):(mint&&valid?(es?"Tu NFT ha sido emitido. Un nuevo vínculo con TEN.IO.":"Your NFT has been minted. A new connection to TEN.IO."):(es?"Consulta la identidad y el contenido de tu NFT.":"Explore your NFT identity and media."))));
 if(mint&&valid){const seal=el("div","receipt-seal");seal.append(el("span","receipt-seal-symbol","0 / 1"),el("span","",test?(es?"ENSAYO · CAPÍTULO 00":"REHEARSAL · CHAPTER 00"):(es?"CAPÍTULO 00 · EMISIÓN CONFIRMADA":"CHAPTER 00 · MINT CONFIRMED")));card.append(seal);}
 const layout=el("div","receipt-layout"),media=el("div","receipt-media"),info=el("div","receipt-info");
 const placeholder=el("div","receipt-placeholder","0 — 1");media.append(placeholder);
 const duration=el("p","receipt-duration",es?"Entre el cero y el uno · Capítulo 00":"Between zero and one · Chapter 00");
 const state=el("p","receipt-state",valid?(es?"Consultando propiedad y metadata…":"Reading ownership and metadata…"):(es?"Identificador no encontrado en el recibo; no se asigna un NFT por aproximación.":"Token ID not found in the receipt; no NFT is guessed."));state.setAttribute("role","status");
 const number=el("div","receipt-number",valid?"#"+String(tokenId).padStart(4,"0"):"—");
 info.append(el("p","receipt-kicker",es?"Identidad del NFT":"NFT identity"),number,el("p","receipt-network",networkName||"—"),duration,state);
 const actions=el("div","receipt-actions");
 const btn=(text,fn,primary=false)=>{const x=el("button",primary?"receipt-primary":"receipt-secondary",text);x.type="button";x.addEventListener("click",fn);return x;};
 const a=(text,url)=>{const x=el("a","receipt-secondary",text+" ↗");x.href=url;x.target="_blank";x.rel="noopener noreferrer";return x;};
 const walletStatus=el("p","receipt-wallet-status");walletStatus.setAttribute("role","status");
 if(valid&&watch){const watchBtn=btn(es?"Añadir a mi cartera":"Add to my wallet",async()=>{watchBtn.disabled=true;try{const ok=await watch();walletStatus.textContent=ok===true?(es?"Solicitud aceptada. Comprueba la pestaña NFT de tu cartera.":"Request accepted. Check your wallet NFT tab."):(es?"Importación no confirmada. Puedes importar manualmente con contrato e ID.":"Import not confirmed. Import manually using contract and ID.");}catch{walletStatus.textContent=es?"Importación automática no disponible o rechazada. Usa contrato e ID para importarlo manualmente.":"Automatic import unavailable or rejected. Import manually using contract and ID.";}finally{watchBtn.disabled=false;}},true);actions.append(watchBtn);}
 const explorer=test?"https://sepolia.etherscan.io":"https://etherscan.io";
 if(valid&&/^0x[0-9a-fA-F]{40}$/.test(contract||""))actions.append(a(es?"Ver NFT en Ethereum":"View NFT on Ethereum",explorer+"/nft/"+contract+"/"+tokenId));
 if(txHash&&/^0x[0-9a-fA-F]{64}$/.test(txHash))actions.append(a(es?"Ver transacción":"View transaction",explorer+"/tx/"+txHash));
 info.append(actions,walletStatus);layout.append(media,info);card.append(layout);
 const details=el("details","receipt-details"),summary=el("summary","",es?"Datos para verificar o importar":"Details for verification or import");details.append(summary);
 const rows=[{label:es?"Contrato:":"Contract:",valueText:contract||"—"},{label:"Token ID:",valueText:valid?String(tokenId):"—"},{label:es?"Cartera:":"Wallet:",valueText:wallet||"—"},{label:es?"Red:":"Network:",valueText:networkName||"—"}];if(txHash)rows.push({label:"Tx:",valueText:txHash});
 addSmallRowBox(details,rows);
 const uriText=el("p","receipt-uri");details.append(uriText);card.append(details);
 const foot=el("div","receipt-footer");
 if(mint)foot.append(btn(es?"Guardar comprobante":"Save receipt",()=>downloadTextFile("TENIO-"+(test?"sepolia-":"mainnet-")+(valid?tokenId:"receipt")+".txt",["TEN.IO / UMBRAL",networkName,"Token ID: "+(valid?tokenId:"unresolved"),"Contract: "+contract,"Recipient: "+wallet,"Transaction: "+txHash].join("\n"))));
 foot.append(btn(S.btnClose,()=>closeModal(overlay)));card.append(foot);
 card.append(el("p","receipt-note",es?"La visualización y el tiempo de indexación dependen de la cartera. No todas reproducen vídeo. La propiedad se comprueba en Ethereum.":"Display and indexing time depend on the wallet. Not all wallets play video. Ownership is checked on Ethereum."));
 if(inspect&&valid)Promise.resolve().then(inspect).then(result=>{
  if(!overlay.isConnected)return;
  if(mint&&document.getElementById("channel")){const channel=btn(es?"Entrar en mi canal":"Enter my channel",()=>{closeModal(overlay);const target=document.getElementById("channel");if(target){location.hash="channel";target.scrollIntoView({block:"start"});}});channel.classList.add("receipt-channel");actions.prepend(channel);}
  uriText.textContent="tokenURI: "+result.uri;
  state.textContent=result.media?(es?"Propiedad comprobada · metadata recuperada":"Ownership checked · metadata retrieved"):(es?"Propiedad comprobada · metadata no disponible":"Ownership checked · metadata unavailable");
  const data=result.media;if(!data)return;
  if(data.legacyRecovery){state.textContent=es?"Propiedad comprobada · pieza original recuperada por TEN.IO. La URI en Ethereum sigue siendo incorrecta.":"Ownership checked · original artwork recovered by TEN.IO. The Ethereum URI remains incorrect.";const note=el("p","receipt-note",es?"Referencia histórica: 0.json. Esta visualización no repara la metadata en otras carteras.":"Historical reference: 0.json. This display does not repair metadata in other wallets.");info.insertBefore(note,actions);}
  const mediaError=()=>data.legacyRecovery?(es?"URI original incorrecta · vídeo no disponible en este gateway":"Original URI incorrect · video unavailable on this gateway"):(es?"Metadata recuperada · vídeo no disponible en este gateway":"Metadata retrieved · video unavailable on this gateway");
  if(data.name)info.insertBefore(el("p","receipt-media-name",data.name),duration);
  const host=data.sourceHost;
  if(!["aquamarine-impossible-yak-800.mypinata.cloud","ipfs.io","gateway.pinata.cloud"].includes(host))return;
  const url=path=>"https://"+host+"/ipfs/"+path;
  if(data.videoPath){const v=el("video","receipt-video");v.controls=true;v.playsInline=true;v.preload="metadata";v.referrerPolicy="no-referrer";if(data.imagePath)v.poster=url(data.imagePath);v.src=url(data.videoPath);v.addEventListener("loadedmetadata",()=>{if(Number.isFinite(v.duration))duration.textContent=(es?"Duración del vídeo: ":"Video duration: ")+v.duration.toFixed(1)+" s";});v.addEventListener("error",()=>{state.textContent=mediaError();if(data.imagePath){const img=el("img","receipt-video");img.alt="UMBRAL";img.referrerPolicy="no-referrer";img.src=url(data.imagePath);media.replaceChildren(img);}else media.replaceChildren(placeholder);});media.replaceChildren(v);}
  else if(data.imagePath){const img=el("img","receipt-video");img.alt="UMBRAL";img.referrerPolicy="no-referrer";img.src=url(data.imagePath);media.replaceChildren(img);state.textContent=es?"Metadata recuperada · sin vídeo compatible declarado":"Metadata retrieved · no supported video declared";}
 }).catch(()=>{if(overlay.isConnected)state.textContent=es?"No se pudo verificar la propiedad o consultar el token en la red seleccionada.":"Ownership or token could not be verified on the selected network.";});
}

/* ---------- BURN CONFIRM MODAL ---------- */

function showBurnConfirmModal({ tokenId, networkName, lang, onConfirm, onCancel }) {
  const S = getStrings(lang);

  const isSepolia =
    /sepolia/i.test(networkName || "") ||
    /testnet/i.test(networkName || "") ||
    /sep/i.test(networkName || "");

  const { overlay, card } = createBaseModal("burn-ritual",onCancel);

  const h = document.createElement("h2");
  h.id="tenio-dialog-title";
  h.textContent = isSepolia ? S.burnConfirmTitleSepolia : S.burnConfirmTitleMainnet;
  h.style.margin = "0 0 12px";
  h.style.fontSize = "24px";
  h.style.fontWeight = "700";
  h.style.lineHeight = "1.3";
  h.style.color = "rgb(180,160,255)";
  h.style.textAlign = "center";
  card.appendChild(h);

  addP(
    card,
    isSepolia
      ? S.burnConfirmIntroSepolia(tokenId)
      : S.burnConfirmIntroMainnet(tokenId),
    {
      margin: "0 0 16px",
      fontSize: "15px",
      color: "rgba(255,255,255,0.8)",
    }
  );

  const rows = [
    { label: S.burnConfirmLabelFrag, valueText: `#${tokenId}` },
    { label: S.burnConfirmLabelNet, valueText: networkName || "—" },
    {
      label: S.burnConfirmLabelAction,
      valueText: isSepolia
        ? S.burnConfirmActionFinalSepolia
        : S.burnConfirmActionFinalMainnet,
    },
  ];
  addSmallRowBox(card, rows);

  if (isSepolia) {
    addP(card, S.burnConfirmWarningSepolia1, {
      fontWeight: "600",
      margin: "0 0 8px",
    });
    addP(card, S.burnConfirmWarningSepolia2, { margin: "0 0 8px" });
    addP(card, S.burnConfirmWarningSepolia3, { margin: "0 0 8px" });
    addP(card, S.burnConfirmWarningSepolia4, { margin: "0 0 16px" });
  } else {
    addP(card, S.burnConfirmWarningMainnet1, {
      fontWeight: "600",
      margin: "0 0 8px",
    });
    addP(card, S.burnConfirmWarningMainnet2, { margin: "0 0 8px" });
    addP(card, S.burnConfirmWarningMainnet3, { margin: "0 0 8px" });
    addP(card, S.burnConfirmWarningMainnet4, { margin: "0 0 16px" });
  }

  const ask = document.createElement("div");
  ask.textContent = S.burnConfirmQuestion;
  ask.style.textAlign = "center";
  ask.style.marginBottom = "16px";
  ask.style.fontSize = "15px";
  ask.style.color = "#fff";
  card.appendChild(ask);

  const rowBtns = document.createElement("div");
  rowBtns.style.display = "flex";
  rowBtns.style.flexWrap = "wrap";
  rowBtns.style.justifyContent = "center";
  rowBtns.style.gap = "10px";
  card.appendChild(rowBtns);

  const yesBtn = pillBtn(S.burnConfirmYes, async () => {
    closeModal(overlay);
    try {
      await onConfirm?.();
    } catch (err) {
      console.error("onConfirm error:", err);
    }
  });
  rowBtns.appendChild(yesBtn);

  const cancelBtn = ghostBtn(S.burnConfirmCancel, () => {
    closeModal(overlay);
    onCancel?.();
  });
  rowBtns.appendChild(cancelBtn);
}

/* ---------- BURN COMPLETE MODAL ---------- */

function showBurnCompleteModal({
  tokenId,
  txHash,
  networkName,
  wallet,
  refundEth,
  lang,
}) {
  const S = getStrings(lang);

  const isSepolia =
    /sepolia/i.test(networkName || "") ||
    /testnet/i.test(networkName || "");

  const { overlay, card } = createBaseModal();

  const h = document.createElement("h2");
  h.id="tenio-dialog-title";
  h.textContent = isSepolia ? S.burnDoneTitleSepolia : S.burnDoneTitleMainnet;
  h.style.margin = "0 0 12px";
  h.style.fontSize = "24px";
  h.style.fontWeight = "700";
  h.style.lineHeight = "1.3";
  h.style.color = "rgb(180,160,255)";
  h.style.textAlign = "center";
  card.appendChild(h);

  addP(card, isSepolia ? S.burnDoneIntroSepolia : S.burnDoneIntroMainnet, {
    margin: "0 0 8px",
    fontSize: "15px",
    color: "rgba(255,255,255,0.8)",
  });

  addSmallRowBox(card, [
    { label: S.burnBoxFrag, valueText: `#${tokenId ?? "—"}` },
    { label: S.burnBoxNet, valueText: networkName || "—" },
    {
      label: S.burnBoxTx,
      valueText: shorten(txHash || "", 10, 10),
      valueLink: openEtherscanTx(txHash, networkName),
    },
    { label: S.burnBoxWallet, valueText: wallet ? shorten(wallet) : "—" },
    {
      label: S.burnBoxRefund,
      valueText: `${refundEth ?? "—"} ETH`,
    },
  ]);

  addP(
    card,
    isSepolia ? S.burnDoneExplainSepolia : S.burnDoneExplainMainnet,
    {
      margin: "0 0 16px",
      fontSize: "15px",
      lineHeight: "1.5",
      textAlign: "center",
    }
  );

  addP(card, isSepolia ? S.burnBodySepolia : S.burnBodyMainnet, {
    margin: "0 0 16px",
    fontSize: "15px",
    lineHeight: "1.5",
    textAlign: "center",
  });

  const tagline = document.createElement("div");
  tagline.textContent = S.tagline;
  tagline.style.fontStyle = "italic";
  tagline.style.textAlign = "center";
  tagline.style.fontSize = "14px";
  tagline.style.color = "#fff";
  tagline.style.marginBottom = "20px";
  card.appendChild(tagline);

  const rowBtns = document.createElement("div");
  rowBtns.style.display = "flex";
  rowBtns.style.flexWrap = "wrap";
  rowBtns.style.gap = "10px";
  rowBtns.style.justifyContent = "center";
  rowBtns.style.marginBottom = "12px";
  card.appendChild(rowBtns);

  const certBtn = pillBtn(S.btnDownloadCert, () => {
    const lines = [];

    if (isSepolia) {
      lines.push(S.txtCertHeaderSepolia);
      lines.push(`${S.burnBoxFrag} #${tokenId ?? "—"}`);
      lines.push(`${S.burnBoxWallet} ${wallet || "—"}`);
      lines.push(`${S.burnBoxTx} ${txHash || "—"}`);
      lines.push(`${S.burnBoxNet} ${networkName || "—"}`);
      lines.push(`Fecha: ${nowISO()}`);
      lines.push("");
      lines.push(S.burnBodySepolia);
      lines.push("");
      lines.push(`“${S.tagline}”`);
    } else {
      lines.push(S.txtCertHeaderMainnet);
      lines.push(
        `Fragmento #${String(tokenId || "—").padStart(4, "0")} / 1000`
      );
      lines.push(`Wallet: ${wallet || "—"}`);
      lines.push(`Tx: ${txHash || "—"}`);
      lines.push(`${S.burnBoxNet} ${networkName || "—"}`);
      lines.push(`Fecha: ${nowISO()}`);
      lines.push("");
      lines.push(S.txtCertLinesMainnet1);
      lines.push(S.txtCertLinesMainnet2);
      lines.push("");
      lines.push(`“${S.tagline}”`);
    }

    downloadTextFile(
      `TENIO-burn-${tokenId || "X"}.txt`,
      lines.join("\n")
    );
  });
  rowBtns.appendChild(certBtn);

  const onChainBtn = ghostBtn(S.btnSeeOnchain, () => {
    const url = openEtherscanTx(txHash, networkName);
    window.open(url, "_blank", "noopener,noreferrer");
  });
  rowBtns.appendChild(onChainBtn);

  const shareBtn = ghostBtn(S.btnShareX, () => {
    const url = openEtherscanTx(txHash, networkName);

    const shareText = isSepolia
      ? S.burnShareTextSepolia(tokenId, refundEth, url)
      : S.burnShareTextMainnet(tokenId, refundEth, url);

    const intent =
      "https://twitter.com/intent/tweet?text=" +
      encodeURIComponent(shareText);
    window.open(intent, "_blank", "noopener,noreferrer");
  });
  rowBtns.appendChild(shareBtn);

  const closeBtn = ghostBtn(S.btnClose, () => {
    closeModal(overlay);
  });
  rowBtns.appendChild(closeBtn);
}

/* ---------- EXPOSE TO WINDOW ---------- */

window.showMintSuccessModal = showMintSuccessModal;
window.showBurnConfirmModal = showBurnConfirmModal;
window.showBurnCompleteModal = showBurnCompleteModal;
