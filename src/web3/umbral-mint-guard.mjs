import {keccak256,toBeHex,toQuantity,toUtf8String} from "ethers";
export const UMBRAL_ADDRESS="0x841c6a8e1858fd7daf25824e4d305ff06bd7a525";
export const UMBRAL_RUNTIME_HASH="0x4ea55e352e81d0a52669ec97cc6d7ab871315cf54c0060ba615b30e932d0f74f";
export const UMBRAL_BASE="ipfs://bafybeicxoc6wxedafqgnxf4usunyc4rypye5jjqd4rmlmrvelgxfsnrjou/";
export const UMBRAL_UPDATE_BLOCK=26515095n;
export const UMBRAL_UPDATE_HASH="0x34e4111aec764e110a5eab80ba4edc8720bd96ab3c093a4017732b4b20214fff";
export const UMBRAL_UPDATE_BLOCK_HASH="0x252750564c6568da0bc49e2b98ba6a83d4d7b1610d18ccbc97684552e411296e";
// Independent finality observed by two RPC providers at 17:23 UTC on 2026-11-28.
// Every public mint still requires a fresh, fail-closed verification.
export const MAINNET_MINT_RELEASED=true;
const wordOK=x=>typeof x==="string"&&/^0x[0-9a-f]{64}$/i.test(x);
async function readBase(send,address,tag){
 const first=await send("eth_getStorageAt",[address,"0xc",tag]);
 if(!wordOK(first))throw Error("Invalid base URI storage");
 const n=BigInt(first),len=(n-1n)/2n;
 if((n&1n)!==1n||len<=31n||len>256n)throw Error("Invalid base URI length");
 const start=BigInt(keccak256(toBeHex(12,32)));
 const parts=await Promise.all(Array.from({length:Number((len+31n)/32n)},(_,i)=>send("eth_getStorageAt",[address,toQuantity(start+BigInt(i)),tag])));
 if(!parts.every(wordOK))throw Error("Invalid base URI storage words");
 return toUtf8String("0x"+parts.map(p=>p.slice(2)).join("").slice(0,Number(len)*2));
}
export async function verifyUmbralMintContext(send,address){
 if(address?.toLowerCase()!==UMBRAL_ADDRESS)throw Error("Unexpected UMBRAL contract");
 if(await send("eth_chainId",[])!=="0x1")throw Error("Wrong mint network");
 const [finalized,latest,update]=await Promise.all(["finalized","latest",toQuantity(UMBRAL_UPDATE_BLOCK)].map(tag=>send("eth_getBlockByNumber",[tag,false])));
 if(!finalized?.number||BigInt(finalized.number)<UMBRAL_UPDATE_BLOCK||!latest?.number||BigInt(latest.number)<BigInt(finalized.number)||!wordOK(latest.hash)||!wordOK(finalized.hash))throw Error("Metadata update finality not verified");
 if(update?.hash?.toLowerCase()!==UMBRAL_UPDATE_BLOCK_HASH)throw Error("Metadata update block mismatch");
 const receipt=await send("eth_getTransactionReceipt",[UMBRAL_UPDATE_HASH]);
 if(receipt?.status!=="0x1"||receipt.blockHash?.toLowerCase()!==UMBRAL_UPDATE_BLOCK_HASH||receipt.transactionHash?.toLowerCase()!==UMBRAL_UPDATE_HASH||receipt.to?.toLowerCase()!==UMBRAL_ADDRESS)throw Error("Metadata update receipt mismatch");
 for(const header of [finalized,latest]){
  const tag=header.number;
  const [code,base]=await Promise.all([send("eth_getCode",[address,tag]),readBase(send,address,tag)]);
  if(keccak256(code)!==UMBRAL_RUNTIME_HASH)throw Error("Unexpected UMBRAL runtime");
  if(base!==UMBRAL_BASE)throw Error("UMBRAL metadata base mismatch");
  const check=await send("eth_getBlockByNumber",[tag,false]);
  if(check?.hash!==header.hash)throw Error("Block changed during mint verification");
 }
 if(await send("eth_chainId",[])!=="0x1")throw Error("Mint network changed");
 return true;
}
