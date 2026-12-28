// What Coast says after something was done from a title's menu. The words follow the list of everything Coast tells
// (told.md in the drawing): short, about the title, and the same wherever it was done from.
import type { Words } from '../../notes/kinds';
import { largeOf, picturedAs, type Standing } from '../../pictures';

const did = {
  saved: { icon: 'bookmark', title: 'Saved for later' },
  liked: { icon: 'heart', title: 'Liked' },
  collected: { icon: 'collection', title: 'In your collection' },
  off: { icon: 'bookmark', title: 'Taken off your list' },
  watched: { icon: 'check', title: 'Marked as watched' },
  another: { icon: 'check', title: 'Watched once more' },
  unwatched: { icon: 'eyeOff', title: 'Marked as not watched' },
  forgot: { icon: 'rewind', title: 'Starting over', line: 'Your history stays' },
  again: { icon: 'replay', title: 'Watching it again', line: 'Your history stays' },
  ended: { icon: 'replay', title: 'No longer watching it again' },
  hidden: { icon: 'list', title: 'Out of Progress' },
  shown: { icon: 'list', title: 'Back in Progress' },
  next: { icon: 'list', title: 'Up next' },
  kept: { icon: 'check', tone: 'success', title: 'Changes saved' },
  checked: { icon: 'userCheck', title: 'You’re checked in' },
  finished: { icon: 'userCheck', title: 'Check-in finished' },
  left: { icon: 'userCheck', title: 'Check-in cancelled' },
  pictured: { icon: 'image', title: 'New profile background' },
  plain: { icon: 'image', title: 'Profile background cleared' },
  featured: { icon: 'star', title: 'On top of For You' },
  unfeatured: { icon: 'star', title: 'Off the top of For You' },
  approved: { icon: 'check', tone: 'success', title: 'Request approved' },
  declined: { icon: 'close', title: 'Request declined' },
  cancelled: { icon: 'close', title: 'Request cancelled' },
} satisfies Record<string, Words>;
export type Did = keyof typeof did;

/** With the title it is about, and its picture. A line of its own stays. */
export const saidOf = (what: Did, about: { title: string; backdrop?: string | null; poster?: string | null } & Standing): Words => {
  const words: Words = did[what];
  return { ...words, line: words.line ?? about.title, art: largeOf(picturedAs(about.backdrop ?? about.poster, about)[0]) };
};

/** What it is called to have it behind you, and to do it again. */
const seen = { done: 'watched', mark: 'Mark as watched', again: 'Rewatch', start: 'Start rewatch', end: 'End rewatch', plan: 'Plan to watch' };
const heard = { ...seen, done: 'listened to', mark: 'Log listen', plan: 'Plan to listen' };
const read = { done: 'read', mark: 'Mark as read', again: 'Reread', start: 'Start reread', end: 'End reread', plan: 'Plan to read' };
const words: Partial<Record<string, typeof seen>> = {
  album: { ...heard, mark: 'Log album' }, track: heard, artist: heard, book: read, comic: read, volume: read,
  game: { done: 'played', mark: 'Mark as played', again: 'Replay', start: 'Start replay', end: 'Stop replay', plan: 'Plan to play' },
};
export const wordsOf = (kind: string) => words[kind] ?? seen;
