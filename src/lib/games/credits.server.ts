import {and,eq,inArray,sql} from 'drizzle-orm';
import {getDb} from '#lib/server/db/index.js';
import {gameCredits,gamePeople,games,gameExternalIds} from '#lib/server/db/schema.js';
import {gamePresentationMetadata} from '#lib/core/games/service.server.js';
import {gameCard} from './presentation';
import {creditRoles} from '#lib/media/credits.js';
export async function storedGameCredits(ids:string[]){
 if(!ids.length)return [];
 const rows=await getDb().select({person:{imdbId:gamePeople.imdbId,name:gamePeople.name,tmdbId:gamePeople.tmdbId,portrait:gamePeople.portrait},characters:gameCredits.characters}).from(gameCredits).innerJoin(gamePeople,eq(gamePeople.imdbId,gameCredits.personImdbId)).where(inArray(gameCredits.gameId,ids)).orderBy(gamePeople.name);
 const unique=new Map<string,{person:typeof rows[number]['person'];roles:Set<string>}>();
 for(const row of rows){let old=unique.get(row.person.imdbId);if(!old){old={person:row.person,roles:new Set()};unique.set(row.person.imdbId,old);}for(const character of row.characters)old.roles.add(character);}
 return [...unique.values()].map(({person,roles})=>{const character=creditRoles([...roles].join(' / '));return {id:`imdb:${person.imdbId}`,kind:'person' as const,title:person.name,poster:person.portrait??undefined,href:person.tmdbId?`/people/${person.tmdbId}`:`https://www.imdb.com/name/${person.imdbId}/`,captionSubtitle:character.preview||'Voice',imdbId:person.imdbId,person:person.tmdbId??undefined};});
}
export async function storedProviderCredits(igdbId:string){
 const found=await getDb().select({id:gameExternalIds.gameId}).from(gameExternalIds).where(and(eq(gameExternalIds.provider,'igdb'),eq(gameExternalIds.externalId,igdbId)));
 return storedGameCredits(found.map(row=>row.id));
}
export async function gamePersonCredits(userId:string,tmdbId:number,availableOnly:boolean){
 const rows=await getDb().select({id:games.id,root:games.groupRootId,characters:gameCredits.characters}).from(gameCredits).innerJoin(gamePeople,eq(gameCredits.personImdbId,gamePeople.imdbId)).innerJoin(games,eq(games.id,gameCredits.gameId)).where(eq(gamePeople.tmdbId,tmdbId));
 const roots=[...new Set(rows.map(row=>row.root??row.id))],metadata=await gamePresentationMetadata(roots,undefined,userId);
 return roots.flatMap(id=>{const game=metadata.get(id);if(!game||availableOnly&&!('available' in game&&game.available))return [];const roles=creditRoles([...new Set(rows.filter(row=>(row.root??row.id)===id).flatMap(row=>row.characters))].join(' / '));return [{...gameCard(game),captionSubtitle:roles.preview||'Voice',creditRoles:roles,releaseDate:game.releaseDate??'',popularity:0}];});
}

export async function gamePersonCreditSummary(tmdbId:number){
 const rows=await getDb().select({id:sql<string>`coalesce(${games.groupRootId},${games.id})`,genres:games.genres}).from(gameCredits).innerJoin(gamePeople,eq(gameCredits.personImdbId,gamePeople.imdbId)).innerJoin(games,eq(games.id,gameCredits.gameId)).where(eq(gamePeople.tmdbId,tmdbId));
 const titles=new Map<string,Set<string>>();
 for(const row of rows){const genres=titles.get(row.id)??new Set<string>();for(const genre of row.genres)genres.add(genre);titles.set(row.id,genres);}
 const genres=new Map<string,number>();for(const title of titles.values())for(const genre of title)genres.set(genre,(genres.get(genre)??0)+1);
 return {total:titles.size,genres:[...genres].map(([label,value])=>({label,value}))};
}

/** A person can open immediately from its stored identity while profile enrichment is pending. */
export async function storedGamePerson(tmdbId:number):Promise<import('#lib/media/details.js').PersonDetails|null>{
 const rows=await getDb().select({imdbId:gamePeople.imdbId,name:gamePeople.name,portrait:gamePeople.portrait,profile:gamePeople.profile}).from(gamePeople).where(eq(gamePeople.tmdbId,tmdbId)).orderBy(sql`${gamePeople.profile} is not null desc`,gamePeople.imdbId).limit(1);
 if(!rows.length)return null;
 const profile=rows.find(row=>row.profile?.id===tmdbId)?.profile;
 return profile?{...profile,imdbId:rows[0].imdbId}:{id:tmdbId,name:rows[0].name,imdbId:rows[0].imdbId,portrait:rows[0].portrait??undefined,biography:'',department:'Acting',credits:[]};
}
