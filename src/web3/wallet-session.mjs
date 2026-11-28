// EIP-6963 discovery; never mutate window.ethereum.
let session=null;
export function selectedWallet(){return session;}
export function clearWallet(expected=session){if(session===expected)session=null;}
export function selectWallet(raw){
 if(typeof raw?.request!=="function")throw Error("Invalid wallet provider");
 const bound={raw,async request(args){
   if(session!==bound)throw Error("Wallet session ended");
   const result=await raw.request(args);
   if(session!==bound&&!["eth_sendTransaction","eth_sendRawTransaction"].includes(args.method))throw Error("Wallet session ended");
   return result;
 }};
 session=bound;return bound;
}
export function requireWallet(expected=session){
 if(!expected||session!==expected)throw Error("Wallet session changed or disconnected");
 return expected;
}
export function discoverWallets(win,notify){
 const announced=new Map(),ids=new WeakMap();let seq=0;
 const idFor=p=>{if(!ids.has(p))ids.set(p,"wallet-"+(++seq));return ids.get(p);};
 function publish(){
  const choices=[...announced.values()];
  const globals=win.ethereum;
  const legacy=[...(Array.isArray(globals?.providers)?globals.providers:[]),win.rabby,globals];
  const hasAnnounced=choices.length>0;
  for(const p of legacy){
   if(typeof p?.request!=="function"||choices.some(x=>x.provider===p))continue;
   const name=p.isRabby?"Rabby":p.isMetaMask?"MetaMask":"Ethereum wallet";
   if(hasAnnounced&&(name==="Ethereum wallet"||choices.some(x=>x.name.toLowerCase().includes(name.toLowerCase()))))continue;
   if(p===globals&&Array.isArray(globals.providers)&&globals.providers.length)continue;
   choices.push({id:idFor(p),name,provider:p});
  }
  notify(choices);
 }
 function announce(event){
  const p=event.detail?.provider,info=event.detail?.info;
  if(typeof p?.request!=="function"||typeof info?.name!=="string"||!info.name.trim())return;
  announced.set(p,{id:idFor(p),name:info.name.trim().slice(0,80),provider:p});publish();
 }
 win.addEventListener("eip6963:announceProvider",announce);
 win.addEventListener("ethereum#initialized",publish);
 publish();win.dispatchEvent(new Event("eip6963:requestProvider"));
 const timer=setTimeout(publish,500);
 return ()=>{clearTimeout(timer);win.removeEventListener("eip6963:announceProvider",announce);win.removeEventListener("ethereum#initialized",publish);};
}
