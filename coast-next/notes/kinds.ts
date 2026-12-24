// Every kind of thing Coast can tell you, 22 of them, as plain notes. All made up.
import type { Face, IconName, NoteContent } from '../../coastal';
import { from } from '../for-you/media';

const pictures = import.meta.glob('./faces/*.svg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const who = (...names: string[]): Face[] => names.map((name) => ({ name, art: pictures[`./faces/${name.toLowerCase()}.svg`] }));
const titles = from(0);
const art = (id: string) => titles.find((title) => title.id === id)?.wide;

/** What pressing an answer turns the note into. */
export type Answer = { text: string; icon?: IconName; then: Partial<NoteContent> & { title: string }; undo?: boolean };
/** passes: about something you just did. stays: worth a look. waits: needs you, so it does not leave by itself. */
export type Kind = { how: 'passes' | 'stays' | 'waits'; note: Omit<NoteContent, 'actions' | 'open' | 'stays' | 'own'>; answers?: Answer[]; undo?: boolean; week?: boolean };

const kind = (how: Kind['how'], note: Kind['note'], answers?: Answer[], more: Partial<Kind> = {}): Kind => ({ how, note, answers, ...more });
export const groups: { title: string; kinds: Kind[] }[] = [
  { title: 'Friends', kinds: [
    kind('waits', { id: 'party', faces: who('Joss'), art: art('night-ferry'), title: 'Joss saved you a seat', line: 'Night Ferry, with Devi', left: 252 }, [{ text: 'Join', then: { title: 'You’re in', line: 'Night Ferry, with Joss and Devi', faces: who('Joss', 'Devi') } }]),
    kind('waits', { id: 'bea', faces: who('Bea'), title: 'Bea wants to be friends', line: 'Knows Mira and Ana' }, [{ text: 'Accept', icon: 'check', then: { title: 'You and Bea are friends', line: '80% match' }, undo: true }, { text: 'Decline', icon: 'close', then: { title: 'Declined' }, undo: true }]),
    kind('stays', { id: 'ana', faces: who('Ana'), art: art('paper-astronomers'), title: 'Ana said yes', line: '88% match' }),
    kind('stays', { id: 'theo', faces: who('Theo'), art: art('understory'), title: 'Theo thinks you’d like this', line: 'Understory' }, [{ text: 'Save', icon: 'bookmark', then: { title: 'Saved for later', line: 'Understory, from Theo' }, undo: true }]),
    kind('stays', { id: 'loved', faces: who('Mira', 'Ana', 'Wren'), art: art('saltglass'), title: 'Mira, Ana and Wren loved your rating', line: 'Saltglass, 9 out of 10' }),
    kind('stays', { id: 'plan', faces: who('Devi'), art: art('low-sun'), title: 'Devi is in for Friday', line: 'Low Sun, 8:00 PM' }),
  ] },
  { title: 'Library', kinds: [
    kind('stays', { id: 'ready', art: art('winterkeep'), title: 'Winterkeep is ready', line: 'You asked for it on Monday' }, [{ text: 'Play', icon: 'play', then: { title: 'Playing Winterkeep', line: 'Living room' } }]),
    kind('stays', { id: 'moving', art: art('amber-route'), title: 'The Amber Route is coming', line: 'Downloading', done: 0.6 }),
    kind('stays', { id: 'no', art: art('low-sun'), title: 'Low Sun has to wait', line: 'Not out at home yet' }),
    kind('waits', { id: 'rowan', faces: who('Rowan'), art: art('amber-route'), title: 'Rowan asked for a film', line: 'The Amber Route' }, [{ text: 'Approve', icon: 'check', then: { title: 'Approved for Rowan' }, undo: true }, { text: 'Turn down', icon: 'close', then: { title: 'Turned down' }, undo: true }]),
    kind('stays', { id: 'airs', art: art('kestrel-station'), title: 'Kestrel Station is on', line: 'S3 E7, just now' }),
  ] },
  { title: 'Something you did', kinds: [
    kind('passes', { id: 'saved', art: art('saltglass'), title: 'Saved for later', line: 'Saltglass' }, undefined, { undo: true }),
    kind('passes', { id: 'adding', art: art('parallax-motel'), title: 'Adding 24 films', line: 'Rainy Sundays', done: 0 }),
    kind('waits', { id: 'failed', icon: 'warning', tone: 'danger', title: 'Your rating didn’t save', line: 'Jellyfin didn’t answer' }, [{ text: 'Try again', then: { title: 'Rating saved', line: 'Saltglass, 9 out of 10', icon: 'check', tone: 'success' } }]),
  ] },
  { title: 'Goals', kinds: [
    kind('stays', { id: 'award', art: art('saltglass'), title: 'Whole shore', line: 'A season in a week' }, undefined, { week: true }),
    kind('stays', { id: 'race', faces: who('Mira'), art: art('winterkeep'), title: 'Mira just passed you', line: 'Twelve before New Year' }),
    kind('stays', { id: 'recap', art: art('hollow-tide'), title: 'Your week is ready', line: '14 hours, 9 titles' }),
  ] },
  { title: 'Coast', kinds: [
    kind('waits', { id: 'down', icon: 'warning', tone: 'danger', title: 'Jellyfin stopped answering', line: 'You can still browse' }, [{ text: 'Try again', then: { title: 'Jellyfin is back', icon: 'check', tone: 'success' } }]),
    kind('waits', { id: 'trakt', icon: 'link', title: 'Trakt signed you out', line: 'Nothing is lost' }, [{ text: 'Sign in', then: { title: 'Trakt is connected', icon: 'check' } }]),
    kind('stays', { id: 'check', icon: 'refresh', title: 'Trakt and Coast disagree', line: '2 ratings to check' }),
    kind('stays', { id: 'admin', icon: 'shield', title: 'Coast restarts at 11', line: 'Back in a minute' }),
    kind('stays', { id: 'ends', icon: 'key', title: 'Your access ends Friday', line: 'Ask Rowan to renew it' }),
  ] },
];
export const week = titles.slice(0, 7);
