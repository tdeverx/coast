// What people outside Coast said about a title: on TMDB and Trakt for something to watch, on Steam for a game. Nothing is asked from here, and nothing is a look.
import type { Face } from 'coastal';
import type { MediaInsights, Review } from '#lib/media/details.js';
import type { SteamReviews } from '#lib/providers/steam/reviews.server.js';
import { many } from '../when';

export type Service = 'TMDB' | 'Trakt' | 'Steam';
/** The marks are in `static/services`, and beside each of them the colours that service goes by. */
const looks = Object.fromEntries((['TMDB', 'Trakt', 'Steam'] as const).map((service) => [service, { mark: `/services/${service.toLowerCase()}.svg`, colours: `/services/${service.toLowerCase()}-colours.svg` }])) as Record<Service, { mark: string; colours: string }>;
/** `hidden`: it gives something away, so its words stay where they were written. */
export type Outside = { id: string; service: Service; from: Face; words: string; hidden?: boolean; stars?: number; verdict?: { label: string; good: boolean }; href?: string };
/** What everyone in one place thinks, on the scale that place uses. */
export type Score = { from: Face; score: string; art?: string; line?: string; href?: string };

/** by hand: enough to scroll through, the rest is where it was written */
const most = 8;
/** Without what only means something where it was written. A line that was empty still sets two parts apart. */
export const plain = (text: string) => text.replace(/<[^>]*>/g, '').replace(/\[\/?[a-z][a-z0-9]*(?:=[^\]]*)?\](?!\()/gi, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_#>`]+/g, '').replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
function saidOn(service: Service, { id, author, text, rating, recommendation, spoiler, url }: Review): Outside {
  // TMDB does not know which of its reviews give something away, so there the mark says nothing.
  const hidden = spoiler && service === 'Trakt';
  return {
    id: `${service}-${id}`, service, from: { name: service === 'Steam' ? 'Someone on Steam' : `${author} on ${service}`, art: looks[service].mark },
    words: hidden ? 'Gives something away' : plain(text), hidden: hidden || undefined, stars: rating ? Math.max(1, Math.round(rating)) / 2 : undefined,
    verdict: recommendation === undefined ? undefined : { label: recommendation ? 'Recommended' : 'Not recommended', good: recommendation }, href: url || undefined,
  };
}
/** One of each in turn, so neither place has the row to itself. */
export function outsideOf(...from: (MediaInsights | null | undefined)[]): Outside[] {
  const each = from.map((one) => (one?.reviews ?? []).filter(({ text }) => plain(text)).slice(0, most).map((review) => saidOn(one!.source, review)));
  return Array.from({ length: most }, (_, i) => each.flatMap((all) => all[i] ?? [])).flat();
}
export const outsideScores = (...from: (MediaInsights | null | undefined)[]): Score[] => from.flatMap((one) => (one?.rating ? [{
  from: { name: one.source, art: looks[one.source].mark }, art: looks[one.source].colours, score: one.source === 'TMDB' ? one.rating.toFixed(1) : `${Math.round(one.rating * 10)}%`,
  line: one.votes ? many(one.votes, 'rating') : undefined, href: one.url || undefined,
}] : []));
export const steamSaid = (answer?: SteamReviews): Outside[] => (answer?.items ?? []).filter(({ text }) => plain(text)).slice(0, 2 * most).map((review) => saidOn('Steam', review));
export function steamScores(answer?: SteamReviews): Score[] {
  const { positive = 0, negative = 0, total = 0 } = answer?.summary ?? {}, all = positive + negative;
  return all ? [{ from: { name: 'Steam', art: looks.Steam.mark }, art: looks.Steam.colours, score: `${Math.round((positive / all) * 100)}%`, line: many(Math.max(total, all), 'review') }] : [];
}
