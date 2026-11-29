import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
const base='http://127.0.0.1:4173';
const profile=await mkdtemp(join(tmpdir(),'tenio-browser-'));
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4173','--strictPort'],{stdio:'inherit'});
const chrome=spawn(process.env.CHROME_BIN||'google-chrome',['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--no-default-browser-check','--remote-debugging-port=9222','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
let ws;
async function retry(fn,label){let last;for(let i=0;i<80;i++){try{const v=await fn();if(v)return v;}catch(e){last=e;}await delay(250);}throw Error(label+': '+(last?.message||'timeout'));}
try{
 await retry(async()=> (await fetch(base)).ok,'local preview');
 const target=await retry(async()=> (await (await fetch('http://127.0.0.1:9222/json/list')).json()).find(x=>x.type==='page'),'Chrome target');
 ws=new WebSocket(target.webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true});});
 let id=0;const pending=new Map();
 ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){const {resolve,reject,timer}=pending.get(m.id);clearTimeout(timer);pending.delete(m.id);if(m.error)reject(Error(m.error.message));else resolve(m.result);}});
 const call=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;const timer=setTimeout(()=>{pending.delete(n);reject(Error('CDP timeout '+method));},15000);pending.set(n,{resolve,reject,timer});ws.send(JSON.stringify({id:n,method,params}));});
 const evaluate=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.text);return r.result.value;};
 await call('Page.enable');await call('Network.enable');await call('Network.setBlockedURLs',{urls:['https://*']});
 const go=async path=>{await call('Page.navigate',{url:base+path});await retry(()=>evaluate('location.href === '+JSON.stringify(base+path)+' && document.readyState !== "loading"'),'navigation '+path);};
 const wait=async (expression,label)=>retry(()=>evaluate(expression),label);
 for(const [width,height] of [[1366,768],[390,844]]){
  await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<500});
  await go('/');await wait('!!document.querySelector(".app .right nav a")','application navigation');
  assert.equal(await evaluate('Boolean(document.querySelector(".app .right nav a"))'),true);
  assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true,'UMBRAL overflow '+width);
  assert.equal(await evaluate('document.querySelector(".artwork-links a").href.includes("bafybeihwpcyqdjs7iw3jdgmtpcn5wtqrzmu4ze2trxvufyg4dicg2i5h3m/umbral.mp4")'),true,'configured public artwork link');
  // External network is blocked: prove actual same-origin decoding and time progression.
  await wait('(()=>{const v=document.querySelector(".artwork-player video");return !!v&&v.currentSrc===location.origin+"/umbral-web.mp4"&&v.readyState>=2&&v.videoWidth===720&&v.videoHeight===1080&&v.duration>21&&v.duration<22})()','local MP4 decoded');
  await evaluate('document.querySelector(".artwork-player video").play().then(()=>true)');
  await wait('document.querySelector(".artwork-player video")?.currentTime>0.15','native video playback');
  console.log('TENIO_LOCAL_VIDEO '+JSON.stringify(await evaluate('(()=>{const v=document.querySelector(".artwork-player video");return {source:v.currentSrc,duration:v.duration,width:v.videoWidth,height:v.videoHeight,currentTime:v.currentTime}})()')));
  // Force failure of both the local asset and external fallbacks, then retry the local asset.
  await call('Network.setBlockedURLs',{urls:['https://*',base+'/umbral-web.mp4']});
  await evaluate('document.querySelector(".artwork-player video").dispatchEvent(new Event("error"))');
  await wait('!!document.querySelector(".artwork-links button")','video error recovery');
  await call('Network.setBlockedURLs',{urls:['https://*']});
  await evaluate('document.querySelector(".artwork-links button").click()');
  await wait('(()=>{const v=document.querySelector(".artwork-player video");return !!v&&v.currentSrc===location.origin+"/umbral-web.mp4"&&v.readyState>=2})()','retry restores local video');

  assert.equal(await evaluate('document.querySelector(".collection-panel .data-source").innerText.includes("histórica") || document.querySelector(".collection-panel .data-source").innerText.includes("Historical")'),true,'reference must be labeled');
  assert.equal(await evaluate('document.querySelector(".metric.live strong").textContent==="7" && document.querySelector(".metric.burned strong").textContent==="4"'),true,'reference supply');
  assert.equal(await evaluate('document.querySelector(".owned b").textContent.includes("—")'),true,'disconnected holdings not zero');
  assert.equal(await evaluate('document.querySelector(".mint-button").disabled'),true);
  assert.equal(await evaluate('!Array.from(document.querySelectorAll(".wallet-panel button")).some(b=>/Sepolia/i.test(b.textContent))'),true,'public build has no testnet selector');
  assert.equal(await evaluate('document.querySelector(".wallet-panel .note").textContent.includes("Ethereum Mainnet")'),true,'public network is Mainnet');
  const reachable=await evaluate('(()=>{const a=document.querySelector(".app .right nav a");a.scrollIntoView({block:"center"});const r=a.getBoundingClientRect();const x=r.x+r.width/2,y=r.y+r.height/2;return x>=0&&x<innerWidth&&y>=0&&y<innerHeight&&a.contains(document.elementFromPoint(x,y));})()');
  assert.equal(reachable,true,'documentation link must be reachable '+width);
  assert.equal(await evaluate('(()=>{const b=Array.from(document.querySelectorAll("button")).filter(b=>/Mintear fragmento|Mint fragment|^Quemar$|^Burn$/.test(b.textContent.trim()));return b.length===2&&b.every(x=>x.disabled);})()'),true);
  await evaluate('document.querySelector(".app .right nav a").click()');
  await wait('location.pathname.startsWith("/discover/") && !!document.querySelector("main h1")','documentation opens');
  assert.equal(await evaluate('typeof window.ethereum'), 'undefined');
  assert.equal(await evaluate('document.querySelectorAll(".explore-card").length'),6);
  assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'),true,'horizontal overflow homepage '+width);
  if(width<500){
    await evaluate('document.querySelector(".mobile-nav summary").click()');
    assert.equal(await evaluate('document.querySelector(".mobile-nav").open'),true);
  }
  await go('/discover/es/ashes.html');
  assert.equal(await evaluate('!!document.querySelector(".ashes-intro") && document.body.innerText.includes("The network never forgets.") && !document.querySelector("video,audio,iframe")'),true,'ashes memory page');
  assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true,'ashes overflow');
  await evaluate('document.querySelector(".language").click()');
  await wait('location.pathname==="/discover/en/ashes.html"','ashes translation');
  await go('/discover/es/umbral.html');
  assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'),true,'horizontal overflow article '+width);
  assert.equal(await evaluate('document.querySelectorAll(".page-index a").length >= 4'),true);
  await evaluate('document.querySelector(".page-index a").click()');
  await wait('location.hash.startsWith("#section-")','section navigation');
  assert.equal(await evaluate('(()=>{const s=document.querySelector(location.hash);return s.getBoundingClientRect().top>=document.querySelector(".site-header").getBoundingClientRect().bottom-1})()'),true,'sticky header obscures section');
  await evaluate('document.querySelector(".language").click()');
  await wait('location.pathname==="/discover/en/umbral.html"','same-page language switch');
  await evaluate('document.querySelector(".app-link").click()');
  await wait('location.pathname==="/" && location.hash==="#mint" && !!document.querySelector(".app")','direct mint navigation');
  assert.equal(await evaluate('document.querySelector(".mint-button").disabled'),true);
  assert.equal(await evaluate('document.documentElement.lang'),"en");
  await wait('(()=>{const r=document.querySelector("#mint").getBoundingClientRect();return r.top>=document.querySelector(".header").getBoundingClientRect().bottom-1 && r.top<innerHeight})()','mint destination visible');

  await go('/#/vault');await wait('!!document.querySelector(".vault-card")','vault renders');
  assert.equal(await evaluate('document.querySelectorAll(".vault-card").length<=12'),true,'bounded archive page');
  assert.equal(await evaluate('document.querySelector(".archive-distinction").textContent.includes("101")'),true,'complete works distinguished from archive records');
  assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true,'vault overflow');
  await evaluate('(()=>{const e=document.querySelector("input[type=search]");Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(e,"Crack in the Silence");e.dispatchEvent(new Event("input",{bubbles:true}));})()');
  await wait('Array.from(document.querySelectorAll(".vault-card h2")).every(x=>x.textContent.includes("Crack in the Silence")) && !!document.querySelector(".vault-card")','archive search');
  await evaluate('document.querySelector(".vault-card-link").click()');
  await wait('location.hash.startsWith("#/fragment/")','accessible fragment navigation');
  await go('/#/music');await wait('!!document.querySelector("iframe") && document.body.innerText.includes("MUSIC ARCHIVE")','music renders');
  await go('/#/fragment/5-crack-in-the-silence-01');await wait('document.body.innerText.includes("Crack in the Silence")','fragment renders');
  console.log('Browser navigation passed:',width+'x'+height);
 }
 // No real wallet, no RPC endpoint, no signing key. All unrecognized methods reject.
 await call('Page.addScriptToEvaluateOnNewDocument',{source: '('+function(){
  const calls=[];let connected=false, reject=true, chain='0xaa36a7';const listeners={};
  window.__tenioMock={calls,allowConnection(){reject=false;}};
  window.ethereum={on(n,f){(listeners[n]??=[]).push(f);},removeListener(n,f){listeners[n]=(listeners[n]||[]).filter(x=>x!==f);},async request({method,params}){
   calls.push(method);
   if(method==='eth_chainId')return chain;
   if(method==='eth_accounts')return connected?['0x0000000000000000000000000000000000001234']:[];
   if(method==='eth_requestAccounts'){if(reject)throw Object.assign(Error('mock rejection'),{code:4001});connected=true;return ['0x0000000000000000000000000000000000001234'];}
   if(method==='wallet_switchEthereumChain'){chain=params[0].chainId;for(const f of listeners.chainChanged||[])f(chain);return null;}
   if(method==='eth_getBalance'||method==='eth_blockNumber')return '0x0';
   if(method==='eth_getLogs')return [];
   if(method==='eth_getCode')return '0x6000';
   if(method==='eth_call')throw Object.assign(Error('mock read unavailable'),{code:4900});
   throw Object.assign(Error('blocked mock method'),{code:4200});
  }};
 }.toString()+')();'});
 await go('/?walletMock=1');await wait('!!window.__tenioMock && !!document.querySelector(".connect-button:not(:disabled)")','mock wallet discovered');
 assert.equal(await evaluate('window.__tenioMock.calls.length'),0,'no RPC before explicit connection');
 const connect='Array.from(document.querySelectorAll("button")).find(b=>/Conectar wallet|Connect wallet/.test(b.textContent))';
 await evaluate(connect+'.click()');await wait('window.__tenioMock.calls.includes("eth_requestAccounts")','wallet rejected');
 assert.equal(await evaluate('document.querySelector(".connection").innerText.includes("No conectado") || document.querySelector(".connection").innerText.includes("Not connected")'),true);
 await wait('!!document.querySelector(".connect-button:not(:disabled)") && !!document.querySelector(".wallet-panel .warn[role=status]")','rejection settled');
 await evaluate('window.__tenioMock.allowConnection();'+connect+'.click()');
 await wait('document.querySelector(".connection").innerText.includes("0000000000000000000000000000000000001234")','mock connection');
 assert.equal(await evaluate('window.__tenioMock.calls.some(x=>/sendTransaction|sign|sendRawTransaction/i.test(x))'),false);
 await wait('document.body.innerText.includes("Datos financieros no verificados") || document.body.innerText.includes("Financial data not verified")','unverified snapshot warning');
 assert.equal(await evaluate('(()=>{const b=Array.from(document.querySelectorAll("button")).filter(b=>/Mintear fragmento|Mint fragment|^Quemar$|^Burn$/.test(b.textContent.trim()));return b.length===2&&b.every(x=>x.disabled);})()'),true);
 assert.equal(await evaluate('window.__tenioMock.calls.filter(x=>x==="wallet_switchEthereumChain").length'),1,"one automatic Mainnet switch after explicit connection");
 await evaluate('document.querySelector(".disconnect-button").click()');
 await wait('!!document.querySelector(".connect-button") && document.querySelector(".owned b").textContent.includes("—")','disconnect clears state');
 await go('/?walletMock=1');await wait('!!document.querySelector(".connect-button")','no automatic reconnect on navigation');
 assert.equal(await evaluate('window.__tenioMock.calls.includes("eth_requestAccounts")'),false);
 await call('Page.addScriptToEvaluateOnNewDocument',{source:'('+function(){
   const calls={MetaMask:[],Rabby:[],Brave:[],Ronin:[]};
   window.__multiCalls=calls;
   for(const [name,account] of [['MetaMask','0x0000000000000000000000000000000000005678'],['Rabby','0x0000000000000000000000000000000000009999'],['Brave','0x0000000000000000000000000000000000007777'],['Ronin','0x0000000000000000000000000000000000008888']]){
     const provider={on(){},removeListener(){},async request({method}){calls[name].push(method);if(method==='eth_accounts'||method==='eth_requestAccounts')return [account];if(method==='eth_chainId')return '0x1';throw Error('mock read unavailable');}};
     window.addEventListener('eip6963:requestProvider',()=>window.dispatchEvent(new CustomEvent('eip6963:announceProvider',{detail:{info:{name,uuid:name,rdns:name},provider}})));
     if(name==='Rabby')window.ethereum=provider;
   }
 }.toString()+')();'});
 await go('/?multi=1');await wait('!!document.querySelector(".connect-button:not(:disabled)")','multi wallet ready');
 assert.equal(await evaluate('window.__multiCalls.MetaMask.length+window.__multiCalls.Rabby.length'),0,'no automatic wallet request');
 await evaluate('document.querySelector(".connect-button").click()');
 await wait('!!document.querySelector(".wallet-choices")','explicit wallet chooser');
 assert.equal(await evaluate('Array.from(document.querySelectorAll(".wallet-picker > .wallet-choices button")).map(b=>b.textContent).join(",")'),"MetaMask,Rabby");
 assert.equal(await evaluate('document.querySelector(".other-wallets").open'),false);
 assert.equal(await evaluate('document.querySelectorAll(".other-wallets button").length'),2);
 await evaluate('Array.from(document.querySelectorAll(".wallet-choices button")).find(b=>b.textContent==="MetaMask").click()');
 await wait('document.querySelector(".connection").textContent.includes("0000000000000000000000000000000000005678")','MetaMask explicitly selected');
 assert.equal(await evaluate('window.__multiCalls.Rabby.length'),0,'Rabby not contacted');
 await evaluate('document.querySelector(".disconnect-button").click()');
 await wait('!!document.querySelector(".connect-button:not(:disabled)")','multi disconnect');
 await evaluate('document.querySelector(".connect-button").click()');
 await wait('!!document.querySelector(".wallet-choices")','choose again');
 await evaluate('Array.from(document.querySelectorAll(".wallet-choices button")).find(b=>b.textContent==="Rabby").click()');
 await wait('document.querySelector(".connection").textContent.includes("0000000000000000000000000000000000009999")','Rabby explicitly selected');
 assert.equal(await evaluate('Object.values(window.__multiCalls).flat().some(m=>/sendTransaction|sign/i.test(m))'),false);
 console.log('Explicit multi-wallet selection, local disconnect and no automatic reconnection passed.');
 await call('Page.addScriptToEvaluateOnNewDocument',{source:'('+function(){
   const calls=[];window.__rejectSwitch=calls;
   const provider={on(){},removeListener(){},async request({method}){calls.push(method);if(method==='eth_accounts'||method==='eth_requestAccounts')return ['0x0000000000000000000000000000000000004321'];if(method==='eth_chainId')return '0xaa36a7';if(method==='wallet_switchEthereumChain')throw Object.assign(Error('user declined'),{code:4001});throw Error('unexpected call');}};
   window.addEventListener('eip6963:requestProvider',()=>window.dispatchEvent(new CustomEvent('eip6963:announceProvider',{detail:{info:{name:'RejectSwitch',uuid:'reject',rdns:'reject'},provider}})));
 }.toString()+')();'});
 await go('/?rejectSwitch=1');await wait('!!document.querySelector(".connect-button:not(:disabled)")','switch rejection ready');
 await evaluate('document.querySelector(".connect-button").click()');await wait('!!document.querySelector(".other-wallets")','other wallets available');
 await evaluate('document.querySelector(".other-wallets").open=true;Array.from(document.querySelectorAll(".other-wallets button")).find(b=>b.textContent==="RejectSwitch").click()');
 await wait('document.querySelector(".connection").textContent.includes("0000000000000000000000000000000000004321")','rejected switch account');
 assert.equal(await evaluate('window.__rejectSwitch.filter(x=>x==="wallet_switchEthereumChain").length'),1);
 assert.equal(await evaluate('document.querySelector(".mint-button").disabled && document.querySelector(".owned b").textContent.includes("—")'),true);
 console.log('Rejected network switch leaves holdings unknown and mint disabled.');
 console.log('Mock wallet connect/reject, explicit-connection Mainnet switch and failed RPC fail-closed passed; no signing or transaction calls.');
}finally{ws?.close();chrome.kill();server.kill();await delay(500);await rm(profile,{recursive:true,force:true}).catch(()=>{});}
