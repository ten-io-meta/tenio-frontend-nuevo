// Accept content-addressed media only, never arbitrary URLs or executable HTML.
const hosts=["ipfs.io","gateway.pinata.cloud","aquamarine-impossible-yak-800.mypinata.cloud","dweb.link"];
export function ipfsMediaPath(uri){
 if(typeof uri!=="string"||uri.length>2048)return null;
 let path;
 if(uri.startsWith("ipfs://"))path=uri.slice(7).replace(/^ipfs\//,"");
 else {try{const u=new URL(uri);if(u.protocol!=="https:"||u.username||u.password||u.port||u.search||u.hash||!hosts.includes(u.hostname)||!u.pathname.startsWith("/ipfs/"))return null;path=u.pathname.slice(6);}catch{return null;}}
 if(!/^(?:Qm[1-9A-HJ-NP-Za-km-z]{44}|bafy[a-z2-7]{30,})(?:\/[A-Za-z0-9_.-]+)*$/.test(path)||path.split("/").some(x=>x==="."||x===".."))return null;
 return path;
}
export const mediaGateway=path=>"https://aquamarine-impossible-yak-800.mypinata.cloud/ipfs/"+path;
export function parseNftMedia(json){
 if(!json||typeof json!=="object"||Array.isArray(json))throw Error("Invalid NFT metadata");
 return {name:typeof json.name==="string"?json.name.slice(0,160):null,imagePath:ipfsMediaPath(json.image),videoPath:ipfsMediaPath(json.animation_url)};
}
export async function readNftMetadata(uri){
 const path=ipfsMediaPath(uri);if(!path)throw Error("Unsupported tokenURI");
 for(const host of ["aquamarine-impossible-yak-800.mypinata.cloud","ipfs.io","gateway.pinata.cloud"]){
  try{
   const res=await fetch("https://"+host+"/ipfs/"+path,{credentials:"omit",redirect:"error",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(8000)});
   if(!res.ok||!res.body)throw Error("Metadata unavailable");
   const reader=res.body.getReader(),chunks=[];let size=0;
   try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>262144)throw Error("Metadata too large");chunks.push(value);}}finally{await reader.cancel().catch(()=>{});}
   const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
   const media=parseNftMedia(JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes)));
   return {...media,metadataPath:path,sourceHost:host};
  }catch{}
 }
 throw Error("Metadata unavailable from approved IPFS gateways");
}

// Author's browser evidence: original 0.json and both media opened on 2026-11-28.
// This is a display-only recovery, NOT an on-chain URI replacement.
export function recoverLegacyUmbralMedia({networkName,contract,tokenId,uri}){
 if(networkName!=="Ethereum Mainnet"||contract?.toLowerCase()!=="0x841c6a8e1858fd7daf25824e4d305ff06bd7a525"||!["2","3","7","8","9","10","11"].includes(String(tokenId))||uri!=="ipfs://bafybeihwpcyqdjs7iw3jdgmtpcn5wtqrzmu4ze2trxvufyg4dicg2i5h3m/metadata.json")return null;
 return {name:"Episodio 0: EL UMBRAL",imagePath:"bafybeig4e4w6zujs7p3oy76r2lkebmkdau3brj25slsurbrlhas4fugqsu/umbral.png",videoPath:"bafybeig4e4w6zujs7p3oy76r2lkebmkdau3brj25slsurbrlhas4fugqsu/umbral.mp4",metadataPath:"bafybeihwpcyqdjs7iw3jdgmtpcn5wtqrzmu4ze2trxvufyg4dicg2i5h3m/0.json",sourceHost:"aquamarine-impossible-yak-800.mypinata.cloud",legacyRecovery:true};
}
