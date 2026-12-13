import * as v from 'valibot';
import { youtubeAsset } from '#lib/media/gallery.js';
import { getSql } from '#lib/server/db/index.js';
import { hashToken, type SessionUser } from '#lib/server/auth/index.js';
import { AppError } from '#lib/server/security/errors.js';
import { assertShare, shareViewer } from './service.server';
import { shareTokenPattern } from './policy';

// As on the login page, never send private provider artwork URLs to guests.
function publicImage(value: string | null) {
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
    certificate:string|null; score:unknown; crew:unknown; trailerKey:string|null;
    logo:string|null; seriesLogo:string|null; seriesName:string|null; poster:string|null; backdrop:string|null; expiresAt:Date;
  }[]>`select s.id,w.kind,coalesce(m.title,a.title,r.title) as title,m.overview,m.year,
    coalesce(e.runtime_minutes,m.runtime_minutes) as minutes,e.season_number as season,e.episode_number as episode,
    t.raw->'artwork'->>'logo' as logo, series.logo as "seriesLogo", series.title as "seriesName",
    t.certificate,t.raw->>'trailerKey' as "trailerKey",t.raw->'publicScore' as score,t.raw->'publicCrew' as crew,
    m.genres,m.poster_path as poster,m.backdrop_path as backdrop,s.expires_at as "expiresAt"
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
  const {crew,score,certificate,trailerKey,logo,seriesLogo,seriesName,...base}=item;
  // Only a TMDB video key for this exact item, never a caller-supplied ID or URL.
  const trailer=trailerKey && /^[A-Za-z0-9_-]{11}$/.test(trailerKey)
    ? youtubeAsset(trailerKey,'Trailer','TMDB')?.url : undefined;
  const people=v.safeParse(v.pipe(v.array(v.object({
    name:v.pipe(v.string(),v.minLength(1),v.maxLength(96)),
    role:v.pipe(v.string(),v.minLength(1),v.maxLength(128))
  })),v.maxLength(40)),crew);
  return {trailer, card:{...base,serverTime:new Date().toISOString(),hasTrailer:!!trailer,
    certificate:certificate && /^[A-Za-z0-9+ -]{1,12}$/.test(certificate) ? certificate : undefined,
    publicScore:typeof score==='number' && score>=0 && score<=100 ? score : undefined,
    publicCrew:people.success ? people.output : [],
    logo: publicImage(logo) ?? publicImage(seriesLogo),
    showTitle: seriesName && seriesName.length <= 256 ? seriesName : undefined,
    poster: publicImage(item.poster), backdrop: publicImage(item.backdrop), expiresAt:item.expiresAt.toISOString()}};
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
