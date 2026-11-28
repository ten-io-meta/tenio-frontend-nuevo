// Only navigation, never a connection request or transaction.
// Do not forward query strings, fragments, tokens, credentials or arbitrary URLs.
export function mobileWalletLinks(origin){
 try{
  const u=new URL(origin);
  if(u.protocol!=="https:"||u.username||u.password||u.port||u.pathname!=="/"||u.search||u.hash)return null;
  const host=u.hostname;
  if(!["tenio.eth.limo","ten-io-fragments.vercel.app","tenio-frontend-nuevo.vercel.app"].includes(host)&&!/^tenio-frontend-nuevo-[a-z0-9-]+-tenios-projects\.vercel\.app$/.test(host))return null;
  return Object.freeze({site:u.origin+"/",metamask:"https://link.metamask.io/dapp/"+host});
 }catch{return null;}
}
