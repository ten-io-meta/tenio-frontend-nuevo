import React, {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {PrivyProvider,usePrivy,useWallets} from '@privy-io/react-auth';
import './style.css';

const DEV_ORIGIN='https://tenio-frontend-nuevo-git-feature-privy-m-6a4b01-tenios-projects.vercel.app';
const appId=import.meta.env.VITE_PRIVY_APP_ID;
const config={loginMethods:['google','twitter','email','wallet'],appearance:{theme:'dark',accentColor:'#93eadc'},embeddedWallets:{ethereum:{createOnLogin:'users-without-wallets'}}};

function Frame({children}){
 return <main><header>TEN<span>.</span>IO <small>LAB / 00</small></header><section className="hero"><p className="eyebrow">CAPÍTULO 00 · UMBRAL</p><h1>Entre el 1<br/>y el 0.</h1><p>Hay una grieta. Y por ahí entra la historia.</p></section><section className="panel" aria-label="Acceso de prueba">{children}</section><footer>Entorno de desarrollo · No envíes fondos ni utilices una cartera con activos reales.</footer></main>;
}
function Access(){
 const {ready,authenticated,login,logout,exportWallet}=usePrivy();
 const {ready:walletsReady,wallets}=useWallets();
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [confirmed,setConfirmed]=useState(false);
 const embedded=authenticated&&walletsReady?wallets.filter(w=>w.walletClientType==='privy'):[];
 const run=async(fn)=>{setBusy(true);setError('');try{await fn();}catch{setError('No se completó la operación. Puedes intentarlo de nuevo.');}finally{setBusy(false);}};
 if(!ready)return <p role="status">Preparando el acceso…</p>;
 if(!authenticated)return <><h2>Tu historia empieza aquí</h2><p>Accede con Google, X, correo o una cartera de prueba. Si aún no tienes una vinculada, se creará una cartera Ethereum.</p><button disabled={busy} onClick={()=>run(login)}>Continuar</button>{error&&<p role="alert">{error}</p>}</>;
 return <><h2>Tu espacio de prueba</h2><p role="status">Sesión iniciada. {walletsReady?'':'Preparando cartera…'}</p>
 {walletsReady&&embedded.length===0&&<p>No hay una cartera integrada conectada. No crearemos otra automáticamente desde esta pantalla.</p>}
 {embedded.map(w=><div className="wallet" key={w.address}><p className="eyebrow">CARTERA INTEGRADA</p><code>{w.address}</code>{embedded.length===1&&<><p>La exportación es una prueba de recuperación, no una transferencia. Nunca compartas tu clave privada, ni siquiera con TEN.IO.</p><label><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Confirmo que es una cartera de prueba sin fondos y que guardaré la clave de forma privada.</label><button className="secondary" disabled={!confirmed||busy||typeof exportWallet!=='function'} onClick={()=>{setConfirmed(false);void run(()=>exportWallet({address:w.address}));}}>Abrir exportación segura de Privy</button></>}</div>)}
 {embedded.length>1&&<p>Hay varias carteras integradas. La exportación queda bloqueada hasta implementar selección explícita.</p>}
 <button className="secondary" disabled={busy} onClick={()=>{setConfirmed(false);void run(logout);}}>Cerrar sesión</button>{error&&<p role="alert">{error}</p>}</>;
}
const allowed=location.origin===DEV_ORIGIN && /^[a-z0-9]{20,40}$/.test(appId||'');
createRoot(document.getElementById('root')).render(allowed?<PrivyProvider appId={appId} config={config}><Frame><Access/></Frame></PrivyProvider>:<Frame><h2>Laboratorio no habilitado</h2><p>El acceso requiere el dominio de desarrollo autorizado y el identificador público de la aplicación de pruebas.</p></Frame>);
