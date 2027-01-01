// What Coast's server tells someone, as the note it is in the new interface. Only words and what an answer asks for: what happens then is up to the history. No looks in here.
import type { Face, IconName, NoteAction, NoteContent } from 'coastal';
import type { NotificationEntry } from '#lib/notifications/model.js';
import type { NoticeKind } from '#lib/notifications/calm.js';
import type { FriendEntry } from '#lib/social/model.js';
import { largeOf, picturedAs, type Standing } from '../pictures';
import { says } from '../planning/moments';
import type { Talk } from '../together/model';
import { many as count, time, weekday } from '../when';
import { written } from 'coastal/plain';

/** Yours and your friends', or for whoever runs the server. */
export type Side = 'activity' | 'backstage';
export type Words = Omit<NoteContent, 'id' | 'actions' | 'open' | 'stays' | 'own' | 'ends'>;
/** What an answer does: ask the server something, go somewhere, or leave it to whoever plays, plans and holds parties. */
export type Does = { send: string; body: Record<string, unknown> } | { go: string } | { join: string } | { play: string } | { start: string } | { along: string };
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
  /** A reply opens the same side as the conversation on its title. */
  talk?: Talk;
  /** Those with the same one are one note, like everyone who loved the same rating. */
  same?: string;
  /** The sign someone gave, and what for. */
  felt?: { sign: string; what: string };
  /** Which party it invites to. */
  party?: string;
  /** Next to others of its kind it is one of several, and those are one row. */
  kin?: Kin;
  /** Whose they are, where only those of the same one are one row: an automation. */
  by?: string;
  /** What it is about, by name: a title, or a job. */
  about?: string;
  /** Said also while someone watches or is Busy: it is about right now. */
  passes?: boolean;
  /** Said once, also to someone who only comes by later. */
  once?: boolean;
  /** Said, and never a row. */
  passing?: boolean;
  /** What fewer of it would be about, and whose. */
  from?: { kind: NoticeKind; id?: string; name?: string };
  /** What is in it, for one notice about several. */
  holds?: { id: string; words: Words; open: string; answers?: Answer[] }[];
};
export type Kin = 'loved' | 'tips' | 'friends' | 'ready' | 'here' | 'sync' | 'jobs' | 'automation';
/** What makes two of them neighbours of a kind. */
export const kinOf = ({ kin, by }: Told) => kin && (by ? `${kin} ${by}` : kin);
/** What this person, and this version of the interface, can do. An answer nobody can carry out is not offered. */
export type Can = { runs?: boolean; plays?: boolean; starts?: boolean; joins?: boolean };

/** Ana. Ana and Theo. Ana, Theo and Wren. Ana, Theo and 3 others. */
export function names(all: string[]): string {
  // by hand: three names still read at a glance
  const said = all.length > 3 ? [...all.slice(0, 2), `${all.length - 2} others`] : all;
  return said.length > 1 ? `${said.slice(0, -1).join(', ')} and ${said.at(-1)}` : said[0] ?? 'Someone';
}
const first = (pattern: RegExp, text: string | null | undefined) => pattern.exec(text ?? '')?.[1];

/** A picture of what it is about, as that stands in the library. */
const artOf = (art: string | null | undefined, item: Standing) => largeOf(picturedAs(art, item)[0]);

type Known = { title: string; art?: string; faces?: Face[]; who: string };
function knownOf({ media, actor, body }: NotificationEntry): Known {
  // Without its title in the library, the server's own words start with it.
  const title = media?.title ?? body?.split(' · ')[0] ?? '';
  return { title, art: media ? artOf(media.artwork, media.card) : undefined, who: actor?.username ?? 'Someone', faces: actor ? [{ name: actor.username, art: actor.avatar ?? undefined }] : undefined };
}
/** The server's words as they are, for what has no note of its own, like all an automation says. About a title it has its picture. What went wrong keeps its sign. */
const plain = ({ title, body, media }: NotificationEntry, icon: IconName = 'bell'): Words => ({ icon, art: media && icon !== 'warning' ? artOf(media.artwork, media.card) : undefined, title: title || 'Something happened', line: body || undefined });

const did: Record<string, string> = { rating: 'your rating', favourite: 'your pin', watch: 'what you watched', listen: 'what you played', watchlist: 'what you saved' };
function reaction(entry: NotificationEntry): Told {
  const { title, art, faces, who } = knownOf(entry), it = entry.activity?.captionActivity;
  const what = did[it?.kind ?? ''] ?? 'your activity', rated = it?.kind === 'rating' && first(/([\d.]+)\/5/, it.detail);
  const sign = entry.reaction ?? first(/^Reacted (\S+)/, entry.title) ?? '';
  return {
    side: 'activity', kin: 'loved', about: title || undefined, from: fromOf(entry, 'reactions'), same: entry.subjectId ? `reaction ${entry.subjectId}` : undefined, felt: { sign, what }, open: entry.media?.href,
    words: { faces, art, title: reacted([who], [sign], what), line: [title, rated && `${rated} out of 5`].filter(Boolean).join(', ') || undefined },
  };
}
/** Whose it is, for whoever wants to hear less of them. */
const fromOf = ({ actor }: NotificationEntry, kind: NoticeKind): Told['from'] => ({ kind, id: actor?.id, name: actor?.username });
export const reacted = (who: string[], signs: string[], what: string) => {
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
  // Pressed, it opens that request beside the page.
  const told = (words: Words, more: Partial<Told> = {}): Told => ({ side: 'activity', open: entry.subjectId ? `/requests?one=${entry.subjectId}` : entry.media?.href ?? entry.destination ?? undefined, words, from: { kind: 'requests' }, same: entry.subjectId ? `request ${entry.subjectId}` : undefined, about: known || undefined, ...more });
  /** What an admin wrote with a no comes after the title. */
  const why = entry.body?.split(' · ').slice(1).join(' · ');
  switch (state) {
    // You asked a moment ago, so you know.
    case 'pending': return told({ art, title: `Asked for ${title}`, line: 'Waiting for a yes' }, { out: true });
    case 'approved': return told({ art, title: `${title} is approved`, line: 'Coast tells you when it’s ready' });
    case 'processing': return told({ art, title: `${title} is coming`, line: 'Coast tells you when it’s ready' });
    case 'available': return told({ art, title: `${title} is ready`, line: 'You asked for it' }, { kin: 'ready', answers: play(entry, title, can) });
    case 'declined': return told({ art, title: `${title} has to wait`, line: why || 'Your request was declined' }, { answers: entry.media ? [{ text: 'Ask again', does: { go: `/requests?ask=${entry.media.id}` } }] : undefined });
    case 'failed': return told({ icon: 'warning', tone: 'warning', title: `${title} didn’t arrive`, line: 'Something went wrong on the way' });
    case 'cancelled': return told({ art, title: 'Your request was cancelled', line: known || undefined });
    default: return told(plain(entry));
  }
}
const play = ({ media }: NotificationEntry, title: string, { plays }: Can): Answer[] | undefined =>
  (plays && media ? [{ text: 'Play', icon: 'play', tone: 'success', does: { play: media.id }, then: { art: artOf(media.artwork, media.card), title: `Playing ${title}` } }] : undefined);

/** `25 Dec 2026, 20:00 UTC` as a moment. */
function momentIn(body: string | null) {
  const [, date, time] = /^(\d{1,2} \w+ \d{4}), (\d{2}:\d{2}) UTC/.exec(body ?? '') ?? [];
  // The server writes Sept, which not every browser reads back.
  const at = date ? new Date(`${date.replace('Sept', 'Sep')} ${time} UTC`) : undefined;
  return at && !Number.isNaN(at.getTime()) ? at : undefined;
}
/** On the clock of whoever reads it. */
function planned(body: string | null, title: string) {
  const at = momentIn(body);
  if (!at) return title || undefined;
  const when = `${weekday(at)} at ${time(at)}`;
  return [title, when].filter(Boolean).join(', ');
}
/** What happens to a party that is planned: the words the server says it with, how it reads here, and whether it is about when. */
const parties: [says: RegExp, reads: (who: string) => string, when?: boolean][] = [
  [/^(.+) asks you along$/, (who) => `${who} asks you along`, true], [/^(.+) moved the party$/, (who) => `${who} moved the party`, true], [/^(.+) picked the time$/, (who) => `${who} picked the time`, true],
  [/^(.+) keeps the time$/, (who) => `${who} keeps the time`, true], [/^(.+) changed what’s on$/, (who) => `${who} changed what’s on`], [/^(.+) called off the party$/, (who) => `${who} called off the party`],
  [/^(.+) is coming$/, (who) => `${who} is coming`], [/^(.+) chose when$/, (who) => `${who} says when`], [/^(.+) can’t come$/, (who) => `${who} can’t come`], [/^(.+) asks for another time$/, (who) => `${who} asks for another time`, true],
  [/^(.+)’s party is coming up$/, (who) => `${who}’s party is coming up`, true], [/^(.+) suggests something$/, (who) => `${who} suggests something`], [/^(.+) brings .+$/, (who) => `${who} brings someone`],
];
function party(entry: NotificationEntry): Told | undefined {
  const { title, art, who, faces } = knownOf({ ...entry, body: null }), { subjectId: id } = entry;
  const soon = first(/^(.+)’s party is about to start$/, entry.title), open = entry.destination ?? undefined;
  if (soon) return { side: 'activity', caption: true, passes: true, open, words: { art, icon: 'party', title: `${soon}’s party is about to start`, line: title || undefined } };
  // Your own has nobody else's name in front.
  if (entry.title === 'Your party is coming up') { const at = momentIn(entry.body); return { side: 'activity', open, words: { art, icon: 'party', title: entry.title, line: [title, at && says(at.toISOString())].filter(Boolean).join(', ') || undefined } }; }
  for (const [pattern, reads, when] of parties) {
    const name = first(pattern, entry.title), at = when && momentIn(entry.body);
    if (!name) continue;
    const asks = entry.title.endsWith('asks you along'), choose = asks && !at, own = first(/ brings (.+)$/, entry.title) ?? (entry.title.endsWith('suggests something') ? entry.body : undefined), line = own || [title, at ? says(at.toISOString()) : choose && 'say when you can'].filter(Boolean).join(', ') || undefined;
    return {
      side: 'activity', from: fromOf(entry, 'plans'), waits: asks || undefined, about: title || undefined, open, words: { faces: who === name ? faces : [{ name }], art, icon: 'party', title: reads(name), line },
      answers: !asks || !id ? undefined : choose ? (open ? [{ text: 'When?', does: { go: open } }] : undefined) : [
        { text: 'I’m in', tone: 'success', does: { send: `planning/parties/${id}`, body: { action: 'answer', answer: 'yes' } }, then: { faces: [{ name }], art, title: 'You’re in', line } },
        { text: 'Can’t go', icon: 'close', tone: 'danger', does: { send: `planning/parties/${id}`, body: { action: 'answer', answer: 'no' } }, then: { faces: [{ name }], art, title: `${name} knows you can’t`, line: title || undefined } },
      ],
    };
  }
}
function plan(entry: NotificationEntry, { starts }: Can): Told {
  const known = party(entry);
  if (known) return known;
  const { title, art } = knownOf({ ...entry, body: null }), host = first(/^(.+) planned a party$/, entry.title);
  if (host) return { side: 'activity', from: fromOf(entry, 'plans'), open: entry.destination ?? undefined, words: { faces: [{ name: host }], art, title: `${host} planned a party`, line: planned(entry.body, title) } };
  if (entry.title !== 'Your plan is coming up') return { side: 'activity', open: entry.destination ?? undefined, words: plain(entry, 'calendar') };
  return {
    side: 'activity', caption: true, passes: true, open: entry.destination ?? undefined, words: { art, icon: 'calendar', title: 'Your plan is about to start', line: title || undefined },
    answers: starts && entry.subjectId ? [{ text: 'Start', icon: 'play', tone: 'success', does: { start: entry.subjectId }, then: { art, title: title ? `Playing ${title}` : 'Your plan is on' } }] : undefined,
  };
}

function sync(entry: NotificationEntry): Told {
  const told = (words: Words): Told => ({ side: 'activity', kin: 'sync', from: { kind: 'sync' }, open: entry.destination ?? undefined, words });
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
    side: 'backstage', waits: true, open: '/backstage/services/comicvine', words: { icon: 'key', title: title.includes('needs') ? 'Comic Vine needs a key' : 'Comic Vine needs a new key', line: 'New comics wait until then' }, answers: [{ text: 'Add key', does: { go: '/backstage/services/comicvine' } }],
  };
  if (title === 'Steam metadata matches need review') {
    const many = Number(first(/skipped (\d+)/, body) ?? 0);
    return { side: 'backstage', open, words: { icon: 'gamepad', title: many ? `${count(many, 'game')} ${many === 1 ? 'needs' : 'need'} a match` : 'Some games need a match', line: 'Steam and IGDB disagree' } };
  }
  const deaf = first(/^(.+) doesn’t get its news$/, title);
  if (deaf) return { side: 'backstage', waits: true, open, words: { icon: 'broadcast', title: `${deaf} doesn’t get its news`, line: body ?? undefined }, answers: open ? [{ text: 'Look', does: { go: open } }] : undefined };
  const took = first(/^(.+) could not confirm a subtitle download$/, title);
  if (took) return { side: 'backstage', open, words: { icon: 'subtitles', title: 'Subtitles never arrived', line: `${took} took them, then nothing` } };
  const [, service, job] = /^(.+?) · (.+) needs review$/.exec(title) ?? [];
  if (service && job) {
    const again = job === 'Shared library' ? 'Scanning again' : 'Running again';
    // Trying again does not help until someone signs in there again. Anything else may pass by itself, so that only counts.
    return { side: 'backstage', kin: 'jobs', about: jobs[job] ?? job, waits: body?.startsWith('Authentication failed') || undefined, same: `job ${service} ${job}`, open, words: { ...warning, title: `${jobs[job] ?? job} failed`, line: service }, answers: runs && subjectId ? [{ text: 'Run again', does: { send: `queue/${subjectId}/retry`, body: {} }, then: { icon: 'refresh', title: again, line: service } }] : undefined };
  }
  return { side: 'backstage', open, words: plain(entry, 'warning') };
}

/** The note for anything the server can send, also for what it cannot send yet. */
export function noteOf(entry: NotificationEntry, can: Can = {}): Told {
  const { title, art, faces, who } = knownOf(entry), { subjectId, friend, media } = entry;
  const told = (words: Words, more: Partial<Told> = {}): Told => ({ side: 'activity', words, open: entry.destination ?? undefined, ...more });
  switch (entry.kind) {
    case 'synced-invite': return told({ faces, icon: 'party', art, title: `${who} saved you a seat`, line: title || undefined }, {
      waits: true, caption: true, passes: true, party: subjectId ?? undefined, about: title || undefined,
      answers: subjectId ? [{ text: 'Join', tone: 'success', does: { join: subjectId }, then: { faces, art, title: 'You’re in', line: [title, entry.actor && `with ${who}`].filter(Boolean).join(', ') || undefined } }] : undefined,
    });
    case 'friend-accepted': {
      const words = { faces, icon: 'friends', art: friend?.backgroundArtwork } as const, more = { kin: 'friends', from: { kind: 'friends' } } as const;
      if (entry.title === 'Your invitee joined Coast') return told({ ...words, title: `${who} joined Coast`, line: 'With your invite, so you’re friends' }, more);
      if (entry.title === 'You and your inviter are now friends') return told({ ...words, title: `You and ${who} are friends`, line: 'You joined with their invite' }, more);
      return told({ ...words, title: `${who} said yes` }, more);
    }
    case 'recommendation': return told({ faces, icon: 'friends', art, title: entry.note && title ? `${who} sent you ${title}` : `${who} thinks you’d like this`, line: entry.note ? `“${entry.note}”` : title || undefined }, {
      open: media?.href, kin: 'tips', about: title || undefined, from: fromOf(entry, 'tips'),
      answers: subjectId ? [{ text: 'Save', icon: 'bookmark', tone: 'success', does: { send: `social/recommendations/${subjectId}`, body: { action: 'save' } }, then: { faces, art, title: 'Saved for later', line: `${title ? `${title}, ` : ''}from ${who}` } }] : undefined,
    });
    case 'profile-ask': return told({ faces, icon: 'eye', title: `${who} would like to see your profile`, line: 'You keep it closed for now' }, {
      from: { kind: 'friends' }, answers: [{ text: 'Look', icon: 'eye', does: { go: '/settings/privacy' } }],
    });
    // Someone who opened a link you shared. They may have no account, so the server says who it was in its own words.
    case 'shared-link': return told({ faces, icon: 'link', art, title: entry.title, line: entry.body || title || undefined });
    case 'reaction': return reaction(entry);
    case 'word-reply': {
      const topic = media && { id: media.id, name: media.title, href: media.href, wide: media.artwork ?? '' };
      const what = entry.replyTo === 'review' ? 'your review' : 'your comment';
      return told({ faces, art, icon: 'chat', title: `${who} answered ${what}`, line: title || undefined }, {
        from: fromOf(entry, 'reactions'), about: title || undefined,
        talk: topic ? entry.reviewId ? { view: 'review', title: topic, reviewId: entry.reviewId }
          : { view: 'comments', title: topic } : undefined,
      });
    }
    // Joining says what the others see of you, so a yes leads on to the club, where that can be switched off.
    case 'club-invite': {
      const club = entry.club?.name ?? entry.body ?? 'a club', send = `clubs/${subjectId}`;
      return told({ faces, icon: 'friends', title: `${who} asks you into ${club}`, line: 'Watch, read and play together' }, {
        waits: true, from: { kind: 'friends' }, about: club, same: `club ${subjectId}`, open: '/for-you?view=friends',
        answers: subjectId ? [
          { text: 'Join', icon: 'check', tone: 'success', does: { send, body: { action: 'answer', join: true } }, then: { faces, icon: 'friends', title: `You’re in ${club}` }, leads: `/clubs/${subjectId}` },
          { text: 'No thanks', icon: 'close', tone: 'danger', does: { send, body: { action: 'answer', join: false } }, then: { icon: 'friends', title: `Not ${club}, then`, line: `${who} can ask again` } },
        ] : undefined,
      });
    }
    case 'club-news': return told({ faces, icon: 'friends', art, title: title ? `${entry.club?.name ?? 'Your club'} begins ${title}` : entry.title, line: entry.actor ? `${who} picked it` : undefined }, { from: fromOf(entry, 'plans'), about: title || undefined, open: subjectId ? `/clubs/${subjectId}` : undefined });
    case 'club-reply': return told({ faces, icon: 'chat', art, title: `${who} answered your comment`, line: [title, entry.club && `in ${entry.club.name}`].filter(Boolean).join(', ') || undefined }, {
      from: fromOf(entry, 'reactions'), about: title || undefined, open: subjectId ? `/clubs/${subjectId}${entry.club?.track ? `?talk=${entry.club.track}` : ''}` : undefined,
    });
    case 'planning': return plan(entry, can);
    case 'request': return request(entry, can);
    // Someone says once a day that they still want what they asked for. It opens where it can be answered. The title has their name, also for whoever isn't friends with them.
    case 'request-bump': return told({ faces, icon: 'ticket', art, title: entry.actor && title ? `${who} still wants ${title}` : entry.title, line: entry.body && entry.body !== title && media ? entry.body : 'They bumped their request' }, { side: 'backstage', from: { kind: 'requests' }, open: subjectId ? `/requests?answer=${subjectId}` : '/requests', same: `bump ${subjectId}`, about: title || undefined });
    // It was asked for with "Automatic removal", and everyone who wanted it is done with it.
    case 'request-remove': return told({ icon: 'trash', art, title: entry.title, line: entry.body ?? undefined }, { side: 'backstage', from: { kind: 'requests' }, open: media?.href, same: `remove ${subjectId}`, about: title || undefined });
    // Something is wrong with a title. The first is for whoever has the problem, the second for whoever looks after it.
    case 'report': return told({ icon: 'flag', art, title: entry.title, line: entry.body ?? undefined }, { from: { kind: 'reports' }, open: subjectId ? `/reports?one=${subjectId}` : '/reports', same: `report ${subjectId}`, about: title || undefined });
    case 'report-told': return told({ icon: 'flag', art, title: entry.title, line: entry.body ?? undefined }, { side: 'backstage', from: { kind: 'reports' }, open: subjectId ? `/reports?answer=${subjectId}` : '/reports', same: `report-told ${subjectId}`, about: title || undefined });
    // A profile in their home wants something, and they answer first.
    case 'home-request': return told({ faces, icon: 'ticket', art, title: entry.title || 'A request from your home', line: 'Needs your yes' }, { from: { kind: 'requests' }, open: subjectId ? `/requests?answer=${subjectId}` : '/requests', same: `home ${subjectId}`, about: title || undefined });
    case 'availability': {
      const name = media?.title ?? first(/^(.+) was added to your library$/, entry.title) ?? 'Something new';
      return told({ art, icon: 'collection', title: `${name} is here`, line: 'You kept it for later' }, { kin: 'here', about: name, from: { kind: 'new' }, answers: play(entry, name, can) });
    }
    case 'friend-near': {
      const { near, actor } = entry, same = near?.step === 'same', episode = first(/(S\d+ E\d+)$/, entry.body), show = near?.show || entry.body?.split(' · ')[0];
      return told({ faces, art, title: same ? `${who} is on your episode` : `${who} has almost caught up`, line: [show, same ? episode : '1 episode behind you'].filter(Boolean).join(', ') }, {
        once: true, open: media?.href, same: `near ${actor?.id} ${subjectId}`, about: show || undefined, from: fromOf(entry, 'near'),
        // While they can be joined it stays. It goes by itself once they stop.
        ...(can.joins && near?.open && actor?.id ? { waits: true, answers: [{ text: 'Join', tone: 'success', does: { along: actor.id }, then: { faces, art, title: 'You’re in', line: `${show}, with ${who}` } }] } : {}),
      });
    }
    case 'new-week': {
      const all = entry.episodes ?? [], shows = [...new Map(all.map((one) => [one.title, one])).values()];
      const holds: NonNullable<Told['holds']> = all.map(({ id, title: name, line, href, artwork, available, canOpen }) => ({ id, open: href, words: { art: artOf(artwork, { available, canOpen }), icon: 'tv', title: name, line }, answers: can.plays ? [{ text: 'Play', icon: 'play', tone: 'success', does: { play: id }, then: { art: artOf(artwork, { available, canOpen }), title: `Playing ${name}`, line } }] : undefined }));
      return told({ faces: shows.map(({ title: name, artwork, available, canOpen }) => ({ name, art: artOf(artwork, { available, canOpen }) })), art: artOf(shows[0]?.artwork, shows[0] ?? {}), icon: 'tv', big: all.length > 1 || undefined, title: all.length === 1 ? '1 new episode this week' : all.length ? `${all.length} new episodes this week` : entry.title, line: names(shows.map(({ title: name }) => name)) }, {
        once: true, from: { kind: 'episodes' }, ...(all.length === 1 ? { open: holds[0]!.open, answers: holds[0]!.answers } : { holds }),
      });
    }
    case 'backstage-day': return { side: 'backstage', out: true, passing: true, once: true, words: { icon: 'server', title: 'Backstage, last night', line: entry.body || undefined, news: Number(first(/(\d+) needs? you$/, entry.body)) || undefined } };
    case 'sync': return sync(entry);
    case 'external-action': return trouble(entry, can);
    case 'administrator': return told(plain(entry, 'shield'), { from: { kind: 'notices' } });
    // The server does not say which day.
    case 'membership-expiry': return told({ icon: 'key', title: 'Your access ends soon', line: 'Ask whoever runs Coast to renew it' });
    // Someone was let in on a device nobody knows. Whoever says it wasn't them goes on to Security, for a new password.
    case 'sign-in': return told({ icon: 'warning', tone: 'warning', title: 'New sign-in', line: entry.body || undefined }, {
      waits: !!subjectId, passes: true, open: '/settings/account',
      answers: subjectId ? [
        { text: 'That was me', icon: 'check', tone: 'success', does: { send: `security/devices/${subjectId}/settle`, body: { mine: true } }, then: { icon: 'check', tone: 'success', title: 'Good to know' } },
        { text: 'Not me', icon: 'close', tone: 'danger', does: { send: `security/devices/${subjectId}/settle`, body: { mine: false } }, then: { icon: 'shield', title: 'That device is signed out' }, leads: '/settings/account#stolen' },
      ] : undefined,
    });
    // A home changes hands only on its page, where it says what that does.
    case 'home-handover': return told(plain(entry, 'home'), subjectId ? { waits: true, answers: entry.destination ? [{ text: 'Look', icon: 'home', does: { go: entry.destination } }] : undefined } : {});
    // Someone wants them in their home. Its page says what that means, and there they answer.
    case 'home-invitation': return told(plain(entry, 'home'), subjectId ? { waits: true, answers: entry.destination ? [{ text: 'Look', icon: 'home', does: { go: entry.destination } }] : undefined } : {});
    // The owner of a home asks for someone in it who gets an account of their own. What they get is chosen among what people ask for.
    case 'access-request': return told(plain(entry, 'key'), { side: 'backstage', waits: true, answers: [{ text: 'Look', icon: 'key', does: { go: '/backstage/people' } }] });
    case 'access-answer': return told(plain(entry, entry.destination === '/settings/playback' ? 'hd' : 'library'));
    // Something that failed once, kept by the classic interface. It was said when it happened.
    case 'action-feedback': return told(plain(entry, 'warning'), { out: true });
    // What an automation says. About the server it is for whoever runs it. A question of one keeps its answers until it is answered.
    case 'automation': return told(plain(entry, 'sparkle'), { side: entry.automation?.server && can.runs ? 'backstage' : 'activity', ...(entry.automation && { kin: 'automation', by: entry.automation.id }) });
    case 'automation-keep': return told(plain(entry, 'eyeOff'), { answers: asks(entry, [['Keep it', 'keep-it', 'It stays'], ['Let it go', 'let-it-go', 'Thanks for saying']]) });
    case 'automation-still': return told(plain(entry, 'eye'), { passes: true, answers: asks(entry, [['Still here', 'accept', 'Enjoy']]) });
    case 'automation-ask': return told(plain(entry, 'sparkle'), { answers: asks(entry, [['Yes', 'yes', 'Answered'], ['No', 'no', 'Answered']]) });
    case 'automation-pick': return told(plain(entry, 'eye'), { answers: asks(entry, [['Keep', 'keep', 'It stays'], ['Pause', 'pause', 'Answered'], ['Drop', 'drop', 'Answered']]) });
    case 'automation-in': return told(plain(entry, 'party'), { answers: asks(entry, [['I’m in', 'in', 'You’re in'], ['Not this time', 'out', 'Maybe next time']]) });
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

/** `on Monday`, or the date once that was longer ago. */
const dayOf = (at: number, now: number) => written(at, now - at < 6 * 86_400_000 ? { weekday: 'long' } : { day: 'numeric', month: 'long' });
const dayName = (at: number, now: number) => (new Date(at).toDateString() === new Date(now).toDateString() ? 'today' : `on ${dayOf(at, now)}`);
/** A request moves along instead of adding another row, so it says how long it took. `at` is when each of it happened. */
function along(newest: Told, at: number[], now: number): Told {
  const asked = Math.min(...at), here = Math.max(...at), ready = newest.kin === 'ready';
  if (new Date(asked).toDateString() === new Date(ready ? here : now).toDateString()) return newest;
  if (ready) return { ...newest, words: { ...newest.words, line: `Asked ${dayName(asked, now)}, here ${dayName(here, now)}` } };
  return /is approved$|is coming$/.test(newest.words.title) ? { ...newest, words: { ...newest.words, line: `Asked ${dayName(asked, now)}` } } : newest;
}
/** Several with the same `same`, the newest first, as the one note they are. `at` is when each happened. */
export function together(all: Told[], at: number[] = [], now = Date.now()): Told {
  const newest = all[0]!, { words } = newest;
  if (all.length < 2) return newest;
  if (newest.same?.startsWith('request ') && at.length) return along(newest, at, now);
  if (newest.felt) {
    const faces = all.flatMap((told) => told.words.faces ?? []).filter(({ name }, at, them) => them.findIndex((one) => one.name === name) === at);
    return { ...newest, words: { ...words, faces, title: reacted(faces.map(({ name }) => name), all.map(({ felt }) => felt?.sign ?? ''), newest.felt.what) } };
  }
  return newest.side === 'backstage' ? { ...newest, words: { ...words, line: `${words.line}, ${all.length} times now` } } : newest;
}
