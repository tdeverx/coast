import {test,expect} from 'bun:test';
import {galleryAsset,uniqueGallery,gameArtwork,youtubeAsset} from '../src/lib/media/gallery';
import {gameLogoSource,gameLogoUrl} from '../src/lib/games/artwork';
import {igdbGallery} from '../src/lib/providers/igdb/gallery.server';
import {tmdbGallery} from '../src/lib/providers/tmdb/gallery.server';
import {offeredAsset} from '../src/lib/providers/jellyfin/gallery.server';
import {mapSteamGallery} from '../src/lib/providers/steam/gallery.server';
import {steamLibraryAssets} from '../src/lib/providers/steam/pics.server';
import {gameCard} from '../src/lib/games/presentation';
import {cardArtwork} from '../src/lib/media/artwork';

test('gallery deduplicates image sizes without losing distinct video destinations',()=>{
 const original=galleryAsset('https://images.igdb.com/igdb/image/upload/t_original/shot.jpg','screenshot','Screenshot','IGDB');
 const small=galleryAsset(original.image.replace('t_original','t_1080p'),'screenshot','Fallback','Coast');
 expect(uniqueGallery([small,original])).toMatchObject([{url:original.url,source:'IGDB'}]);
 expect(uniqueGallery([original,small])).toHaveLength(1);
 expect(youtubeAsset('not a video','Bad','IGDB')).toBeNull();
 expect(youtubeAsset('abcdefghijk','Trailer','IGDB')?.url).toBe('https://www.youtube.com/watch?v=abcdefghijk');
});

test('game backgrounds prefer declared textless art, then the provider’s first screenshot',()=>{
 const first=galleryAsset('https://example.com/first.jpg','screenshot','First','IGDB');
 const next=galleryAsset('https://example.com/next.jpg','screenshot','Next','IGDB');
 const textless={...galleryAsset('https://example.com/hero.jpg','backdrop','Textless','IGDB'),textless:true};
 const blurred={...textless,image:'https://example.com/library_hero_blur.jpg'};
 expect(gameArtwork([first,next]).backdrop).toBe(first.image);
 expect(gameArtwork([first,blurred,textless]).backdrop).toBe(textless.image);
 expect(gameArtwork([galleryAsset('https://example.com/text.jpg','backdrop','Unclassified','IGDB'),first]).backdrop).toBe(first.image);
});

test('IGDB exposes all artwork, regional covers and separate transparent logos',async()=>{
 const endpoints:string[]=[];
 const assets=await igdbGallery(async(_query,endpoint)=>{
  endpoints.push(endpoint);
  if(endpoint==='logos')return [{image_id:'logo1',image_type:{name:'Logo'}}];
  return [{id:1,name:'Game',cover:{image_id:'cover1'},game_localizations:[{name:'Japanese edition',cover:{image_id:'cover2'}}],
   artworks:[{image_id:'art1'},{image_id:'art2',image_type:{name:'Textless key art'}}],screenshots:[{image_id:'shot1'}],videos:[{video_id:'abcdefghijk',name:'Trailer'},{video_id:'bad'}]}];
 },'1');
 expect(endpoints).toEqual(['games','logos']);
 expect(assets.filter(asset=>asset.artworkType==='primary')).toHaveLength(2);
 expect(assets.filter(asset=>asset.artworkType==='backdrop')).toHaveLength(2);
 expect(assets.find(asset=>asset.artworkType==='logo')?.image).toEndWith('/logo1.png');
 expect(gameArtwork(assets).backdrop).toContain('art2');
 expect(assets.filter(asset=>asset.kind==='video')).toHaveLength(1);
 await expect(igdbGallery(async()=>[], '1; limit 500;')).rejects.toThrow();
});

test('missing provider videos retain images and unsafe source identifiers are rejected',async()=>{
 const assets=await tmdbGallery(async path=>{if(path.endsWith('/videos'))throw new Error('Unavailable');return {posters:[{file_path:'/poster.jpg'}],logos:[{file_path:'/logo.png'}],backdrops:[{file_path:'/back.jpg'}]};},'tv/10/season/2');
 expect(assets).toHaveLength(3);
 await expect(tmdbGallery(async()=>({}),'tv/10/../../admin')).rejects.toThrow();
 await expect(igdbGallery(async()=>[{id:1,name:'Game',cover:{image_id:'../../bad'}}],'1')).rejects.toThrow();
});

test('Steam appinfo exposes library artwork without constructing unverified asset paths',()=>{
 const hash='a'.repeat(40);
 const assets=steamLibraryAssets('10',{library_assets_full:{library_hero:{image:{english:`${hash}/library_hero.jpg`}},library_logo:{image2x:{english:`${hash}/logo_2x.png`,bad:'../../private.png'}}}});
 expect(assets).toHaveLength(2);expect(gameArtwork(assets).backdrop).toContain('library_hero.jpg');
 expect(gameArtwork(assets).logo).toContain('logo_2x.png');
 const store=mapSteamGallery({'10':{success:true,data:{name:'Game',header_image:'https://shared.akamai.steamstatic.com/a.jpg',background:'https://private.invalid/a.jpg',screenshots:[{path_full:'https://shared.akamai.steamstatic.com/shot.jpg'}]}}},'10');
 expect(store).toHaveLength(2);expect(store.some(asset=>asset.image.includes('private'))).toBe(false);
});

test('game logo crop URLs admit only the intended public image assets',()=>{
 const source=`https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/10/${'a'.repeat(40)}/logo_2x.png`;
 expect(gameLogoSource(source)).toBe(source);expect(gameLogoUrl(source)).toContain('/api/v1/artwork/game-logo?src=');
 for(const bad of [source.replace('shared.akamai.steamstatic.com','localhost'),source+'?secret=x',source.replace('logo_2x.png','header.jpg'),source.replace('https:','http:')])expect(gameLogoSource(bad)).toBeUndefined();
 const item=gameCard({id:crypto.randomUUID(),title:'Game',posterPath:'poster',backdropPath:'backdrop',artwork:{logo:source},platforms:[],genres:[],developers:[],publishers:[]});
 expect(item.logo).toContain('/api/v1/artwork/game-logo?src=');
 expect(cardArtwork(item,'primary','poster').candidates[0]).toBe('poster');
 expect(cardArtwork(item,'backdrop','fanart').candidates[0]).toBe('backdrop');
});

test('an SVG logo on TMDB is shown as its PNG, and one odd file leaves the other pictures and the videos in place',async()=>{
 const assets=await tmdbGallery(async path=>path.endsWith('/videos')?{results:[{key:'abcdefghijk',site:'YouTube',name:'Trailer'}]}
  :{posters:[{file_path:'/poster.jpg'},{file_path:null},{file_path:'/../odd.jpg'}],logos:[{file_path:'/first.png'},{file_path:'/second.svg'},{file_path:'/third.gif'}],backdrops:[{file_path:'/back.jpg'}]},'tv/10');
 expect(assets.filter(item=>item.artworkType==='logo').map(item=>item.url)).toEqual(['https://image.tmdb.org/t/p/original/first.png','https://image.tmdb.org/t/p/original/second.png']);
 expect(assets.filter(item=>item.artworkType==='primary')).toHaveLength(1);
 expect(assets.filter(item=>item.kind==='video')).toHaveLength(1);
});

test('a picture Jellyfin is offered is shown over https, joins the same one from TMDB, and keeps its small version',()=>{
 const tmdb=galleryAsset('https://image.tmdb.org/t/p/original/wide.jpg','backdrop','Backdrop 1','TMDB');
 const same=offeredAsset({type:'backdrop',url:'https://image.tmdb.org/t/p/original/wide.jpg'},'Backdrop')!;
 expect(uniqueGallery([tmdb,same])).toHaveLength(1);
 expect(offeredAsset({type:'backdrop',url:'http://assets.fanart.tv/fanart/a.jpg',small:'http://assets.fanart.tv/preview/a.jpg'},'Backdrop')).toMatchObject({image:'https://assets.fanart.tv/preview/a.jpg',url:'https://assets.fanart.tv/fanart/a.jpg'});
 expect(offeredAsset({type:'logo',url:'https://image.tmdb.org/t/p/original/name.svg'},'Logo')?.url).toBe('https://image.tmdb.org/t/p/original/name.png');
 for(const url of ['javascript:alert(1)','http://media.local:8080/a.jpg','https://name:word@example.com/a.jpg',''])expect(offeredAsset({type:'primary',url},'Poster')).toBeUndefined();
});

test('a picture keeps its size when another source has the same one without, and an SVG has none',async()=>{
 const items=await tmdbGallery(async path=>path.endsWith('/images')?{posters:[{file_path:'/a.jpg',width:2000,height:3000}],logos:[{file_path:'/b.svg',width:53,height:24},{file_path:'/c.png',width:null,height:9}]}:{results:[]},'movie/1');
 expect(items.map(({width,height})=>[width,height])).toEqual([[2000,3000],[undefined,undefined],[undefined,undefined]]);
 expect(uniqueGallery([items[0],offeredAsset({type:'primary',url:items[0].url},'Poster')!])).toMatchObject([{source:'Jellyfin',width:2000,height:3000}]);
});

test('the picture a title has now, handed out by Coast, is the same one TMDB has',()=>{
 const now=galleryAsset('/api/v1/artwork/tmdb/original/a.jpg?variant=x','primary','Poster','Coast'),one={...galleryAsset('https://image.tmdb.org/t/p/original/a.jpg','primary','Poster 1','TMDB'),width:2000,height:3000};
 expect(uniqueGallery([now,one])).toMatchObject([{source:'TMDB',width:2000}]);
 expect(uniqueGallery([now])).toMatchObject([{url:now.url}]);
});
