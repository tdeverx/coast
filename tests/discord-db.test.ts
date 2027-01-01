import { afterAll, beforeAll, beforeEach, expect, spyOn, test } from 'bun:test';
import type { Cookies } from '@sveltejs/kit';
import { closeDb, getSql } from '../src/lib/server/db';
import { authenticateSession, createFirstAdmin, hashPassword, hashToken, updateMemberFeatures, type SessionUser } from '../src/lib/server/auth';
import { landDiscord } from '../src/lib/server/auth/discord.server';
import { saveHomeProfile } from '../src/lib/server/auth/home-profiles.server';
import { handleSignIn } from '../src/lib/server/auth/sign-in.server';
import { arriving } from '../src/lib/server/auth/arrival.server';
import { handleProviders } from '../src/lib/server/api/providers.server';
import { deleteInstance, disconnectProvider, setInstanceEnabled } from '../src/lib/application/provider-sources.server';
import { configureInstance, listProviders } from '../src/lib/providers/instances.server';
import { discordRound, forgetButtons } from '../src/lib/providers/discord/status.server';
import { forgetPictures } from '../src/lib/providers/discord/picture.server';
import * as tmdbs from '../src/lib/providers/tmdb/connection.server';
import { TmdbAdapter } from '../src/lib/providers/tmdb/adapter.server';
import sharp from 'sharp';
import * as transport from '../src/lib/server/security/provider-fetch';

const on = process.env.COAST_DB_TEST === '1', run = on ? test : test.skip, origin = 'https://coast.example', password = 'A long password!', app = { clientId: '100000000000000001', clientSecret: 'a-made-up-secret' };

/** A pretend Discord. `who` is signed in there. */
const discord = { who: { id: '200000000000000001', username: 'sam' }, calls: [] as { path: string; body: any; auth: string }[], asked: '', scope: 'identify sdk.social_layer_presence', buttons: true, stale: new Set<string>(), gone: false, down: false, n: 0, pictures: 'takes' as 'takes' | 'refuses' | 'hides', during: undefined as undefined | (() => Promise<void>) };
const said = (path: string) => discord.calls.filter((call) => call.path === path);
async function answer(path: string, init: RequestInit = {}): Promise<Response> {
  if (path.startsWith('/t/p/')) return new Response(new Uint8Array(await tmdb(path)), { headers: { 'content-type': 'image/png' } });
  const headers = new Headers(init.headers), auth = headers.get('authorization') ?? '', form = headers.get('content-type')?.includes('urlencoded'), sent = init.body instanceof FormData ? init.body : undefined, text = sent ? '' : String(init.body ?? ''), body = form ? Object.fromEntries(new URLSearchParams(text)) : text ? JSON.parse(text) : sent;
  discord.calls.push({ path: path.replace('/api/v10', ''), body, auth });
  const says = (value: unknown, status = 200) => Response.json(value, { status }), token = auth.replace('Bearer ', '');
  if (discord.down) return says({}, 500);
  switch (path.replace('/api/v10', '')) {
    case '/oauth2/token': {
      if (atob(auth.slice(6)) !== `${app.clientId}:${app.clientSecret}`) return says({ error: 'invalid_client' }, 401);
      if (body.grant_type === 'client_credentials') return says({ access_token: 'x' });
      if (discord.gone || body.code === 'used') return says({ error: 'invalid_grant' }, 400);
      return says({ access_token: `access-${++discord.n}`, refresh_token: `refresh-${discord.n}`, expires_in: 604800, scope: discord.scope });
    }
    // As in its docs: only with this permission.
    case '/users/@me': return discord.asked.split(' ').includes('identify') ? says(discord.who) : says({ message: '401: Unauthorized' }, 401);
    case `/applications/${app.clientId}/attachment`: return discord.pictures === 'refuses' ? says({}, 403) : says({ attachment: { url: `https://cdn.discordapp.com/ephemeral-attachments/1/${++discord.n}/picture.jpg?ex=${Math.floor(Date.now() / 1000 + 86400).toString(16)}&is=1&hm=1` } });
    case '/users/@me/headless-sessions': {
      if (discord.pictures === 'hides' && body.activities[0].assets?.large_image.includes('discordapp')) return says({}, 400);
      if (discord.stale.has(token)) return says({}, 401);
      if (!discord.buttons && body.activities[0].buttons) return says({}, 400);
      await discord.during?.();
      return says({ token: `status-${++discord.n}` });
    }
    default: return new Response(null, { status: 204 });
  }
}

/** Art that is all one colour, and a logo that is a bar: white, black, or black and full of light. */
let pictured: string[] = [];
const tmdb = (path: string) => (pictured.push(path), path.includes('logo'))
  ? sharp({ create: { width: 500, height: 100, channels: 4, background: path.includes('dark') || path.includes('lost') ? '#000' : '#fff' } })
    .composite(path.includes('lost') ? [] : [{ input: Buffer.from('<svg width="500" height="50"><rect width="100%" height="100%"/></svg>'), top: 25, left: 0, blend: 'dest-out' }]).png().toBuffer()
  : sharp({ create: { width: 600, height: 600, channels: 3, background: '#4080c0' } }).png().toBuffer();

let addresses = 0;
class Browser {
  jar = new Map<string, string>();
  address = `10.2.${++addresses}.1`;
  async event(path: string, method = 'GET', body?: object) {
    const url = new URL(path, origin), session = await authenticateSession(this.jar.get('coast_session'));
    const cookies = { get: (name: string) => this.jar.get(name), set: (name: string, value: string) => { this.jar.set(name, value); }, delete: (name: string) => { this.jar.delete(name); } } as unknown as Cookies;
    return { cookies, url, getClientAddress: () => this.address, request: new Request(url, { method, headers: { 'content-type': 'application/json' }, ...body && { body: JSON.stringify(body) } }),
      locals: { user: session?.user ?? null, home: session && { profileId: null, choosing: false, ownerVerified: true, ownerId: session.user.id, sessionId: session.sessionId, ...session.home } } } as never;
  }
  async ask(at: string, body: object): Promise<any> { return (await handleSignIn(await this.event(`/api/v1/sign-in/${at}`, 'POST', body), at.split('/'))).json(); }
  async send(path: string, body: object): Promise<any> {
    const event = await this.event(`/api/v1/${path}`, 'POST', body) as { locals: { user: SessionUser } };
    return (await handleProviders({ ...event, user: event.locals.user, uid: event.locals.user.id, subjectId: event.locals.user.id, path: path.split('/'), method: 'POST', body } as never))!.json();
  }
  async page(search = '') { return arriving(await this.event(`/login${search}`), 'login'); }
  /** Says yes at Discord and comes back. */
  async back(url: string, more: Record<string, string> = { code: 'good' }) { discord.asked = new URL(url).searchParams.get('scope')!; return landDiscord(await this.event(`/connections/discord/callback?${new URLSearchParams({ state: new URL(url).searchParams.get('state')!, ...more })}`)); }
  async prove() { await getSql()`update sessions set proved_at = now(), proved_by = user_id where token_hash = ${await hashToken(this.jar.get('coast_session')!)}`; }
}
const signedIn = async (username: string) => { const at = new Browser(); await at.ask('password', { username, password }); return at; };
const connection = async (user: string) => (await getSql()`select * from provider_connections where user_id = ${user} and instance_id = ${instance}`)[0] as any;
const link = async (at: Browser) => at.back((await at.send('providers/discord/start', { instanceId: instance })).url);

let admin: SessionUser, sam: string, kim: string, instance: string, jellyfin: string;
const movie = crypto.randomUUID();
const watches = async (user: string, more: { state?: string; at?: number } = {}) => {
  const sql = getSql(), [c] = await sql`select id from provider_connections where instance_id = ${jellyfin} and user_id = ${user}`, [item] = await sql`select id from provider_items where instance_id = ${jellyfin} limit 1`;
  await sql`delete from playback_sessions where user_id = ${user}`;
  await sql`insert into playback_sessions(user_id, media_id, connection_id, provider_item_id, source_id, delivery, stream_path, position_seconds, duration_seconds, state, expires_at) values(${user}, ${movie}, ${c.id}, ${item.id}, 'x', 'direct', '/x', ${more.at ?? 60}, 7200, ${more.state ?? 'active'}, now() + interval '1 hour')`;
};
const set = (user: string, settings: object) => getSql()`update users set settings = settings || ${settings}::jsonb where id = ${user}`;
/** What went to the status since the last look. */
const statuses = async () => { discord.calls = []; await discordRound(); return said('/users/@me/headless-sessions').map(({ body }) => body); };

beforeAll(async () => {
  if (!on) return;
  process.env.ORIGIN = origin;
  spyOn(transport, 'secureProviderFetch').mockImplementation((_config, path, init) => answer(path, init));
  admin = (await createFirstAdmin({ username: 'discord-owner', password })).user;
  const hash = await hashPassword(password), person = async (username: string) => (await getSql()`insert into users(username, password_hash) values(${username}, ${hash}) returning id`)[0]!.id as string;
  sam = await person('sam'); kim = await person('kim');
  const sql = getSql();
  jellyfin = (await sql`insert into provider_instances(provider, name, base_url) values('jellyfin', 'Home', 'http://home') returning id`)[0]!.id;
  await sql`insert into works(id, category, kind) values(${movie}, 'screen', 'movie')`;
  await sql`insert into media(id, kind, title, year, poster_path) values(${movie}, 'movie', 'Dune', 2021, '/dune.jpg')`;
  await sql`insert into provider_items(instance_id, media_id, external_id, kind) values(${jellyfin}, ${movie}, 'dune', 'movie')`;
  for (const user of [sam, kim]) await sql`insert into provider_connections(user_id, instance_id, external_user_id, status) values(${user}, ${jellyfin}, ${user}, 'connected')`;
});
beforeEach(() => { discord.calls = []; discord.gone = discord.down = false; discord.buttons = true; discord.pictures = 'takes'; forgetPictures(); discord.during = undefined; discord.scope = 'identify sdk.social_layer_presence'; });
afterAll(async () => { if (on) await closeDb(); });

run('the server only takes an app that Discord knows, and keeps its secret sealed', async () => {
  await expect(configureInstance(admin.id, { provider: 'discord', name: 'Discord', ...app, clientSecret: 'another-secret' })).rejects.toMatchObject({ status: 403 });
  await expect(configureInstance(admin.id, { provider: 'discord', name: 'Discord', clientId: 'nope', clientSecret: 'another-secret' })).rejects.toMatchObject({ status: 400 });
  instance = (await configureInstance(admin.id, { provider: 'discord', name: 'Discord', ...app }) as { id: string }).id;
  const [kept] = await getSql()`select credentials from provider_instances where id = ${instance}`;
  expect(kept!.credentials).not.toContain(app.clientSecret);
  expect(JSON.stringify(await listProviders(sam))).not.toContain(app.clientSecret);
  // Saved again as it is, which is how an admin checks it.
  await configureInstance(admin.id, { id: instance, provider: 'discord', name: 'Discord' });
});

run('an account is linked once, only by the browser that left for it, and starts with nothing shown', async () => {
  const at = await signedIn('sam'), { url } = await at.send('providers/discord/start', { instanceId: instance }), asked = new URL(url).searchParams;
  expect(Object.fromEntries(asked)).toMatchObject({ client_id: app.clientId, redirect_uri: `${origin}/connections/discord/callback`, code_challenge_method: 'S256', scope: 'openid identify sdk.social_layer_presence', response_type: 'code' });
  // Someone else opens the link that came back, or kim is signed in where sam began.
  await expect((await signedIn('kim')).back(url)).rejects.toMatchObject({ status: 410 });
  expect(await at.back(url)).toBe(`/settings/connections?service=${instance}`);
  await expect(at.back(url)).rejects.toMatchObject({ status: 410 });
  expect((await listProviders(sam)).find(({ id }) => id === instance)!.connection).toMatchObject({ username: 'sam', status: 'connected', settings: { statusOn: false, signsIn: false, showScreen: true } });
  const sealed = (await connection(sam)).credentials;
  expect(sealed).not.toContain('access-');
  await expect(at.send('providers/discord/start', { instanceId: instance })).rejects.toMatchObject({ status: 409 });
  // The same Discord account doesn't show what two people watch, and sam keeps the permission.
  discord.calls = [];
  await expect(link(await signedIn('kim'))).rejects.toMatchObject({ code: 'discord_taken' });
  expect(said('/oauth2/token/revoke')).toEqual([]);
  expect(await connection(kim)).toBeUndefined();
});
run('stopping at Discord, a used code or a permission left out links nothing', async () => {
  const at = await signedIn('kim'), start = async () => (await at.send('providers/discord/start', { instanceId: instance })).url as string;
  // Discord says why, and so does the page they come back to.
  const linking = `/settings/connections?service=${instance}`;
  expect(await at.back(await start(), { error: 'access_denied' })).toBe(`${linking}&discord=no`);
  expect(await at.back(await start(), { error: 'invalid_scope', error_description: 'The requested scope is invalid, unknown, or malformed.' })).toBe(`${linking}&discord=app`);
  expect(await at.back(await start(), { error: 'server_error' })).toBe(`${linking}&discord=other`);
  await expect(at.back(await start(), { code: 'used' })).rejects.toMatchObject({ status: 410 });
  discord.scope = 'openid identify';
  await expect(at.back(await start())).rejects.toMatchObject({ status: 400 });
  expect(await connection(kim)).toBeUndefined();
});
run('a managed profile links nothing', async () => {
  await updateMemberFeatures(admin, admin.id, { permissions: { homeProfiles: true }, preferences: { homeProfiles: true } });
  await saveHomeProfile(admin, { name: 'Pip' });
  const [child] = await getSql()`select member_id from home_profiles where member_id is not null and member_id <> ${admin.id} order by created_at desc limit 1`, at = new Browser();
  await at.ask('password', { username: 'discord-owner', password });
  const event = await at.event('/api/v1/providers/discord/start') as { locals: { user: SessionUser } }, user = { ...event.locals.user, id: child!.member_id };
  await expect(handleProviders({ ...event, locals: { ...event.locals, home: { sessionId: 'x', choosing: false }, user }, user, uid: user.id, subjectId: user.id, path: ['providers', 'discord', 'start'], method: 'POST', body: { instanceId: instance } } as never)).rejects.toMatchObject({ status: 403 });
});

run('nothing goes out until someone turns it on, and then only what changed', async () => {
  const at = await signedIn('sam'), { id } = await connection(sam), turn = (body: object) => at.send(`providers/${id}/discord`, body);
  await watches(sam);
  expect(await statuses()).toEqual([]);
  await turn({ statusOn: true });
  const [first] = await statuses();
  expect(first).toMatchObject({ activities: [{ type: 3, name: 'Dune', details: '2021', application_id: app.clientId, assets: { large_image: 'https://image.tmdb.org/t/p/w500/dune.jpg' } }] });
  expect(first.token).toBeUndefined();
  expect(JSON.stringify(first)).not.toContain('coast.example');
  expect(await statuses()).toEqual([]);
  // Someone jumped ahead: the same one is brought up to date.
  await watches(sam, { at: 3000 });
  expect((await statuses())[0].token).toStartWith('status-');
  // Discord forgets it after twenty minutes, so it is said again before.
  await getSql()`update discord_statuses set sent_at = now() - interval '15 minutes'`;
  expect(await statuses()).toHaveLength(1);
  await watches(sam, { state: 'paused', at: 3000 });
  expect((await statuses())[0].activities[0]).toMatchObject({ state: 'Paused' });
  await getSql()`delete from playback_sessions where user_id = ${sam}`;
  expect(await statuses()).toEqual([]);
  expect(said('/users/@me/headless-sessions/delete')).toHaveLength(1);
  expect(await statuses()).toEqual([]);
  expect(discord.calls).toEqual([]);
});
run('what is hidden in Coast, or turned off for Discord, comes down there too', async () => {
  const at = await signedIn('sam'), { id } = await connection(sam), [{ settings }] = await getSql()`select settings from users where id = ${sam}` as unknown as [{ settings: Record<string, any> }];
  const down = async (hide: () => PromiseLike<unknown>, show: () => PromiseLike<unknown>) => {
    await watches(sam); await statuses(); expect((await getSql()`select 1 from discord_statuses where token is not null`).length).toBe(1);
    await hide(); expect(await statuses()).toEqual([]); expect(said('/users/@me/headless-sessions/delete')).toHaveLength(1);
    await show();
  }, social = (more: object) => set(sam, { social: { ...settings.social, ...more } }), restore = () => set(sam, { social: settings.social ?? {}, activityStatus: 'automatic' });
  await down(() => set(sam, { activityStatus: 'invisible' }), restore);
  await down(() => social({ audience: 'private' }), restore);
  await down(() => social({ sections: { presence: 'private' } }), restore);
  await down(() => social({ categories: { screen: 'private' } }), restore);
  // How far someone is can be hidden by itself. The rest stays, without its time.
  await watches(sam); await statuses(); await social({ sections: { progress: 'private' } });
  const [{ activities: [timeless] }] = await statuses();
  expect(timeless).toMatchObject({ name: 'Dune' });
  expect(timeless.timestamps).toBeUndefined();
  await restore();
  await down(() => at.send(`providers/${id}/discord`, { showScreen: false }), () => at.send(`providers/${id}/discord`, { showScreen: true }));
  await down(() => getSql()`update users set disabled = true where id = ${sam}`, () => getSql()`update users set disabled = false where id = ${sam}`);
  await down(() => setInstanceEnabled(admin.id, instance, false), () => setInstanceEnabled(admin.id, instance, true));
});
run('the background art stands there as a square, with the logo when Discord takes it', async () => {
  const sql = getSql(), fresh = async () => { await sql`update discord_statuses set shown = null, waits_until = now()`; const [one] = await statuses(); return one?.activities[0].assets.large_image as string; }, square = 'https://image.tmdb.org/t/p/w600_and_h600_bestv2/art.jpg';
  const has = (art: string | null, logo?: string) => sql`insert into metadata_snapshots(media_id, provider, title, backdrop_path, raw) values(${movie}, 'tmdb', 'Dune', ${art}, ${logo ? { artwork: { logo } } : {}}::jsonb)
    on conflict(media_id, provider, coalesce(instance_id, '00000000-0000-0000-0000-000000000000'::uuid), language, region) do update set backdrop_path = excluded.backdrop_path, raw = excluded.raw`;
  await watches(sam);
  await has('https://image.tmdb.org/t/p/w1280/art.jpg');
  expect(await fresh()).toBe(square);
  await has('https://image.tmdb.org/t/p/w1280/art.jpg', 'https://image.tmdb.org/t/p/original/logo.png');
  const made = await fresh(), body = said(`/applications/${app.clientId}/attachment`)[0]!.body as FormData;
  expect(made).toStartWith('https://cdn.discordapp.com/');
  expect(await sharp(await (body.get('file') as File).arrayBuffer()).metadata()).toMatchObject({ format: 'jpeg', width: 600, height: 600 });
  // The same title is not sent there twice, and nothing goes out while nothing changed.
  expect(await fresh()).toBe(made);
  expect(said(`/applications/${app.clientId}/attachment`)).toEqual([]);
  expect(await statuses()).toEqual([]);
  // A dark one turns white. What would only be a white shape stays away.
  await has('https://image.tmdb.org/t/p/w1280/art.jpg', 'https://image.tmdb.org/t/p/original/logo-dark.png');
  expect(await fresh()).toStartWith('https://cdn.discordapp.com/');
  const white = said(`/applications/${app.clientId}/attachment`)[0]!.body as FormData, { data, info } = await sharp(await (white.get('file') as File).arrayBuffer()).raw().toBuffer({ resolveWithObject: true });
  expect(Math.max(...data.subarray(info.width * 3 * 530, info.width * 3 * 552))).toBeGreaterThan(240);
  await has('https://image.tmdb.org/t/p/w1280/art.jpg', 'https://image.tmdb.org/t/p/original/logo-lost.png');
  expect(await fresh()).toBe(square);
  // Unless TMDB has a bright one of the same title in the same language.
  const other = spyOn(tmdbs, 'getTmdb').mockResolvedValue(new TmdbAdapter(async () => ({ logos: [{ file_path: '/logo-lost.png', iso_639_1: 'en' }, { file_path: '/logo-other.png', iso_639_1: 'ja' }, { file_path: '/logo-bright.png', iso_639_1: 'en' }] })));
  await sql`insert into external_ids(media_id, provider, external_id, media_kind) values(${movie}, 'tmdb', '438631', 'movie')`;
  forgetPictures(); pictured = [];
  expect(await fresh()).toStartWith('https://cdn.discordapp.com/');
  expect(pictured.filter((path) => path.includes('logo'))).toEqual(['/t/p/w500/logo-lost.png', '/t/p/w500/logo-bright.png']);
  other.mockRestore();
  // Discord won't keep it, or won't have it in a status: the art alone, and it isn't tried again.
  await has('https://image.tmdb.org/t/p/w1280/art.jpg', 'https://image.tmdb.org/t/p/original/logo.png');
  for (const way of ['refuses', 'hides'] as const) {
    forgetPictures(); discord.pictures = way; await fresh();
    expect((await sql`select shown from discord_statuses`)[0]!.shown.assets.large_image).toBe(square);
    expect(await fresh()).toBe(square);
    expect(said(`/applications/${app.clientId}/attachment`)).toEqual([]);
  }
  // Art from this server never leaves it.
  await has('/api/v1/artwork/x/y/Backdrop?tag=1');
  expect(await fresh()).toBe('https://image.tmdb.org/t/p/w500/dune.jpg');
  await sql`delete from metadata_snapshots where media_id = ${movie}`;
});
run('the button is there while someone is Open, and the status goes without it when Discord won’t have it', async () => {
  await set(sam, { activityStatus: 'open', features: { parties: true }, featurePermissions: { parties: true } });
  await getSql()`insert into user_presence(user_id, heartbeat_at) values(${sam}, now()) on conflict (user_id) do update set heartbeat_at = now()`;
  await watches(sam);
  expect((await statuses())[0].activities[0]).toMatchObject({ buttons: ['Ask to join', 'Coast on GitHub'], metadata: { button_urls: ['https://discord.com/users/200000000000000001', 'https://github.com/tdeverx/coast'] } });
  await set(sam, { activityStatus: 'automatic' });
  expect((await statuses())[0].activities[0].buttons).toEqual(['Coast on GitHub']);
  await set(sam, { activityStatus: 'open' });
  discord.buttons = false;
  const tried = await statuses();
  expect(tried.at(-1).activities[0].buttons).toBeUndefined();
  expect(await statuses()).toEqual([]);
  forgetButtons();
  await set(sam, { activityStatus: 'automatic' });
});
run('a key that ran out is renewed, trouble is waited out, and one taken back at Discord unlinks', async () => {
  await watches(sam, { at: 100 }); await statuses();
  discord.stale.add(said('/users/@me/headless-sessions').at(-1)!.auth.replace('Bearer ', ''));
  await watches(sam, { at: 1000 });
  expect(await statuses()).toHaveLength(2);
  expect(said('/oauth2/token')[0]!.body).toMatchObject({ grant_type: 'refresh_token' });
  discord.down = true; await watches(sam, { at: 2000 }); await statuses();
  discord.down = false;
  expect(await statuses()).toEqual([]);
  await getSql()`update discord_statuses set waits_until = now()`;
  expect(await statuses()).toHaveLength(1);
  // Someone took Coast off their account at Discord.
  await getSql()`update discord_statuses set waits_until = now(), sent_at = now() - interval '1 hour'`;
  discord.stale.add(said('/users/@me/headless-sessions').at(-1)!.auth.replace('Bearer ', '')); discord.gone = true;
  await statuses();
  expect(await connection(sam)).toBeUndefined();
});
run('unlinking takes the status down, gives the permission back and leaves nothing here', async () => {
  const at = await signedIn('sam'); await link(at);
  const { id, sync_account_id } = await connection(sam);
  await at.send(`providers/${id}/discord`, { statusOn: true }); await watches(sam); await statuses();
  discord.calls = [];
  await disconnectProvider(sam, id);
  expect([said('/users/@me/headless-sessions/delete').length, said('/oauth2/token/revoke').length]).toEqual([1, 1]);
  expect(await connection(sam)).toBeUndefined();
  if (sync_account_id) expect(await getSql()`select 1 from sync_accounts where id = ${sync_account_id}`).toHaveLength(0);
  // Let go while a status was on its way: that one comes down as well.
  await link(at); const next = (await connection(sam)).id; await at.send(`providers/${next}/discord`, { statusOn: true });
  discord.during = async () => { discord.during = undefined; await disconnectProvider(sam, next); };
  await statuses();
  expect(said('/users/@me/headless-sessions/delete')).toHaveLength(1);
  expect(await getSql()`select 1 from discord_statuses`).toHaveLength(0);
});

run('only an account that was linked and allowed to signs in, and it never makes one', async () => {
  const people = async () => (await getSql()`select count(*)::int as n from users`)[0]!.n, before = await people(), at = await signedIn('sam');
  expect((await new Browser().page()).discord).toBe(false);
  await expect(new Browser().ask('discord', {})).rejects.toMatchObject({ status: 409 });
  await link(at);
  const { id } = await connection(sam), turn = (body: object) => at.send(`providers/${id}/discord`, body);
  await getSql()`update sessions set proved_at = null where user_id = ${sam}`;
  await expect(turn({ signsIn: true })).rejects.toMatchObject({ code: 'proof_required' });
  await at.prove(); await turn({ signsIn: true });
  const come = async (more?: Record<string, string>, next?: string) => { const one = new Browser(), { url } = await one.ask('discord', { next }); expect(new URL(url).searchParams.get('scope')).toBe('identify'); const to = await one.back(url, more); return { to: to.split('&')[0]!, user: (await authenticateSession(one.jar.get('coast_session')))?.user.id }; };
  expect((await new Browser().page()).discord).toBe(true);
  expect(await come(undefined, '/for-you?notifications')).toMatchObject({ user: sam });
  expect((await come(undefined, 'https://evil.example/')).to).toStartWith('/');
  expect(await come({ error: 'access_denied' })).toMatchObject({ to: '/login?discord=no', user: undefined });
  expect(await come({ code: 'used' })).toMatchObject({ to: '/login?discord=over', user: undefined });
  // A link that began in another browser opens nothing in this one.
  const theirs = new Browser(), { url } = await theirs.ask('discord', {}), victim = new Browser();
  expect(await victim.back(url)).toStartWith('/login?discord=over'); expect(victim.jar.get('coast_session')).toBeUndefined();
  // Another Discord account.
  const mine = discord.who; discord.who = { id: '200000000000000002', username: 'stranger' };
  expect(await come()).toEqual({ to: '/login?discord=unlinked', user: undefined });
  expect((await new Browser().page('?discord=unlinked')).said).toContain('opens nothing here');
  expect((await new Browser().page('?discord=made-up')).said).toBeNull();
  discord.who = mine;
  await getSql()`update users set disabled = true where id = ${sam}`;
  expect((await come()).user).toBeUndefined();
  await getSql()`update users set disabled = false where id = ${sam}`;
  const last = new Browser(), leaves = (await last.ask('discord', {})).url;
  await turn({ signsIn: false });
  expect(await last.back(leaves)).toStartWith('/login?discord=unlinked');
  // Linked again, it starts closed.
  await at.prove(); await turn({ signsIn: true }); await disconnectProvider(sam, id); await link(at);
  expect((await connection(sam)).settings.signsIn).toBe(false);
  expect(await people()).toBe(before);
});
run('the server letting its app go says goodbye for everyone', async () => {
  discord.calls = [];
  await deleteInstance(admin.id, instance);
  for (let i = 0; i < 100 && !said('/oauth2/token/revoke').length; i++) await Bun.sleep(20);
  expect(said('/oauth2/token/revoke')).toHaveLength(1);
  expect(await connection(sam)).toBeUndefined();
});
