import type { IconName } from '../../../components/internal/Icon.svelte';
import type { Tile } from '../../../system/Tiles.svelte';
export type Size = '1x1' | '2x1' | '1x2' | '2x2';
/** Every widget: what it is called, its icon, and the sizes that suit it. The first is its own. */
export const catalogue: Record<string, { name: string; icon: IconName; sizes: Size[]; art?: string }> = {
  next: { name: 'Continue', icon: 'play', sizes: ['2x2', '2x1', '1x2'], art: 'saltglass' },
  party: { name: 'Party', icon: 'party', sizes: ['2x1', '2x2'], art: 'night-ferry' },
  friends: { name: 'Friends', icon: 'friends', sizes: ['2x2', '2x1', '1x1'] },
  week: { name: 'This week', icon: 'clock', sizes: ['2x1', '2x2', '1x1'] },
  album: { name: 'Listening', icon: 'volume', sizes: ['1x1', '2x1'], art: 'hollow-tide' },
  dice: { name: 'Pick for me', icon: 'shuffle', sizes: ['1x2', '1x1'] },
  clock: { name: 'Clock', icon: 'clock', sizes: ['1x1'] },
  streak: { name: 'Streak', icon: 'calendar', sizes: ['1x1', '2x1'] },
  medal: { name: 'Latest trophy', icon: 'trophy', sizes: ['1x1'] },
  bed: { name: 'Before bed', icon: 'history', sizes: ['1x1', '2x1', '2x2'] },
  record: { name: 'On repeat', icon: 'volume', sizes: ['1x1', '2x2', '2x1'] },
  rings: { name: 'Your rings', icon: 'calendar', sizes: ['1x1', '2x1', '2x2'] },
  challenge: { name: 'Challenge', icon: 'trophy', sizes: ['2x1', '2x2'], art: 'winterkeep' },
  soon: { name: 'Tonight', icon: 'calendar', sizes: ['2x1', '1x1'], art: 'kestrel-station' },
  poll: { name: 'Movie night', icon: 'checklist', sizes: ['2x1', '2x2'] },
  month: { name: 'Calendar', icon: 'calendar', sizes: ['2x2', '2x1', '1x1'] },
  day: { name: 'Next', icon: 'calendar', sizes: ['1x1', '2x1', '1x2'] },
  ahead: { name: 'This week', icon: 'calendar', sizes: ['2x1', '2x2'] },
  agenda: { name: 'Coming up', icon: 'list', sizes: ['1x2', '2x2'] },
  ready: { name: 'Ready', icon: 'checkCircle', sizes: ['1x2', '1x1'], art: 'winterkeep' },
  rate: { name: 'Rate', icon: 'star', sizes: ['2x1'], art: 'night-ferry' },
  sleep: { name: 'Sleep timer', icon: 'history', sizes: ['1x1'] },
  book: { name: 'Reading', icon: 'library', sizes: ['1x1', '1x2'], art: 'paper-astronomers' },
  game: { name: 'Emberline', icon: 'gamepad', sizes: ['1x1', '2x1'], art: 'emberline' },
  match: { name: 'Taste match', icon: 'heart', sizes: ['1x1', '2x1'] },
  request: { name: 'Request', icon: 'download', sizes: ['2x1', '1x1'], art: 'amber-route' },
  later: { name: 'Later', icon: 'bookmark', sizes: ['2x1', '1x2'] },
  recap: { name: 'December in review', icon: 'sparkle', sizes: ['2x1'], art: 'low-sun' },
  streams: { name: 'Playing now', icon: 'broadcast', sizes: ['1x1'] },
  storage: { name: 'Storage', icon: 'server', sizes: ['1x1', '2x1'] },
  year: { name: 'Your year', icon: 'calendar', sizes: ['2x1', '2x2', '1x1'] },
  habit: { name: 'Your clock', icon: 'history', sizes: ['2x2', '1x2', '1x1'] },
  mix: { name: 'What it was', icon: 'layers', sizes: ['2x1', '1x1', '2x2'] },
  now: { name: 'Right now', icon: 'play', sizes: ['2x2', '2x1'] },
  react: { name: 'Send', icon: 'smile', sizes: ['2x1'] },
  loved: { name: 'Loved lately', icon: 'heart', sizes: ['2x1', '1x2'] },
  who: { name: 'Friends on it', icon: 'friends', sizes: ['2x1', '1x1'] },
  episodes: { name: 'Episodes', icon: 'list', sizes: ['2x2'] },
  score: { name: 'Your rating', icon: 'star', sizes: ['1x1'] },
  hours: { name: 'This year', icon: 'clock', sizes: ['1x1', '2x1', '2x2'] }
};
const size = (id: string): Tile => { const [w, h] = catalogue[id].sizes[0].split('x').map(Number) as [1 | 2, 1 | 2]; return { id, w, h }; };
export const lay = (...ids: string[]) => ids.map(size);
export const everything = () => lay('next', 'week', 'dice', 'album', 'bed', 'day', 'medal', 'poll', 'rings', 'challenge', 'match', 'sleep', 'month', 'year', 'game', 'soon', 'storage', 'request', 'ready', 'habit', 'later', 'book', 'mix', 'rate', 'streams', 'recap', 'agenda', 'score', 'hours', 'record', 'streak', 'clock', 'party', 'friends');
