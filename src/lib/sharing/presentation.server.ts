import * as v from 'valibot';
import { youtubeAsset } from '#lib/media/gallery.js';
import { getSql } from '#lib/server/db/index.js';
import { hashToken, type SessionUser } from '#lib/server/auth/index.js';
import { AppError } from '#lib/server/security/errors.js';
import { assertShare, shareViewer, sharedState } from './service.server';
import { shareTokenPattern } from './policy';
import { sharedCover } from './cover.server';

// As on the login page, never send private provider artwork URLs to guests.
export function publicImage(value: string | null) {
  return value && /^https:\/\/image\.tmdb\.org\/t\/p\/(?:original|w342|w500|w780|w1280)\/[a-zA-Z0-9_-]+\.(?:jpg|jpeg|png|webp)$/.test(value) ? value : undefined;
}

const invitation = v.strictObject({
  token: v.optional(v.pipe(v.string(), v.regex(shareTokenPattern))),
  id: v.optional(v.pipe(v.string(), v.uuid())),
});

// Viewing a card does not claim the invitation, consume a viewer slot or start playback.
async function resolvePresentation(input: unknown, actor: SessionUser | null, cookie?: string) {
  const data = v.parse(invitation, input);
  const db = getSql();
  const [share] = data.token ? await db`select id from playback_shares where token_hash=${await hashToken(data.token)} and target='website'`
    : data.id ? await db`select id from playback_shares where id=${data.id} and owner_id=${actor?.id ?? null}::uuid`
    : [await shareViewer(cookie)];
  if (!share) throw new AppError(404, 'This playback invitation is unavailable.');
  if (data.token || data.id) await assertShare(share);
  const [item] = await db<{
    id:string; kind:'movie'|'episode'|'book'|'comic'|'track'; title:string; overview:string|null;
    year:number|null; minutes:number|null; season:number|null; episode:number|null; genres:string[]|null;
    certificate:string|null; trailerKey:string|null;
    logo:string|null; seriesLogo:string|null; seriesName:string|null; poster:string|null; backdrop:string|null; expiresAt:Date; page:'classic'|'next';
  }[]>`select s.id,w.kind,coalesce(m.title,a.title,r.title) as title,m.overview,m.year,
    coalesce(e.runtime_minutes,m.runtime_minutes) as minutes,e.season_number as season,e.episode_number as episode,
    t.raw->'artwork'->>'logo' as logo, series.logo as "seriesLogo", series.title as "seriesName",
    t.certificate,t.raw->>'trailerKey' as "trailerKey",
    m.genres,m.poster_path as poster,m.backdrop_path as backdrop,s.expires_at as "expiresAt",s.page
    from playback_shares s join works w on w.id=s.work_id
    left join media m on m.id=s.work_id left join episodes e on e.media_id=m.id
    left join music_works a on a.id=s.work_id left join reading_works r on r.id=s.work_id
    left join lateral (
      select certificate,raw from metadata_snapshots
      where media_id=m.id and provider='tmdb' and instance_id is null
      order by updated_at desc limit 1
    ) t on w.kind in ('movie','episode')
    left join lateral (
      select title,raw->'artwork'->>'logo' as logo from metadata_snapshots
      where media_id=e.show_id and provider='tmdb' and instance_id is null
      order by updated_at desc limit 1
    ) series on w.kind='episode'
    where s.id=${share.id} and s.revoked_at is null and s.expires_at>now()`;
  if (!item) throw new AppError(410, 'This invitation is unavailable.');
  // Never forward raw provider records, profile URLs, IDs or account metadata.
  const {certificate,trailerKey,logo,seriesLogo,seriesName,page,...base}=item;
  // Only a TMDB video key for this exact item, never a caller-supplied ID or URL.
  const trailer=trailerKey && /^[A-Za-z0-9_-]{11}$/.test(trailerKey)
    ? youtubeAsset(trailerKey,'Trailer','TMDB')?.url : undefined;
  return {trailer, card:{...base,serverTime:new Date().toISOString(),hasTrailer:!!trailer,
    certificate:certificate && /^[A-Za-z0-9+ -]{1,12}$/.test(certificate) ? certificate : undefined,
    logo: publicImage(logo) ?? publicImage(seriesLogo),
    showTitle: seriesName && seriesName.length <= 256 ? seriesName : undefined,
    poster: publicImage(item.poster), backdrop: publicImage(item.backdrop), expiresAt:item.expiresAt.toISOString(),
    ...(page==='next'?await sharedCover(item.id):{})}};
}

export async function sharedPresentation(input: unknown, actor: SessionUser | null, cookie?: string) {
  return (await resolvePresentation(input,actor,cookie)).card;
}

// Revalidate the viewer and the exact invitation on click, including a cross-tab cookie change.
export async function sharedTrailer(expected: string, cookie?: string) {
  const {card,trailer}=await resolvePresentation({},null,cookie);
  if(card.id!==expected || !trailer) throw new AppError(404,'This trailer is unavailable.');
  return trailer;
}


// Only the Details transition opts into credits. Regular status polling and direct Play
// never hydrate them. Resolve the work from the revalidated viewer, not the URL.
export async function sharedDetailsState(expected: string, cookie?: string) {
  const state = await sharedState(cookie);
  if (state.id !== expected) throw new AppError(410, 'This invitation changed. Open the original link again.');
  if (state.mediaType !== 'video') return { ...state, cast: [] };
  const [snapshot] = await getSql()<{ people: unknown }[]>`
    select m.raw->'cast' as people
    from metadata_snapshots m join playback_shares s on s.work_id=m.media_id
    where s.id=${state.id} and s.work_id=${state.workId} and s.revoked_at is null and s.expires_at>now()
      and m.provider='tmdb' and m.instance_id is null
      and jsonb_typeof(m.raw->'cast')='array' and m.raw->'cast' <> '[]'::jsonb
    order by m.updated_at desc limit 1`;
  const people = snapshot?.people;
  const cast = Array.isArray(people) ? people.slice(0, 40).flatMap(person => {
    if (typeof person?.name !== 'string' || !person.name.trim() || person.name.length > 128) return [];
    const character = typeof person.character === 'string' ? person.character.slice(0, 256) : '';
    const portrait = typeof person.portrait === 'string' ? publicImage(person.portrait) : undefined;
    return [{ name: String(person.name), character: String(character),
      portrait: portrait?.replace(/\/t\/p\/[^/]+\//, '/t/p/w185/') }];
  }) : [];
  return { ...state, cast };
}
