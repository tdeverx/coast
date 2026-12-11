import { createRequire } from 'node:module';
import { AppError } from '#lib/server/security/errors.js';
import { isAllowedAddress } from '#lib/server/security/provider-fetch.js';
import { lookup } from 'node:dns/promises';
type Product={missingToken?:boolean;appinfo?:{common?:{name?:string;type?:string;parent?:string|number;library_assets_full?:Record<string,unknown>;header_image?:Record<string,unknown>;small_capsule?:Record<string,unknown>;icon?:string}}};
import {galleryAsset,type GalleryAsset} from '#lib/media/gallery.js';
interface Client {
 once(event:string,callback:(error?:Error)=>void):this;
 on(event:string,callback:(error:Error)=>void):this;
 removeListener(event:string,callback:(error?:Error)=>void):this;
 logOn(options:{anonymous:true}):void;
 logOff():void;
 getProductInfo(apps:number[],packages:number[],tokens:boolean):Promise<{apps:Record<string,Product>;unknownApps:number[]}>;
}
export type SteamAppMetadata={appId:string;name:string|null;type:string|null;parentAppId:string|null;gallery?:GalleryAsset[]};
export function steamLibraryAssets(appId:string,common:NonNullable<NonNullable<Product['appinfo']>['common']>){
 const images:GalleryAsset[]=[];
 const collect=(raw:unknown,type:import('#lib/artwork.js').ArtworkType,label:string,textless=false)=>{
  if(!raw||typeof raw!=='object')return;
  for(const [language,path] of Object.entries(raw))if(typeof path==='string'&&/^(?:[0-9a-f]{40}\/)?[A-Za-z0-9_-]+\.(?:png|jpg|jpeg|webp)$/.test(path))
   images.push({...galleryAsset(`https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${appId}/${path}`,type,`${label} · ${language}`,'Steam'),textless});
 };
 for(const [key,type,textless] of [['library_capsule','primary',false],['library_header','banner',false],['library_hero','backdrop',true],['library_hero_blur','backdrop',true],['library_logo','logo',false]] as const){
  const asset=common.library_assets_full?.[key] as {image?:unknown;image2x?:unknown}|undefined;
  const standard=asset?.image&&typeof asset.image==='object'?asset.image:{};
  const large=asset?.image2x&&typeof asset.image2x==='object'?asset.image2x:{};
  collect({...standard,...large},type,key.replaceAll('_',' '),textless);
 }
 collect(common.header_image,'banner','Store header');collect(common.small_capsule,'thumb','Store capsule');
 if(common.icon&&/^[0-9a-f]{40}$/.test(common.icon))images.push(galleryAsset(`https://cdn.akamai.steamstatic.com/steamcommunity/public/images/apps/${appId}/${common.icon}.jpg`,'thumb','Game icon','Steam'));
 return images;
}
/** Only Steam-selected TLS endpoints; no caller-supplied server, proxy or login. */
async function approveSteamServers(){
 const addresses=await lookup('api.steampowered.com',{all:true});
 if(!addresses.length||addresses.some(item=>!isAllowedAddress(item.address)))throw new AppError(403,'Steam resolved to a disallowed address.');
}
export function createPicsReader(factory:()=>Client){
 let client:Client|undefined,ready:Promise<void>|undefined,idle:ReturnType<typeof setTimeout>|undefined;
 let lane:Promise<unknown>=Promise.resolve();
 function close(){if(idle)clearTimeout(idle);idle=undefined;const previous=client;client=undefined;ready=undefined;previous?.logOff();}
 async function read(ids:string[]):Promise<SteamAppMetadata[]>{
  if(!ids.length)return [];
  if(ids.length>50||ids.some(id=>!(/^[1-9][0-9]{0,9}$/.test(id))||Number(id)>4294967295))throw new AppError(400,'Invalid Steam App IDs.');
  if(idle)clearTimeout(idle);
  let timeout:ReturnType<typeof setTimeout>|undefined;
  try{
   const request=async()=>{
    if(!client){
     client=factory();const current=client;
     ready=new Promise<void>((resolve,reject)=>{
      current.once('loggedOn',()=>resolve());current.once('error',error=>reject(error));
     });
     current.on('error',()=>{if(client===current)close();});
     current.on('disconnected',()=>{if(client===current)close();});
     current.logOn({anonymous:true});
    }
    const current=client;
    await ready;
    if(!current||client!==current)throw new AppError(502,'Steam appinfo disconnected.','steam_appinfo_unavailable');
    const result=await current.getProductInfo(ids.map(Number),[],true);
    return ids.flatMap(appId=>{
     const app=result.apps[appId];
     if(!app)return result.unknownApps.includes(Number(appId))?[{appId,name:null,type:null,parentAppId:null}]:[];
     if(app.missingToken)return [];
     const common=app.appinfo?.common;
     const parent=String(common?.parent??'');
     const gallery=common?steamLibraryAssets(appId,common):[];
     return [{appId,name:common?.name?.slice(0,250)??null,type:common?.type?.slice(0,80)??null,...(gallery.length?{gallery}:{}),
      parentAppId:/^[1-9][0-9]{0,9}$/.test(parent)&&Number(parent)<=4294967295&&parent!==appId?parent:null}];
    });
   };
   return await Promise.race([request(),new Promise<never>((_,reject)=>{timeout=setTimeout(()=>reject(new AppError(504,'Steam appinfo timed out.','steam_appinfo_timeout')),20000);})]);
  }catch(error){close();throw error;}
  finally{if(timeout)clearTimeout(timeout);idle=setTimeout(close,60000);idle.unref?.();}
 }
 return {read(ids:string[]){const pending=lane.then(()=>read(ids));lane=pending.catch(()=>{});return pending;},close};
}
let reader:ReturnType<typeof createPicsReader>|undefined;
let approval:Promise<void>|undefined;
export async function readSteamAppInfo(ids:string[]){
 await (approval??=approveSteamServers().catch(error=>{approval=undefined;throw error;}));
 if(!reader){
  const SteamUser=createRequire(import.meta.url)('steam-user') as new(options:Record<string,unknown>)=>Client;
  reader=createPicsReader(()=>new SteamUser({dataDirectory:null,enablePicsCache:false,changelistUpdateInterval:0,autoRelogin:false,webCompatibilityMode:true,saveAppTickets:false}));
 }
 return reader.read(ids);
}
export function stopSteamAppInfo(){reader?.close();reader=undefined;}
