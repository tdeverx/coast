import {expect, spyOn, test} from 'bun:test';
import {sql} from 'drizzle-orm';
import {getDb} from '../src/lib/server/db';
import * as s from '../src/lib/server/db/schema';
import {ingestMetadata} from '../src/lib/catalogue/service.server';
import {topicsFor} from '../src/lib/catalogue/topics.server';
import {JellyfinAdapter} from '../src/lib/providers/jellyfin/adapter.server';
import {TmdbAdapter} from '../src/lib/providers/tmdb/adapter.server';
import * as tmdbConnection from '../src/lib/providers/tmdb/connection.server';
import {workTasteFeatures} from '../src/lib/social/work-features.server';
import {syncJellyfinChanges} from '../src/lib/sync/jellyfin.server';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
const id = () => crypto.randomUUID().replaceAll('-', '');

run('tags from two servers and two copies meet TMDB’s, follow every change, and count once', async () => {
  const db = getDb();
  const [user] = await db.insert(s.users).values({username:'own-tags'}).returning();
  const film = await ingestMetadata({provider:'tmdb', externalId:'993001', kind:'movie', title:'Quay', genres:['Romance'],
    tasteFeatures:{tags:[{id:'tmdb:1', name:'harbour'}, {id:'tmdb:2', name:'lgbt'}]}});
  const tmdb = spyOn(tmdbConnection, 'getTmdb').mockResolvedValue(new TmdbAdapter(async () => ({id:993001, title:'Quay'})));
  const server = async (items: {Id:string; Tags?:string[]}[]) => {
    const [instance] = await db.insert(s.providerInstances).values({provider:'jellyfin', name:'Library ' + id(), baseUrl:`https://${id()}.invalid`}).returning();
    const [connection] = await db.insert(s.providerConnections).values({userId:user.id, instanceId:instance.id, externalUserId:id(), status:'connected',
      credentials:'unused', settings:{importPlayback:false}}).returning();
    const key = id(), adapter = new JellyfinAdapter(async path => {
      if (path === '/System/Info/Public') return {Id:key, ServerName:'Library', ProductName:'Jellyfin Server', Version:'12.1.0'};
      const found = items.filter(item => path.includes(item.Id)).map(item => ({Type:'Movie', Name:'Quay', ProviderIds:{Tmdb:'993001'}, ...item}));
      return {Items:found, TotalRecordCount:found.length, StartIndex:0};
    }, user.id, 'unused');
    return () => syncJellyfinChanges(user.id, connection.id, 'library', {video:items.map(item => item.Id), music:[]}, {adapter, instance, connection});
  };
  const tags = async () => (await workTasteFeatures([film.id])).get(film.id)?.tags?.map(tag => tag.name);
  try {
    const plain:{Id:string; Tags?:string[]} = {Id:id(), Tags:['queer', '4K', 'comfort watch', 'Harbour']}, copy = {Id:id(), Tags:['night owl']};
    const held = [plain, copy], first = await server(held), second = await server([{Id:id(), Tags:['slow burn']}]);
    await first();
    expect(new Set(await tags())).toEqual(new Set(['comfort watch', 'night owl', 'harbour', 'lgbt']));
    await second();
    expect(new Set(await tags())).toEqual(new Set(['comfort watch', 'night owl', 'slow burn', 'harbour', 'lgbt']));
    expect((await topicsFor([film.id])).get(film.id)?.pages).toContain('Queer');
    plain.Tags = [];
    await first();
    expect(new Set(await tags())).toEqual(new Set(['night owl', 'slow burn', 'harbour', 'lgbt']));
    // A copy that left the server says nothing any more once the other one changes, or a tag from before could never be taken off.
    await db.execute(sql`insert into availability(user_id,connection_id,provider_item_id,media_id,state)
      select c.user_id,c.id,p.id,p.media_id,(case when p.external_id=${copy.Id} then 'unavailable' else 'available' end)
      from provider_items p join provider_connections c on c.instance_id=p.instance_id where p.external_id in (${plain.Id},${copy.Id})`);
    held.pop(); plain.Tags = ['rainy day'];
    await first();
    expect(new Set(await tags())).toEqual(new Set(['rainy day', 'slow burn', 'harbour', 'lgbt']));
    expect((await db.execute<{many:number}>(sql`select count(*)::int as many from media where kind='movie'`))[0].many).toBe(1);
  } finally { tmdb.mockRestore(); }
});
