import {getDb} from '#lib/server/db/index.js';
import {gameExternalIds} from '#lib/server/db/schema.js';
import {and,eq,inArray} from 'drizzle-orm';
import {igdbInstance,igdbVersions} from '#lib/providers/igdb/service.server.js';
import { requireFeature } from '#lib/server/features.js';
import { searchIgdb, igdbDetails, importIgdbGame } from '#lib/providers/igdb/service.server.js';
import * as games from '#lib/core/games/service.server.js';
import {gameInsights,gameReviews,gameAchievements,gameProviderInsights,gameProviderReviews,setGameAchievement} from '#lib/games/insights.server.js';

import { gamePage } from '#lib/games/pages.server.js';
import { AppError } from '#lib/server/security/errors.js';
import { withReadCancellation } from '#lib/server/db/read-cancellation.js';
import { uuid, type ApiContext } from './context.server';

export async function handleGames(context: ApiContext): Promise<Response | undefined> {
 const { uid, path, method, url, body } = context;
 let result: unknown;
 if (path[0] === 'games') {
      await requireFeature(uid,'game');
      if(path.length===4&&path[1]==='igdb'&&path[3]==='insights'&&method==='GET')result=await gameProviderInsights(uid,uuid(url.searchParams.get('instanceId')),path[2],context.request.signal);
      else if(path.length===4&&path[1]==='igdb'&&path[3]==='reviews'&&method==='GET')result=await gameProviderReviews(uid,uuid(url.searchParams.get('instanceId')),path[2],url.searchParams.get('cursor')??'*',context.request.signal);
      else if (path.length === 3 && path[1] === 'igdb' && path[2] === 'search' && method === 'GET')
        result = await searchIgdb(uuid(url.searchParams.get('instanceId')), url.searchParams.get('q') ?? '', Number(url.searchParams.get('page') ?? 1));
      else if (path.length === 3 && path[1] === 'igdb' && method === 'GET')
        result = await igdbDetails(uuid(url.searchParams.get('instanceId')), path[2]);
      else if (path.length === 2 && path[1] === 'import' && method === 'POST')
        result = await importIgdbGame(body);
      else if (path.length === 1 && method === 'GET')
        result = await games.listGames(url.searchParams.get('q') ?? '', Number(url.searchParams.get('page') ?? 1));
      else if (path.length === 1 && method === 'POST') result = await games.createGame(body);
      else if (path.length === 2 && method === 'GET') result = await games.gameDetails(uid, uuid(path[1]),url.searchParams.get('version'));
      else if(path.length===3&&path[2]==='versions'&&method==='GET'){
        const item=await games.gameDetails(uid,uuid(path[1]));
        const [root]=await getDb().select().from(gameExternalIds).where(and(eq(gameExternalIds.gameId,item.id),eq(gameExternalIds.provider,'igdb')));
        if(!root)return Response.json({items:[]});
        // A page that has no choice of catalogue leaves it to Coast.
        const asked=url.searchParams.get('instanceId'),source=asked?uuid(asked):await igdbInstance();
        if(!source)return Response.json({items:[]});
        const items=await igdbVersions(source,root.externalId,url.searchParams.get('features')==='true',context.request.signal);
        const local=items.length?await getDb().select().from(gameExternalIds).where(and(eq(gameExternalIds.provider,'igdb'),inArray(gameExternalIds.externalId,items.map(item=>item.externalId)))):[];
        result={source,items:items.map(item=>({id:local.find(row=>row.externalId===item.externalId)?.gameId,externalId:item.externalId,title:item.title,label:item.catalogueFacts?.editionTitle??item.title,platforms:item.platforms,detail:item.editionFeatures.join(' · ')||undefined}))};
      }
      else if(path.length===3&&path[2]==='page'&&method==='GET')result=await gamePage(uid,uuid(path[1]),context.request.signal);
      else if(path.length===3&&path[2]==='insights'&&method==='GET')result=await gameInsights(uid,uuid(path[1]),url.searchParams.get('version'),context.request.signal);
      else if(path.length===3&&path[2]==='reviews'&&method==='GET')result=await gameReviews(uid,uuid(path[1]),url.searchParams.get('version'),url.searchParams.get('cursor')??'*',context.request.signal);
      else if(path.length===3&&path[2]==='achievements'&&method==='GET')result=await gameAchievements(uid,uuid(path[1]),url.searchParams.get('version'),Number(url.searchParams.get('page')??1),url.searchParams.get('state')??'all');
      else if(path.length===4&&path[2]==='achievements'&&method==='POST')result=await setGameAchievement(uid,uuid(path[1]),uuid(path[3]),body);
      else if(path.length===3&&path[2]==='played'&&method==='POST')result=await games.markGamePlayed(uid,uuid(path[1]),body);
      else if(path.length===3&&path[2]==='replay'&&method==='POST')result=await games.startGameReplay(uid,uuid(path[1]),body);
      else if (path.length === 3 && path[2] === 'playthroughs' && method === 'POST')
        result = await games.createPlaythrough(uid, uuid(path[1]), body);
      else if (path.length === 3 && path[2] === 'playthroughs' && method === 'GET')
        result = await withReadCancellation(context.request.signal,()=>games.playthroughChoices(uid,uuid(path[1]),Number(url.searchParams.get('page')??1)));
      else throw new AppError(404, 'Action not found.');
    } else return undefined;
 return Response.json(result ?? { ok: true });
}
