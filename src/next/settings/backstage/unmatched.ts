// What Backstage says of a title that came in and could not be told apart.
import type { Unmatched } from '#lib/server/unmatched.server.js';

const why: Record<string, string> = {
  'missing-id': 'Jellyfin has no TMDB, IMDb or TVDB ID for it', 'invalid-tmdb-id': 'Its TMDB ID in Jellyfin isn’t one', 'missing-tmdb-title': 'TMDB has no such title', 'missing-tmdb-season': 'TMDB doesn’t have this season',
  'missing-tmdb-episode': 'TMDB has no episode with this number', 'episode-order': 'Jellyfin and TMDB count these episodes differently', 'episode-identity': 'TMDB has another episode at this number',
  'episode-title': 'Its name is another one in TMDB. It still plays.', 'conflicting-ids': 'Its IDs belong to different titles', 'missing-show': 'Its show has no match either', 'missing-number': 'Jellyfin gave no season or episode number',
  'tmdb-unconfigured': 'TMDB has to be connected first', unverified: 'It came in before Coast looked in TMDB', 'no-verified-match': 'Coast found no title that is surely this one', 'missing-tmdb-item': 'TMDB no longer has it',
};
export const whyOf = ({ reason }: Pick<Unmatched, 'reason'>) => why[reason] ?? 'Coast found no title that is surely this one';
/** `Tidewater S01E04`, or what it is called. */
export const nameOf = ({ title, showTitle, season, episode }: Pick<Unmatched, 'title' | 'showTitle' | 'season' | 'episode'>) => {
  const two = (value: number) => String(value).padStart(2, '0');
  return showTitle && season !== null ? `${showTitle} S${two(season)}${episode === null ? '' : `E${two(episode)}`}` : title;
};
