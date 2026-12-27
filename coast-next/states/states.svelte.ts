// Which part of For You is in which state, and what trying again does. All of it made up: the first try finds nothing, the second one does.
import type { SkyName } from '../../coastal';

export const places = { page: 'Page', rows: 'Rows', search: 'Search', side: 'Sidebar', activity: 'Activity', player: 'Player' } as const;
export type PlaceName = keyof typeof places;
const fine = { value: 'fine', label: 'There' }, loading = { value: 'loading', label: 'Loading' }, empty = { value: 'empty', label: 'Empty' }, failed = { value: 'failed', label: 'Didn’t load' };
export const looks: Record<PlaceName, { value: string; label: string }[]> = {
  page: [loading, empty, failed, { value: 'away', label: 'Jellyfin away' }, { value: 'offline', label: 'Offline' }, { value: 'lost', label: 'No such page' }, { value: 'soon', label: 'Coming' }, fine],
  rows: [loading, empty, failed, fine],
  search: [loading, empty, failed, fine],
  side: [loading, empty, failed, fine],
  activity: [loading, empty, failed, fine],
  player: [loading, { value: 'failed', label: 'Can’t play' }, fine],
};
/** What a whole page says. The one button is what helps. */
export const pages: Record<string, { sky: SkyName; name: string; again?: string; story: string; does: string }> = {
  empty: { sky: 'clear', name: 'Nothing here yet', story: 'Play, save or rate something and this page starts to fill.', does: 'Find something' },
  failed: { sky: 'overcast', name: 'This page didn’t load', again: 'Still not loading', story: 'Nothing of yours is lost.', does: 'Try again' },
  away: { sky: 'night', name: 'Jellyfin is away', again: 'Still away', story: 'Playing has to wait. Your lists, ratings and requests still work.', does: 'Try again' },
  offline: { sky: 'dark', name: 'You’re offline', again: 'Still offline', story: 'Coast comes back as soon as you do.', does: 'Try again' },
  lost: { sky: 'fog', name: 'Nothing here', story: 'The link may be old, or this has moved.', does: 'Back to For You' },
  soon: { sky: 'dusk', name: 'Music isn’t here yet', story: 'It’s still being built.', does: 'Back to For You' },
};

export class States {
  place = $state<PlaceName>('page');
  look = $state('loading');
  busy = $state(false);
  tries = $state(0);
  #timer: ReturnType<typeof setTimeout> | undefined;
  #start() { clearTimeout(this.#timer); this.busy = false; this.tries = 0; }
  /** What a part of the page is in. Only the one that is picked is in anything. */
  of = (place: PlaceName) => (this.place === place ? this.look : 'fine');
  go = (place: PlaceName, look = looks[place][0]!.value) => { this.#start(); this.place = place; this.look = look; };
  again = () => {
    if (this.busy) return;
    this.busy = true;
    this.#timer = setTimeout(() => { this.busy = false; this.tries += 1; if (this.tries > 1) this.go(this.place, 'fine'); }, 1800);
  };
  stop() { clearTimeout(this.#timer); }
}
