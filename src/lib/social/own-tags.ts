import { canonicalTrait } from '#lib/topics.js';
import type { TasteFeature } from './taste-profile';

/** What a media server adds to a title's tags starts with this. Most of it is someone's own doing. */
const OWN = 'jellyfin:';
export const isOwnTag = (tag: TasteFeature) => tag.id.startsWith(OWN);
/** Own tags come first, so a long list of keywords cannot push them out. Some servers also fill in dozens by themselves. */
const FIRST = 12, MOST = 50;

const tidy = (tag: string) => tag.trim().replace(/[\s_]+/g, ' ').toLocaleLowerCase('en-US');
/** Tags that run a library and say nothing about a title: picture and sound, where a file came from, who asked for it or
 * may see it, and what should happen to it. */
const quality = /(^|[^a-z0-9])(\d{3,4}[pi]|[48]k|uhd|fhd|hdr(10)?\+?|sdr|dolby|atmos|truehd|dts(-?(hd|x))?|aac|e?ac3|flac|hevc|av1|[xh]\.?26[45]|remux|blu-?ray|b[dr]rip|web-?(dl|rip)|hdtv|dvd(rip)?|imax enhanced|\d+ ?bit|\d+ ?fps|[257]\.1)($|[^a-z0-9])/;
const source = /(^|[^a-z0-9])(radarr|sonarr|lidarr|prowlarr|bazarr|(jelly|over)?seerr|ombi|trakt|plex|emby|jellyfin|kodi|tdarr|maintainerr|janitorr|jellystat|torrent|usenet|nzb|import(ed)?|import list|upload(ed)?|request(ed)?|requester)($|[^a-z0-9])/;
const access = /^(?:(?:hide|hidden|block(?:ed)?|deny|denied|allow(?:ed)?|restrict(?:ed)?|private|shared?|access|visible|only|not)(?:[ :-]+(?:from|for|to|by|with)[ :-].*)?|.*[ :-](?:only|allowed|blocked|hidden)|users?[:-].+|\d+ ?- ?.+)$/;
const state = /^(?:watched|unwatched|seen|to watch|watchlist|favou?rites?|keep|keeper|do not delete|delete|deleted|remove|expir(?:es?|ing|ed).*|leaving soon|upgrade|missing|monitored|unmonitored|new|recently added|added.*|test|todo|to do|fix|check|archive[d]?|backup|temp(?:orary)?|no ?meta(?:data)?|locked|duplicate|[^\p{L}\p{N}]*|\d{1,3})$/u;
const manages = (tag: string) => quality.test(tag) || source.test(tag) || access.test(tag) || state.test(tag);

/** A media server's tags as tags of the title, without the ones that only run the library. */
export function ownTags(tags: readonly string[]): TasteFeature[] {
  const found = new Map<string, TasteFeature>();
  for (const raw of tags) {
    const name = tidy(raw).slice(0, 80);
    if (name.length < 2 || manages(name) || found.has(name)) continue;
    found.set(name, { id: OWN + name, name: raw.trim().replace(/[\s_]+/g, ' ').slice(0, 80) });
    if (found.size === MOST) break;
  }
  return [...found.values()];
}

/** The same theme under another name, as the rest of Coast joins them: queer, LGBT and LGBTQ+ are one. */
const meaning = (name: string) => canonicalTrait('tag:' + tidy(name)).replace(/^(?:tag|genre):/, '');

/** A tag the title already has, by name or by theme, counts once. */
export function joinOwnTags(tags: readonly TasteFeature[], genres: readonly TasteFeature[] = []): TasteFeature[] {
  const own = tags.filter(isOwnTag);
  if (!own.length) return [...tags];
  const rest = tags.filter(tag => !isOwnTag(tag)), known = new Set([...rest, ...genres].map(tag => meaning(tag.name)));
  const added = own.filter(tag => {
    const same = meaning(tag.name), fresh = !known.has(same);
    known.add(same);
    return fresh;
  });
  return [...added.slice(0, FIRST), ...rest, ...added.slice(FIRST)];
}
