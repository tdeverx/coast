// What goes between Coast, its page and its service worker for the notices that come while it is closed.
import type { NotificationEntry } from '../notifications/model';
import type { FriendEntry } from '../social/model';

/** What is sealed in a push: which ones, by an id that says nothing to anyone else. The words are asked of Coast. */
export type Pushed = { ids: string[] };
/** What Coast says of those to whoever is signed in where it came, as far as it is still theirs to know. */
export type PushTold = { entries: NotificationEntry[]; asks: FriendEntry[]; /** They run the server. */ runs: boolean };
/** The key a browser is asked with. None where Coast can't do it: it has no https address of its own. */
export type PushState = { key: string | null };
/** As many as one push speaks of. by hand: a page of Activity shows the rest */
export const pushMost = 20;
