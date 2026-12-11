export const traktCallbackPath='/connections/trakt/callback';

/** Local development may use HTTP on an exact loopback host; other hosts require HTTPS. */
export function isTraktCallbackUri(value:string){
  try{
    const url=new URL(value);
    return value===url.origin+traktCallbackPath&&!url.username&&!url.password&&!url.search&&!url.hash&&
      (url.protocol==='https:'||(url.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(url.hostname)));
  }catch{return false;}
}
