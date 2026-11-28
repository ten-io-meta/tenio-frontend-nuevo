import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { JsonRpcProvider, ContractFactory, parseEther, Interface, keccak256 } from 'ethers';
import {mobileWalletLinks} from '../src/web3/mobile-wallet-links.mjs';
const validSites=['https://tenio.eth.limo','https://ten-io-fragments.vercel.app','https://tenio-frontend-nuevo-2zge3pzik-tenios-projects.vercel.app'];
for(const origin of validSites){
 const links=mobileWalletLinks(origin);
 assert.equal(links.site,origin+'/');
 assert.equal(links.metamask,'https://link.metamask.io/dapp/'+new URL(origin).hostname);
}
for(const bad of ['http://tenio.eth.limo','https://tenio.eth.limo.evil.com','https://tenio.eth.limo@evil.com','https://x:secret@tenio.eth.limo','https://tenio.eth.limo/?token=secret','https://tenio.eth.limo/#mint','https://tenio.eth.limo:8443','https://tenio-frontend-nuevo-evil.vercel.app','javascript:alert(1)','http://localhost:4173'])assert.equal(mobileWalletLinks(bad),null,bad);
console.log('TENIO_MOBILE_WALLET_LINKS '+JSON.stringify({valid:validSites.length,rejected:10,navigationOnly:true}));
const rpc='http://127.0.0.1:8545';
const provider=new JsonRpcProvider(rpc,11155111,{staticNetwork:true,cacheTimeout:-1});
const anvil=spawn(process.env.ANVIL_BIN||'anvil',['--host','127.0.0.1','--port','8545','--chain-id','11155111','--hardfork','prague','--silent'],{stdio:'ignore'});
let server,chrome,ws;
let stage='initialization';
const mark=(label)=>{stage=label;console.log('TENIO_BROWSER_STAGE '+label);};
const watchdog=setTimeout(()=>{console.error('TENIO_BROWSER_DEADLINE '+stage);ws?.close();chrome?.kill();server?.kill();anvil.kill();provider.destroy();process.exit(1);},240000);
const base='http://127.0.0.1:4173';
const profile=await mkdtemp(join(tmpdir(),'tenio-browser-'));
async function retry(fn,label){mark(label);let last;const end=Date.now()+25000;while(Date.now()<end){try{const v=await fn();if(v)return v;}catch(e){last=e;}await delay(250);}throw Error(label+': '+(last?.message||'timeout'));}
try{
 await retry(async()=> (await provider.send('eth_chainId',[]))==='0xaa36a7','local Anvil');
 const signer=await provider.getSigner(0), bob=await provider.getSigner(1);
 const account=await signer.getAddress(), other=await bob.getAddress();
 const source=new TextDecoder('utf-16le',{fatal:true}).decode(await readFile('contracts/UmbralFragmentV2_flat.sol'));
 const compilerInput={language:'Solidity',sources:{'UmbralFragmentV2.sol':{content:source}},settings:{optimizer:{enabled:true,runs:200},evmVersion:'prague',outputSelection:{'*':{'*':['abi','evm.bytecode.object','storageLayout']}}}};
 const compiled=spawnSync(process.env.SOLC_BIN||'solc',['--standard-json'],{input:JSON.stringify(compilerInput),encoding:'utf8',maxBuffer:20000000,timeout:60000});
 assert.equal(compiled.status,0,'compiler failed');const result=JSON.parse(compiled.stdout);assert(!(result.errors||[]).some(x=>x.severity==='error'));
 const art=result.contracts['UmbralFragmentV2.sol'].UmbralFragmentV2;
 const baseLayout=art.storageLayout.storage.find(x=>x.label==='baseURI');assert(baseLayout,'missing baseURI storage layout');assert.equal(baseLayout.slot,'12');assert.equal(baseLayout.offset,0);assert.equal(art.storageLayout.types[baseLayout.type].encoding,'bytes');console.log('TENIO_BASE_URI_STORAGE_LAYOUT '+JSON.stringify({slot:baseLayout.slot,offset:baseLayout.offset,compiler:'0.8.30'}));
 const c=await new ContractFactory(art.abi,art.evm.bytecode.object,signer).deploy('ipfs://test/',account);await c.waitForDeployment();
 const address=await c.getAddress();
 const build=spawnSync('npm',['run','build'],{stdio:'inherit',env:{...process.env,VITE_LOCAL_EVM_TEST:'true',VITE_CONTRACT_SEPOLIA:address,VITE_CONTRACT_MAINNET:'0x0000000000000000000000000000000000000001',VITE_CONTRACT_ADDRESS:''}});
 assert.equal(build.status,0,'local-only build failed');
 server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4173','--strictPort'],{stdio:'inherit'});
 chrome=spawn(process.env.CHROME_BIN||'google-chrome',['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--no-default-browser-check','--remote-debugging-port=9222','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
 await retry(async()=> (await fetch(base)).ok,'local preview');
 const target=await retry(async()=> (await (await fetch('http://127.0.0.1:9222/json/list')).json()).find(x=>x.type==='page'),'Chrome target');
 ws=new WebSocket(target.webSocketDebuggerUrl);
 mark('Chrome WebSocket handshake');
 await new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('Chrome WebSocket handshake timeout')),10000);ws.addEventListener('open',()=>{clearTimeout(t);resolve();},{once:true});ws.addEventListener('error',()=>{clearTimeout(t);reject(Error('Chrome WebSocket handshake failed'));},{once:true});});
 let id=0;const pending=new Map();
 ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){const {resolve,reject,timer}=pending.get(m.id);clearTimeout(timer);pending.delete(m.id);if(m.error)reject(Error(m.error.message));else resolve(m.result);}});
 const call=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;const timer=setTimeout(()=>{pending.delete(n);reject(Error('CDP timeout '+method));},15000);pending.set(n,{resolve,reject,timer});ws.send(JSON.stringify({id:n,method,params}));});
 const evaluate=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.text);return r.result.value;};
 mark('CDP setup');await call('Page.enable');await call('Network.enable');await call('Network.setBlockedURLs',{urls:['https://*']});
 const go=async path=>{await call('Page.navigate',{url:base+path});await retry(()=>evaluate('location.href === '+JSON.stringify(base+path)+' && document.readyState !== "loading"'),'navigation '+path);};
 const wait=async (expression,label)=>retry(()=>evaluate(expression),label);

 await call('Page.addScriptToEvaluateOnNewDocument',{source:'('+function(cfg){
  let connected=false,selected=cfg.account,id=0,rejectNext=false;const listeners={},sends=[];
  const watches=[];
  window.__localWallet={sends,watches,select(a){selected=a;for(const f of listeners.accountsChanged||[])f([a]);},rejectNext(){rejectNext=true;}};
  window.ethereum={on(n,f){(listeners[n]??=[]).push(f);},removeListener(n,f){listeners[n]=(listeners[n]||[]).filter(x=>x!==f);},async request({method,params=[]}){
   if(method==='eth_accounts')return connected?[selected]:[];
   if(method==='eth_requestAccounts'){connected=true;return [selected];}
   if(method==='wallet_watchAsset'){watches.push(params);return true;}
   if(method==='eth_sendTransaction'){
    const tx=params[0];if(rejectNext){rejectNext=false;throw Object.assign(Error('local wallet rejected'),{code:4001});}
    if(tx.to?.toLowerCase()!==cfg.address.toLowerCase()||tx.from?.toLowerCase()!==selected.toLowerCase())throw Error('local target/account guard');
    sends.push({from:tx.from,to:tx.to,data:tx.data});
   }else if(!['eth_chainId','eth_getCode','eth_blockNumber','eth_call','eth_getBalance','eth_estimateGas','eth_getTransactionByHash','eth_getTransactionReceipt','eth_getBlockByNumber','eth_gasPrice','eth_maxPriorityFeePerGas','eth_feeHistory','eth_getTransactionCount','net_version'].includes(method))throw Error('blocked local wallet method '+method);
   const r=await fetch('http://127.0.0.1:8545',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:++id,method,params})});
   const j=await r.json();if(j.error)throw Object.assign(Error(j.error.message),{code:j.error.code,data:j.error.data});return j.result;
  }};
 }.toString()+')('+JSON.stringify({account,address})+');'});
 await call('Emulation.setDeviceMetricsOverride',{width:1366,height:900,deviceScaleFactor:1,mobile:false});
 await go('/?localEvm=1');await wait('!!document.querySelector(".app") && !!window.__localWallet','local browser');
 // Mobile presentation checks in real Chromium, before connecting or sending anything.
 for(const width of [320,360,390,430,768]){
  await call('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:true});
  const layout=await evaluate('(()=>{const r=s=>document.querySelector(s).getBoundingClientRect();return {viewport:innerWidth,overflow:document.documentElement.scrollWidth-innerWidth,art:r(".portal-art").top,mint:r("#mint").top,channel:r("#channel").top,collection:r(".collection-panel").top,cta:r(".portal-cta").height};})()');
  assert(layout.overflow<=1,'mobile overflow '+width+' '+JSON.stringify(layout));
  assert(layout.art<layout.mint&&layout.mint<layout.channel&&layout.channel<layout.collection,'mobile narrative order '+width);
  assert(layout.cta>=44,'touch target '+width);
  assert.equal(await evaluate('document.querySelectorAll(".portal-counts dd").length'),4,'collection summary');
  assert.equal(await evaluate('document.querySelector(".portal-cap strong").textContent===document.querySelector(".supply-head>span b").textContent'),true,'same lifetime cap');
  assert.equal(await evaluate('document.querySelector(".portal-source").textContent.includes("26.510.298") || document.querySelector(".portal-source").textContent.includes("26,510,298")'),true,'historical source clearly labeled');
  console.log('TENIO_MOBILE_LAYOUT '+JSON.stringify({width,...layout}));
 }
 await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
 mark('mobile viewport local wallet operations');
 const button=(re)=>'Array.from(document.querySelectorAll("button")).find(b=>'+re+'.test(b.textContent.trim()))';
 const click=async re=>{const q=button(re);await wait('!!('+q+')&&!('+q+').disabled','enabled '+re);await evaluate(q+'.click()');};
 const input=async (sel,value)=>evaluate('(()=>{const e=document.querySelector('+JSON.stringify(sel)+');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(e,'+JSON.stringify(value)+');e.dispatchEvent(new Event("input",{bubbles:true}));})()');
 const bodyHas=s=>'document.body.innerText.includes('+JSON.stringify(s)+')';
 await wait('!!document.querySelector(".connect-button:not(:disabled)")','local wallet discovered');
 await click('/Conectar wallet|Connect wallet/');await wait(bodyHas(account),'connected account');
 await click('/Mintear fragmento|Mint fragment/');
 await wait(bodyHas('Simulación completada.'),'mint modal');
 await wait('!!document.querySelector("dialog[open] .receipt-number") && document.querySelector(".receipt-number").textContent==="#0001"','exact receipt token');
 await wait(bodyHas('Propiedad comprobada · metadata no disponible'),'unsupported metadata fail closed');
 await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
 const mobileReceipt=await evaluate('(()=>{const d=document.querySelector("dialog[open]");const r=d.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:innerWidth,height:innerHeight};})()');
 assert(mobileReceipt.left>=-1&&mobileReceipt.right<=mobileReceipt.width+1&&mobileReceipt.top>=-1&&mobileReceipt.bottom<=mobileReceipt.height+1,'mobile receipt bounds');
 await wait('!!document.querySelector("dialog[open] .receipt-channel")','verified ownership channel action');
 console.log('TENIO_MOBILE_RECEIPT '+JSON.stringify(mobileReceipt));
 // Keep mobile viewport throughout wallet operations.
 // The collector card has the same label; exercise the receipt action, not the card.
 const receiptImport='Array.from(document.querySelectorAll("dialog[open] button")).find(b=>/Añadir a mi cartera|Add to my wallet/.test(b.textContent.trim()))';
 await wait('!!('+receiptImport+')&&!('+receiptImport+').disabled','receipt import button enabled');
 await evaluate(receiptImport+'.click()');
 await wait('window.__localWallet.watches.length===1','explicit wallet import');
 assert.equal(await evaluate('window.__localWallet.watches[0].options.tokenId'),"1");
 assert.equal(await evaluate('window.__localWallet.sends.length'),1,'import is not an on-chain transaction');
 assert.equal(await c.mintedEver(),1n);assert.equal(await c.ownerOf(1),account);assert.equal(await c.requiredReserve(),parseEther('0.01'));
 await click('/Entrar en mi canal|Enter my channel/');
 await wait('location.hash==="#channel" && !document.querySelector("dialog[open]")','receipt channel navigation');
 await wait('(()=>{const r=document.querySelector("#channel").getBoundingClientRect(),h=document.querySelector(".header").getBoundingClientRect();return r.top>=h.bottom-1&&r.top<innerHeight})()','channel heading unobscured');
 await wait(bodyHas('Mintear fragmento #2'),'refreshed mint counter');
 await wait('!!document.querySelector(".owned-artwork") && document.querySelector(".owned-artwork").innerText.includes("#1") && document.querySelector(".owned-artwork video").getAttribute("src")==="/umbral-web.mp4"','collector artwork card');
 await click('/Ver mi NFT/');await wait('!!document.querySelector("dialog[open] .receipt-number")','owned NFT inspection');await click('/^Cerrar$|^Close$/');
 await wait('Array.from(document.querySelectorAll(".portal-counts dd")).map(e=>e.textContent).slice(0,3).join(",")==="1,1,0"','live summary after mint');
 await wait('document.querySelector(".metric.live strong").textContent==="1" && document.querySelector(".metric.burned strong").textContent==="0" && document.querySelector(".snapshot-tag").innerText==="Sepolia"','verified live supply display');

 await input('input[placeholder="ID a quemar / ver"]','1');await click('/^Quemar$|^Burn$/');
 await click('/^Cancelar$|^Cancel$/');assert.equal(await c.totalSupply(),1n);
 assert.equal(await evaluate('window.__localWallet.sends.length'),1,'cancel must not submit');
 // Transfer is an external local wallet action, not a feature of the frontend.
 await (await c.transferFrom(account,other,1)).wait();
 await evaluate('window.__localWallet.select('+JSON.stringify(other)+')');
 await wait(bodyHas(other),'account switch');await wait('document.querySelector(".owned").innerText.includes("#1")','recipient holdings');
 assert.equal(await evaluate('!!document.querySelector(".owner")'),false,'non-owner must not see withdrawal panel');
 await input('input[placeholder="ID a quemar / ver"]','1');await click('/^Quemar$|^Burn$/');await click('/Sí, quemar|Yes, burn/');
 await wait(bodyHas('Simulación de quema completada'),'burn receipt modal');assert.equal(await c.totalSupply(),0n);assert.equal(await c.burned(1),true);
 assert.equal(await c.requiredReserve(),0n);assert.equal(BigInt(await provider.send('eth_getBalance',[address,'latest'])),parseEther('0.002'));
 await click('/^Cerrar$|^Close$/');
 await wait('document.querySelector(".metric.live strong").textContent==="0" && document.querySelector(".metric.burned strong").textContent==="1"','verified burned supply display');
 await evaluate('window.__localWallet.select('+JSON.stringify(account)+')');await wait(bodyHas(account),'return owner');
 await wait('!!document.querySelector(".owner")','owner panel');
 await input('input[placeholder="Monto parcial (ETH)"]','0.001');await click('/Retirar parcial/');await retry(async()=>await c.surplus()===parseEther('0.001'),'partial withdrawal');
 await click('/Retirar excedente/');await retry(async()=>await c.surplus()===0n,'full withdrawal');
 assert.equal(BigInt(await provider.send('eth_getBalance',[address,'latest'])),0n);assert.equal(await c.mintedEver(),1n);
 assert.equal(await evaluate('window.__localWallet.sends.length'),4);
 // Separate local instance: demonstrate existing URI immutability and future base repair.
 mark('local metadata gas experiment');
 const metaTest=await new ContractFactory(art.abi,art.evm.bytecode.object,signer).deploy('ipfs://old/',account);await metaTest.waitForDeployment();
 const mintValue=parseEther('0.012');
 const firstMintTx=await metaTest.mintFragment('metadata.json',{value:mintValue});
 const firstMintReceipt=await firstMintTx.wait();
 assert.equal(await metaTest.tokenURI(1),'ipfs://old/metadata.json');
 await (await metaTest.setBaseURI('ipfs://new/')).wait();
 // Only the isolated Anvil instance: check valid calldata and estimate against fresh state.
 const metaAddress=await metaTest.getAddress();
 const data=metaTest.interface.encodeFunctionData('mintFragment',['metadata.json']);
 const rawMint={from:account,to:metaAddress,data,value:'0x'+mintValue.toString(16)};
 await provider.send('eth_call',[rawMint,'latest']);
 const freshEstimate=BigInt(await provider.send('eth_estimateGas',[rawMint,'latest']));
 const previousFailedLimit=181090n;
 // Reproduce the historical limit without committing any control state. A successful
 // control is also informative; never presume the gas hypothesis is established.
 const snapshot=await provider.send('evm_snapshot',[]);
 let control={status:'not-run'};
 try{
  const hash=await provider.send('eth_sendTransaction',[{...rawMint,gas:'0x'+previousFailedLimit.toString(16)}]);
  const receipt=await provider.send('eth_getTransactionReceipt',[hash]);
  assert(receipt,'local control receipt missing');
  control={status:receipt.status,gasUsed:BigInt(receipt.gasUsed).toString(),gasLimit:previousFailedLimit.toString(),hash};
  if(receipt.status==='0x0'){
   try{
    const trace=await provider.send('debug_traceTransaction',[hash,{disableStorage:true,disableMemory:true,disableStack:true}]);
    const last=trace.structLogs?.at(-1);
    control.trace={failed:trace.failed,lastOp:last?.op,lastError:last?.error,returnValue:trace.returnValue};
   }catch(e){control.traceUnavailable=e.shortMessage||e.message;}
  }
 }finally{assert.equal(await provider.send('evm_revert',[snapshot]),true,'restore local control snapshot');}
 assert.equal(BigInt(await provider.send('eth_call',[{to:metaAddress,data:metaTest.interface.encodeFunctionData('mintedEver',[])},'latest'])),1n);
 assert.equal(BigInt(await provider.send('eth_call',[{to:metaAddress,data:metaTest.interface.encodeFunctionData('requiredReserve',[])},'latest'])),parseEther('0.01'));
 // Margin is restricted to this local experiment, not the production wallet path.
 const gasLimit=(freshEstimate*125n+99n)/100n;
 const hash=await provider.send('eth_sendTransaction',[{...rawMint,gas:'0x'+gasLimit.toString(16)}]);
 const secondReceipt=await provider.send('eth_getTransactionReceipt',[hash]);
 assert(secondReceipt,'second mint receipt missing');
 console.log('TENIO_METADATA_GAS_DIAGNOSTIC '+JSON.stringify({firstGasLimit:firstMintTx.gasLimit.toString(),firstGasUsed:firstMintReceipt.gasUsed.toString(),freshEstimate:freshEstimate.toString(),control,secondGasLimit:gasLimit.toString(),secondGasUsed:BigInt(secondReceipt.gasUsed).toString(),secondStatus:secondReceipt.status,loopbackOnly:true}));
 assert.equal(secondReceipt.status,'0x1','second mint with fresh estimate and local margin');
 assert.equal(await metaTest.tokenURI(1),'ipfs://old/metadata.json');
 assert.equal(await metaTest.tokenURI(2),'ipfs://new/metadata.json');
 assert.equal(await metaTest.requiredReserve(),parseEther('0.02'));
 // Exercise the exact old and user-pinned candidate URIs on a separate local instance.
 const oldBase='ipfs://bafybeihwpcyqdjs7iw3jdgmtpcn5wtqrzmu4ze2trxvufyg4dicg2i5h3m/';
 const newBase='ipfs://bafybeicxoc6wxedafqgnxf4usunyc4rypye5jjqd4rmlmrvelgxfsnrjou/';
 mark('exact metadata candidate experiment');
 const actual=await new ContractFactory(art.abi,art.evm.bytecode.object,signer).deploy(oldBase,account);await actual.waitForDeployment();
 const localAddress=await actual.getAddress();
 async function localSend(fn,args,value=0n){
  const raw={from:account,to:localAddress,data:actual.interface.encodeFunctionData(fn,args),value:'0x'+value.toString(16)};
  await provider.send('eth_call',[raw,'latest']);
  const estimate=BigInt(await provider.send('eth_estimateGas',[raw,'latest']));
  const hash=await provider.send('eth_sendTransaction',[{...raw,gas:'0x'+((estimate*125n+99n)/100n).toString(16)}]);
  const receipt=await provider.send('eth_getTransactionReceipt',[hash]);
  assert.equal(receipt?.status,'0x1',fn+' local receipt');
  return hash;
 }
 await localSend('mintFragment',['metadata.json'],mintValue);
 assert.equal(await actual.tokenURI(1),oldBase+'metadata.json');
 await localSend('setBaseURI',[newBase]);
 assert.equal(await actual.tokenURI(1),oldBase+'metadata.json');
 assert.equal(await actual.requiredReserve(),parseEther('0.01'));
 await localSend('mintFragment',['metadata.json'],mintValue);
 assert.equal(await actual.tokenURI(1),oldBase+'metadata.json');
 assert.equal(await actual.tokenURI(2),newBase+'metadata.json');
 assert.equal(await actual.ownerOf(1),account);
 assert.equal(await actual.ownerOf(2),account);
 assert.equal(await actual.requiredReserve(),parseEther('0.02'));
 assert.equal(BigInt(await provider.send('eth_getBalance',[localAddress,'latest'])),parseEther('0.024'));
 console.log('TENIO_EXACT_METADATA_CANDIDATE '+JSON.stringify({oldBase,newBase,legacyUnchanged:true,futureUri:await actual.tokenURI(2),reserveWei:(await actual.requiredReserve()).toString(),loopbackOnly:true,remoteMediaVerified:false}));
 console.log('TENIO_METADATA_LOCAL_PROOF '+JSON.stringify({legacyUnchanged:true,futureBaseApplied:true,reserveUnchangedPerNFT:true,loopbackOnly:true}));
 console.log('TENIO_LOCAL_INTEGRATION '+JSON.stringify({chainId:11155111,loopbackOnly:true,mint:1,transferExternal:1,burn:1,cancelledBurn:1,partialWithdrawal:1,fullWithdrawal:1,uiTransactions:4,finalReserveWei:'0',finalBalanceWei:'0',realFunds:false}));
}catch(error){console.error('TENIO_BROWSER_FAILURE '+stage,error);throw error;}finally{clearTimeout(watchdog);ws?.close();chrome?.kill();server?.kill();anvil.kill();await delay(500);provider.destroy();await rm(profile,{recursive:true,force:true}).catch(()=>{});}
