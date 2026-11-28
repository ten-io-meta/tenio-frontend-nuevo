// TENIOFragmentConnection.js
// v7.3 – añade post-mint modal + protección provider + helpers red/tokenId
// Mantiene toda la lógica anterior (stats, burn, withdraw, etc.)

import { BrowserProvider, Contract, formatEther, parseEther, getAddress } from "ethers";
import { validateReserveSnapshot, normalizeTokenId } from "./financial-safety.mjs";
import ABI from "./UmbralFragment.json";
import {selectedWallet,requireWallet} from "./wallet-session.mjs";
import {MAINNET_MINT_RELEASED,verifyUmbralMintContext} from "./umbral-mint-guard.mjs";

// ---------- ENV ----------
const FIXED_ADDR   = import.meta.env.VITE_CONTRACT_ADDRESS?.trim();
// The simulated Sepolia chain is available only in an explicit loopback laboratory build.
export const LOCAL_EVM_TEST = import.meta.env.VITE_LOCAL_EVM_TEST === "true" &&
  typeof window !== "undefined" && ["localhost","127.0.0.1","[::1]"].includes(window.location.hostname);
const ADDR_SEPOLIA = LOCAL_EVM_TEST ? import.meta.env.VITE_CONTRACT_SEPOLIA?.trim() : undefined;
const ADDR_MAINNET = import.meta.env.VITE_CONTRACT_MAINNET?.trim();

const OFFSET_MAINNET = Number(import.meta.env.VITE_MINT_OFFSET_MAINNET ?? 0);
const OFFSET_SEPOLIA = Number(import.meta.env.VITE_MINT_OFFSET_SEPOLIA ?? 0);

const DEFAULT_IMAGE_IPFS = import.meta.env.VITE_DEFAULT_NFT_IMAGE_IPFS?.trim();
const VIDEO_IPFS         = import.meta.env.VITE_UMBRAL_VIDEO_IPFS?.trim();

// ---------- Utils ----------
const toNum = (v, d = 0) => {
  try {
    if (typeof v === "bigint") return Number(v);
    if (typeof v === "number") return Number.isFinite(v) ? v : d;
    if (v == null) return d;
    const n = Number(v);
    return Number.isFinite(n) ? n : d;
  } catch {
    return d;
  }
};

const clampMin = (x, m = 0) => (x < m ? m : x);

function ipfsPath(ipfsUrl) {
  if (!ipfsUrl) return "";
  return ipfsUrl.startsWith("ipfs://") ? ipfsUrl.slice(7) : ipfsUrl;
}

// Devuelve "Sepolia", "Ethereum"… según chainId
async function getNetworkName() {
  if (!hasWindowEthereum()) return "Ethereum";
  try {
    const chainIdHex = await requireWallet().request({ method: "eth_chainId" });
    const hex = (chainIdHex || "").toLowerCase();
    if (hex === "0xaa36a7") return "Sepolia"; // 11155111
    if (hex === "0x1")      return "Ethereum";
    return "Ethereum";
  } catch {
    return "Ethereum";
  }
}

// Intenta sacar la dirección de la wallet conectada
async function getActiveWalletAddress() {
  if (!hasWindowEthereum()) return "0x????";
  try {
    const accts = await requireWallet().request({ method: "eth_accounts" });
    if (accts && accts[0]) return accts[0];
  } catch {}
  try {
    if (requireWallet().raw.selectedAddress) return requireWallet().raw.selectedAddress;
  } catch {}
  return "0x????";
}

// Extrae tokenId del receipt usando evento Transfer(from=0x0 → user)
function extractMintedTokenIdFromReceipt(receipt, contractInstance) {
  try {
    if (!receipt || !receipt.logs || !contractInstance || !contractInstance.interface) {
      return "—";
    }
    const zeroAddr = "0x0000000000000000000000000000000000000000";
    for (const log of receipt.logs) {
      if (
        log.address &&
        contractInstance.address &&
        log.address.toLowerCase() === contractInstance.address.toLowerCase()
      ) {
        // ethers v6: interface.parseLog(log)
        const parsed = contractInstance.interface.parseLog(log);
        if (
          parsed &&
          parsed.name === "Transfer" &&
          parsed.args &&
          parsed.args.from &&
          parsed.args.tokenId &&
          parsed.args.from.toLowerCase() === zeroAddr.toLowerCase()
        ) {
          return parsed.args.tokenId.toString();
        }
      }
    }
  } catch (err) {
    console.warn("No pude extraer tokenId desde receipt:", err);
  }
  return "—";
}

// ---------- Video ----------
export async function getHeroVideoHttp() {
  const path = ipfsPath(VIDEO_IPFS);
  if (!path) return "";
  const candidates = [
    `https://ipfs.io/ipfs/${path}`,
    `https://cloudflare-ipfs.com/ipfs/${path}`,
    `https://gateway.pinata.cloud/ipfs/${path}`,
  ];
  for (const url of candidates) {
    try {
      const r = await fetch(url, { method: "HEAD" });
      if (r.ok) return url;
    } catch {}
  }
  // fallback al primero aunque no hayamos podido HEAD-ok
  return candidates[0];
}

// ---------- Provider ----------
export function hasWindowEthereum() {
  return Boolean(selectedWallet());
}
export async function getAccounts() {
  if (!hasWindowEthereum()) throw new Error("No Ethereum provider");
  return await requireWallet().request({ method: "eth_requestAccounts" });
}
export async function getChainId() {
  if (!hasWindowEthereum()) return null;
  return await requireWallet().request({ method: "eth_chainId" });
}

// ---------- Net helpers ----------
export function inferExpectedNetworkFromAddress(addr) {
  if (!addr) return null;
  const matches = [["sepolia", ADDR_SEPOLIA], ["mainnet", ADDR_MAINNET]]
    .filter(([, v]) => v && v.toLowerCase() === addr.toLowerCase());
  return matches.length === 1 ? matches[0][0] : null;
}
function chainFor(expected) {
  if (expected === "sepolia" && LOCAL_EVM_TEST) return "0xaa36a7";
  if (expected === "mainnet") return "0x1";
  throw new Error("Unknown or ambiguous network");
}
export async function assertNetwork(expected) {
  if ((await getChainId())?.toLowerCase() !== chainFor(expected)) throw new Error("Wrong Ethereum network; select it explicitly");
}
export async function ensureNetwork(expected) {
  const wanted = chainFor(expected);
  if (!hasWindowEthereum()) throw new Error("No provider");
  if ((await getChainId())?.toLowerCase() !== wanted) {
    await requireWallet().request({method:"wallet_switchEthereumChain",params:[{chainId:wanted}]});
  }
  await assertNetwork(expected);
}
export function getActiveAddressFromChain(chainIdHex, explicit = null) {
  const hex = (chainIdHex || "").toLowerCase();
  const selected = explicit || (hex === "0xaa36a7" ? "sepolia" : hex === "0x1" ? "mainnet" : null);
  const address = selected === "sepolia" ? ADDR_SEPOLIA : selected === "mainnet" ? ADDR_MAINNET : null;
  if (!address || (FIXED_ADDR && FIXED_ADDR.toLowerCase() !== address.toLowerCase())) return null;
  return inferExpectedNetworkFromAddress(address) === selected ? address : null;
}

// ---------- Offsets ----------
export function getCounterOffset(chainIdHex, explicit = null) {
  if (explicit === "sepolia") return OFFSET_SEPOLIA;
  if (explicit === "mainnet") return OFFSET_MAINNET;
  const hex = (chainIdHex || "").toLowerCase();
  if (hex === "0xaa36a7") return OFFSET_SEPOLIA;
  if (hex === "0x1")      return OFFSET_MAINNET;
  return 0;
}

function visualOffset(activeAddr, chainIdHex, explicit) {
  if (explicit === "sepolia") return OFFSET_SEPOLIA;
  if (explicit === "mainnet") return OFFSET_MAINNET;

  const a = (activeAddr || "").toLowerCase();
  if (ADDR_SEPOLIA && a === (ADDR_SEPOLIA || "").toLowerCase()) return OFFSET_SEPOLIA;
  if (ADDR_MAINNET && a === (ADDR_MAINNET || "").toLowerCase()) return OFFSET_MAINNET;

  const hex = (chainIdHex || "").toLowerCase();
  if (hex === "0xaa36a7") return OFFSET_SEPOLIA;
  if (hex === "0x1")      return OFFSET_MAINNET;
  return 0;
}

function requireAddress(addr) {
  if (!addr || !inferExpectedNetworkFromAddress(addr)) throw new Error("Unknown or ambiguous contract");
  const address = getAddress(addr.toLowerCase());
  if (address === "0x0000000000000000000000000000000000000000") throw new Error("Missing contract");
  return address;
}
export async function getReadContract(activeAddr, expectedNet = null) {
  const session=requireWallet();
  const address = requireAddress(activeAddr), inferred = inferExpectedNetworkFromAddress(activeAddr);
  if (expectedNet && expectedNet !== inferred) throw new Error("Contract/network mismatch");
  await assertNetwork(inferred);
  const provider = new BrowserProvider(session);
  if (await provider.getCode(address) === "0x") throw new Error("No deployed contract code");
  await assertNetwork(inferred);
  requireWallet(session);
  return new Contract(address,ABI,provider);
}
async function assertWriteContext(activeAddr,expectedAccount,session=requireWallet()) {
  requireWallet(session);
  await assertNetwork(inferExpectedNetworkFromAddress(activeAddr));
  const accounts = await requireWallet().request({method:"eth_accounts"});
  requireWallet(session);
  if (!expectedAccount || accounts?.[0]?.toLowerCase() !== expectedAccount.toLowerCase()) throw new Error("Wallet account changed");
}
export async function getWriteContract(activeAddr,expectedAccount) {
 const session=requireWallet();
  const read = await getReadContract(activeAddr);
  await assertWriteContext(activeAddr,expectedAccount,session);
  const signer = await read.runner.getSigner(expectedAccount);
  if ((await signer.getAddress()).toLowerCase() !== expectedAccount.toLowerCase()) throw new Error("Wallet signer changed");
  await assertWriteContext(activeAddr,expectedAccount,session);
  return read.connect(signer);
}
export async function getStats(activeAddr,chainIdHex=null,explicit=null) {
  const c=await getReadContract(activeAddr,explicit), provider=c.runner;
  const blockTag=await provider.getBlockNumber(), o={blockTag};
  const [live,price,refund,cap,reserve,balance,minted,owner]=await Promise.all([
    c.totalSupply(o),c.MINT_PRICE(o),c.BURN_REFUND(o),c.MAX_SUPPLY(o),c.requiredReserve(o),
    provider.getBalance(await c.getAddress(),blockTag),c.mintedEver(o),c.owner(o)
  ]);
  validateReserveSnapshot({live,price,refund,cap,reserve,balance,minted});
  await assertNetwork(inferExpectedNetworkFromAddress(activeAddr));
  const expected=inferExpectedNetworkFromAddress(activeAddr);
  let mintMetadataReady=LOCAL_EVM_TEST&&expected==="sepolia";
  if(MAINNET_MINT_RELEASED&&expected==="mainnet"){
    try{mintMetadataReady=await verifyUmbralMintContext((method,params)=>provider.send(method,params),activeAddr);}catch{mintMetadataReady=false;}
  }
  await assertNetwork(expected);
  return {address:activeAddr,blockTag,owner,mintMetadataReady,maxSupply:Number(cap),mintedHistoric:Number(minted),
    supplyLive:Number(live),burned:Number(minted-live),mintPrice:formatEther(price),burnRefund:formatEther(refund),
    requiredReserveEth:formatEther(reserve),contractBalanceEth:formatEther(balance),
    withdrawableEth:formatEther(balance-reserve),availableToMint:Number(cap-minted)};
}

// ---------- Owned / URI ----------
export async function getOwnedFragments(activeAddr,ownerAddr) {
  const c=await getReadContract(activeAddr), blockTag=await c.runner.getBlockNumber();
  const balance=await c.balanceOf(ownerAddr,{blockTag});
  if (balance>1000n) throw new Error("Unexpected collection balance");
  const ids=[];
  for(let i=0n;i<balance;i++) ids.push((await c.tokenOfOwnerByIndex(ownerAddr,i,{blockTag})).toString());
  await assertNetwork(inferExpectedNetworkFromAddress(activeAddr));
  return ids;
}

export async function getTokenURI(activeAddr, tokenId) {
  const c = await getReadContract(
    activeAddr,
    inferExpectedNetworkFromAddress(activeAddr)
  );
  return await c.tokenURI(tokenId);
}

function receiptEvent(receipt,c,eventName,predicate) {
  for(const log of receipt.logs||[]) {
    if(log.address?.toLowerCase()!==c.target.toLowerCase()) continue;
    try { const p=c.interface.parseLog(log); if(p?.name===eventName&&predicate(p.args)) return p.args; } catch {}
  }
  return null;
}
export async function mintNext(activeAddr,metadataCidOrPath,expectedAccount) {
 const session=requireWallet();
  const expected=inferExpectedNetworkFromAddress(activeAddr);
  const local=LOCAL_EVM_TEST&&expected==="sepolia";
  if(!local&&(!MAINNET_MINT_RELEASED||expected!=="mainnet"))throw new Error("Mainnet mint paused pending verified metadata");
  if(metadataCidOrPath!=="metadata.json")throw new Error("Unexpected mint metadata suffix");
  const s=await getStats(activeAddr);
  if(s.availableToMint<=0) throw new Error("Collection exhausted");
  const c=await getWriteContract(activeAddr,expectedAccount), price=await c.MINT_PRICE();
  if(price!==parseEther(s.mintPrice)||(!local&&price!==parseEther("0.012"))) throw new Error("Mint price changed");
  if(!local){
    if(!s.mintMetadataReady)throw new Error("Mainnet mint metadata not verified");
    await verifyUmbralMintContext((method,params)=>session.request({method,params}),activeAddr);
  }
  await assertWriteContext(activeAddr,expectedAccount,session);
  const receipt=await (await c.mintFragment(metadataCidOrPath,{value:price})).wait();
  const event=receiptEvent(receipt,c,"Transfer",p=>p.from==="0x0000000000000000000000000000000000000000"&&p.to.toLowerCase()===expectedAccount.toLowerCase());
  return {receipt,tokenId:event?.tokenId.toString()??null};
}
export async function burn(activeAddr,tokenId,expectedAccount) {
 const session=requireWallet();
  const id=normalizeTokenId(tokenId), s=await getStats(activeAddr), c=await getWriteContract(activeAddr,expectedAccount);
  if((await c.ownerOf(id)).toLowerCase()!==expectedAccount.toLowerCase()) throw new Error("Not current token owner");
  if(await c.BURN_REFUND()!==parseEther(s.burnRefund)) throw new Error("Refund changed");
  await assertWriteContext(activeAddr,expectedAccount,session);
  const receipt=await (await c.burn(id)).wait();
  const event=receiptEvent(receipt,c,"FragmentBurned",p=>p.owner.toLowerCase()===expectedAccount.toLowerCase()&&p.tokenId===id);
  return {receipt,refundEth:event?formatEther(event.refund):null};
}
async function checkedWithdrawal(activeAddr,expectedAccount,amountEth=null) {
 const session=requireWallet();
  const s=await getStats(activeAddr);
  if(s.owner.toLowerCase()!==expectedAccount?.toLowerCase()) throw new Error("Not contract owner");
  const c=await getWriteContract(activeAddr,expectedAccount), available=await c.surplus();
  const amount=amountEth===null?parseEther(s.withdrawableEth):parseEther(String(amountEth));
  if(amount<=0n||amount>available||amount>parseEther(s.withdrawableEth)) throw new Error("Invalid or changed surplus");
  if((await c.owner()).toLowerCase()!==expectedAccount.toLowerCase()) throw new Error("Contract owner changed");
  await assertWriteContext(activeAddr,expectedAccount,session);
  return await (await c.withdrawSurplus(expectedAccount,amount)).wait();
}
export async function withdrawAllSurplus(activeAddr,expectedAccount) {return checkedWithdrawal(activeAddr,expectedAccount);}
export async function withdrawSurplus(activeAddr,amountEth,expectedAccount) {return checkedWithdrawal(activeAddr,expectedAccount,amountEth);}

// ---------- MetaMask: watch asset ----------
export async function inspectOwnedNFT(activeAddr,tokenId,expectedAccount){
 const session=requireWallet();
 const id=normalizeTokenId(tokenId),c=await getReadContract(activeAddr);
 await assertWriteContext(activeAddr,expectedAccount,session);
 const blockTag=await c.runner.getBlockNumber();
 const [owner,uri]=await Promise.all([c.ownerOf(id,{blockTag}),c.tokenURI(id,{blockTag})]);
 if(owner.toLowerCase()!==expectedAccount.toLowerCase())throw Error("NFT not owned by selected wallet");
 await assertWriteContext(activeAddr,expectedAccount,session);
 return {uri,owner,blockTag};
}
export async function addToMetamask(activeAddr,tokenId,expectedAccount) {
 const session=requireWallet();
 await inspectOwnedNFT(activeAddr,tokenId,expectedAccount);
 const id=normalizeTokenId(tokenId);
 await assertWriteContext(activeAddr,expectedAccount,session);
 return await session.request({method:"wallet_watchAsset",params:{type:"ERC721",options:{address:activeAddr,tokenId:id.toString()}}});
}

// ---------- Export env visible ----------
export const __env = {
  FIXED_ADDR,
  ADDR_SEPOLIA,
  ADDR_MAINNET,
  OFFSET_MAINNET,
  OFFSET_SEPOLIA,
};
