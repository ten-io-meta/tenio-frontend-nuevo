import {useState} from "react";
import {mobileWalletLinks} from "./web3/mobile-wallet-links.mjs";

export default function MobileWalletHelp({es}){
 const links=mobileWalletLinks(window.location.origin);
 const [copied,setCopied]=useState(false);
 if(!links)return null;
 async function copy(){
  setCopied(false);
  try{await navigator.clipboard.writeText(links.site);setCopied(true);}
  catch{document.getElementById("wallet-site-link")?.select();}
 }
 return <div className="mobile-wallet-help" aria-label={es?"Abrir una cartera externa":"Open an external wallet"}>
  <p className="eyebrow">{es?"TU CARTERA · TU ACCESO":"YOUR WALLET · YOUR ACCESS"}</p>
  <p>{es?"¿Estás en un navegador sin cartera? Abre TEN.IO dentro de tu aplicación de cartera para conectar.":"In a browser without a wallet? Open TEN.IO inside your wallet app to connect."}</p>
  <a className="wallet-open-app" href={links.metamask} rel="noreferrer"><span><strong>MetaMask</strong><small>{es?"Abrir TEN.IO en la aplicación":"Open TEN.IO in the app"}</small></span><span aria-hidden="true">↗</span></a>
  <div className="wallet-open-rabby">
   <strong>Rabby Wallet</strong>
   <p className="note">{es?"Abre Rabby, entra en su navegador de DApps y pega este enlace.":"Open Rabby, go to its DApp browser and paste this link."}</p>
   <label className="note" htmlFor="wallet-site-link">{es?"Dirección de TEN.IO":"TEN.IO address"}</label>
   <input id="wallet-site-link" value={links.site} readOnly onFocus={e=>e.currentTarget.select()}/>
   <button type="button" onClick={copy}>{es?"Copiar enlace para Rabby":"Copy link for Rabby"}</button>
   <p role="status" className="note">{copied?(es?"Enlace copiado.":"Link copied."):""}</p>
  </div>
  <p className="note">{es?"Abrir la aplicación no conecta tu cartera ni autoriza transacciones. Elige tu cuenta y confirma la conexión allí. Nunca compartas tu frase de recuperación.":"Opening the app does not connect your wallet or authorize transactions. Choose your account and approve the connection there. Never share your recovery phrase."}</p>
  <p className="note"><a className="umbral-link" href="https://metamask.io/" target="_blank" rel="noopener noreferrer">MetaMask</a> · <a className="umbral-link" href="https://rabby.io/" target="_blank" rel="noopener noreferrer">Rabby</a> {es?"(sitios oficiales)":"(official sites)"}</p>
 </div>;
}
