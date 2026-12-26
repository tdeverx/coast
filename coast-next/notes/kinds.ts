// Every kind of thing Coast can tell you, as plain notes. All made up.
// What each one stands for in Coast today is in told.md, so a new kind or a new toast there changes that list too.
import type { Face, IconName, NoteAction, NoteContent } from '../../coastal';
import { from } from '../for-you/media';

const pictures = import.meta.glob('./faces/*.svg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const who = (...names: string[]): Face[] => names.map((name) => ({ name, art: pictures[`./faces/${name.toLowerCase()}.svg`] }));
const titles = from(0);
const art = (id: string) => titles.find((title) => title.id === id)?.wide;

/** What pressing an answer turns the note into. */
export type Answer = { text: string; icon?: IconName; tone?: NoteAction['tone']; then: Partial<NoteContent> & { title: string }; undo?: boolean };
/** passes: about something you just did. stays: worth a look. waits: needs you, so it does not leave by itself. */
export type Kind = { how: 'passes' | 'stays' | 'waits'; note: Omit<NoteContent, 'actions' | 'open' | 'stays' | 'own'>; answers?: Answer[]; undo?: boolean };

const kind = (how: Kind['how'], note: Kind['note'], answers?: Answer[], more: Partial<Kind> = {}): Kind => ({ how, note, answers, ...more });
export const groups: { title: string; kinds: Kind[] }[] = [
  { title: 'Friends', kinds: [
    kind('waits', { id: 'party', faces: who('Joss'), art: art('night-ferry'), title: 'Joss saved you a seat', line: 'Night Ferry, with Devi', left: 252 }, [{ text: 'Join', tone: 'success', then: { title: 'You’re in', line: 'Night Ferry, with Joss and Devi', faces: who('Joss', 'Devi') } }]),
    kind('waits', { id: 'bea', faces: who('Bea'), title: 'Bea wants to be friends', line: 'Knows Mira and Ana' }, [{ text: 'Accept', icon: 'check', tone: 'success', then: { title: 'You and Bea are friends', line: '80% match' }, undo: true }, { text: 'Decline', icon: 'close', tone: 'danger', then: { title: 'Declined' }, undo: true }]),
    kind('stays', { id: 'ana', faces: who('Ana'), art: art('paper-astronomers'), title: 'Ana said yes', line: '88% match' }),
    kind('stays', { id: 'theo', faces: who('Theo'), art: art('understory'), title: 'Theo thinks you’d like this', line: 'Understory' }, [{ text: 'Save', icon: 'bookmark', tone: 'success', then: { title: 'Saved for later', line: 'Understory, from Theo' }, undo: true }]),
    kind('stays', { id: 'loved', faces: who('Mira', 'Ana', 'Wren'), art: art('saltglass'), title: 'Mira, Ana and Wren loved your rating', line: 'Saltglass, 9 out of 10' }),
    kind('stays', { id: 'plan', faces: who('Devi'), art: art('low-sun'), title: 'Devi is in for Friday', line: 'Low Sun, 8:00 PM' }),
    kind('stays', { id: 'planned', faces: who('Devi'), art: art('low-sun'), title: 'Devi planned a party', line: 'Low Sun, Friday at 8:00 PM' }),
    kind('stays', { id: 'soon', art: art('low-sun'), title: 'Your plan is about to start', line: 'Low Sun, 8:00 PM' }, [{ text: 'Start', icon: 'play', tone: 'success', then: { title: 'Playing Low Sun', line: 'Living room' } }]),
    kind('stays', { id: 'joined', faces: who('Wren'), title: 'Wren joined Coast', line: 'With your invite, so you’re friends' }),
    kind('stays', { id: 'welcome', faces: who('Mira'), title: 'You and Mira are friends', line: 'You joined with their invite' }),
  ] },
  { title: 'Library', kinds: [
    kind('stays', { id: 'ready', art: art('winterkeep'), title: 'Winterkeep is ready', line: 'You asked for it on Monday' }, [{ text: 'Play', icon: 'play', tone: 'success', then: { title: 'Playing Winterkeep', line: 'Living room' } }]),
    kind('stays', { id: 'moving', art: art('amber-route'), title: 'The Amber Route is coming', line: 'Downloading', done: 0.6 }),
    kind('stays', { id: 'no', art: art('low-sun'), title: 'Low Sun has to wait', line: 'Not out at home yet' }),
    kind('stays', { id: 'approved', art: art('emberline'), title: 'Emberline is approved', line: 'Coast tells you when it’s ready' }),
    kind('stays', { id: 'stuck', icon: 'warning', tone: 'warning', title: 'Emberline didn’t arrive', line: 'Something went wrong on the way' }),
    kind('waits', { id: 'unsent', icon: 'warning', tone: 'danger', title: 'Your request didn’t go out', line: 'Emberline' }, [{ text: 'Try again', then: { title: 'Asked for Emberline', line: 'Waiting for a yes', icon: 'check', tone: 'success' } }]),
    kind('stays', { id: 'withdrawn', art: art('emberline'), title: 'Your request was cancelled', line: 'Emberline' }),
    kind('stays', { id: 'added', art: art('parallax-motel'), title: 'Parallax Motel is here', line: 'You kept it for later' }, [{ text: 'Play', icon: 'play', tone: 'success', then: { title: 'Playing Parallax Motel', line: 'Living room' } }]),
    kind('stays', { id: 'airs', art: art('kestrel-station'), title: 'Kestrel Station is on', line: 'S3 E7, just now' }),
  ] },
  { title: 'Something you did', kinds: [
    kind('passes', { id: 'saved', art: art('saltglass'), title: 'Saved for later', line: 'Saltglass' }, undefined, { undo: true }),
    kind('passes', { id: 'removed', art: art('saltglass'), title: 'Taken off your list', line: 'Saltglass' }, undefined, { undo: true }),
    kind('passes', { id: 'rated', art: art('saltglass'), title: 'Rated 9 out of 10', line: 'Saltglass' }, undefined, { undo: true }),
    kind('passes', { id: 'watched', art: art('understory'), title: 'Marked as watched', line: 'Understory' }, undefined, { undo: true }),
    kind('passes', { id: 'again', art: art('understory'), title: 'Starting over', line: 'Your history stays' }, undefined, { undo: true }),
    kind('passes', { id: 'checkin', art: art('night-ferry'), title: 'You’re checked in', line: 'Night Ferry' }, undefined, { undo: true }),
    kind('passes', { id: 'list', art: art('low-sun'), title: 'Added to Rainy Sundays', line: 'Low Sun' }, undefined, { undo: true }),
    kind('passes', { id: 'asked', art: art('amber-route'), title: 'Asked for The Amber Route', line: 'Waiting for a yes' }),
    kind('passes', { id: 'sent', faces: who('Theo'), art: art('understory'), title: 'Sent to Theo', line: 'Understory' }),
    kind('passes', { id: 'adding', art: art('parallax-motel'), title: 'Adding 24 films', line: 'Rainy Sundays', done: 0 }),
    kind('stays', { id: 'partly', icon: 'warning', tone: 'warning', title: '20 of 24 films added', line: 'The other 4 are still selected' }),
    kind('passes', { id: 'copied', icon: 'link', title: 'Link copied' }),
    kind('passes', { id: 'unlinked', icon: 'link', title: 'That link is off', line: 'Nobody can open it now' }),
    kind('passes', { id: 'picture', faces: who('Mira'), title: 'New profile picture' }, undefined, { undo: true }),
    kind('passes', { id: 'kept', icon: 'check', tone: 'success', title: 'Changes saved' }),
    kind('waits', { id: 'failed', icon: 'warning', tone: 'danger', title: 'Your rating didn’t save', line: 'Jellyfin didn’t answer' }, [{ text: 'Try again', then: { title: 'Rating saved', line: 'Saltglass, 9 out of 10', icon: 'check', tone: 'success' } }]),
  ] },
  { title: 'While you watch', kinds: [
    kind('passes', { id: 'subtitles', icon: 'subtitles', title: 'Subtitles added', line: 'English' }),
    kind('stays', { id: 'unplayable', icon: 'warning', tone: 'danger', title: 'This one won’t play here', line: 'There is another version' }, [{ text: 'Try it', icon: 'play', tone: 'success', then: { title: 'Playing Night Ferry', line: 'In 1080p', icon: 'play', tone: undefined } }]),
    kind('stays', { id: 'behind', icon: 'warning', tone: 'warning', title: 'Your place isn’t saved yet', line: 'Coast keeps trying' }),
    kind('passes', { id: 'last', icon: 'headphones', title: 'That was the last one' }),
    kind('passes', { id: 'skipped', icon: 'skip', title: 'Skipped 2 songs', line: 'They aren’t in the library' }),
    kind('passes', { id: 'remote', faces: who('Joss'), title: 'Joss has the remote', line: 'Ask to pause or skip' }),
    kind('stays', { id: 'without', faces: who('Joss'), art: art('amber-route'), title: 'You can’t play what’s on', line: 'The Amber Route isn’t in your library' }),
    kind('stays', { id: 'over', faces: who('Joss', 'Devi'), art: art('night-ferry'), title: 'The party is over', line: 'Night Ferry' }),
    kind('waits', { id: 'noparty', icon: 'warning', tone: 'danger', title: 'The party didn’t start' }, [{ text: 'Try again', then: { title: 'Your party is on', line: 'Night Ferry', icon: 'party', tone: undefined } }]),
  ] },
  { title: 'Goals', kinds: [
    kind('passes', { id: 'nearer', art: art('saltglass'), title: 'Whole shore is close', line: '5 of 7 episodes this week', done: 5 / 7 }),
    kind('stays', { id: 'award', art: art('saltglass'), title: 'Whole shore', line: 'A season in a week' }),
    kind('stays', { id: 'race', faces: who('Mira'), art: art('winterkeep'), title: 'Mira just passed you', line: 'Twelve before New Year' }),
    kind('stays', { id: 'recap', art: art('hollow-tide'), title: 'Your week is ready', line: '14 hours, 9 titles' }),
  ] },
  { title: 'Coast', kinds: [
    kind('waits', { id: 'down', icon: 'warning', tone: 'danger', title: 'Jellyfin stopped answering', line: 'You can still browse' }, [{ text: 'Try again', then: { title: 'Jellyfin is back', icon: 'check', tone: 'success' } }]),
    kind('waits', { id: 'offline', icon: 'warning', tone: 'danger', title: 'Coast can’t be reached', line: 'Check your connection' }, [{ text: 'Try again', then: { title: 'You’re back', line: undefined, icon: 'check', tone: 'success' } }]),
    kind('waits', { id: 'unloaded', icon: 'warning', tone: 'danger', title: 'This didn’t load', line: 'Everything else still works' }, [{ text: 'Try again', then: { title: 'There it is', line: undefined, icon: 'check', tone: 'success' } }]),
    kind('waits', { id: 'signedout', icon: 'key', title: 'You’ve been signed out', line: 'This page stays as it is' }, [{ text: 'Sign in', then: { title: 'Welcome back', line: undefined, icon: 'check' } }]),
    kind('waits', { id: 'newer', icon: 'sparkle', title: 'There is a newer Coast', line: 'Reload to get it' }, [{ text: 'Reload', then: { title: 'You have the newest Coast', line: undefined, icon: 'check' } }]),
    kind('waits', { id: 'trakt', icon: 'link', title: 'Trakt signed you out', line: 'Nothing is lost' }, [{ text: 'Sign in', then: { title: 'Trakt is connected', icon: 'check' } }]),
    kind('stays', { id: 'check', icon: 'refresh', title: 'Trakt and Coast disagree', line: '2 ratings to check' }),
    kind('stays', { id: 'tidy', icon: 'collection', title: '12 titles to tidy on Trakt', line: 'Only ones Coast put there' }),
    kind('stays', { id: 'imported', icon: 'download', title: 'Everything from Trakt is in', line: '412 watched, 3 to check' }),
    kind('stays', { id: 'admin', icon: 'shield', title: 'Coast restarts at 11', line: 'Back in a minute' }),
    kind('stays', { id: 'ends', icon: 'key', title: 'Your access ends Friday', line: 'Ask Rowan to renew it' }),
  ] },
  // For whoever runs the place. On its own, so all of it can move together.
  { title: 'Backstage', kinds: [
    kind('waits', { id: 'rowan', faces: who('Rowan'), art: art('amber-route'), title: 'Rowan asked for a film', line: 'The Amber Route' }, [{ text: 'Approve', icon: 'check', tone: 'success', then: { title: 'Approved for Rowan' }, undo: true }, { text: 'Turn down', icon: 'close', tone: 'danger', then: { title: 'Turned down' }, undo: true }]),
    kind('waits', { id: 'job', icon: 'warning', tone: 'danger', title: 'A library scan failed', line: 'Jellyfin, 3 times now' }, [{ text: 'Run again', then: { title: 'Scanning again', line: 'Jellyfin', icon: 'refresh', tone: undefined } }]),
    kind('waits', { id: 'locked', icon: 'key', title: 'Comic Vine needs a new key', line: 'New comics wait until then' }, [{ text: 'Add key', then: { title: 'Comic Vine is connected', line: undefined, icon: 'check' } }]),
    kind('stays', { id: 'matches', icon: 'gamepad', title: '4 games need a match', line: 'Steam and IGDB disagree' }),
    kind('stays', { id: 'nosubtitles', icon: 'subtitles', title: 'Subtitles never arrived', line: 'Jellyfin took them, then nothing' }),
    kind('passes', { id: 'rerun', icon: 'refresh', title: '12 jobs will run again', line: '3 were already running' }),
    kind('passes', { id: 'invite', icon: 'ticket', title: 'Invite ready', line: 'The link is copied' }),
    kind('passes', { id: 'access', faces: who('Ana'), title: 'Ana’s access changed' }, undefined, { undo: true }),
    kind('passes', { id: 'service', icon: 'server', title: 'Jellyfin is off', line: 'What’s in Coast stays' }, undefined, { undo: true }),
    kind('passes', { id: 'stopped', icon: 'stop', title: 'Stopped for 2 people', line: 'The link still works' }),
    kind('passes', { id: 'everyone', icon: 'mail', title: 'Sent to everyone' }),
  ] },
];
const rightNow = ['Something you did', 'While you watch'], passing = ['offline', 'unloaded', 'signedout', 'newer'];
/** What a note says. An award that is won gets the whole screen for a moment, which is not built yet, so it only stands in Activity (Taylor, 25 December). */
export const said = groups.map(({ title, kinds }) => ({ title, kinds: kinds.filter(({ note }) => note.id !== 'award') }));
/** Only true right now: what you just did, what is playing, whether Coast answers. It is said, but never kept in Activity. */
export const brief = new Set(groups.flatMap(({ title, kinds }) => kinds.filter(({ how, note }) => how === 'passes' || rightNow.includes(title) || passing.includes(note.id))));
/** What Caption says: a seat that is free right now, a plan that is about to start, and how near an award is, which goes by itself. */
export const urgent = new Set(['party', 'soon', 'nearer']);
