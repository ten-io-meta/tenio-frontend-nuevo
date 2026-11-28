export function validateReserveSnapshot({live,price,refund,cap,reserve,balance,minted}) {
  if([live,price,refund,cap,reserve,balance,minted].some(x=>typeof x!=="bigint"||x<0n)) throw new Error("Invalid financial snapshot");
  if(cap===0n||cap>BigInt(Number.MAX_SAFE_INTEGER)||minted>cap||live>minted||price<refund||refund===0n||reserve!==live*refund||balance<reserve) throw new Error("Unverified or inconsistent contract reserve");
}
export function normalizeTokenId(value) {
  if(!/^[1-9][0-9]*$/.test(String(value))) throw new Error("Invalid token ID");
  const id=BigInt(value);
  if(id>=(1n<<256n)) throw new Error("Token ID overflow");
  return id;
}
