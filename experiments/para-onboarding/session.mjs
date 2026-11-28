// Provider-neutral session boundary. No signing, key export or network access.
export function createSession(adapter) {
  let epoch=0, current=Object.freeze({status:'idle',address:null});
  const set=(status,address=null)=>current=Object.freeze({status,address});
  return Object.freeze({
    snapshot:()=>current,
    async login(){
      if(current.status!=='idle')return current;
      const id=++epoch;set('connecting');
      try{
        const result=await adapter.login();
        if(id!==epoch)return current;
        if(!result || result.environment!=='beta'||result.chainType!=='EVM'||!/^0x[0-9a-fA-F]{40}$/.test(result.address))throw Error('Invalid development wallet');
        return set('connected',result.address);
      }catch{if(id===epoch)set('error');return current;}
    },
    async logout(){
      const id=++epoch;set('disconnecting');
      try{await adapter.logout();if(id===epoch)set('idle');}
      catch{if(id===epoch)set('blocked');}
      return current;
    }
  });
}
