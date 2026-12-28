import { setRewatch } from '../src/lib/core/tracking/rewatch.server';
import { mediaViewsForIds } from '../src/lib/server/queries/media';
import { beforeAll, afterAll, test, expect } from 'bun:test';
import { eq, inArray } from 'drizzle-orm';
import { getDb,getSql } from '../src/lib/server/db';
import { firstPicture } from '../src/lib/auth/home-profile';
import { getConfig } from '../src/lib/server/config';
import {
  users,
  media,
  trackingState,
  trackingEvents,
  ratings,
  shows,
  seasons,
  mediaRelationships,
  episodes,
  readingProgress,
  readingWorks,
  systemSettings,
  works,
} from '../src/lib/server/db/schema';
import { updateProfile } from '../src/lib/core/profile/service.server';
import { streamAvatar } from '../src/lib/core/profile/avatar-storage.server';
import { track } from '../src/lib/core/tracking/service.server';
import { progressData } from '../src/lib/server/queries/progress';
import { profileBackground, profileData, profileActivity, profileProgress } from '../src/lib/server/queries/profile';
import { importReading } from '../src/lib/catalogue/reading.server';
import { updateReading } from '../src/lib/core/reading/service.server';
const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
const animatedAvatar = 'R0lGODlhAQABAIAAAP8AAAAA/yH/C05FVFNDQVBFMi4wAwEAAAAh+QQAFAAAACwAAAAAAQABAAACAkQBACH5BAAUAAAALAAAAAABAAEAAAICTAEAOw==';
let owner: string,
  other: string,
  ids: string[] = [];
beforeAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  const people = await getDb()
    .insert(users)
    .values(
      ['owner', 'other'].map((name) => ({
        username: `profile-${name}-${crypto.randomUUID()}`,
        passwordHash: 'fixture',
      }))
    )
    .returning();
  [owner, other] = people.map((p) => p.id);
  const items = await getDb()
    .insert(media)
    .values(
      Array.from({ length: 63 }, (_, i) => ({
        kind: 'movie' as const,
        title: `Profile ${i}`,
        genres: ['Drama'],
      }))
    )
    .returning();
  ids = items.map((item) => item.id);
  await getDb()
    .insert(trackingState)
    .values(ids.map((mediaId) => ({ userId: owner, mediaId, watched: true, favourite: true })));
  await getDb()
    .insert(trackingEvents)
    .values([
      ...ids.map((mediaId) => ({
        userId: owner,
        mediaId,
        action: 'watch' as const,
        occurredAt: new Date('2026-09-27T12:00:00Z'),
      })),
      {
        userId: owner,
        mediaId: ids[0],
        action: 'watch',
        occurredAt: new Date('2026-09-27T14:00:00Z'),
      },
      {
        userId: owner,
        mediaId: ids[1],
        action: 'watch',
        applied: false,
        occurredAt: new Date('2026-09-26T12:00:00Z'),
      },
      {
        userId: other,
        mediaId: ids[2],
        action: 'watch',
        occurredAt: new Date('2026-09-26T12:00:00Z'),
      },
    ]);
  await getDb()
    .insert(ratings)
    .values({
      userId: owner,
      mediaId: ids[0],
      value: 4,
      updatedAt: new Date('2026-09-27T12:00:00Z'),
    });
});
afterAll(async () => {
  if (!owner) return;
  await getDb()
    .delete(users)
    .where(inArray(users.id, [owner, other]));
  await getDb().delete(media).where(inArray(media.id, ids));
});

run('equivalent profile preferences retain the tuple while a changed preference writes normally', async () => {
  const [original] = await getDb().select({ settings: users.settings }).from(users).where(eq(users.id, owner));
  try {
    await updateProfile(owner, { action: 'preferences', period: 'all', favouriteKind: 'all' });
    const snapshot = async () => {
      const [user] = await getSql()`select ctid::text as tuple,settings from users where id=${owner}::uuid`;
      const revisions = await getSql()`select domain,revision::text from content_revisions where scope=${owner} order by domain`;
      return { ...user, revisions: Array.from(revisions) };
    };
    const before = await snapshot();
    const same = await updateProfile(owner, { action: 'preferences', period: 'all', favouriteKind: 'all' });
    expect(same).toEqual(before.settings.profile);
    expect(await snapshot()).toEqual(before);
    const changed = await updateProfile(owner, { action: 'preferences', period: 'month' });
    const after = await snapshot();
    expect(changed.period).toBe('month');
    expect(changed.favouriteKind).toBe('all');
    expect(after.settings.profile).toEqual(changed);
    expect(after.tuple).not.toBe(before.tuple);
  } finally {
    await getDb().update(users).set({ settings: original.settings }).where(eq(users.id, owner));
  }
});

async function withReadingProfile(
  bookCount: number,
  comicCount: number,
  assertions: (fixture: {
    reader: string;
    books: string[];
    comics: string[];
    now: Date;
    setFeatures: (books: boolean, comics: boolean) => Promise<void>;
  }) => Promise<void>
) {
  const db = getDb(), reader = crypto.randomUUID(), config = await getConfig();
  const books = Array.from({ length: bookCount }, () => crypto.randomUUID());
  const comics = Array.from({ length: comicCount }, () => crypto.randomUUID());
  const fixtureIds = [...books, ...comics], now = new Date('2026-09-30T12:00:00Z');
  const setFeatures = async (experimentalBooks: boolean, experimentalComics: boolean) => {
    const value = { ...config, experimentalBooks, experimentalComics };
    await db.insert(systemSettings).values({ key: 'coast', value })
      .onConflictDoUpdate({ target: systemSettings.key, set: { value } });
  };
  try {
    await setFeatures(true, true);
    await db.insert(users).values({ id: reader, username: `profile-reader-${reader}`, passwordHash: 'fixture' });
    await db.transaction(async tx => {
      await tx.insert(works).values([
        ...books.map(id => ({ id, category: 'book', kind: 'book' as const })),
        ...comics.map(id => ({ id, category: 'comic', kind: 'comic' as const })),
      ]);
      await tx.insert(readingWorks).values([
        ...books.map((id, i) => ({ id, provider: 'openlibrary' as const, externalId: `OL${960000000 + i}W`, kind: 'book' as const, title: `Profile book ${i}`, authors: ['Reading author'], publishedYear: 2020, sourceUrl: `https://openlibrary.org/works/OL${960000000 + i}W` })),
        ...comics.map((id, i) => ({ id, provider: 'comic-vine' as const, externalId: `4000-${960000000 + i}`, kind: 'comic' as const, title: `Profile comic ${i}`, seriesTitle: 'Profile series', issueNumber: String(i + 1), sourceUrl: `https://comicvine.gamespot.com/issue/4000-${960000000 + i}/` })),
      ]);
      // Comics sort first, so filtering after pagination would leave short or empty book pages.
      for (const [mediaIds, updatedAt] of [[books, new Date('2026-09-27T12:00:00Z')], [comics, new Date('2026-09-29T12:00:00Z')]] as const) {
        await tx.insert(trackingState).values(mediaIds.map(mediaId => ({ userId: reader, mediaId, favourite: true, updatedAt })));
        await tx.insert(ratings).values(mediaIds.map(mediaId => ({ userId: reader, mediaId, value: 4.5, updatedAt })));
      }
      await tx.insert(readingProgress).values(fixtureIds.map(workId => ({ userId: reader, workId, state: 'completed' as const, page: 100, totalPages: 100, startedAt: new Date('2026-09-27T12:00:00Z'), completedAt: new Date('2026-09-29T12:00:00Z') })));
    });
    await assertions({ reader, books, comics, now, setFeatures });
  } finally {
    await db.delete(users).where(eq(users.id, reader));
    await db.delete(works).where(inArray(works.id, fixtureIds));
    await db.insert(systemSettings).values({ key: 'coast', value: config })
      .onConflictDoUpdate({ target: systemSettings.key, set: { value: config } });
  }
}

run('reading profile favourites and ratings use canonical cards without screen watch history', async () => {
  await withReadingProfile(1, 1, async ({ reader, books, comics, now }) => {
    const overview = await profileData(reader, {}, now);
    expect(overview.totals).toEqual({ movies: 0, episodes: 0, favourites: 2, rated: 2, unique: 0, watches: 0 });
    expect((await profileData(reader, { view: 'history' }, now)).history).toEqual([]);
    expect(await getDb().select().from(trackingEvents).where(eq(trackingEvents.userId, reader))).toEqual([]);
    for (const cards of [overview.favourites, (await profileData(reader, { view: 'ratings' }, now)).ratedTitles]) {
      expect(cards).toHaveLength(2);
      expect(cards.find(item => item.id === books[0])).toMatchObject({ kind: 'book', title: 'Profile book 0', href: `/media/${books[0]}`, captionSubtitle: 'Reading author', year: 2020 });
      expect(cards.find(item => item.id === comics[0])).toMatchObject({ kind: 'comic', title: 'Profile comic 0', href: `/media/${comics[0]}`, captionSubtitle: 'Profile series #1', attribution: { label: 'Comic Vine', href: 'https://comicvine.gamespot.com/issue/4000-960000000/' } });
    }
    await updateProfile(reader, { action: 'preferences', period: 'month', favouriteKind: 'book' });
    await updateProfile(reader, { action: 'preferences', period: 'all' });
    const [saved] = await getDb().select({ settings: users.settings }).from(users).where(eq(users.id, reader));
    expect(saved.settings.profile?.favouriteKind).toBe('book');
    expect((await profileData(reader, {}, now)).profile.favouriteKind).toBe('book');
    expect((await profileData(reader, { view: 'favourites', kind: 'book' }, now)).favourites.map(item => item.id)).toEqual(books);
    expect((await profileData(reader, { view: 'favourites', kind: 'book', scope: 'available' }, now)).favourites.map(item => item.id)).toEqual(books);
    expect((await profileData(reader, { view: 'ratings', kind: 'comic' }, now)).ratedTitles.map(item => item.id)).toEqual(comics);
  });
});

run('Available profile favourites include owned games and albums with accessible tracks',async()=>{
 const db=getSql(),config=await getConfig(),instance=crypto.randomUUID(),connection=crypto.randomUUID(),foreignConnection=crypto.randomUUID();
 const [game,album,track,missing]=Array.from({length:4},()=>crypto.randomUUID());
 try{
  await db`insert into system_settings(key,value) values('coast',${{...config,experimentalMusic:true,experimentalGaming:true}}) on conflict(key) do update set value=excluded.value`;
  await db`insert into games(id,title) values(${game},'Available favourite game')`;
  for(const [id,kind] of [[album,'album'],[track,'track'],[missing,'track']]){
   await db`insert into works(id,category,kind) values(${id},'music',${kind})`;
   await db`insert into music_works(id,kind,title) values(${id},${kind},'Available favourite music')`;
  }
  await db`insert into media_relationships(parent_id,child_id,kind,position) values(${album},${track},'contains',1)`;
  for(const id of [game,album,track,missing])await db`insert into tracking_state(user_id,media_id,favourite) values(${owner},${id},true)`;
  await db`insert into provider_instances(id,provider,name,base_url) values(${instance},'jellyfin','Profile availability fixture','https://fixture.invalid')`;
  await db`insert into provider_connections(id,user_id,instance_id,status) values(${connection},${owner},${instance},'connected'),(${foreignConnection},${other},${instance},'connected')`;
  for(const id of [game,track,missing]){
   const item=crypto.randomUUID(),accessible=id===missing?other:owner,source=id===missing?foreignConnection:connection;
   await db`insert into provider_items(id,instance_id,media_id,external_id,kind) values(${item},${instance},${id},${id},${id===game?'game':'track'})`;
   await db`insert into availability(user_id,connection_id,media_id,provider_item_id,source_id) values(${accessible},${source},${id},${item},'fixture')`;
  }
  const all=await profileData(owner,{view:'favourites',scope:'available'});
  expect(new Set(all.favourites.map(item=>item.id))).toEqual(new Set([game,album,track]));
  for(const [kind,ids] of [['game',[game]],['album',[album]],['track',[track]]] as const)
   expect((await profileData(owner,{view:'favourites',scope:'available',kind})).favourites.map(item=>item.id)).toEqual([...ids]);
  await db`update provider_connections set status='disconnected' where id=${connection}`;
  expect((await profileData(owner,{view:'favourites',scope:'available'})).favourites).toEqual([]);
 }finally{
  await db`delete from provider_instances where id=${instance}`;
  await db`delete from games where id=${game}`;
  await db`delete from works where id in ${db([game,album,track,missing])}`;
  await db`update system_settings set value=${config} where key='coast'`;
 }
});

run('reading profile privacy follows each work category even when screen content is private', async () => {
  await withReadingProfile(1, 1, async ({ reader, books, comics, now }) => {
    await getDb().update(users).set({ settings: {
      profile: { featuredMediaId: books[0], featuredNote: 'Private book note', pinnedFavourites: [...books, ...comics], favouriteOrder: [...books, ...comics] },
      social: { audience: 'public', sections: { progress: 'private' }, categories: { screen: 'private', book: 'private', comic: 'public' } },
    } }).where(eq(users.id, reader));
    for (const viewer of [other, null]) {
      const favourites = await profileData(reader, { view: 'favourites' }, now, viewer);
      expect(favourites.total).toBe(1);
      expect(favourites.favourites.map(item => item.id)).toEqual(comics);
      expect(favourites.favourites[0].trackingProgress).toBeUndefined();
      expect(favourites.profile.pinnedFavourites).toEqual(comics);
      expect(favourites.profile.favouriteOrder).toEqual(comics);
      expect(favourites.profile.featuredMediaId).toBeUndefined();
      expect(favourites.profile.featuredNote).toBeUndefined();
      const rated = await profileData(reader, { view: 'ratings' }, now, viewer);
      expect(rated.total).toBe(1);
      expect(rated.ratedTitles.map(item => item.id)).toEqual(comics);
      expect(rated.ratedTitles[0].trackingProgress).toBeUndefined();
      expect(JSON.stringify({ profile: favourites.profile, favourites: favourites.favourites, ratings: rated.ratedTitles })).not.toContain(books[0]);
    }
    expect((await profileData(reader, { view: 'favourites' }, now)).total).toBe(2);
    expect((await profileData(reader, { view: 'ratings' }, now)).total).toBe(2);
    const ownProfile = (await profileData(reader, {}, now)).profile;
    expect(ownProfile.featuredMediaId).toBeUndefined();
    expect(ownProfile.featuredNote).toBeUndefined();
  });
});

run('disabled reading experiments filter profile counts before bounded favourites and rating pages', async () => {
  await withReadingProfile(61, 2, async ({ reader, books, comics, now, setFeatures }) => {
    const enabled = await profileData(reader, { view: 'favourites' }, now);
    expect(enabled.total).toBe(63);
    expect(enabled.favourites.slice(0, 2).map(item => item.id).sort()).toEqual([...comics].sort());
    await setFeatures(true, false);
    const sortedBooks = [...books].sort();
    for (const view of ['favourites', 'ratings'] as const) {
      const first = await profileData(reader, { view }, now);
      const firstCards = view === 'favourites' ? first.favourites : first.ratedTitles;
      expect(first.total).toBe(61); expect(first.pages).toBe(2); expect(firstCards).toHaveLength(60);
      expect(firstCards.map(item => item.id)).toEqual(sortedBooks.slice(0, 60));
      const last = await profileData(reader, { view, page: 99 }, now);
      const lastCards = view === 'favourites' ? last.favourites : last.ratedTitles;
      expect(last.page).toBe(2); expect(lastCards.map(item => item.id)).toEqual(sortedBooks.slice(60));
      expect(last.totals.favourites).toBe(61); expect(last.totals.rated).toBe(61);
    }
    await setFeatures(false, false);
    const hidden = await profileData(reader, { view: 'favourites' }, now);
    expect(hidden.total).toBe(0); expect(hidden.favourites).toEqual([]);
    expect((await profileData(reader, { view: 'ratings' }, now)).ratedTitles).toEqual([]);
    expect(await getDb().select().from(readingProgress).where(eq(readingProgress.userId, reader))).toHaveLength(63);
  });
});
run(
  'profile is owner scoped, bounds rows and counts titles without duplicating rewatches',
  async () => {
    const overview = await profileData(owner);
    expect(overview.history).toHaveLength(0); // Activity is fetched when the row approaches the viewport.
    expect(overview.favourites).toHaveLength(20);
    expect(overview.totals).toEqual({
      movies: 63,
      episodes: 0,
      favourites: 63,
      rated: 1,
      unique: 63,
      watches: 63,
    });
    expect(overview.total).toBe(63);

    const next = await profileData(owner, { view: 'history', page: 2 });
    expect(next.history).toHaveLength(3);
    expect(next.pages).toBe(2);
    const favourites = await profileData(owner, { view: 'favourites', page: 99 });
    expect(favourites.page).toBe(2);
    expect(favourites.favourites).toHaveLength(3);
    const privateView = await profileData(other);
    expect(privateView.totals.favourites).toBe(0);
    expect(privateView.history).toHaveLength(0);
    expect((await profileData(other, { view: 'history' })).history).toHaveLength(1);
  }
);
run(
  'activity excludes pending imports and other accounts and ignores repeated no-op watch observations',
  async () => {
    const activity = await profileActivity(owner, new Date('2026-09-27T16:00:00Z'));
    expect(activity.days).toEqual([{ date: '2026-09-27', movies: 63, episodes: 0 }]);
  }
);

run(
  'rewatches remain individual events and date filters isolate the requested UTC period',
  async () => {
    const [event] = await getDb()
      .insert(trackingEvents)
      .values({
        userId: owner,
        mediaId: ids[0],
        action: 'watch',
        rewatch: true,
        occurredAt: new Date('2026-09-28T00:00:00Z'),
      })
      .returning();
    try {
      const view = await profileData(
        owner,
        {
          view: 'history',
          from: '2026-09-28',
          to: '2026-09-28',
        },
        new Date('2026-09-28T16:00:00Z')
      );
      expect(view.total).toBe(1);
      expect(view.history[0].rewatched).toBe(true);
      expect(view.totals.unique).toBe(63);
      expect(view.totals.watches).toBe(64);
      const activity = await profileActivity(owner, new Date('2026-09-28T16:00:00Z'));
      expect(activity.days.at(-1)).toEqual({ date: '2026-09-28', movies: 1, episodes: 0 });
      expect(activity.genres).toEqual([{ name: 'Drama', count: 63, filter: 'Drama' }]);
      expect(activity.ratings).toEqual([{ value: 4, count: 1 }]);
    } finally {
      await getDb().delete(trackingEvents).where(eq(trackingEvents.id, event.id));
    }
  }
);
run(
  'profile edits preserve other settings, backgrounds and owner-only favourite ordering',
  async () => {
    await getDb()
      .update(users)
      .set({ settings: { fullWidth: true } })
      .where(eq(users.id, owner));
    await updateProfile(owner, { action: 'background', mediaId: ids[0] });
    await updateProfile(owner, {
      action: 'edit',
      displayName: '  Cinema lover  ',
      bio: 'Stories',
      avatar: null,
    });
    await updateProfile(owner, { action: 'pin', mediaId: ids[1], value: true });
    await updateProfile(owner, { action: 'pin', mediaId: ids[2], value: true });
    await updateProfile(owner, { action: 'move', mediaId: ids[2], beforeId: ids[1] });
    const view = await profileData(owner);
    expect(view.profile.displayName).toBe('Cinema lover');
    expect(await updateProfile(owner, { action: 'display-name', displayName: '  Film lover  ' }))
      .toMatchObject({ displayName: 'Film lover', bio: 'Stories', avatar: expect.any(String), backgroundMediaId: ids[0] });
    expect((await profileData(owner)).profile.displayName).toBe('Film lover');
    expect(view.background?.id).toBe(ids[0]);
    expect(view.favourites.slice(0, 2).map((i) => i.id)).toEqual([ids[2], ids[1]]);
    const [saved] = await getDb().select().from(users).where(eq(users.id, owner));
    expect(saved.settings.fullWidth).toBe(true);
    expect((await profileData(other)).profile).toEqual({backgroundMode:'activity'});
    await expect(
      updateProfile(other, { action: 'pin', mediaId: ids[1], value: true })
    ).rejects.toThrow();
    await expect(
      updateProfile(owner, {
        action: 'edit',
        displayName: 'x',
        bio: '',
        avatar: 'data:image/svg+xml;base64,PHN2Zz4=',
      })
    ).rejects.toThrow();
    expect(await updateProfile(owner, { action: 'background', mediaId: null }))
      .toMatchObject({ backgroundMode: 'activity', backgroundMediaId: null });
    expect((await profileData(owner)).profile.backgroundMode).toBe('activity');
  }
);

run('GIF avatars preserve all frames, enforce visibility and remove replaced files', async () => {
  const input = {action:'edit',displayName:'Animated avatar',bio:'',avatar:'data:image/gif;base64,'+animatedAvatar};
  const saved = await updateProfile(owner,input);
  expect(saved.avatar).toMatch(new RegExp(`^/api/v1/profile/avatar/${owner}/[a-f0-9]{64}$`));
  const hash = saved.avatar!.split('/').at(-1)!;
  const response = await streamAvatar(owner,hash,owner);
  expect(response.headers.get('content-type')).toBe('image/gif');
  expect(Buffer.from(await response.arrayBuffer())).toEqual(Buffer.from(animatedAvatar,'base64'));
  await expect(streamAvatar(owner,hash,other)).rejects.toThrow('private');
  await expect(streamAvatar(owner,hash,null)).rejects.toThrow('private');
  await expect(updateProfile(other,{...input,avatar:saved.avatar})).rejects.toThrow();
  expect((await updateProfile(owner,{...input,avatar:saved.avatar,bio:'Still animated'})).avatar).toBe(saved.avatar);
  const tooLarge=Buffer.concat([Buffer.from(animatedAvatar,'base64'),Buffer.alloc(5*1024*1024)]);
  await expect(updateProfile(owner,{...input,avatar:'data:image/gif;base64,'+tooLarge.toString('base64')})).rejects.toThrow('5 MB');
  await expect(updateProfile(owner,{...input,avatar:'data:image/gif;base64,PHN2Zz4='})).rejects.toThrow('valid GIF');
  // Everyone has a picture, so nothing chosen keeps the one there is. Another one takes its place.
  expect((await updateProfile(owner,{...input,avatar:null})).avatar).toBe(saved.avatar);
  await updateProfile(owner,{...input,avatar:firstPicture()});
  await expect(streamAvatar(owner,hash,owner)).rejects.toThrow('not found');
});

run('periods align history, totals, genres and ratings without changing favourites', async () => {
  const now = new Date('2026-09-30T12:00:00Z');
  const old = new Date('2000-01-01T12:00:00Z');
  const [event] = await getDb()
    .insert(trackingEvents)
    .values({ userId: owner, mediaId: ids[0], action: 'watch', occurredAt: old })
    .returning();
  try {
    const month = await profileData(owner, { period: 'month' }, now);
    const all = await profileData(owner, { period: 'all' }, now);
    expect(all.totals.watches).toBe(month.totals.watches + 1);
    expect(month.totals.favourites).toBe(all.totals.favourites);
    const filtered = await profileData(owner, { view: 'history', genre: 'Missing genre' }, now);
    expect(filtered.total).toBe(0);
    const activity = await profileActivity(owner, new Date('2000-01-02T12:00:00Z'), 'month');
    expect(activity.days).toEqual([{ date: '2000-01-01', movies: 1, episodes: 0 }]);
    expect(activity.ratings).toHaveLength(0);
  } finally {
    await getDb().delete(trackingEvents).where(eq(trackingEvents.id, event.id));
  }
});
run('Other includes all remaining genres and opens matching history', async () => {
  await getDb()
    .update(media)
    .set({ genres: ['Drama', 'A', 'B', 'C', 'D', 'E', 'F', 'G'] })
    .where(eq(media.id, ids[0]));
  try {
    const activity = await profileActivity(owner, new Date('2026-09-28T12:00:00Z'));
    expect(activity.genres.at(-1)).toEqual({ name: 'Other', count: 2, filter: '__other__' });
    const view = await profileData(owner, { view: 'history', genre: '__other__' });
    expect(view.history.map((i) => i.id)).toEqual([ids[0]]);
  } finally {
    await getDb()
      .update(media)
      .set({ genres: ['Drama'] })
      .where(eq(media.id, ids[0]));
  }
});

run(
  'profile preferences and background position persist independently',
  async () => {
    await updateProfile(owner, { action: 'preferences', period: 'month', favouriteKind: 'movie' });
    await updateProfile(owner, { action: 'position', value: 72 });
    const view = await profileData(owner);
    expect(view.profile.period).toBe('month');
    expect(view.profile.favouriteKind).toBe('movie');
    expect(view.profile.backgroundPosition).toBe(72);
    await expect(updateProfile(owner, { action: 'position', value: 101 })).rejects.toThrow();
  }
);
run('activity search, type, repeats and rating drill-down filter the correct records', async () => {
  const view = await profileData(owner, { view: 'history', query: 'Profile 0' });
  expect(view.history.map((i) => i.id)).toEqual([ids[0]]);
  expect((await profileData(owner, { view: 'history', query: '%' })).total).toBe(0);
  expect((await profileData(owner, { view: 'history', activityKind: 'episode' })).total).toBe(0);
  expect((await profileData(owner, { view: 'history', repeats: true })).total).toBe(0);
  expect(
    (await profileData(owner, { view: 'ratings', rating: 4 })).ratedTitles.map((i) => i.id)
  ).toEqual([ids[0]]);
  expect((await profileData(other, { view: 'ratings', rating: 4 })).total).toBe(0);
});
run('unknown imported dates appear only in all-time history, never dated charts', async () => {
  const [item] = await getDb()
    .insert(media)
    .values({ kind: 'movie', title: 'Undated import' })
    .returning();
  ids.push(item.id);
  const { track } = await import('../src/lib/core/tracking/service.server');
  await track(owner, { mediaId: item.id, action: 'watch', source: 'jellyfin', acknowledged: true });
  const [state] = await getDb()
    .select()
    .from(trackingState)
    .where(eq(trackingState.mediaId, item.id));
  expect(state.watched).toBe(true);
  expect(state.lastWatchedAt).toBeNull();
  const all = await profileData(owner, { view: 'history', query: 'Undated import' });
  expect(all.total).toBe(1);
  expect(all.history[0].activity.completedAt).toBeNull();
  expect(all.history[0].dateKnown).toBe(false);
  expect((await profileData(owner, { period: 'month', query: 'Undated import' })).total).toBe(0);
  expect(
    (await profileData(owner, { from: '2026-09-27', to: '2026-09-27', query: 'Undated import' }))
      .total
  ).toBe(0);
});

run(
  'profile progress is owner scoped, bounded and gives dropped precedence over finished',
  async () => {
    await getDb()
      .insert(trackingState)
      .values([
        { userId: other, mediaId: ids[0], watched: true },
        { userId: other, mediaId: ids[1], watched: true, dropped: true },
        { userId: other, mediaId: ids[2], positionSeconds: 120 },
      ]);
    try {
      expect((await progressData(other, { view: 'finished' })).items.map((i) => i.id)).toEqual([
        ids[0],
      ]);
      expect((await progressData(other, { view: 'dropped' })).items.map((i) => i.id)).toEqual([
        ids[1],
      ]);
      expect((await progressData(other, { view: 'finished', kind: 'show' })).items).toEqual([]);
      expect((await progressData(other, { view: 'finished', scope: 'available' })).items).toEqual(
        []
      );
      expect((await profileProgress(other, 'watched')).items.map((i) => i.id)).toEqual([ids[0]]);
      expect((await profileProgress(other, 'dropped')).items.map((i) => i.id)).toEqual([ids[1]]);
      expect((await profileProgress(other, 'progress')).items.map((i) => i.id)).toEqual([ids[2]]);
      const firstPage = await profileProgress(owner, 'watched');
      expect(firstPage.items).toHaveLength(60);
      expect(firstPage.hasMore).toBe(true);
      const secondPage = await profileProgress(owner, 'watched', 2);
      expect(secondPage.items.length).toBeGreaterThan(0);
      expect(
        secondPage.items.every((item) => !firstPage.items.some((first) => first.id === item.id))
      ).toBe(true);
      expect((await profileProgress(owner, 'dropped')).items).toHaveLength(0);
      expect(profileProgress(other, 'invalid')).rejects.toThrow();
    } finally {
      await getDb().delete(trackingState).where(eq(trackingState.userId, other));
    }
  }
);

run('show status comes from regular episodes, not stale parent counters or flags', async () => {
  const showIds = Array.from({ length: 4 }, () => crypto.randomUUID());
  const episodeIds = Array.from({ length: 8 }, () => crypto.randomUUID());
  await getDb()
    .insert(media)
    .values([
      ...showIds.map((id) => ({ id, kind: 'show' as const, title: 'Progress show' })),
      ...episodeIds.map((id) => ({ id, kind: 'episode' as const, title: 'Progress episode', releaseDate: '2020-01-01' })),
    ]);
  try {
    await getDb()
      .insert(shows)
      .values(showIds.map((mediaId) => ({ mediaId })));
    await getDb()
      .insert(episodes)
      .values(
        episodeIds.map((mediaId, i) => ({
          mediaId,
          showId: showIds[Math.floor(i / 2)],
          seasonNumber: 1,
          episodeNumber: (i % 2) + 1,
        }))
      );
    await getDb()
      .insert(trackingState)
      .values([
        {
          userId: other,
          mediaId: showIds[0],
          watched: true,
          completedEpisodes: 99,
          totalEpisodes: 99,
        },
        { userId: other, mediaId: showIds[1], watched: false },
        { userId: other, mediaId: episodeIds[2], watched: true },
        { userId: other, mediaId: episodeIds[3], watched: true },
        { userId: other, mediaId: episodeIds[4], positionSeconds: 30, durationSeconds: 120 },
        { userId: other, mediaId: episodeIds[6], watched: true },
      ]);
    const finished = (await profileProgress(other, 'watched')).items;
    expect(finished.map((i) => i.id)).toEqual([showIds[1]]);
    const active = (await profileProgress(other, 'progress')).items;
    expect(active.map((i) => i.id).sort()).toEqual([showIds[2], showIds[3]].sort());
    expect(active.find((i) => i.id === showIds[2])?.trackingProgress).toEqual({
      unit: 'percent',
      value: 12.5,
    });
    expect(active.find((i) => i.id === showIds[3])?.completedEpisodes).toBe(1);
    await updateProfile(other, { action: 'preferences', period: 'month' });
    await updateProfile(other, { action: 'preferences', favouriteKind: 'show' });
    const settings = (await profileData(other)).profile;
    expect(settings.period).toBe('month');
    expect(settings.favouriteKind).toBe('show');
  } finally {
    await getDb()
      .delete(media)
      .where(inArray(media.id, [...episodeIds, ...showIds]));
  }
});

run(
  'Dropped includes explicitly dropped seasons and episodes with independent restore targets',
  async () => {
    const [showId, seasonId, episodeId, movieId] = Array.from({ length: 4 }, () =>
      crypto.randomUUID()
    );
    const fixtureIds = [showId, seasonId, episodeId, movieId];
    await getDb()
      .insert(media)
      .values([
        { id: showId, kind: 'show', title: 'Dropped series' },
        { id: seasonId, kind: 'season', title: 'A named season' },
        { id: episodeId, kind: 'episode', title: 'A named episode', releaseDate: '2020-01-01' },
        { id: movieId, kind: 'movie', title: 'Dropped movie' },
      ]);
    try {
      await getDb().insert(shows).values({ mediaId: showId });
      await getDb().insert(seasons).values({ mediaId: seasonId, showId, seasonNumber: 2 });
      await getDb()
        .insert(episodes)
        .values({ mediaId: episodeId, showId, seasonId, seasonNumber: 2, episodeNumber: 3 });
      for (const mediaId of [seasonId, episodeId, movieId])
        await track(other, { mediaId, action: 'drop' });
      const result = await progressData(other, { view: 'dropped' });
      expect(result.items.map((i) => i.id).sort()).toEqual([seasonId, episodeId, movieId].sort());
      expect(result.total).toBe(3);
      const episode = result.items.find((i) => i.id === episodeId)!;
      expect(episode).toMatchObject({ showTitle: 'Dropped series', seasonId, seasonNumber: 2, episodeNumber: 3 });
      expect(episode.trackingParents?.map((p) => [p.id, p.dropped])).toEqual([
        [seasonId, true],
        [showId, false],
      ]);
      expect(
        (await progressData(other, { view: 'dropped', kind: 'show' })).items.map((i) => i.id).sort()
      ).toEqual([seasonId, episodeId].sort());
      expect(
        (await progressData(other, { view: 'dropped', kind: 'movie' })).items.map((i) => i.id)
      ).toEqual([movieId]);
      await track(other, { mediaId: showId, action: 'drop' });
      await track(other, { mediaId: seasonId, action: 'restore' });
      const restored = await progressData(other, { view: 'dropped', kind: 'show' });
      expect(restored.items.map((i) => i.id).sort()).toEqual([showId, episodeId].sort());
      expect(
        restored.items.find((i) => i.id === episodeId)?.trackingParents?.map((p) => p.dropped)
      ).toEqual([false, true]);
      expect((await progressData(owner, { view: 'dropped' })).items).toHaveLength(0);
    } finally {
      await getDb().delete(media).where(inArray(media.id, fixtureIds));
    }
  }
);

run(
  'dated show and collection rewatches retain history and drive episode and movie continuations',
  async () => {
    const [showId, season1, season2, ep1, ep2, collection, movie1, movie2] = Array.from(
      { length: 8 },
      () => crypto.randomUUID()
    );
    const fixtures = [showId, season1, season2, ep1, ep2, collection, movie1, movie2];
    await getDb()
      .insert(media)
      .values([
        { id: showId, kind: 'show', title: 'Rewatch show' },
        ...[season1, season2].map((id) => ({ id, kind: 'season' as const, title: 'Named season' })),
        ...[ep1, ep2].map((id) => ({ id, kind: 'episode' as const, title: 'Rewatch episode', releaseDate: '2020-01-01' })),
        { id: collection, kind: 'collection', title: 'Rewatch collection' },
        ...[movie1, movie2].map((id) => ({ id, kind: 'movie' as const, title: 'Rewatch movie' })),
      ]);
    try {
      await getDb().insert(shows).values({ mediaId: showId });
      await getDb()
        .insert(seasons)
        .values([season1, season2].map((mediaId, i) => ({ mediaId, showId, seasonNumber: i + 1 })));
      await getDb()
        .insert(episodes)
        .values(
          [ep1, ep2].map((mediaId, i) => ({
            mediaId,
            showId,
            seasonId: [season1, season2][i],
            seasonNumber: i + 1,
            episodeNumber: 1,
          }))
        );
      await getDb()
        .insert(mediaRelationships)
        .values(
          [movie1, movie2].map((childId, position) => ({
            parentId: collection,
            childId,
            kind: 'collection' as const,
            position,
          }))
        );
      for (const mediaId of [ep1, ep2, movie1, movie2]) {
        await track(other, {
          mediaId,
          action: 'watch',
          durationSeconds: 100,
          occurredAt: '2020-01-01T00:00:00.000Z',
          acknowledged: true,
        });
      }
      const baseline = await getDb()
        .select()
        .from(trackingEvents)
        .where(eq(trackingEvents.userId, other));
      for (const mediaId of [showId, collection])
        await setRewatch(other, { mediaId, startedAt: '2025-01-01T00:00:00.000Z' });
      expect(
        (await getDb().select().from(trackingEvents).where(eq(trackingEvents.userId, other))).length
      ).toBe(baseline.length);
      const first = await progressData(other, { view: 'watching' });
      expect(first.items.map((i) => i.id)).toEqual([ep1]);
      expect(first.items[0].watched).toBe(false);
      expect(first.items[0].progress).toBe(0);
      expect((await progressData(other, { view: 'up-next' })).items.map((i) => i.id)).toEqual([
        movie1,
      ]);
      expect((await profileProgress(other, 'watched')).items.some((i) => i.id === showId)).toBe(
        false
      );
      const views = await mediaViewsForIds(other, [showId, collection]);
      expect(views.every((i) => !i.watched && i.rewatchStartedAt)).toBe(true);
      expect(views.find((i) => i.id === showId)?.completedEpisodes).toBe(0);
      const completed = await track(other, { mediaId: ep1, action: 'watch', acknowledged: true });
      expect(completed.state.playCount).toBe(2);
      expect(completed.changed).toBe(true);
      expect(
        (await track(other, { mediaId: ep1, action: 'watch', acknowledged: true })).changed
      ).toBe(false);
      expect((await progressData(other, { view: 'up-next' })).items.map((i) => i.id)).toContain(
        season2
      );
      await track(other, {
        mediaId: movie1,
        action: 'watch',
        acknowledged: true,
        sequence: (await progressData(other, { view: 'up-next' })).items.find(
          (item) => item.id === movie1
        )!.sequence,
      });
      expect((await progressData(other, { view: 'up-next' })).items.map((i) => i.id)).toContain(
        movie2
      );
      const repeatEvents = await getDb()
        .select()
        .from(trackingEvents)
        .where(eq(trackingEvents.userId, other));
      expect(repeatEvents.filter((e) => e.rewatch)).toHaveLength(2);
      expect((await mediaViewsForIds(owner, [showId]))[0].rewatchStartedAt).toBeNull();
      for (const mediaId of [showId, collection])
        await setRewatch(other, { mediaId, startedAt: null });
      expect(
        (await mediaViewsForIds(other, [showId, collection])).every(
          (i) => i.watched && !i.rewatchStartedAt
        )
      ).toBe(true);
      expect(
        (await getDb().select().from(trackingEvents).where(eq(trackingEvents.userId, other))).length
      ).toBe(repeatEvents.length);
      await expect(
        setRewatch(other, { mediaId: showId, startedAt: '2999-01-01T00:00:00.000Z' })
      ).rejects.toThrow();
      await setRewatch(other, { mediaId: movie1, startedAt: new Date().toISOString() });
      expect(
        (await progressData(other, { view: 'watching' })).items.map((item) => item.id)
      ).toContain(movie1);
      await setRewatch(other, { mediaId: movie1, startedAt: null });
    } finally {
      await getDb().delete(media).where(inArray(media.id, fixtures));
    }
  }
);

run('shared profile details do not serialize private favourite ordering or pins', async () => {
  const db = getDb();
  const [saved] = await db.select({ settings: users.settings }).from(users).where(eq(users.id, owner));
  const profile = { displayName: 'Shared name', favouriteOrder: [ids[0]], pinnedFavourites: [ids[0]] };
  try {
    await db.update(users).set({ settings: { ...saved.settings, profile, social: { audience: 'public', sections: { favourites: 'private' } } } }).where(eq(users.id, owner));
    for (const viewer of [other, null]) {
      const result = await profileData(owner, {}, new Date(), viewer);
      expect(result.profile.displayName).toBe('Shared name');
      expect(result.profile.favouriteOrder).toBeUndefined();
      expect(result.profile.pinnedFavourites).toBeUndefined();
      expect(JSON.stringify(result.profile)).not.toContain(ids[0]);
    }
    expect((await profileData(owner)).profile.favouriteOrder).toEqual([ids[0]]);
    await db.update(users).set({ settings: { ...saved.settings, profile, social: { audience: 'public' } } }).where(eq(users.id, owner));
    expect((await profileData(owner, {}, new Date(), other)).profile.pinnedFavourites).toEqual([ids[0]]);
  } finally { await db.update(users).set({ settings: saved.settings }).where(eq(users.id, owner)); }
});

run('last activity is the default background and respects viewer activity privacy',async()=>{
 const db=getDb(),[saved]=await db.select().from(users).where(eq(users.id,owner));
 const eventId=crypto.randomUUID();
 try{
  await db.update(users).set({settings:{profile:{},social:{audience:'public',sections:{activity:'private'}}}}).where(eq(users.id,owner));
  await getSql()`insert into social_activity(id,user_id,work_id,event_kind,section,source,source_key,occurred_at) values(${eventId},${owner},${ids[0]},'watch','activity','coast',${'background:'+eventId},now())`;
  const own=await profileData(owner);
  expect(own.profile.backgroundMode).toBe('activity');expect(own.background?.id).toBe(ids[0]);
  expect((await profileBackground(owner,owner,own.profile))?.id).toBe(own.background?.id);
  expect((await profileData(owner,{},new Date(),other)).background).toBeNull();
  expect(await profileBackground(owner,other,own.profile)).toBeNull();
  expect((await profileData(owner,{},new Date(),null)).background).toBeNull();
  await updateProfile(owner,{action:'background',mediaId:ids[1]});
  const fixed=await profileData(owner);
  expect(fixed.background?.id).toBe(ids[1]);
  expect((await profileBackground(owner,owner,fixed.profile))?.id).toBe(fixed.background?.id);
  const edit = { action: 'edit', displayName: 'Space fan', bio: 'Quiet films.', avatar: null };
  expect(await updateProfile(owner, { ...edit, background: { mediaId: ids[1], position: { x: 24, y: 68 } } }))
    .toMatchObject({ displayName: edit.displayName, backgroundPositionX: 24, backgroundPosition: 68 });
  await updateProfile(owner, { ...edit, background: { mediaId: ids[1], position: null } });
  expect((await profileData(owner)).profile.backgroundMode).toBe('activity');
  expect((await profileData(owner)).background?.id).toBe(ids[0]);
  await expect(updateProfile(owner, { ...edit, displayName: 'Stale edit', background: { mediaId: ids[1], position: { x: 80, y: 40 } } }))
    .rejects.toThrow('The profile background changed.');
  expect((await profileData(owner)).profile.displayName).toBe(edit.displayName);
 }finally{await getSql()`delete from social_activity where id=${eventId}`;await db.update(users).set({settings:saved.settings}).where(eq(users.id,owner));}
});

run('reading activity backgrounds use the latest enabled, visible book or comic', async () => {
  const db = getDb(), config = await getConfig();
  const [saved] = await db.select().from(users).where(eq(users.id, owner));
  const readingIds: string[] = [];
  const now = new Date('2030-01-03T00:00:00Z');
  const configure = (patch: Record<string, boolean>) => getSql()`update system_settings set value=value||${patch}::jsonb where key='coast'`;
  try {
    await getSql()`insert into system_settings(key,value) values('coast',${{ ...config, experimentalBooks: true, experimentalComics: true }}::jsonb) on conflict(key) do update set value=excluded.value`;
    await db.update(users).set({ settings: { profile: { backgroundMode: 'activity' }, social: { audience: 'public', sections: { activity: 'public', progress: 'public' } } } }).where(eq(users.id, owner));
    const book = await importReading({ provider: 'openlibrary', externalId: 'OL978001001W', kind: 'book', title: 'Reading background book', sourceUrl: 'https://openlibrary.org/works/OL978001001W', coverUrl: 'https://covers.openlibrary.org/b/id/978001001-L.jpg', authors: [], subjects: [] });
    readingIds.push(book.id);
    await updateReading(owner, book.id, { state: 'reading' });
    await getSql()`update social_activity set occurred_at='2030-01-01T00:00:00Z' where user_id=${owner} and work_id=${book.id}`;
    expect((await profileData(owner, {}, now)).background).toMatchObject({ id: book.id, poster: 'https://covers.openlibrary.org/b/id/978001001-L.jpg' });
    const comic = await importReading({ provider: 'comic-vine', externalId: '4000-978001001', kind: 'comic', title: 'Reading background comic', sourceUrl: 'https://comicvine.gamespot.com/issue/4000-978001001/', coverUrl: 'https://comicvine.gamespot.com/fixture.jpg', authors: [], subjects: [] });
    readingIds.push(comic.id);
    await updateReading(owner, comic.id, { state: 'completed' });
    await getSql()`update social_activity set occurred_at='2030-01-02T00:00:00Z' where user_id=${owner} and work_id=${comic.id}`;
    expect((await profileData(owner, {}, now, other)).background?.id).toBe(comic.id);
    expect((await profileData(owner, {}, now, null)).background?.id).toBe(comic.id);
    await configure({ experimentalComics: false });
    expect((await profileData(owner, {}, now, other)).background?.id).toBe(book.id);
    await configure({ experimentalComics: true });
    await db.update(users).set({ settings: { profile: { backgroundMode: 'activity' }, social: { audience: 'public', sections: { activity: 'public', progress: 'private' } } } }).where(eq(users.id, owner));
    expect(readingIds).not.toContain((await profileData(owner, {}, now, other)).background?.id);
    expect((await profileData(owner, {}, now)).background?.id).toBe(comic.id);
    await db.update(users).set({ settings: { profile: { backgroundMode: 'activity' }, social: { audience: 'public', categories: { comic: 'private' }, sections: { activity: 'public' } } } }).where(eq(users.id, owner));
    expect((await profileData(owner, {}, now, other)).background?.id).toBe(book.id);
    expect((await profileData(owner, {}, now)).background?.id).toBe(comic.id);
    await configure({ experimentalBooks: false, experimentalComics: false });
    expect(readingIds).not.toContain((await profileData(owner, {}, now)).background?.id);
  } finally {
    await db.delete(works).where(inArray(works.id, readingIds));
    await db.update(users).set({ settings: saved.settings }).where(eq(users.id, owner));
    await getSql()`update system_settings set value=${config}::jsonb where key='coast'`;
  }
});
