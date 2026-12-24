// What happened while you were away. One list, told three ways.
import type { HubPage } from '../demo/coast.svelte';
export type Away = 'day' | 'week' | 'quiet';
export type Word = { t: string; go: HubPage; who?: string; art?: string };
export type Act = 'party' | 'play' | 'friend' | 'react' | 'save' | 'remind' | 'backstage';
/** `say` is the sentence with its words to press. `head` and `line` are the same thing for a poster. `after` is what it says once you have answered. */
export type Story = { id: string; art: string; focus?: string; who?: string[]; say: (string | Word)[]; after?: string; head: string; line: string; act?: Act; when: Away[]; admin?: boolean };
const who = (id: string, t: string): Word => ({ t, who: id, go: { kind: 'friend', id } }), what = (id: string, t: string): Word => ({ t, art: id, go: { kind: 'title', id } });
export const stories: Story[] = [
  { id: 'party', art: 'night-ferry', who: ['joss', 'devi'], say: [who('joss', 'Joss'), ' saved you a seat for ', { t: 'Night Ferry', art: 'night-ferry', go: { kind: 'party' } }], after: 'You’re in. Joss will press play.', head: 'Joss saved you a seat', line: 'Night Ferry, with Devi', act: 'party', when: ['day', 'week'] },
  { id: 'mira', art: 'saltglass', who: ['mira'], say: [who('mira', 'Mira'), ' is only one episode behind you on ', what('saltglass', 'Saltglass'), '.'], head: 'Mira is catching up', line: 'One episode behind you on Saltglass', act: 'react', when: ['day', 'week'] },
  { id: 'ready', art: 'winterkeep', say: [what('winterkeep', 'Winterkeep'), ' is ready. You asked for it on Monday.'], head: 'Winterkeep is ready', line: 'You asked for it on Monday', act: 'play', when: ['day', 'week'] },
  { id: 'oskar', art: 'emberline', who: ['oskar'], say: [who('oskar', 'Oskar'), ' put 19 hours into ', what('emberline', 'Emberline'), '.'], head: '19 hours in Emberline', line: 'Oskar, since you left', act: 'react', when: ['week'] },
  { id: 'theo', art: 'understory', who: ['theo'], say: [who('theo', 'Theo'), ' thinks you’d like ', what('understory', 'Understory'), '.'], head: 'Theo thinks you’d like this', line: 'Understory, 1h 41m', act: 'save', when: ['week'] },
  { id: 'ana', art: 'paper-astronomers', who: ['ana'], say: [who('ana', 'Ana'), ' started ', what('paper-astronomers', 'Paper Astronomers'), ' because you loved it.'], head: 'Ana took your advice', line: 'Reading Paper Astronomers, page 142', act: 'react', when: ['day', 'week'] },
  { id: 'wren', art: 'hollow-tide', who: ['wren'], say: [who('wren', 'Wren'), ' has had ', what('hollow-tide', 'Hollow Tide'), ' on repeat.'], head: 'Wren can’t stop playing this', line: 'Hollow Tide, 31 times', act: 'save', when: ['week'] },
  { id: 'bea', art: 'low-sun', who: ['bea'], say: [{ t: 'Bea', who: 'bea', go: { kind: 'inbox' } }, ' wants to be friends. You both know Mira and Ana.'], after: 'You and Bea are friends now.', head: 'Bea wants to be friends', line: 'You both know Mira and Ana', act: 'friend', when: ['day', 'week'] },
  { id: 'server', art: 'parallax-motel', say: ['The server was fine without you.'], head: 'The server was fine', line: 'Nobody was turned away', act: 'backstage', when: ['day', 'week'], admin: true },
  { id: 'soon', art: 'kestrel-station', say: [what('kestrel-station', 'Kestrel Station'), ' is back tonight at 9.'], head: 'Kestrel Station is back', line: 'S3 E7, tonight at 9', act: 'remind', when: ['day', 'week', 'quiet'] }
];
export const since: Record<Away, string> = { day: 'You were away a day.', week: 'You were away a week.', quiet: 'It was quiet without you.' };
