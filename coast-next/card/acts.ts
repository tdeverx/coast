// Made-up answers for what the menu of a title asks the server: what there is to play, to ask for and to look back on.
// In Coast every one of these comes with the title's actions. Nothing in here is a look.
import type { Made } from './badges';
import type { Asked, Past, Reading, Round, Yours } from './yours.svelte';

export const screened = (kind: Made) => kind === 'film' || kind === 'series' || kind === 'season' || kind === 'episode' || kind === 'collection';
/** Made of parts, so what is done to it is done to all of them. */
export const grouped = (kind: Made) => kind === 'series' || kind === 'season' || kind === 'collection';
export const heard = (kind: Made) => kind === 'album' || kind === 'track' || kind === 'artist';
export const paged = (kind: Made) => kind === 'book' || kind === 'comic';
/** What a link without sign-in can be made for. */
export const linked = (kind: Made) => kind === 'film' || kind === 'episode' || kind === 'track' || paged(kind);
/** What has a taste score to work out. */
export const tasted = (kind: Made) => kind !== 'track' && kind !== 'artist' && kind !== 'episode';

export const VERSIONS = ['Original', '4K'], TRACKS = ['Off', 'English', 'Dutch'], SEASONS = [1, 2, 3, 4], SERVERS = [{ value: 'home', label: 'Home' }, { value: 'attic', label: 'Attic' }];
/** The first is the one from someone's settings. */
export const LANGUAGES = [{ code: 'en', label: 'English' }, { code: 'nl', label: 'Dutch' }, { code: 'fr', label: 'French' }, { code: 'de', label: 'German' }, { code: 'es', label: 'Spanish' }];
export type Subtitle = { id: string; name: string; exact?: boolean; sdh?: boolean; forced?: boolean; machine?: boolean; downloads: number; format: string };
/** What a search finds. French finds nothing, so that can be seen too. */
export const found = (code: string): Subtitle[] => (code === 'fr' ? [] : [
  { id: `${code}-1`, name: `Release.2025.1080p.WEB.${code}`, exact: true, downloads: 18240, format: 'srt' },
  { id: `${code}-2`, name: `Release.2025.1080p.WEB.${code}.sdh`, exact: true, sdh: true, downloads: 9411, format: 'srt' },
  { id: `${code}-3`, name: `Release.2025.BluRay.${code}`, downloads: 30112, format: 'srt' },
  { id: `${code}-4`, name: `Release.2025.BluRay.${code}.forced`, forced: true, downloads: 812, format: 'ass' },
  { id: `${code}-5`, name: `Release.2025.HDTV.${code}`, machine: true, downloads: 96, format: 'srt' },
  { id: `${code}-6`, name: `Release.2025.DVDRip.${code}`, downloads: 2207, format: 'sub' },
]);
export const said = ({ exact, sdh, forced, machine }: Subtitle) => [exact && 'Exact match', sdh && 'SDH', forced && 'Forced', machine && 'Machine translated'].filter(Boolean).join(' · ');

/** What a series, a season and an artist are made of, to check in to. In pages, as the server hands them out. */
export const PARTS: Record<'watch' | 'listen', string[][]> = {
  watch: [['Season 2, episode 4', 'Season 2, episode 5', 'Season 2, episode 6'], ['Season 2, episode 7', 'Season 2, episode 8', 'Season 3, episode 1']],
  listen: [['Slow Harbour', 'Glass Weather', 'Paper Lanterns'], ['Low Sun', 'Tide Tables', 'Salt']],
};

/** Everything asked for of a title. Until something changes it is the request its badge speaks of, and for someone who answers requests one more, by somebody else. */
export function asksOf({ requests, request }: Yours, kind: Made, answers: boolean): Asked[] {
  if (requests) return requests;
  const seasons = kind === 'series' ? [2] : [];
  const own: Asked[] = request && request !== 'ready' ? [{ id: 'own', seasons, server: 'Home', sharp: false, state: request, by: 'You', yours: true }] : [];
  return answers && request === 'asked' ? [...own, { id: 'other', seasons: kind === 'series' ? [3, 4] : [], server: 'Attic', sharp: true, state: 'asked', by: 'Rowan', yours: false }] : own;
}
export const stateOf: Record<Asked['state'], string> = { asked: 'Waiting for an answer', coming: 'On its way', ready: 'Ready', declined: 'Declined' };
/** Which part of it, in which quality, and where it goes. */
export const scopeOf = ({ seasons, sharp, server }: Asked) => [seasons.length ? `Season${seasons.length > 1 ? 's' : ''} ${new Intl.ListFormat('en-GB').format(seasons.map(String))}` : undefined, sharp ? '4K' : 'Standard', SERVERS.find(({ value }) => value === server)?.label ?? server].filter(Boolean).join(' · ');
/** Why a season cannot be asked for, if it cannot. */
export const seasonOf = (season: number, sharp: boolean, here: boolean, asks: Asked[]) => {
  if (here && season === 1 && !sharp) return 'In your library';
  const asked = asks.find((one) => one.sharp === sharp && one.state !== 'declined' && one.seasons.includes(season));
  return asked && (asked.yours ? 'Requested by you' : 'Requested');
};

export const EDITIONS = ['Original', 'Definitive Edition', 'Playtest'], PLATFORMS = ['PC', 'Steam Deck', 'Switch'];
export const roundSays: Record<Round['state'], string> = { planned: 'Planned', playing: 'Playing', paused: 'Paused', done: 'Finished', dropped: 'Dropped' };
export const readingSays: Record<Reading, string> = { planned: 'Planned', reading: 'Reading', paused: 'Paused', done: 'Finished', dropped: 'Dropped' };
/** The one the menu is about: the one someone chose, or the newest. */
export const roundOf = ({ rounds = [], round }: Yours) => rounds.find(({ id }) => id === round) ?? rounds[0];

const ago = (days: number) => new Date(Date.now() - days * 24 * 60 * 60_000);
/** What there is to look back on, until someone takes something out of it. */
export function pastOf({ past, watched, last, rounds }: Yours, kind: Made): Past[] {
  if (past) return past;
  if (kind === 'game') return rounds?.length ? [{ id: 'a', what: '95 minutes played', when: ago(1), note: 'Got to the lighthouse.' }, { id: 'b', what: '40 minutes played', when: ago(4) }, { id: 'c', what: '2 hours played', when: ago(9) }] : [];
  if (paged(kind)) return [{ id: 'a', what: 'Reading · Page 84 of 212', when: ago(2) }, { id: 'b', what: 'Reading · Page 31 of 212', when: ago(6) }, { id: 'c', what: 'Planned', when: ago(20) }];
  if (heard(kind)) return [{ id: 'a', what: 'Slow Harbour', when: ago(0), from: 'Coast' }, { id: 'b', what: 'Glass Weather', when: ago(3), from: 'Last.fm' }, { id: 'c', what: 'Slow Harbour', from: 'Imported' }];
  return watched || last ? [{ id: 'a', what: 'Watched', when: last ?? ago(12), from: 'Coast' }, { id: 'b', what: 'Watched', when: ago(240), from: 'Trakt' }] : [];
}

/** How a taste score adds up. The same for everyone who may see it; an admin also sees what it was made from. */
export const TASTE = {
  parts: [{ label: 'Genres you finish', value: '+31' }, { label: 'People you follow through', value: '+22' }, { label: 'What your friends rated', value: '+14' }, { label: 'Close to what you rated high', value: '+19' }, { label: 'Things you drop', value: '−4' }],
  from: [{ label: 'Titles compared', value: '148' }, { label: 'How sure', value: '82%' }, { label: 'Worked out', value: 'Just now' }],
};
/** What the providers say, under what an admin wrote. */
export const SNAPSHOTS = [{ from: 'TMDB', when: ago(3) }, { from: 'Jellyfin', when: ago(11) }, { from: 'Trakt', when: ago(40) }];
