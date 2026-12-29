import {decodeArtwork} from '../../../renderers/awards/index.js';
import {coastSample, getArtwork, imageUrl, loadTitle, preferredArtwork, readImage, type ArtworkChoices, type Gallery, type Kind, type Sample, type Title} from './artwork';

import samples from './samples.json';

export const previewTitles=samples.map(({id,title,year})=>({id,label:title,detail:year}));
export function awardArtworkPicker() {
  let sample=$state.raw<Sample>(), titles=$state<Title[]>([]), gallery=$state.raw<Gallery>(), selected=$state<Title>();
  let pending=$state.raw<ArtworkChoices>();
  let localResults=false;
  let query=$state(''), notice=$state(''), busy=$state(false), request:AbortController|undefined;
  async function run(action:(signal:AbortSignal)=>Promise<void>) {
    request?.abort();
    const current=new AbortController();request=current;busy=true;notice='';
    try {await action(current.signal);}
    catch(cause){if(!current.signal.aborted)notice=cause instanceof Error?cause.message:'Could not load artwork.';}
    finally {if(request===current)busy=false;}
  }
  async function choose(title:Title,signal:AbortSignal){
    const images=await getArtwork<Gallery>({id:title.id},signal);
    const result=await loadTitle(title,images,signal);
    signal.throwIfAborted();selected=title;gallery=images;
    pending=result?undefined:preferredArtwork(images);
    if(result)sample=result;
    else notice='Choose the artwork for this title manually.';
    return Boolean(result);
  }
  async function shuffle(signal:AbortSignal){
    const pool=(await getArtwork<Title[]>({shuffle:'1'},signal)).filter(title=>title.id!==sample?.title.id);
    for(let i=0;i<8 && pool.length;i++){
      const [title]=pool.splice(Math.floor(Math.random()*pool.length),1);
      if(await choose(title,signal))return;
    }
    notice='No title with both images on this shuffle. Try again.';
  }
  async function preview(id:string,signal:AbortSignal){
    const title=samples.find(item=>item.id===id);
    if(!title)return;
    const images:Gallery={country:title.country,stats:{genre:title.genre,rating:null,votes:null,runtime:null,seasons:null,episodes:null},
      logos:[{lang:'en',path:'/'+title.logo}],backdrops:[{lang:null,path:'/'+title.scene}],
      posters:title.poster?[{lang:null,path:'/'+title.poster}]:[]};
    const result=await loadTitle(title,images,signal);
    signal.throwIfAborted();
    selected=title;gallery=images;pending=undefined;sample=result;
  }
  return {
    get pending(){return pending;},
    get sample(){return sample;},get titles(){return titles;},get gallery(){return gallery;},get selected(){return selected;},
    get notice(){return notice;},get busy(){return busy;},get query(){return query;},set query(value){query=value;},
    start:(surface?:HTMLCanvasElement)=>run(async signal=>{
      const initial=await coastSample(surface,signal);signal.throwIfAborted();sample=initial;
      const local=samples[Math.floor(Math.random()*samples.length)];
      await preview(local.id,signal);
    }),
    preview:(id:string)=>run(signal=>preview(id,signal)),
    shuffle:()=>run(async signal=>{
      try {await shuffle(signal);}
      catch{signal.throwIfAborted();const pool=samples.filter(item=>item.id!==sample?.title.id);
        await preview(pool[Math.floor(Math.random()*pool.length)].id,signal);
        notice='TMDB is unavailable. Showing a preview title.';
      }
    }), choose:(id:string)=>{const title=titles.find(title=>title.id===id);if(title)void run(async signal=>{
      if(localResults)await preview(id,signal);
      else await choose(title,signal);
    });},
    search:()=>run(async signal=>{
      try {
        const results=await getArtwork<Title[]>({q:query.trim()},signal);
        signal.throwIfAborted();localResults=false;titles=results;
        if(!results.length)notice='No matching titles.';
      } catch {
        signal.throwIfAborted();localResults=true;
        titles=samples.filter(item=>item.title.toLowerCase().includes(query.trim().toLowerCase()));
        notice=titles.length?'TMDB is unavailable. Showing matching preview titles.':'TMDB is unavailable. No matching preview titles.';
      }
    }),
    pick:(kind:Kind,path:string,slot:'logo'|'scene')=>run(async signal=>{
      if(!selected || !gallery || !gallery[kind].some(asset=>asset.path===path))return;
      if(pending){
        const choices={...pending,[slot]:{kind,path}};
        pending=choices;
        const result=await loadTitle(selected,gallery,signal,choices);
        signal.throwIfAborted();
        if(result){sample=result;pending=undefined;}
        else notice=choices.logo?'Choose a scene for this title.':'Choose a logo for this title.';
        return;
      }
      if(sample?.title.id!==selected.id)return;
      const art=await readImage(imageUrl(kind,path),signal);signal.throwIfAborted();
      sample={...sample,title:selected,gallery,country:gallery.country,stats:gallery.stats,[slot]:art,logoPath:slot==='logo'?path:sample.logoPath,scenePath:slot==='scene'?path:sample.scenePath};
      notice='';
    }),
    /** A picture of someone's own. It stays in the browser. */
    own:(file:File,slot:'logo'|'scene')=>run(async signal=>{
      const art=await decodeArtwork(file).catch(()=>{throw Error('This file could not be read as a picture.');});signal.throwIfAborted();
      if(sample)sample={...sample,[slot]:art,[slot+'Path']:'own'};
    }),
    destroy(){request?.abort();}
  };
}
