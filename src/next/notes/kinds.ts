// What Coast's server tells someone, as the note it is in the new interface. Only words and what an answer asks for: what happens then is up to the history. No looks in here.
import type { Face, IconName, NoteAction, NoteContent } from 'coastal';
import type { NotificationEntry } from '#lib/notifications/model.js';
import type { FriendEntry } from '#lib/social/model.js';
import { largeOf } from '../pictures';

/** Yours and your friends', or for whoever runs the server. */
export type Side = 'activity' | 'backstage';
export type Words = Omit<NoteContent, 'id' | 'actions' | 'open' | 'stays' | 'own' | 'ends'>;
/** What an answer does: ask the server something, go somewhere, or leave it to whoever plays, plans and holds parties. */
export type Does = { send: string; body: Record<string, unknown> } | { go: string } | { join: string } | { play: string } | { start: string };
export type Answer = { text: string; icon?: IconName; tone?: NoteAction['tone']; does: Does; then?: Words; /** Where it goes on once that is done. */ leads?: string };
export type Told = {
  side: Side;
  words: Words;
  /** It needs an answer, so it does not leave by itself. */
  waits?: boolean;
  /** It cannot wait, so Caption says it. */
  caption?: boolean;
  /** Not worth saying, nor a line in Activity. */
  out?: boolean;
  answers?: Answer[];
  /** Where pressing it leads. */
  open?: string;
  /** Those with the same one are one note, like everyone who loved the same rating. */
  same?: string;
  /** The sign someone gave, and what for. */
  felt?: { sign: string; what: string };
  /** Which party it invites to. */
  party?: string;
};
/** What this person, and this version of the interface, can do. An answer nobody can carry out is not offered. */
export type Can = { runs?: boolean; plays?: boolean; starts?: boolean };

/** Ana. Ana and Theo. Ana, Theo and Wren. Ana, Theo and 3 others. */
export function names(all: string[]): string {
  // by hand: three names still read at a glance
  const said = all.length > 3 ? [...all.slice(0, 2), `${all.length - 2} others`] : all;
  return said.length > 1 ? `${said.slice(0, -1).join(', ')} and ${said.at(-1)}` : said[0] ?? 'Someone';
}
const count = (many: number, one: string, more = `${one}s`) => `${many} ${many === 1 ? one : more}`;
const first = (pattern: RegExp, text: string | null | undefined) => pattern.exec(text ?? '')?.[1];

type Known = { title: string; art?: string; faces?: Face[]; who: string };
function knownOf({ media, actor, body }: NotificationEntry): Known {
  // Without its title in the library, the server's own words start with it.
  const title = media?.title ?? body?.split(' · ')[0] ?? '';
  return { title, art: largeOf(media?.artwork), who: actor?.username ?? 'Someone', faces: actor ? [{ name: actor.username, art: actor.avatar ?? undefined }] : undefined };
}
/** The server's words as they are, for what has no note of its own. */
const plain = ({ title, body }: NotificationEntry, icon: IconName = 'bell'): Words => ({ icon, title: title || 'Something happened', line: body || undefined });

const did: Record<string, string> = { rating: 'your rating', favourite: 'your favourite', watch: 'what you watched', listen: 'what you played', watchlist: 'what you saved' };
function reaction(entry: NotificationEntry): Told {
  const { title, art, faces, who } = knownOf(entry), it = entry.activity?.captionActivity;
  const what = did[it?.kind ?? ''] ?? 'your activity', rated = it?.kind === 'rating' && first(/([\d.]+)\/5/, it.detail);
  const sign = entry.reaction ?? first(/^Reacted (\S+)/, entry.title) ?? '';
  return {
    side: 'activity', same: entry.subjectId ? `reaction ${entry.subjectId}` : undefined, felt: { sign, what }, open: entry.media?.href,
    words: { faces, art, title: reacted([who], [sign], what), line: [title, rated && `${rated} out of 5`].filter(Boolean).join(', ') || undefined },
  };
}
const reacted = (who: string[], signs: string[], what: string) => {
  const all = [...new Set(signs.filter(Boolean))];
  return all.length === 1 && all[0]!.startsWith('❤') ? `${names(who)} loved ${what}` : `${names(who)} reacted${all.length ? ` ${all.join(' ')}` : ''} to ${what}`;
};

/** By the words the server starts a request's news with. What it is now can be something else already. */
const requests: [says: RegExp, state: string][] = [
  [/pending/i, 'pending'], [/accepted/i, 'approved'], [/in progress/i, 'processing'], [/ready to watch/i, 'available'], [/declined/i, 'declined'], [/could not be completed/i, 'failed'], [/cancelled/i, 'cancelled'],
];
function request(entry: NotificationEntry, can: Can): Told {
  const { title: known, art } = knownOf(entry), title = known || 'What you asked for';
  const state = requests.find(([says]) => says.test(entry.title))?.[1] ?? entry.requestState;
  const told = (words: Words, more: Partial<Told> = {}): Told => ({ side: 'activity', open: entry.media?.href ?? entry.destination ?? undefined, words, ...more });
  switch (state) {
    // You asked a moment ago, so you know.
    case 'pending': return told({ art, title: `Asked for ${title}`, line: 'Waiting for a yes' }, { out: true });
    case 'approved': return told({ art, title: `${title} is approved`, line: 'Coast tells you when it’s ready' });
    case 'processing': return told({ art, title: `${title} is coming`, line: 'Coast tells you when it’s ready' });
    case 'available': return told({ art, title: `${title} is ready`, line: 'You asked for it' }, { answers: play(entry, title, can) });
    case 'declined': return told({ art, title: `${title} has to wait`, line: 'Your request was declined' });
    case 'failed': return told({ icon: 'warning', tone: 'warning', title: `${title} didn’t arrive`, line: 'Something went wrong on the way' });
    case 'cancelled': return told({ art, title: 'Your request was cancelled', line: known || undefined });
    default: return told(plain(entry));
  }
}
const play = ({ media }: NotificationEntry, title: string, { plays }: Can): Answer[] | undefined =>
  (plays && media ? [{ text: 'Play', icon: 'play', tone: 'success', does: { play: media.id }, then: { art: largeOf(media.artwork), title: `Playing ${title}` } }] : undefined);

/** `25 Dec 2026, 20:00 UTC`, on the clock of whoever reads it. */
function planned(body: string | null, title: string) {
  const [, date, time] = /^(\d{1,2} \w+ \d{4}), (\d{2}:\d{2}) UTC/.exec(body ?? '') ?? [];
  // The server writes Sept, which not every browser reads back.
  const at = date ? new Date(`${date.replace('Sept', 'Sep')} ${time} UTC`) : undefined;
  if (!at || Number.isNaN(at.getTime())) return title || undefined;
  const when = `${new Intl.DateTimeFormat(undefined, { weekday: 'long' }).format(at)} at ${new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(at)}`;
  return [title, when].filter(Boolean).join(', ');
}
function plan(entry: NotificationEntry, { starts }: Can): Told {
  const { title, art } = knownOf({ ...entry, body: null }), host = first(/^(.+) planned a party$/, entry.title);
  if (host) return { side: 'activity', open: entry.destination ?? undefined, words: { faces: [{ name: host }], art, title: `${host} planned a party`, line: planned(entry.body, title) } };
  if (entry.title !== 'Your plan is coming up') return { side: 'activity', open: entry.destination ?? undefined, words: plain(entry, 'calendar') };
  return {
    side: 'activity', caption: true, open: entry.destination ?? undefined, words: { art, icon: 'calendar', title: 'Your plan is about to start', line: title || undefined },
    answers: starts && entry.subjectId ? [{ text: 'Start', icon: 'play', tone: 'success', does: { start: entry.subjectId }, then: { art, title: title ? `Playing ${title}` : 'Your plan is on' } }] : undefined,
  };
}

function sync(entry: NotificationEntry): Told {
  const told = (words: Words): Told => ({ side: 'activity', open: entry.destination ?? undefined, words });
  if (entry.title === 'Trakt import complete') {
    const came = Number(first(/Imported (\d+)/, entry.body) ?? 0), review = Number(first(/(\d+) need/, entry.body) ?? 0);
    return told({ icon: 'download', title: 'Everything from Trakt is in', line: [count(came, 'change'), review && `${review} to check`].filter(Boolean).join(', ') });
  }
  if (/needs review$|changed remotely$/.test(entry.title)) return told({ icon: 'refresh', title: 'Trakt and Coast disagree', line: 'Some of your collection to check' });
  if (/cleanup available$|source selection changed$/.test(entry.title)) return told({ icon: 'collection', title: 'Titles to tidy on Trakt', line: 'Only ones Coast put there' });
  return told(plain(entry, 'refresh'));
}

/** What the server calls a job, where that does not read as something that fails. */
const jobs: Record<string, string> = { 'Shared library': 'A library scan' };
/** Trouble with a service: yours when it is your account or your request, and else for whoever runs the server. */
function trouble(entry: NotificationEntry, { runs }: Can): Told {
  const { title, body, subjectId, media, destination } = entry, open = destination ?? undefined, warning = { icon: 'warning', tone: 'danger' } as const;
  if (title === 'Your media request could not be sent') return {
    side: 'activity', waits: true, open: media?.href ?? open, words: { ...warning, title: 'Your request didn’t go out', line: media?.title },
    // Only whoever runs the server can send the same one again. Anyone else asks again on the page of the title.
    answers: runs && subjectId ? [{ text: 'Try again', does: { send: `queue/${subjectId}/retry`, body: {} }, then: { icon: 'check', tone: 'success', title: media ? `Asked for ${media.title}` : 'Asked again', line: 'Waiting for a yes' } }]
      : media ? [{ text: 'Try again', does: { go: media.href } }] : undefined,
  };
  const account = first(/^Check your (.+) connection$/, title);
  if (account) {
    const out = body?.startsWith('Authentication failed');
    return { side: 'activity', waits: true, same: `account ${account}`, open: '/settings/connections', words: { icon: 'link', title: out ? `${account} signed you out` : `${account} needs a look`, line: 'Nothing is lost' }, answers: [{ text: out ? 'Sign in' : 'Look', does: { go: '/settings/connections' } }] };
  }
  if (/^Comic Vine (needs an API key|rejected access)$/.test(title)) return {
    side: 'backstage', waits: true, open: '/settings/integrations', words: { icon: 'key', title: title.includes('needs') ? 'Comic Vine needs a key' : 'Comic Vine needs a new key', line: 'New comics wait until then' }, answers: [{ text: 'Add key', does: { go: '/settings/integrations' } }],
  };
  if (title === 'Steam metadata matches need review') {
    const many = Number(first(/skipped (\d+)/, body) ?? 0);
    return { side: 'backstage', open, words: { icon: 'gamepad', title: many ? `${count(many, 'game')} ${many === 1 ? 'needs' : 'need'} a match` : 'Some games need a match', line: 'Steam and IGDB disagree' } };
  }
  const took = first(/^(.+) could not confirm a subtitle download$/, title);
  if (took) return { side: 'backstage', open, words: { icon: 'subtitles', title: 'Subtitles never arrived', line: `${took} took them, then nothing` } };
  const [, service, job] = /^(.+?) · (.+) needs review$/.exec(title) ?? [];
  if (service && job) {
    const again = job === 'Shared library' ? 'Scanning again' : 'Running again';
    return { side: 'backstage', waits: true, same: `job ${service} ${job}`, open, words: { ...warning, title: `${jobs[job] ?? job} failed`, line: service }, answers: runs && subjectId ? [{ text: 'Run again', does: { send: `queue/${subjectId}/retry`, body: {} }, then: { icon: 'refresh', title: again, line: service } }] : undefined };
  }
  return { side: 'backstage', open, words: plain(entry, 'warning') };
}

/** The note for anything the server can send, also for what it cannot send yet. */
export function noteOf(entry: NotificationEntry, can: Can = {}): Told {
  const { title, art, faces, who } = knownOf(entry), { subjectId, friend, media } = entry;
  const told = (words: Words, more: Partial<Told> = {}): Told => ({ side: 'activity', words, open: entry.destination ?? undefined, ...more });
  switch (entry.kind) {
    case 'synced-invite': return told({ faces, icon: 'party', art, title: `${who} saved you a seat`, line: title || undefined }, {
      waits: true, caption: true, party: subjectId ?? undefined,
      answers: subjectId ? [{ text: 'Join', tone: 'success', does: { join: subjectId }, then: { faces, art, title: 'You’re in', line: [title, entry.actor && `with ${who}`].filter(Boolean).join(', ') || undefined } }] : undefined,
    });
    case 'friend-accepted': {
      const words = { faces, icon: 'friends', art: friend?.backgroundArtwork } as const;
      if (entry.title === 'Your invitee joined Coast') return told({ ...words, title: `${who} joined Coast`, line: 'With your invite, so you’re friends' });
      if (entry.title === 'You and your inviter are now friends') return told({ ...words, title: `You and ${who} are friends`, line: 'You joined with their invite' });
      return told({ ...words, title: `${who} said yes` });
    }
    case 'recommendation': return told({ faces, icon: 'friends', art, title: `${who} thinks you’d like this`, line: title || undefined }, {
      open: media?.href,
      answers: subjectId ? [{ text: 'Save', icon: 'bookmark', tone: 'success', does: { send: `social/recommendations/${subjectId}`, body: { action: 'save' } }, then: { faces, art, title: 'Saved for later', line: `${title ? `${title}, ` : ''}from ${who}` } }] : undefined,
    });
    case 'reaction': return reaction(entry);
    case 'planning': return plan(entry, can);
    case 'request': return request(entry, can);
    case 'availability': {
      const name = media?.title ?? first(/^(.+) was added to your library$/, entry.title) ?? 'Something new';
      return told({ art, icon: 'collection', title: `${name} is here`, line: 'You kept it for later' }, { answers: play(entry, name, can) });
    }
    case 'sync': return sync(entry);
    case 'external-action': return trouble(entry, can);
    case 'administrator': return told(plain(entry, 'shield'));
    // The server does not say which day.
    case 'membership-expiry': return told({ icon: 'key', title: 'Your access ends soon', line: 'Ask whoever runs Coast to renew it' });
    // Someone was let in on a device nobody knows. Whoever says it wasn't them goes on to Security, for a new password.
    case 'sign-in': return told({ icon: 'warning', tone: 'warning', title: 'New sign-in', line: entry.body || undefined }, {
      waits: !!subjectId, open: '/settings/account',
      answers: subjectId ? [
        { text: 'That was me', icon: 'check', tone: 'success', does: { send: `security/devices/${subjectId}/settle`, body: { mine: true } }, then: { icon: 'check', tone: 'success', title: 'Good to know' } },
        { text: 'Not me', icon: 'close', tone: 'danger', does: { send: `security/devices/${subjectId}/settle`, body: { mine: false } }, then: { icon: 'shield', title: 'That device is signed out' }, leads: '/settings/account#stolen' },
      ] : undefined,
    });
    // A home changes hands only on its page, where it says what that does.
    case 'home-handover': return told(plain(entry, 'home'), subjectId ? { waits: true, answers: entry.destination ? [{ text: 'Look', icon: 'home', does: { go: entry.destination } }] : undefined } : {});
    // Someone with a new account of their own would like more than came along. What they get is chosen among what people ask for.
    case 'access-request': return told({ ...plain(entry, 'key'), line: 'They have their own account now' }, { side: 'backstage', waits: true, answers: [{ text: 'Look', icon: 'key', does: { go: '/backstage/people' } }] });
    case 'access-answer': return told(plain(entry, 'library'));
    // Something that failed once, kept by the classic interface. It was said when it happened.
    case 'action-feedback': return told(plain(entry, 'warning'), { out: true });
    // What an automation says. A question of one keeps its answers until it is answered.
    case 'automation': return told(plain(entry, 'sparkle'));
    case 'automation-keep': return told(plain(entry, 'eyeOff'), { answers: asks(entry, [['Keep it', 'keep-it', 'It stays'], ['Let it go', 'let-it-go', 'Thanks for saying']]) });
    case 'automation-still': return told(plain(entry, 'eye'), { answers: asks(entry, [['Still here', 'accept', 'Enjoy']]) });
    case 'automation-admin': return told(plain(entry, 'shield'), { answers: asks(entry, [['Approve', 'accept', 'Approved'], ['Decline', 'decline', 'Declined']]) });
    default: return told(plain(entry));
  }
}
/** The answers to a question an automation asked. */
function asks(entry: NotificationEntry, ways: [text: string, way: string, then: string][]): Answer[] | undefined {
  return entry.subjectId ? ways.map(([text, way, then], at) => ({ text, tone: at ? undefined : 'success', does: { send: `automations/asks/${entry.subjectId}`, body: { way } }, then: { icon: 'check', tone: 'success', title: then } })) : undefined;
}

/** Someone who wants to be friends. The server keeps those with friends, not with the rest. */
export function askOf({ id, username, avatar, backgroundArtwork }: FriendEntry): Told {
  const faces: Face[] = [{ name: username, art: avatar ?? undefined }], send = `social/friends/${id}`;
  return {
    side: 'activity', waits: true, words: { faces, art: backgroundArtwork, title: `${username} wants to be friends` },
    answers: [
      { text: 'Accept', icon: 'check', tone: 'success', does: { send, body: { action: 'accept' } }, then: { faces, title: `You and ${username} are friends` } },
      { text: 'Decline', icon: 'close', tone: 'danger', does: { send, body: { action: 'decline' } }, then: { faces, title: 'Declined' } },
    ],
  };
}

/** Several with the same `same`, the newest first, as the one note they are. */
export function together(all: Told[]): Told {
  const newest = all[0]!, { words } = newest;
  if (all.length < 2) return newest;
  if (newest.felt) {
    const faces = all.flatMap((told) => told.words.faces ?? []).filter(({ name }, at, them) => them.findIndex((one) => one.name === name) === at);
    return { ...newest, words: { ...words, faces, title: reacted(faces.map(({ name }) => name), all.map(({ felt }) => felt?.sign ?? ''), newest.felt.what) } };
  }
  return newest.side === 'backstage' ? { ...newest, words: { ...words, line: `${words.line}, ${all.length} times now` } } : newest;
}
