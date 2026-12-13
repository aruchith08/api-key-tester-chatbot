// Own cleanup per operation. A late completion must never clear a newer resource.
export function onceAsync(dispose){
  let pending;
  return ()=>pending??=Promise.resolve().then(dispose);
}
export async function releaseOwned(slot,cleanup){
  try{await cleanup();}
  finally{if(slot.current===cleanup)slot.current=null;}
}
