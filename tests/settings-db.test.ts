import { beforeAll, afterAll, describe, expect, test } from 'bun:test';
import { migrate } from 'drizzle-orm/bun-sql/migrator';
import { getDb, getSql, closeDb } from '../src/lib/server/db';
import {
  createFirstAdmin,
  createUser,
  updateUserSettings,
  resetUserSettings,
  undoSettingsReset,
  updateMemberFeatures,
  type SessionUser,
} from '../src/lib/server/auth';
import { defaultConfig, getConfig, parseConfig } from '../src/lib/server/config';
import { updateConfig } from '../src/lib/application/configuration.server';
import { diagnosticStore } from '../src/lib/server/diagnostics';

import { eq, sql } from 'drizzle-orm';
import { ingestMetadata } from '../src/lib/catalogue/service.server';
import { effectiveReleaseDate, snapshotRank } from '../src/lib/catalogue/metadata/release-date.server';
import { mediaViewsForIds, screenWorkSummaries } from '../src/lib/server/queries/media';
import { media, mediaRequests, metadataSnapshots, providerInstances, traktCatalogueIssues, works } from '../src/lib/server/db/schema';
import { GET as openSettings } from '../src/routes/(classic)/settings/[[section]]/+server';
import { GET as loadSidebar } from '../src/routes/api/v1/settings/sidebar/+server';
import { listHomeProfiles, saveHomeProfile } from '../src/lib/server/auth/home-profiles.server';
import { loadSettingsData } from '../src/lib/settings/data.server';
import { defaultSeasonalPreferences, mixForPreset } from '../src/lib/seasonal/preferences';

const target = process.env.TEST_DATABASE_URL;
test('shared artwork caches default on and preserve each saved administrator choice', () => {
  expect(parseConfig({})).toMatchObject({cacheTmdbArtwork:true,cacheServerArtwork:true});
  expect(parseConfig({cacheServerArtwork:false})).toMatchObject({cacheTmdbArtwork:true,cacheServerArtwork:false});
  expect(parseConfig({cacheTmdbArtwork:false})).toMatchObject({cacheTmdbArtwork:false,cacheServerArtwork:true});
});
const enabled = !!target && new URL(target).pathname.startsWith('/coast_settings_test');
describe.skipIf(!enabled)('settings persistence', () => {
  let admin: SessionUser;
  let member: SessionUser;
  beforeAll(async () => {
    process.env.DATABASE_URL = target;
    await closeDb();
    await migrate(getDb(), { migrationsFolder: 'drizzle' });
    await getSql()`TRUNCATE TABLE users, system_settings RESTART IDENTITY CASCADE`;
    admin = (
      await createFirstAdmin({
        username: 'settings-admin',
        password: 'Settings-test-passphrase!',
      })
    ).user;
    member = await createUser(admin, {
      username: 'settings-member',
      password: 'Settings-member-passphrase!',
    });
  });
  afterAll(closeDb);

  test('seasonal choices persist per profile and participate in preference reset and undo', async () => {
    const custom = { ...defaultSeasonalPreferences(), mode: 'custom' as const, mix: { ...mixForPreset('winter'), behindSidebar: false } };
    const stored = async (id: string) => (await getSql()`select settings->'seasonalEffects' as effects from users where id=${id}`)[0].effects;
    await updateUserSettings(member, { seasonalEffects: custom });
    expect(await stored(member.id)).toEqual(custom);
    expect(await stored(admin.id)).toBeNull();
    await expect(updateUserSettings(member, { seasonalEffects: { ...custom, mode: 'unknown' } })).rejects.toThrow();
    const reset = await resetUserSettings(member);
    expect(await stored(member.id)).toBeNull();
    await undoSettingsReset(member, reset.preferences);
    expect(await stored(member.id)).toEqual(custom);
    await resetUserSettings(member);
  });

  test('Settings opens by default while administrator and Library-only boundaries still apply', async () => {
    const request = (user: SessionUser | null, target: string) => loadSidebar({locals:{user},url:new URL(
      `https://coast.fixture/api/v1/settings/sidebar?${new URLSearchParams({target})}`),
    } as Parameters<typeof loadSidebar>[0]);
    expect((await request(null,'/settings/appearance')).status).toBe(401);
    expect((await request(member,'/settings/appearance')).status).toBe(200);
    expect((await request(member,'/settings/integrations')).status).toBe(403);
    expect((await request(member,'https://example.invalid/settings/appearance')).status).toBe(404);
    expect((await request(admin,'/home-profiles?manage=1')).status).toBe(404);
    const managed = {...member,access:{...member.access,libraryOnly:true}};
    expect((await request(managed,'/settings/connections')).status).toBe(403);
    expect((await request(managed,'/settings/playback')).status).toBe(200);
    expect((await request(managed,'/settings/seasonal-effects')).status).toBe(200);
    expect((await request(member,'/settings/ui-reference')).status).toBe(403);
    expect((await request(admin,'/settings/ui-reference')).status).toBe(200);
    expect((await request(managed,'/settings/playback-invitations')).status).toBe(403);
    const response = await request(managed,'/settings/appearance');
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(await response.json()).toMatchObject({section:'appearance',config:null});
    const direct = async (user: SessionUser, target: string) => openSettings({
      locals:{user},url:new URL(target,'https://coast.fixture'),
    } as Parameters<typeof openSettings>[0]);
    await expect(direct(admin,'/settings/admin?view=announcements')).rejects.toMatchObject({
      status:303,location:'/for-you?detail=%2Fsettings%2Fadmin%3Fview%3Dannouncements',
    });
    await expect(direct(managed,'/settings/appearance')).rejects.toMatchObject({
      status:303,location:'/library?detail=%2Fsettings%2Fappearance',
    });
    await expect(direct(member,'/settings/integrations')).rejects.toMatchObject({status:403});
    await expect(direct(admin,'/settings/users')).rejects.toMatchObject({status:404});
    await expect(direct(admin,'/settings/unknown')).rejects.toMatchObject({status:404});
  });

  test('home profiles require an enabled experiment and stay scoped to their owner', async () => {
    const owner = await createUser(admin, { username: 'home-owner', password: 'Home-test-passphrase!' });
    const other = await createUser(admin, { username: 'other-home', password: 'Home-test-passphrase!' });
    try {
      await expect(listHomeProfiles(null)).rejects.toMatchObject({ status: 401 });
      await expect(listHomeProfiles(owner)).rejects.toMatchObject({ code: 'feature_disabled' });
      await updateMemberFeatures(admin, owner.id, { permissions: { homeProfiles: true } });
      await expect(saveHomeProfile(owner, { name: 'Riley' })).rejects.toMatchObject({ code: 'feature_disabled' });
      await updateUserSettings(owner, { features: { homeProfiles: true } });
      await updateMemberFeatures(admin, other.id, { permissions: { homeProfiles: true }, preferences: { homeProfiles: true } });

      await expect(saveHomeProfile(owner, { name: '   ' })).rejects.toMatchObject({ status: 400 });
      const profile = await saveHomeProfile(owner, { name: ' Riley ' });
      expect(await listHomeProfiles(owner)).toEqual([{ id: profile.id, name: 'Riley' }]);
      expect(await listHomeProfiles(other)).toEqual([]);
      await expect(saveHomeProfile(other, { id: profile.id, name: 'Wrong home' })).rejects.toMatchObject({ status: 404 });
      await saveHomeProfile(owner, { id: profile.id, name: 'Riley Coast' });

      await updateMemberFeatures(admin, owner.id, { permissions: { homeProfiles: false } });
      await expect(saveHomeProfile(owner, { id: profile.id, name: 'Should stay hidden' })).rejects.toMatchObject({ code: 'feature_disabled' });
      await updateMemberFeatures(admin, owner.id, { permissions: { homeProfiles: true }, preferences: { homeProfiles: true } });
      expect(await listHomeProfiles(owner)).toEqual([{ id: profile.id, name: 'Riley Coast' }]);
    } finally {
      await getSql()`DELETE FROM users WHERE id IN (${owner.id}, ${other.id})`;
    }
  });

  test('Admin Overview projects provider health and counts only the Requests page window', async () => {
    const db = getDb();
    const [destination, jellyfin] = await db.insert(providerInstances).values([
      { provider: 'seerr', name: 'Requests fixture', baseUrl: 'https://requests.fixture.invalid' },
      { provider: 'jellyfin', name: 'Library fixture', baseUrl: 'https://library.fixture.invalid', enabled: false },
    ]).returning();
    const [title] = await db.insert(media).values({ kind: 'movie', title: 'Requests fixture' }).returning();
    try {
      await db.insert(mediaRequests).values(Array.from({ length: 31 }, (_, index) => ({
        userId: member.id,
        instanceId: destination.id,
        mediaId: title.id,
        state: index === 0 || index === 30 ? 'pending' as const : 'approved' as const,
        createdAt: new Date(Date.UTC(2025, 0, 1 + index)),
      })));
      const overview = await loadSettingsData(admin, 'admin', new URL('https://coast.fixture/settings/admin'));
      const details = await loadSettingsData(admin, 'admin', new URL('https://coast.fixture/settings/admin?view=requests'));
      expect(details.requests).toHaveLength(30);
      expect(details.requests.filter(({ request }) => request.state === 'pending')).toHaveLength(1);
      expect(overview.pendingRequests).toBe(1);
      expect(overview.requests).toEqual([]);
      expect(overview.providers).toEqual([]);
      expect(overview.providerHealth).toEqual(expect.arrayContaining([
        { id: destination.id, name: destination.name, configured: false },
        { id: jellyfin.id, name: jellyfin.name, configured: true },
      ]));
    } finally {
      await db.delete(media).where(eq(media.id, title.id));
      await db.delete(providerInstances).where(eq(providerInstances.id, destination.id));
      await db.delete(providerInstances).where(eq(providerInstances.id, jellyfin.id));
    }
  });

  test('editing notifications and profile visibility saves each part of social settings independently', async () => {
    const account = await createUser(admin, { username: 'settings-social', password: 'Settings-social-passphrase!' });
    try {
      await updateUserSettings(account, { social: { audience: 'private', sections: { ratings: 'friends' }, notifications: { reaction: false } } });
      await updateUserSettings(account, { socialNotifications: { recommendation: false } });
      await updateUserSettings(account, { social: { audience: 'friends', sections: { ratings: 'private' } } });
      const [current] = await getSql()`select settings->'social' as social from users where id=${account.id}`;
      expect(current.social).toMatchObject({
        audience: 'friends', sections: { ratings: 'private' }, notifications: { reaction: false, recommendation: false },
      });
    } finally {
      await getSql()`delete from users where id=${account.id}`;
    }
  });

  test('only administrators can load Trakt catalogue flags', async () => {
    const db = getDb();
    const [source] = await db.insert(providerInstances).values({ provider: 'trakt', name: 'Review fixture',
      baseUrl: 'https://trakt-review.fixture.invalid' }).returning();
    await db.insert(traktCatalogueIssues).values({ instanceId: source.id, externalId: '42', title: 'Unmapped season',
      kind: 'season', seasonNumber: 1, reason: 'missing-tmdb-item' });
    const loadReview = async (user: SessionUser) => {
      const target='/settings/integrations?view=unmatched-trakt';
      const response=await loadSidebar({
        locals:{user},url:new URL(`https://coast.fixture/api/v1/settings/sidebar?${new URLSearchParams({target})}`),
      } as Parameters<typeof loadSidebar>[0]);
      if (!response.ok) throw {status:response.status};
      return response.json();
    };
    await expect(loadReview(member)).rejects.toMatchObject({ status: 403 });
    expect(await loadReview(admin)).toMatchObject({ unmatchedCatalogue: { provider: 'trakt', items: [
      { server: source.name, item: { title: 'Unmapped season', reason: 'missing-tmdb-item' } },
    ] } });
    await db.delete(providerInstances).where(eq(providerInstances.id, source.id));
  });

  test('saving a section preserves unrelated preferences, inherited defaults and profile data', async () => {
    await updateUserSettings(member, {
      syncConflictWinner: 'coast',
      region: 'US',
    });
    await getSql()`UPDATE users SET settings = settings || '{"profile":{"bio":"Kept"}}'::jsonb WHERE id = ${member.id}`;
    await updateUserSettings(member, { fullWidth: false, liquidGlass: false });
    await updateUserSettings(member, { subtitleLanguages: ['fr', 'en'] });
    const [row] = await getSql()`SELECT settings FROM users WHERE id = ${member.id}`;
    expect(row.settings).toEqual({
      syncConflictWinner: 'coast',
      region: 'US',
      fullWidth: false,
      liquidGlass: false,
      subtitleLanguages: ['fr', 'en'],
      profile: { bio: 'Kept' },
    });
    await expect(
      updateUserSettings(member, { syncConflictWinner: crypto.randomUUID() })
    ).rejects.toThrow('connected accounts');
    await expect(updateUserSettings(member, { region: 'invalid' })).rejects.toThrow();
    await expect(updateUserSettings(member, { liquidGlass: 'off' })).rejects.toThrow();
    expect(
      (await getSql()`SELECT settings FROM users WHERE id = ${member.id}`)[0].settings
    ).toEqual(row.settings);
  });

  test('concurrent policy and logging patches preserve both updates and apply logging immediately', async () => {
    await Promise.all([
      updateConfig(admin, { experimentalMusic:true,experimentalGaming:true,experimentalParties:true, maxBitrateMbps: 42 }),
      updateConfig(admin, { diagnosticLevel: 'debug', diagnosticMaxSizeMiB: 64, diagnosticMaxAgeDays: 30 }),
    ]);
    expect(await getConfig()).toEqual({
      ...defaultConfig,
      experimentalMusic:true,experimentalGaming:true,experimentalParties:true,
      maxBitrateMbps: 42,
      diagnosticLevel: 'debug', diagnosticMaxSizeMiB: 64, diagnosticMaxAgeDays: 30,
    });
    expect(diagnosticStore.level).toBe('debug');
    expect(diagnosticStore.retention).toEqual({maxSizeMiB:64,maxAgeDays:30});
    const audit = await getSql()`SELECT previous_level, next_level FROM diagnostic_setting_audit`;
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({
      previous_level: 'info',
      next_level: 'debug',
    });
    await updateConfig(admin, { notificationLevel: 'silent' });
    expect(
      (await getSql()`SELECT count(*)::int AS count FROM diagnostic_setting_audit`)[0].count
    ).toBe(1);
  });
  test('metadata priorities are admin-only and agree across card, summary and SQL readers', async () => {
    const original = await getConfig();
    const sources = {
      details: ['trakt','tmdb','jellyfin'], artwork: ['tmdb','jellyfin','trakt'], release: ['jellyfin','tmdb','trakt'],
    } satisfies import('../src/lib/catalogue/metadata/resolve').MetadataSource;
    await expect(updateConfig(member,{metadataSource:sources})).rejects.toThrow('Administrator');
    await expect(updateConfig(admin,{metadataSource:{...sources,release:['tmdb','tmdb','trakt']}})).rejects.toThrow();
    const base = {kind:'movie' as const,provider:'tmdb' as const,externalId:'9871251',title:'Global title',
      releaseDate:'2000-07-01',genres:['Drama'],posterPath:'https://image.tmdb.org/t/p/w780/fixture.jpg',
      facts:{status:'Released',networks:[{id:'10',name:'Network'}]}};
    const item = await ingestMetadata(base,{complete:true});
    try {
      await ingestMetadata({...base,facts:{originalLanguage:'en'}});
      const [saved] = await getDb().select({raw:metadataSnapshots.raw}).from(metadataSnapshots)
        .where(eq(metadataSnapshots.mediaId,item.id));
      expect(saved.raw.facts).toMatchObject({status:'Released',networks:[{id:'10',name:'Network'}],originalLanguage:'en'});
      await ingestMetadata({kind:'movie',provider:'trakt',externalId:'55120',title:'Trakt title',
        genres:['Comedy'],releaseDate:'2000-08-01'},{mediaId:item.id});
      await ingestMetadata({kind:'movie',provider:'jellyfin',externalId:'local-test',title:'Local title',
        genres:['Local genre'],releaseDate:'2000-06-01'},{mediaId:item.id});
      await updateConfig(admin,{metadataSource:sources});
      const config = await getConfig();
      expect(config.metadataSource).toEqual(sources);
      const [card] = await mediaViewsForIds(admin.id,[item.id]);
      const [summary] = await screenWorkSummaries(admin.id,[item.id]);
      const sharedPoster='/api/v1/artwork/tmdb/w780/fixture.jpg';
      expect(card).toMatchObject({title:base.title,releaseDate:'2000-06-01',genres:['Comedy'],poster:sharedPoster});
      expect(summary).toMatchObject({title:card.title,year:card.year});
      const [resolved] = await getDb().execute<{date:string;provider:string}>(sql`select
        ${effectiveReleaseDate(sql`${item.id}::uuid`,config.metadataSource)}::text as date,
        (select s.provider from metadata_snapshots s where s.media_id=${item.id} and s.genres is not null
          order by ${snapshotRank(config.metadataSource,'details',sql`s.provider`)},s.updated_at desc,s.id limit 1) as provider`);
      expect(resolved).toMatchObject({date:card.releaseDate,provider:'trakt'});
      await updateConfig(admin,{metadataSource:{...sources,details:'tmdb-only'}});
      expect((await mediaViewsForIds(admin.id,[item.id]))[0]).toMatchObject({
        title:base.title,genres:base.genres,releaseDate:'2000-06-01',poster:sharedPoster,
      });
      await updateConfig(admin,{metadataSource:sources});
      await ingestMetadata({kind:'movie',provider:'trakt',externalId:'55120',title:'Sparse update'},{mediaId:item.id,complete:true});
      expect((await mediaViewsForIds(admin.id,[item.id]))[0].genres).toEqual(['Comedy']);
      await ingestMetadata({kind:'movie',provider:'trakt',externalId:'55120',title:'Explicit empty genres',genres:[]},{mediaId:item.id});
      expect((await mediaViewsForIds(admin.id,[item.id]))[0].genres).toEqual([]);
    } finally {
      await updateConfig(admin,{metadataSource:original.metadataSource});
      await getDb().delete(works).where(eq(works.id,item.id));
    }
  });

  test('the selected action persists as a validated partial preference',async()=>{
    await updateUserSettings(member,{action:'listen'});
    expect((await getSql()`select settings from users where id=${member.id}`)[0].settings.action).toBe('listen');
    await expect(updateUserSettings(member,{action:'all'})).rejects.toThrow();
    expect((await getSql()`select settings from users where id=${member.id}`)[0].settings.profile).toEqual({bio:'Kept'});
  });

  test('odd reading page sanitization persists a false preference and rejects non-booleans', async () => {
    await updateUserSettings(member, { sanitizeOddReadingPages: false });
    expect((await getSql()`select settings from users where id=${member.id}`)[0].settings.sanitizeOddReadingPages).toBe(false);
    await expect(updateUserSettings(member, { sanitizeOddReadingPages: 'off' })).rejects.toThrow();
    await updateUserSettings(member, { sanitizeOddReadingPages: true });
    expect((await getSql()`select settings from users where id=${member.id}`)[0].settings.sanitizeOddReadingPages).toBe(true);
  });

  test('invalid and non-admin patches leave system policies untouched', async () => {
    const previous = await getConfig();
    await expect(updateConfig(member, { experimentalMusic:false,experimentalGaming:false,experimentalParties:false })).rejects.toThrow(
      'Administrator'
    );
    await expect(updateConfig(admin, { allowedProviderPorts: [0] })).rejects.toThrow();
    expect(await getConfig()).toEqual(previous);
  });

  test('autoplay preferences persist per profile, validate their range and support reset/undo',async()=>{
    const db=getSql(),[before]=await db`select settings from users where id=${member.id}`;
    const [other]=await db`select settings from users where id=${admin.id}`;
    try{
      await updateUserSettings(member,{autoplayNext:false,autoplayCountdownSeconds:27});
      expect((await db`select settings from users where id=${member.id}`)[0].settings).toMatchObject({autoplayNext:false,autoplayCountdownSeconds:27});
      await updateUserSettings(member,{autoplayNext:true});
      expect((await db`select settings from users where id=${member.id}`)[0].settings.autoplayCountdownSeconds).toBe(27);
      for(const value of [0,-1,121,1.5,'15'])await expect(updateUserSettings(member,{autoplayCountdownSeconds:value})).rejects.toThrow();
      await expect(updateUserSettings(member,{autoplayNext:'on'})).rejects.toThrow();
      const reset=await resetUserSettings(member);
      const [cleared]=await db`select settings from users where id=${member.id}`;
      expect(cleared.settings.autoplayNext).toBeUndefined();expect(cleared.settings.autoplayCountdownSeconds).toBeUndefined();
      await undoSettingsReset(member,reset.preferences);
      expect((await db`select settings from users where id=${member.id}`)[0].settings).toMatchObject({autoplayNext:true,autoplayCountdownSeconds:27});
      expect((await db`select settings from users where id=${admin.id}`)[0].settings).toEqual(other.settings);
    }finally{await db`update users set settings=${before.settings}::jsonb where id=${member.id}`;}
  });

  test('public-profile-only access persists independently of registration and other policies', async () => {
    const previous = await getConfig();
    await updateConfig(admin, { siteAccess: 'public-profiles' });
    expect(await getConfig()).toEqual({ ...previous, siteAccess: 'public-profiles' });
    await expect(updateConfig(member, { siteAccess: 'public-read-only' })).rejects.toThrow('Administrator');
    expect((await getConfig()).siteAccess).toBe('public-profiles');
    await updateConfig(admin, { siteAccess: previous.siteAccess });
  });

  test('restoring preferences keeps the profile and resumes inheritance from current system defaults', async () => {
    await updateConfig(admin, {
      subtitleLanguages: ['de'],
      subtitleDefault: 'always',
    });
    const retained={profile:{bio:'Kept'},personalBitrateMbps:3,sharedBitrateMbps:6,allowPlaybackSharing:false,shareDemand:false,social:{audience:'private'}};
    await getSql()`update users set settings=settings||${retained}::jsonb where id=${member.id}`;
    await resetUserSettings(member);
    const [row] = await getSql()`SELECT settings FROM users WHERE id = ${member.id}`;
    expect(row.settings).toEqual(retained);
    expect(row.settings.liquidGlass ?? true).toBe(true);
    expect(row.settings.subtitleLanguages ?? (await getConfig()).subtitleLanguages).toEqual(['de']);
    expect((await getSql()`SELECT count(*)::int AS count FROM users`)[0].count).toBe(2);
  });
});
