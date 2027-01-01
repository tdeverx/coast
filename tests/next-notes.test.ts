import { describe, expect, test } from 'bun:test';
import type { NotificationEntry } from '#lib/notifications/model.js';
import type { FriendEntry } from '#lib/social/model.js';
import { askOf, names, noteOf, together, type Told } from '../src/next/notes/kinds';
import { didOf, noteWords } from '../src/next/notes/local';
import { writeAs } from 'coastal/plain';

writeAs('en-GB');

const film = { id: 'w1', title: 'Night Ferry', href: '/media/w1', artwork: '/a.jpg', availability: 'available', stale: false, card: {} as never };
const wren = { username: 'wren', avatar: null, status: 'offline' as const };
const entry = (kind: string, title: string, more: Partial<NotificationEntry> = {}): NotificationEntry => ({
  id: 'n1', kind, title, body: null, createdAt: '2026-01-02T10:00:00.000Z', readAt: null, locked: false, actor: null, media: null, sourceLabel: null, destination: null, requestState: null, sessionState: null, actions: [], subjectId: 's1', ...more,
});
const about = { media: film, actor: wren };
test('an answer opens its original conversation without quoting any words', () => {
  const comment = noteOf(entry('word-reply', 'A friend answered your comment', { ...about, body: 'Never a preview' }));
  expect(comment.words).toMatchObject({ title: 'wren answered your comment', line: film.title });
  expect(comment.talk).toMatchObject({ view: 'comments', title: { id: film.id } });
  expect(JSON.stringify(comment)).not.toContain('Never a preview');
  const review = noteOf(entry('word-reply', 'A friend answered your review', { ...about, reviewId: 'r1', replyTo: 'review' }));
  expect(review.words.title).toBe('wren answered your review');
  expect(review.talk).toMatchObject({ view: 'review', reviewId: 'r1', title: { id: film.id } });
});
const job = entry('external-action', 'Home · Shared library needs review', { body: 'The service is unavailable.', destination: '/settings/jobs' });

type Row = [what: string, entry: NotificationEntry, title: string, line: string | undefined, is?: Partial<Pick<Told, 'side' | 'waits' | 'caption' | 'out'>>];
/** Everything the server sends today. */
const all: Row[] = [
  ['an invite', entry('synced-invite', 'Join a party', about), 'wren saved you a seat', 'Night Ferry', { waits: true, caption: true }],
  ['a yes', entry('friend-accepted', 'Friend request accepted', about), 'wren said yes', undefined],
  ['someone you invited', entry('friend-accepted', 'Your invitee joined Coast', about), 'wren joined Coast', 'With your invite, so you’re friends'],
  ['who invited you', entry('friend-accepted', 'You and your inviter are now friends', about), 'You and wren are friends', 'You joined with their invite'],
  ['a recommendation', entry('recommendation', 'wren sent you a recommendation', about), 'wren thinks you’d like this', 'Night Ferry'],
  ['a heart', entry('reaction', 'Reacted ❤️ to your activity', about), 'wren loved your activity', 'Night Ferry'],
  ['another sign', entry('reaction', 'Reacted 🔥 to your activity', about), 'wren reacted 🔥 to your activity', 'Night Ferry'],
  ['your plan', entry('planning', 'Your plan is coming up', { media: film }), 'Your plan is about to start', 'Night Ferry', { caption: true }],
  ['your party, later', entry('planning', 'Your party is coming up', { media: film }), 'Your party is coming up', 'Night Ferry'],
  ['a party you go to, later', entry('planning', 'wren’s party is coming up', about), 'wren’s party is coming up', 'Night Ferry'],
  ['a party you go to, now', entry('planning', 'wren’s party is about to start', about), 'wren’s party is about to start', 'Night Ferry', { caption: true }],
  ['a suggestion', entry('planning', 'wren suggests something', { ...about, body: 'Saltglass' }), 'wren suggests something', 'Saltglass'],
  ['someone brought', entry('planning', 'wren brings Ines', about), 'wren brings someone', 'Ines'],
  ['asked', entry('request', 'Request pending approval', { media: film }), 'Asked for Night Ferry', 'Waiting for a yes', { out: true }],
  ['approved', entry('request', 'Your request was accepted', { media: film }), 'Night Ferry is approved', 'Coast tells you when it’s ready'],
  ['coming', entry('request', 'Your request is in progress', { media: film }), 'Night Ferry is coming', 'Coast tells you when it’s ready'],
  ['ready', entry('request', 'Your requested title is ready to watch', { media: film }), 'Night Ferry is ready', 'You asked for it'],
  ['declined', entry('request', 'Your request was declined', { media: film }), 'Night Ferry has to wait', 'Your request was declined'],
  ['did not arrive', entry('request', 'Your request could not be completed', { media: film }), 'Night Ferry didn’t arrive', 'Something went wrong on the way'],
  ['cancelled', entry('request', 'Your request was cancelled', { media: film }), 'Your request was cancelled', 'Night Ferry'],
  ['added', entry('availability', 'Night Ferry was added to your library', { media: film }), 'Night Ferry is here', 'You kept it for later'],
  ['imported', entry('sync', 'Trakt import complete', { body: 'Imported 412 changes. 3 need review in Sync conflicts.' }), 'Everything from Trakt is in', '412 changes, 3 to check'],
  ['uncertain', entry('sync', 'Trakt Collection needs review'), 'Trakt and Coast disagree', 'Some of your collection to check'],
  ['changed there', entry('sync', 'Trakt Collection changed remotely'), 'Trakt and Coast disagree', 'Some of your collection to check'],
  ['cleanup', entry('sync', 'Trakt Collection cleanup available'), 'Titles to tidy on Trakt', 'Only ones Coast put there'],
  ['another source', entry('sync', 'Collection source selection changed'), 'Titles to tidy on Trakt', 'Only ones Coast put there'],
  ['a notice', entry('administrator', 'Coast restarts at 11', { body: 'Back in a minute' }), 'Coast restarts at 11', 'Back in a minute'],
  ['access', entry('membership-expiry', 'Your Coast membership expires soon'), 'Your access ends soon', 'Ask whoever runs Coast to renew it'],
  ['not sent', entry('external-action', 'Your media request could not be sent', { media: film }), 'Your request didn’t go out', 'Night Ferry', { waits: true }],
  ['signed out', entry('external-action', 'Check your Trakt connection', { body: 'Authentication failed. Reconnect this account.' }), 'Trakt signed you out', 'Nothing is lost', { waits: true }],
  ['kept out', entry('external-action', 'Check your Steam connection', { body: 'Access denied.' }), 'Steam needs a look', 'Nothing is lost', { waits: true }],
  ['a scan', job, 'A library scan failed', 'Home', { side: 'backstage' }],
  ['another job', entry('external-action', 'Trakt · List imports needs review'), 'List imports failed', 'Trakt', { side: 'backstage' }],
  ['no key', entry('external-action', 'Comic Vine needs an API key'), 'Comic Vine needs a key', 'New comics wait until then', { side: 'backstage', waits: true }],
  ['an old key', entry('external-action', 'Comic Vine rejected access'), 'Comic Vine needs a new key', 'New comics wait until then', { side: 'backstage', waits: true }],
  ['matches', entry('external-action', 'Steam metadata matches need review', { body: 'Coast skipped 4 conflicting IGDB matches.' }), '4 games need a match', 'Steam and IGDB disagree', { side: 'backstage' }],
  ['subtitles', entry('external-action', 'Home could not confirm a subtitle download'), 'Subtitles never arrived', 'Home took them, then nothing', { side: 'backstage' }],
  ['a home', entry('home-handover', 'Ana wants to give you their home', { subjectId: 'p', body: 'You would look after everyone in it.', destination: '/settings/account?view=profile&home=p' }), 'Ana wants to give you their home', 'You would look after everyone in it.', { waits: true }],
  ['a home that moved', entry('home-handover', 'Theo looks after the home now', { subjectId: null, body: 'You are still in it.' }), 'Theo looks after the home now', 'You are still in it.'],
  ['an invitation into a home', entry('home-invitation', 'Rowan wants you in their home', { subjectId: 'i', body: 'You keep your own account.', destination: '/settings/account?view=profile&home=i' }), 'Rowan wants you in their home', 'You keep your own account.', { waits: true }],
  ['an answer to one', entry('home-invitation', 'Mara is in your home now', { subjectId: null, body: 'They look after their own account.' }), 'Mara is in your home now', 'They look after their own account.'],
  ['someone who asks for access', entry('access-request', 'Ana asks for library access', { body: 'For Kid, who gets their own account.' }), 'Ana asks for library access', 'For Kid, who gets their own account.', { side: 'backstage', waits: true }],
  ['a profile that asks', entry('home-request', 'Kid wants Night Ferry', { subjectId: 'r', media: film }), 'Kid wants Night Ferry', 'Needs your yes'],
  ['what an admin said', entry('access-answer', 'Kid gets library access', { body: 'It starts with their own account.' }), 'Kid gets library access', 'It starts with their own account.'],
  ['an old failure', entry('action-feedback', 'Could not save.'), 'Could not save.', undefined, { out: true }],
  ['something new', entry('comet', 'A comet passed', { body: 'Look up' }), 'A comet passed', 'Look up'],
];

describe('what the server says', () => {
  for (const [what, it, title, line, is = {}] of all) test(what, () => {
    const told = noteOf(it);
    expect({ title: told.words.title, line: told.words.line }).toEqual({ title, line });
    expect({ side: told.side, waits: !!told.waits, caption: !!told.caption, out: !!told.out }).toEqual({ side: 'activity', waits: false, caption: false, out: false, ...is });
  });
  test('an empty one of any kind still says something', () => {
    for (const kind of [...new Set(all.map(([, it]) => it.kind)), '']) expect(noteOf(entry(kind, '', { subjectId: null })).words.title).toBeTruthy();
  });
  test('something always stands in front', () => {
    for (const [, it] of all) { const { words } = noteOf(it); expect(!!(words.faces || words.art || words.icon)).toBe(true); }
  });
  test('a party someone planned is on your own clock', () => {
    const { words } = noteOf(entry('planning', 'wren planned a party', { media: film, body: '5 Sept 2026, 20:00 UTC. You’ll get a separate invitation when the party starts.' }));
    const at = new Date('2026-09-05T20:00:00Z');
    expect(words.title).toBe('wren planned a party');
    expect(words.line).toBe(`Night Ferry, ${at.toLocaleDateString('en-GB', { weekday: 'long' })} at ${at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`);
  });
  test('a rating someone loved says which', () => {
    const activity = { captionActivity: { id: 'a', occurredAt: '', dateKnown: true, kind: 'rating', detail: '4.5/5' } } as never;
    expect(noteOf(entry('reaction', 'Reacted ❤️ to your activity', { ...about, activity })).words).toMatchObject({ title: 'wren loved your rating', line: 'Night Ferry, 4.5 out of 5' });
  });
});

describe('what can be answered', () => {
  const does = (it: NotificationEntry, can = {}) => noteOf(it, can).answers?.map((answer) => answer.does);
  test('only what someone can carry out', () => {
    const ready = entry('availability', 'Night Ferry was added to your library', { media: film });
    expect(does(ready)).toBeUndefined();
    expect(does(ready, { plays: true })).toEqual([{ play: 'w1' }]);
    expect(does(job)).toBeUndefined();
    expect(does(job, { runs: true })).toEqual([{ send: 'queue/s1/retry', body: {} }]);
  });
  test('a request that was not sent is asked for again on its page by whoever does not run the server', () => {
    const it = entry('external-action', 'Your media request could not be sent', { media: film });
    expect(does(it)).toEqual([{ go: '/media/w1' }]);
    expect(does(it, { runs: true })).toEqual([{ send: 'queue/s1/retry', body: {} }]);
  });
  test('a party, a recommendation and a friend', () => {
    expect(does(entry('synced-invite', 'Join a party', about))).toEqual([{ join: 's1' }]);
    expect(does(entry('recommendation', 'x', about))).toEqual([{ send: 'social/recommendations/s1', body: { action: 'save' } }]);
    const ask = askOf({ id: 'f1', username: 'wren', avatar: null } as FriendEntry);
    expect(ask.waits).toBe(true);
    expect(ask.answers?.map((answer) => answer.does)).toEqual([{ send: 'social/friends/f1', body: { action: 'accept' } }, { send: 'social/friends/f1', body: { action: 'decline' } }]);
  });
});

describe('several that are one', () => {
  const felt = (username: string, sign: string) => noteOf(entry('reaction', `Reacted ${sign} to your activity`, { media: film, actor: { ...wren, username } }));
  test('everyone who felt something about it', () => {
    expect(together([felt('ana', '❤️'), felt('theo', '❤️'), felt('ana', '❤️')]).words).toMatchObject({ title: 'ana and theo loved your activity', faces: [{ name: 'ana' }, { name: 'theo' }] });
    expect(together([felt('ana', '🔥'), felt('theo', '❤️')]).words.title).toBe('ana and theo reacted 🔥 ❤️ to your activity');
  });
  test('a job that keeps failing', () => expect(together([noteOf(job), noteOf(job), noteOf(job)]).words.line).toBe('Home, 3 times now'));
  test('names', () => {
    expect([names([]), names(['a']), names(['a', 'b']), names(['a', 'b', 'c']), names(['a', 'b', 'c', 'd', 'e'])]).toEqual(['Someone', 'a', 'a and b', 'a, b and c', 'a, b and 3 others']);
  });
});

test('what only this page knows', () => {
  expect(didOf('saved', { title: 'Night Ferry' })).toMatchObject({ title: 'Saved for later', line: 'Night Ferry' });
  expect(noteWords.failed('Your rating', 'No answer')).toMatchObject({ title: 'Your rating didn’t save', line: 'No answer' });
});

test('a bump says who still wants it, also for whoever is not their friend, and opens where it is answered', () => {
  const can = { friends: true, plays: true, runs: true } as never, bump = (more: Partial<NotificationEntry>) => noteOf(entry('request-bump', 'June still wants Night Ferry', { media: film, subjectId: 'r1', ...more }), can);
  expect(bump({ actor: null })).toMatchObject({ side: 'backstage', open: '/requests?answer=r1', words: { title: 'June still wants Night Ferry' } });
  expect(bump({ body: 'Night Ferry' })!.words.line).toBe('They bumped their request');
  expect(bump({ body: '3 people want it' })!.words.line).toBe('3 people want it');
  expect(bump({ actor: { ...wren, username: 'june' } })!.words.title).toContain('still wants Night Ferry');
});

test('what may be removed stands Backstage and opens its title', () => {
  const note = noteOf(entry('request-remove', 'Night Ferry can be removed', { media: film, subjectId: 'r1', body: 'Everyone who asked has watched it' }), { friends: true, plays: true, runs: true } as never)!;
  expect(note).toMatchObject({ side: 'backstage', open: film!.href, words: { title: 'Night Ferry can be removed', line: 'Everyone who asked has watched it' } });
});

test('whatever is about a title shows its picture, also what an automation says', () => {
  for (const kind of ['automation', 'automation-keep', 'automation-still', 'automation-ask', 'automation-admin', 'administrator', 'planning', 'request', 'availability', 'report', 'report-told', 'request-bump', 'request-remove', 'home-request', 'recommendation', 'reaction', 'word-reply', 'synced-invite', 'shared-link', 'friend-near'])
    expect([kind, noteOf(entry(kind, 'Night Ferry can be played', { media: film })).words.art]).toEqual([kind, '/a.jpg']);
  expect(noteOf(entry('automation', 'A task failed')).words).toMatchObject({ icon: 'sparkle', art: undefined });
  // What went wrong says so first.
  expect(noteOf(entry('external-action', 'Something else', { media: film })).words).toMatchObject({ icon: 'warning', art: undefined });
});
