/** Only public IGDB/Steam image CDNs are eligible for the logo crop relay. */
export function gameLogoSource(value:string){
 try{
  const url=new URL(value);
  if(url.protocol!=='https:'||url.username||url.password||url.port||url.search||url.hash)return;
  if(url.hostname==='images.igdb.com'&&/^\/igdb\/image\/upload\/t_[A-Za-z0-9_]+\/[A-Za-z0-9_-]+\.(?:png|webp)$/.test(url.pathname))return url.href;
  if(['shared.akamai.steamstatic.com','cdn.akamai.steamstatic.com'].includes(url.hostname)&&/^\/(?:store_item_assets\/steam|steam)\/apps\/[1-9][0-9]*\/(?:[0-9a-f]{40}\/)?(?:logo|library_logo)(?:_2x)?\.(?:png|webp)$/.test(url.pathname))return url.href;
 }catch{/* Non-provider artwork keeps its existing display path. */}
}
export function gameLogoUrl(value?:string|null){
 const source=value&&gameLogoSource(value);
 return source?`/api/v1/artwork/game-logo?src=${encodeURIComponent(source)}`:value;
}
