import { afterAll, beforeAll, expect, spyOn, test } from 'bun:test';
import { workGallery } from '../src/lib/media/gallery.server';
import { artworkChoice, saveArtworkChoice } from '../src/lib/media/artwork-choice.server';
import { mediaViews } from '../src/lib/server/queries/media';
import { saveGalleryArtwork } from '../src/lib/media/gallery-actions.server';
import { getSql } from '../src/lib/server/db';
import { encryptCredential } from '../src/lib/server/security/credentials';
import * as transport from '../src/lib/server/security/provider-fetch';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
const admin = crypto.randomUUID(), member = crypto.randomUUID(), source = crypto.randomUUID(), movie = crypto.randomUUID();
const item = crypto.randomUUID().replaceAll('-', ''), base = `/api/v1/artwork/${source}/${item}`, own = `${base}/primary?tag=one&index=0`;
const fan = 'https://assets.fanart.tv/fanart/movies/1/moviebackground/wide.jpg', save = () => new Request('http://localhost/api/v1/media/gallery', { method: 'POST' });
let offers: 'there' | 'refused' = 'there', asked: string[] = [], network: ReturnType<typeof spyOn>;

beforeAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  const db = getSql(), credentials = await encryptCredential(JSON.stringify({ accessToken: 'fixture' }));
  await db`insert into provider_instances(id,provider,name,base_url,server_identity) values(${source},'jellyfin','Gallery fixture','https://fixture.invalid','gallery-source')`;
  await db`insert into media(id,kind,title) values(${movie},'movie','Saltglass')`;
  const [{ id: kept }] = await db`insert into provider_items(media_id,instance_id,external_id,kind,snapshot) values(${movie},${source},${item},'movie',${{ artwork: { primary: own } }}) returning id`;
  for (const [who, role] of [[admin, 'admin'], [member, 'user']]) {
    await db`insert into users(id,username,role) values(${who},${`gallery-${who}`},${role})`;
    const [{ id: connection }] = await db`insert into provider_connections(user_id,instance_id,external_user_id,credentials) values(${who},${source},${who},${credentials}) returning id`;
    await db`insert into availability(user_id,connection_id,media_id,provider_item_id,verified_at) values(${who},${connection},${movie},${kept},now())`;
  }
  network = spyOn(transport, 'createProviderTransport').mockImplementation(() => async (path: string) => {
    asked.push(path);
    if (path.endsWith('/Images')) { if (offers === 'refused') throw new Error('Refused'); return [{ ImageTag: 'one', Width: 2000, Height: 3000 }, { ImageTag: 'b2', Width: 0, Height: 0 }]; }
    if (!path.includes('/RemoteImages')) return { Id: item, ImageTags: { Primary: 'one' }, BackdropImageTags: ['b1', 'b2'] };
    if (offers === 'refused') throw new Error('Refused');
    return { Images: [{ Type: 'Backdrop', Url: fan.replace('https', 'http'), Width: 1920, Height: 1080 }, { Type: 'Primary', Url: 'javascript:alert(1)' }, { Type: 'Logo', Url: 'https://image.tmdb.org/t/p/original/name.svg' }] };
  });
});
afterAll(async () => { if (process.env.COAST_DB_TEST !== '1') return; network.mockRestore(); await getSql()`delete from users where id in (${admin},${member})`; await getSql()`delete from works where id=${movie}`; });

run('a refusal costs only what is offered, and is said', async () => {
  offers = 'refused';
  const { items, failures } = await workGallery(admin, movie, undefined, true);
  offers = 'there';
  expect(failures).toEqual(['Jellyfin']);
  expect(items.map(({ url }) => url)).toEqual([own, `${base}/backdrop?tag=b1&index=0`, `${base}/backdrop?tag=b2&index=1`]);
});
run('an admin gets all Jellyfin has and is offered, each once, and nobody else does', async () => {
  const { items, failures } = await workGallery(admin, movie, undefined, true);
  expect(failures).toBeUndefined();
  expect(items.map(({ url }) => url)).toEqual([own, `${base}/backdrop?tag=b1&index=0`, `${base}/backdrop?tag=b2&index=1`, fan, 'https://image.tmdb.org/t/p/original/name.png']);
  expect(items.map(({ width, height }) => width && `${width}x${height}`)).toEqual(['2000x3000', undefined, undefined, '1920x1080', undefined]);
  asked = [];
  expect((await workGallery(admin, movie)).items.map(({ url }) => url)).toEqual([own]);
  await expect(workGallery(member, movie, undefined, true)).rejects.toMatchObject({ status: 403 });
  expect(asked).toEqual([]);
});
run('an admin can use one for everyone, and a member still only gets what Coast shows', async () => {
  const { items } = await workGallery(admin, movie, undefined, true), one = items.find(({ url }) => url === fan)!, pick = { action: 'shared', assetId: one.id, targetId: movie, slot: 'backdrop' };
  await expect(saveGalleryArtwork(member, movie, { ...pick, action: 'background' }, save())).rejects.toMatchObject({ status: 409 });
  await saveGalleryArtwork(admin, movie, pick, save());
  expect((await workGallery(member, movie)).items.map(({ url }) => url).sort()).toEqual([own, fan].sort());
});
const go = () => new AbortController().signal;
run('several are saved at once, and each goes back to automatic by itself', async () => {
  const { items } = await workGallery(admin, movie, undefined, true), at = (url: string) => items.find((one) => one.url === url)!.id, logo = 'https://image.tmdb.org/t/p/original/name.png';
  await saveArtworkChoice(admin, movie, { picks: { primary: at(fan), backdrop: at(fan), logo: at(logo), thumb: at(fan) } }, go());
  const { item, automatic, saved } = await artworkChoice(admin, movie);
  expect(Object.fromEntries(Object.entries(saved).map(([slot, one]) => [slot, one.url]))).toEqual({ primary: fan, backdrop: fan, logo, thumb: fan });
  // The same id as in the list, so it is known which one is picked.
  expect(saved.logo!.id).toBe(at(logo));
  expect(automatic.primary).toMatchObject({ url: own, id: at(own) });
  expect([item.poster, item.backdrop, item.logo, item.artwork?.thumb]).toEqual([own, undefined, undefined, undefined]);
  expect((await mediaViews(member, { ids: [movie] }))[0]).toMatchObject({ poster: fan, artwork: { thumb: fan } });
  await saveArtworkChoice(admin, movie, { picks: { primary: null, logo: null } }, go());
  expect(Object.keys((await artworkChoice(admin, movie)).saved)).toEqual(['backdrop', 'thumb']);
  expect((await mediaViews(member, { ids: [movie] }))[0]).toMatchObject({ poster: own, backdrop: fan });
});
run('one that is not there saves none of them, and only an admin who changes titles gets in', async () => {
  const before = (await artworkChoice(admin, movie)).saved;
  await expect(saveArtworkChoice(admin, movie, { picks: { thumb: null, backdrop: 'image:https://elsewhere.invalid/x.jpg:' } }, go())).rejects.toMatchObject({ status: 409 });
  await expect(saveArtworkChoice(member, movie, { picks: { thumb: null } }, go())).rejects.toMatchObject({ status: 403 });
  await expect(artworkChoice(member, movie)).rejects.toMatchObject({ status: 403 });
  expect((await artworkChoice(admin, movie)).saved).toEqual(before);
});
