import { topicsFor } from '#lib/catalogue/topics.server.js';
import { eq, sql, type SQL } from 'drizzle-orm';
import * as v from 'valibot';
import { workCards } from '#lib/collection/query.server.js';
import { DomainError } from '#lib/core/errors.js';
import { homeLimit, visibleTitles } from '#lib/server/auth/home-limits.server.js';
import { getDb } from '#lib/server/db/index.js';
import { withReadCancellation } from '#lib/server/db/read-cancellation.js';
import { musicWorks } from '#lib/server/db/schema.js';
import { requireFeature } from '#lib/server/features.js';
import { canonicalArtistTrackSql } from './artist-tracks.server';
import { musicWorkCredits } from './credits.server';
import { musicAlbumMembers } from './editions.server';
import type { AlbumAnswer, ArtistAnswer, MusicAnswer, MusicCard, MusicRows, SongLines } from './pages';

/** by hand: how many stand in a row, how many songs an artist is known to you for, and how many days a row looks back */
const ROW = 20, SONGS = 20, WEEK = 7, SEASON = 90;
/** Everything of music this person can play right now. */
const playable = (userId: string) => sql`select a.media_id from availability a join provider_connections c on c.id=a.connection_id join provider_instances i on i.id=c.instance_id
  where a.user_id=${userId} and c.user_id=${userId} and a.state='available' and c.status='connected' and i.enabled`;
const list = (ids: string[]) => sql`${`{${ids.join(',')}}`}::uuid[]`;
const ids = async (query: SQL) => Array.from(await getDb().execute<{ id: string }>(query), ({ id }) => id as string);
/** What is known of how often each was played, however it was heard. */
const played = (userId: string, track: SQL) => sql`coalesce((select greatest(p.play_count,0) from music_progress p where p.user_id=${userId} and p.track_id=${track}),0)`;
const cardOf = (cards: MusicCard[], id: string) => cards.find((card) => ('workId' in card ? card.workId : undefined) === id || card.id === id);

/** The cards, and an artist's own picture on theirs: the service has one of most of them, though it is not among what a scan brings in. The cover of a record of theirs stands behind it, for one that has none. */
async function cardsOf(userId: string, wanted: string[]): Promise<MusicCard[]> {
  const cards = await workCards(userId, userId, [...new Set(wanted)]), bare = cards.filter((card) => card.kind === 'artist' && !card.poster).map((card) => ('workId' in card && card.workId) || card.id);
  if (!bare.length) return cards;
  const art = (connection: SQL, item: SQL) => sql`'/api/v1/providers/'||${connection}||'/music/'||${item}||'/artwork'`;
  const allowed = await homeLimit(userId, sql`w.id`);
  const own = new Map(Array.from(await getDb().execute<{ id: string; face: string | null; cover: string | null }>(sql`select work.id,
      (select ${art(sql`c.id`, sql`a.external_id`)} from music_artists a join provider_connections c on c.instance_id=a.instance_id join provider_instances i on i.id=a.instance_id
        where a.work_id=work.id and c.user_id=${userId} and c.status='connected' and i.enabled and i.provider='jellyfin' order by a.id limit 1) as face,
      (select ${art(sql`c.id`, sql`p.external_id`)} from music_credits credit join music_works w on w.id=credit.work_id and w.kind='album' join provider_items p on p.media_id=w.id
        join provider_connections c on c.instance_id=p.instance_id join provider_instances i on i.id=p.instance_id
        where credit.artist_id=work.id and credit.role='album-artist' and c.user_id=${userId} and c.status='connected' and i.enabled and i.provider='jellyfin' and coalesce(p.snapshot->>'primaryImageTag','')<>'' ${allowed ? sql`and ${allowed}` : sql``}
        order by w.year desc nulls last,w.id limit 1) as cover
    from unnest(${list(bare)}) as work(id)`), (row) => [row.id as string, row]));
  return cards.map((card) => { const found = own.get(('workId' in card && card.workId) || card.id); return found ? { ...card, poster: (found.face ?? found.cover) as string | undefined, backdrop: (found.face ? found.cover : undefined) as string | undefined } : card; });
}

export async function musicPage(userId: string, workId: string, signal?: AbortSignal): Promise<MusicAnswer> {
  v.parse(v.pipe(v.string(), v.uuid()), workId);
  await requireFeature(userId, 'music');
  return withReadCancellation(signal, async () => {
    const [work] = await getDb().select().from(musicWorks).where(eq(musicWorks.id, workId));
    if (!work) throw new DomainError('Music not found.', 404);
    if (work.kind === 'artist') return artistPage(userId, work);
    if (work.kind === 'track') {
      const [album] = await ids(sql`select w.id from media_relationships r join music_works w on w.id=r.parent_id and w.kind='album'
        where r.child_id=${workId} and r.kind='contains' order by w.id in (${playable(userId)}) desc,r.position,w.id limit 1`);
      if (album) return { kind: 'track', album };
    }
    return albumPage(userId, work);
  });
}

type Work = typeof musicWorks.$inferSelect;
async function albumPage(userId: string, work: Work): Promise<AlbumAnswer> {
  const db = getDb(), { id } = work;
  const whole = work.kind === 'track' ? [{ id, title: work.title, entryId: id, position: 1, discNumber: 1, trackNumber: 1 }] : await musicAlbumMembers(id);
  // A managed profile sees only the songs it may have.
  const seen = new Set(await visibleTitles(userId, [...new Set(whole.map((one) => one.id))])), members = whole.filter((one) => seen.has(one.id)), tracks = [...seen];
  const [topics, known, listens, credits] = await Promise.all([
    topicsFor([id]),
    db.execute<{ id: string; seconds: number | null; names: string[]; plays: number; here: boolean }>(sql`select m.id,m.duration_seconds as seconds,m.artist_names as names,${played(userId, sql`m.id`)}::int as plays,m.id in (${playable(userId)}) as here
      from music_works m where m.id=any(${list(tracks)})`),
    db.execute<{ last: Date | string | null }>(sql`select max(l.occurred_at) filter(where l.occurred_at_known) as last from music_listens l where l.user_id=${userId} and l.track_id=any(${list(tracks)})`),
    musicWorkCredits([id], userId),
  ]);
  const credited = credits.get(id), by = (credited?.albumArtists.length ? credited.albumArtists : credited?.artists ?? []).map(({ id, name }) => ({ id: id!, name }));
  const makers = by.length ? by.map(({ name }) => name) : work.artistNames, of = new Map(Array.from(known, (row) => [row.id as string, row]));
  const songs = members.map((one) => {
    const track = of.get(one.id), names = (track?.names ?? []) as string[], others = names.filter((name) => !makers.includes(name));
    return { id: one.id, entry: one.entryId, name: one.title, disc: one.discNumber || 1, number: one.trackNumber ?? 0, seconds: track?.seconds ?? undefined, plays: track?.plays ?? 0, here: track?.here ?? false, by: others.length ? names.join(', ') : undefined };
  });
  const artists = by.map((one) => one.id);
  const [more, after] = await Promise.all([
    artists.length ? ids(sql`select w.id from music_works w where w.kind='album' and w.id<>${id} and exists(select 1 from music_credits c where c.work_id=w.id and c.role='album-artist' and c.artist_id=any(${list(artists)}))
      order by coalesce(w.release_date,make_date(greatest(w.year,1),1,1)) desc nulls last,w.title,w.id limit ${ROW}`) : [],
    // What sounds most like it and is by someone else, and of what is alike first what you play.
    work.genres.length ? ids(sql`with mine as (select lower(genre) as genre from unnest(array[${sql.join(work.genres.map((genre) => sql`${genre}`), sql`,`)}]::text[]) genre), alike as (
        select w.id,(select count(*) from unnest(w.genres) genre where lower(genre) in (select genre from mine))::int as shared from music_works w
        where w.kind='album' and w.id<>${id} and w.id in (${playable(userId)}) and not exists(select 1 from music_credits c where c.work_id=w.id and c.artist_id=any(${list(artists)}))
      ) select id from alike where shared>0 order by shared desc,
        (select count(*) from music_listens l join media_relationships r on r.child_id=l.track_id and r.kind='contains' where l.user_id=${userId} and r.parent_id=alike.id) desc,md5(${id}::text||id::text) limit ${ROW}`) : [],
  ]);
  const cards = await cardsOf(userId, [id, ...more, ...after]), pick = (wanted: string[]) => wanted.flatMap((one) => cardOf(cards, one) ?? []);
  const last = Array.from(listens)[0]?.last;
  return {
    kind: 'album', id, name: work.title, item: cardOf(cards, id)!, by: by.length ? by : work.artistNames.map((name) => ({ id: '', name })), year: work.year ?? undefined, genres: topics.get(id)?.names ?? [], story: work.overview || undefined,
    plays: [...of.values()].reduce((sum, { plays }) => sum + plays, 0), last: last ? new Date(last).toISOString() : undefined, songs, more: pick(more), after: pick(after),
  };
}

async function artistPage(userId: string, work: Work): Promise<ArtistAnswer> {
  const db = getDb(), { id } = work, limit = await homeLimit(userId, sql`m.id`), theirs = sql`(${canonicalArtistTrackSql(id, sql`m.id`)}${limit ? sql` and ${limit}` : sql``})`;
  const [songs, records, totals, alike] = await Promise.all([
    db.execute<{ id: string; name: string; plays: number; here: boolean; album: string | null }>(sql`select m.id,m.title as name,${played(userId, sql`m.id`)}::int as plays,m.id in (${playable(userId)}) as here,
        (select r.parent_id from media_relationships r join music_works w on w.id=r.parent_id and w.kind='album' where r.child_id=m.id and r.kind='contains' order by r.position,r.parent_id limit 1) as album
      from music_works m where m.kind='track' and ${theirs} and exists(select 1 from music_progress p where p.user_id=${userId} and p.track_id=m.id and p.play_count>0)
      order by plays desc,m.title,m.id limit ${SONGS}`),
    db.execute<{ id: string; year: number | null; songs: number }>(sql`select w.id,w.year,(select count(*) from media_relationships r where r.parent_id=w.id and r.kind='contains')::int as songs
      from music_works w where w.kind='album' and exists(select 1 from music_credits c where c.work_id=w.id and c.artist_id=${id} and c.role='album-artist')
      order by coalesce(w.release_date,make_date(greatest(w.year,1),1,1)) desc nulls last,w.title,w.id`),
    db.execute<{ plays: number; since: number | null; here: boolean }>(sql`select coalesce(sum(p.play_count),0)::int as plays,
        (select extract(year from min(l.occurred_at))::int from music_listens l join music_works m on m.id=l.track_id where l.user_id=${userId} and l.occurred_at_known and ${theirs}) as since,
        exists(select 1 from music_works m where m.kind='track' and ${theirs} and m.id in (${playable(userId)})) as here
      from music_progress p join music_works m on m.id=p.track_id where p.user_id=${userId} and ${theirs}`),
    // Whoever's albums here have most of the same genres.
    ids(sql`with mine as (
        select lower(genre) as genre,count(*) as many from music_works w cross join unnest(w.genres) genre
        where w.id=${id} or w.kind='album' and exists(select 1 from music_credits c where c.work_id=w.id and c.artist_id=${id} and c.role='album-artist') group by lower(genre)
      ) select c.artist_id as id from music_credits c join music_works w on w.id=c.work_id and w.kind='album' and w.id in (${playable(userId)}) cross join unnest(w.genres) as one(genre) join mine on mine.genre=lower(one.genre)
      where c.role='album-artist' and c.artist_id<>${id} group by c.artist_id order by count(distinct mine.genre) desc,sum(mine.many) desc,md5(${id}::text||c.artist_id::text) limit ${ROW}`),
  ]);
  const most = Array.from(songs), all = Array.from(records), [total] = Array.from(totals);
  const cards = await cardsOf(userId, [id, ...all.map((one) => one.id), ...most.flatMap(({ album }) => album ?? []), ...alike]);
  return {
    kind: 'artist', id, name: work.title, item: cardOf(cards, id)!, story: work.overview || undefined, since: total?.since ?? undefined, plays: total?.plays ?? 0, here: total?.here ?? false,
    songs: most.map(({ id, name, plays, here, album }) => ({ id, name, plays, here, album: album ? cardOf(cards, album) : undefined })),
    records: all.flatMap(({ id, year, songs }) => { const item = cardOf(cards, id); return item ? [{ item, year: year ?? undefined, songs }] : []; }),
    alike: alike.flatMap((one) => cardOf(cards, one) ?? []),
  };
}

/** The words of a song and when each line comes, from the first server that plays it to this person and has them. */
export async function songLines(userId: string, trackId: string, signal?: AbortSignal): Promise<SongLines> {
  await requireFeature(userId, 'music');
  const from = Array.from(await getDb().execute<{ connection: string; item: string }>(sql`select a.connection_id as connection,p.external_id as item from availability a join provider_items p on p.id=a.provider_item_id
    join provider_connections c on c.id=a.connection_id join provider_instances i on i.id=c.instance_id
    where a.media_id=${trackId} and a.user_id=${userId} and c.user_id=${userId} and a.state='available' and c.status='connected' and i.enabled and i.provider='jellyfin' order by a.verified_at desc,a.id limit 3`));
  if (!from.length) return { lines: [] };
  const { getJellyfin } = await import('#lib/providers/jellyfin/connection.server.js');
  for (const { connection, item } of from) {
    const lines = await getJellyfin(userId, connection as string).then(({ adapter }) => adapter.musicLyrics(item as string, signal));
    if (lines.length) return { lines };
  }
  return { lines: [] };
}

/** What stands above all there is: what you had on this week, who you play, and what has one song. */
export async function musicRows(userId: string, signal?: AbortSignal): Promise<MusicRows> {
  await requireFeature(userId, 'music');
  return withReadCancellation(signal, async () => {
    const lately = (days: number) => sql`l.user_id=${userId} and l.occurred_at_known and l.occurred_at>=now()-make_interval(days=>${days}::int)`;
    const [repeat, artists, singles] = await Promise.all([
      ids(sql`select album.id from music_listens l join lateral (
          select w.id from media_relationships r join music_works w on w.id=r.parent_id and w.kind='album' where r.child_id=l.track_id and r.kind='contains' order by r.position,r.parent_id limit 1
        ) album on true where ${lately(WEEK)} group by album.id having count(*)>1 order by count(*) desc,max(l.occurred_at) desc,album.id limit ${ROW}`),
      ids(sql`select c.artist_id as id from music_listens l join music_credits c on c.work_id=l.track_id and c.role='artist' where ${lately(SEASON)} group by c.artist_id order by count(*) desc,max(l.occurred_at) desc,c.artist_id limit ${ROW}`),
      ids(sql`select w.id from music_works w join works kept on kept.id=w.id where w.kind='album' and w.id in (${playable(userId)}) and (select count(*) from media_relationships r where r.parent_id=w.id and r.kind='contains')=1
        order by kept.created_at desc,w.id limit ${ROW}`),
    ]);
    const cards = await cardsOf(userId, [...repeat, ...artists, ...singles]), pick = (wanted: string[]) => wanted.flatMap((one) => cardOf(cards, one) ?? []);
    return { repeat: pick(repeat), artists: pick(artists), singles: pick(singles) };
  });
}
